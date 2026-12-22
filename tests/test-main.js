// Offline tests for the plugin itself, with a stand-in for Obsidian:  node tests/test-main.js
// They follow a transcription whose note is switched, closed or edited while the model answers.
const fs = require('fs');
const path = require('path');

let passed = 0;
let failed = 0;
function eq(got, want, label) {
  if (JSON.stringify(got) === JSON.stringify(want)) { passed++; return; }
  failed++;
  console.log(`FAIL ${label}\n  got:  ${JSON.stringify(got)}\n  want: ${JSON.stringify(want)}`);
}

const notices = [];
const reviews = [];
let respond;
class Base { constructor(app) { this.app = app; } }
const obsidian = {
  Plugin: Base,
  PluginSettingTab: Base,
  Setting: Base,
  Modal: class extends Base { open() { reviews.push(this); } },
  Notice: class { constructor(text) { notices.push(text); } setMessage() {} hide() {} },
  requestUrl: () => new Promise((resolve) => { respond = (text) => resolve(text == null ? { status: 401, json: null, text: 'no' } : { status: 200, json: { choices: [{ message: { content: text } }] }, text: '' }); }),
  arrayBufferToBase64: () => 'AAAA',
  htmlToMarkdown: (x) => String(x),
  MarkdownView: Base,
  TFile: Base,
};
const code = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
const scope = { exports: {} };
const win = { setTimeout, clearTimeout, require: () => ({}) };
const quiet = { ...console, error() {} };
new Function('module', 'exports', 'require', 'window', 'console', code)(scope, scope.exports, () => obsidian, win, quiet);
const VisionPaste = scope.exports.default || scope.exports;

function makeEditor(text) {
  const e = {
    text,
    cursor: 0,
    getValue: () => e.text,
    lineCount: () => e.text.split('\n').length,
    getLine: (n) => e.text.split('\n')[n],
    posToOffset: ({ line, ch }) => e.text.split('\n').slice(0, line).reduce((n, l) => n + l.length + 1, 0) + ch,
    offsetToPos: (n) => { const b = e.text.slice(0, n).split('\n'); return { line: b.length - 1, ch: b[b.length - 1].length }; },
    getCursor: () => e.offsetToPos(e.cursor),
    replaceRange: (s, from, to = from) => { e.text = e.text.slice(0, e.posToOffset(from)) + s + e.text.slice(e.posToOffset(to)); },
  };
  return e;
}

/** Run "transcribe the image at the cursor"; `meanwhile` happens between the request and the answer. */
async function run(text, meanwhile, answer = 'read text', review = null) {
  notices.length = 0;
  const editor = makeEditor(text);
  const file = { path: 'a.md', basename: 'a', extension: 'md' };
  const disk = { text: null, deleted: false };
  const ctx = { file, editor, containerEl: { isConnected: true } };
  const app = {
    workspace: { iterateAllLeaves: (fn) => { if (ctx.containerEl.isConnected) fn({ view: ctx }); } },
    vault: {
      readBinary: async () => new ArrayBuffer(4),
      process: async (f, fn) => { if (disk.deleted) throw new Error('gone'); disk.text = fn(disk.text); },
    },
  };
  const plugin = new VisionPaste(app);
  plugin.accepted = new Map();
  plugin.waiting = new Set();
  plugin.settings = { baseUrl: 'http://localhost', model: 'm', format: 'openai', prompt: 'p', embedAction: 'replace', maxSide: 0 };
  plugin.loadEmbedImage = async () => ({ base64: 'AAAA', mime: 'image/png' });
  respond = null;
  const done = plugin.runImage(editor, ctx, 'markdown', true);
  for (let i = 0; i < 50 && !respond; i++) await new Promise((r) => { setTimeout(r, 1); });
  meanwhile({ editor, ctx, disk });
  respond(answer);
  if (review) {
    plugin.settings.reviewResult = true;
    for (let i = 0; i < 50 && !reviews.length; i++) await new Promise((r) => { setTimeout(r, 1); });
    review(reviews.pop(), editor);
  }
  await done;
  return { editor: editor.text, disk: disk.text, notice: notices.join(' | ') };
}

process.exitCode = 1; // until every step below has run
(async () => {
  let r = await run('see ![[p.png]] end', () => {});
  eq(r.editor, 'see read text end', 'the text replaces the embed');

  r = await run('see ![[p.png]] end', ({ editor }) => { editor.text = `new line\n${editor.text}`; });
  eq(r.editor, 'new line\nsee read text end', 'edits made meanwhile are kept');

  r = await run('see ![[p.png]] end', ({ editor, ctx, disk }) => { disk.text = editor.text; ctx.file = { path: 'b.md' }; editor.text = 'other note'; });
  eq([r.editor, r.disk], ['other note', 'see read text end'], 'another note in the same tab: the file is changed, not that note');
  eq(/in a\)/.test(r.notice), true, 'the notice names the note');

  r = await run('see ![[p.png]] end', ({ editor, ctx, disk }) => { disk.text = editor.text; ctx.containerEl.isConnected = false; });
  eq(r.disk, 'see read text end', 'the note was closed: the file is changed');

  r = await run('see ![[p.png]] end', ({ editor, ctx, disk }) => { disk.text = editor.text; ctx.file = { path: 'b.md' }; editor.text = 'other note'; }, null);
  eq([r.editor, r.disk], ['other note', 'see ![[p.png]] end'], 'a failure takes the placeholder out of the file');

  // checking the result first
  let seen = null;
  r = await run('see ![[p.png]] end', () => {}, 'read text', (modal, e) => { seen = [modal.options.text, /⏳/.test(e.text), modal.options.canKeepImage]; modal.resolve({ text: 'corrected' }); });
  eq([seen, r.editor], [['read text', true, false], 'see corrected end'], 'review: nothing is inserted before the answer, then the corrected text');
  r = await run('see ![[p.png]] end', () => {}, 'read text', (modal) => modal.resolve({ dropped: 'read text' }));
  eq([r.editor, /Nothing was inserted/.test(r.notice)], ['see ![[p.png]] end', true], 'review: discarded, the note is as before');

  // leftover placeholders
  const tag = '⏳ Transcribing image… (abc)';
  const plugin = new VisionPaste({});
  plugin.waiting = new Set(['⏳ Transcribing image… (busy)']);
  const editor = makeEditor(`see ![[p.png]] end\n\n${tag}\nx`);
  editor.setCursor = (pos) => { editor.cursor = editor.posToOffset(pos); };
  editor.cursor = editor.text.indexOf('⏳');
  let asked = null;
  plugin.runImage = async (e, ctx, mode, fromEmbed) => { asked = [e.text, e.cursor, mode, fromEmbed]; };
  await plugin.retryLeftover(editor, {});
  eq(asked, ['see ![[p.png]] end\nx', 4, 'auto', true], 'retry: the placeholder goes, the image is read again');
  const files = { a: `x ${tag}`, b: 'nothing', c: '⏳ Transcribing image… (busy)' };
  const changed = [];
  plugin.app = { vault: { getMarkdownFiles: () => Object.keys(files), cachedRead: async (f) => files[f], process: async (f, fn) => { const v = fn(files[f]); if (v !== files[f]) changed.push(f); files[f] = v; } } };
  notices.length = 0;
  await plugin.cleanLeftovers();
  eq([changed, files.a, notices], [['a'], 'x ', ['Removed 1 leftover placeholder from 1 note.']], 'clean-up leaves other notes and running ones alone');

  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
