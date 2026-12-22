// Plugin entry: command, editor menu item, clipboard handling and settings tab.

const PLACEHOLDER_PREFIX = '⏳ Transcribing image…';

/** Electron's clipboard on desktop, or null. */
function nativeClipboard() {
  try {
    return window.require('electron').clipboard || null;
  } catch (err) {
    return null;
  }
}

/** Put text on the clipboard, falling back to Electron's clipboard when the window is not focused. */
async function writeClipboardText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    const native = nativeClipboard();
    if (!native) throw err;
    native.writeText(text);
  }
}

const SENDABLE = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif' };

// A PNG above the first size is sent as JPEG when that is clearly smaller; nothing above the second
// is sent (in base64 it is a third larger, and some servers stop at 5 MB).
const HEAVY_IMAGE = 1.5e6;
const MAX_IMAGE = 3.6e6;

/** Draw an image at `scale` and encode it; JPEG has no transparency, so it gets a white ground. */
async function encodeImage(bitmap, scale, mime) {
  const canvas = activeDocument.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (mime === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, mime, 0.92); });
  if (!blob) throw new Error('The image could not be converted.');
  return blob;
}

/**
 * Make an image fit to send: its longer side at most maxSide (0: any), formats the APIs refuse
 * (BMP, AVIF) as PNG, and heavy files as JPEG, scaled down further only when that is not enough.
 */
async function prepareImage(blob, maxSide) {
  const sendable = SENDABLE.includes(blob.type || 'image/png');
  if (maxSide > 0 || !sendable || blob.size > HEAVY_IMAGE) {
    const bitmap = await createImageBitmap(blob);
    try {
      const longest = Math.max(bitmap.width, bitmap.height);
      let scale = maxSide > 0 && longest > maxSide ? maxSide / longest : 1;
      if (scale < 1 || !sendable) blob = await encodeImage(bitmap, scale, 'image/png');
      if (blob.size > HEAVY_IMAGE) {
        const jpeg = await encodeImage(bitmap, scale, 'image/jpeg');
        if (jpeg.size < blob.size * 0.7) blob = jpeg;
      }
      while (blob.size > MAX_IMAGE) {
        scale *= 0.8;
        blob = await encodeImage(bitmap, scale, 'image/jpeg');
      }
    } finally {
      bitmap.close();
    }
  }
  return { base64: arrayBufferToBase64(await blob.arrayBuffer()), mime: blob.type || 'image/png' };
}

/** A small picture of a number, to see whether a model reads images. */
async function testImage(number) {
  const canvas = activeDocument.createElement('canvas');
  canvas.width = 480;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 130px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(number), canvas.width / 2, canvas.height / 2);
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
  return { base64: arrayBufferToBase64(await blob.arrayBuffer()), mime: 'image/png' };
}

/** The first image on the clipboard as a Blob; null when there is none. */
async function readClipboardImage() {
  let blob = null;
  let items = null;
  try {
    items = await navigator.clipboard.read();
  } catch (err) {
    // An empty or text-only clipboard is not an error.
    if (err && err.name === 'DataError') return null;
    // The web API refuses when the window is not focused; the desktop app's own clipboard does not.
    const native = nativeClipboard();
    if (!native) throw new Error(`Could not read the clipboard (${(err && err.message) || err}).`);
    const img = native.readImage();
    if (img.isEmpty()) return null;
    blob = new Blob([img.toPNG()], { type: 'image/png' });
  }
  if (items) {
    for (const item of items) {
      const type = item.types.find((t) => t.startsWith('image/'));
      if (type) { blob = await item.getType(type); break; }
    }
  }
  return blob;
}

/** The clipboard's HTML and plain text (either may be empty), or null when it holds neither. */
async function readClipboardText() {
  try {
    const items = await navigator.clipboard.read();
    let html = '';
    let text = '';
    for (const item of items) {
      if (!html && item.types.includes('text/html')) html = await (await item.getType('text/html')).text();
      if (!text && item.types.includes('text/plain')) text = await (await item.getType('text/plain')).text();
    }
    return html || text ? { html, text } : null;
  } catch (err) {
    if (err && err.name === 'DataError') return null;
    const native = nativeClipboard();
    if (!native) throw new Error(`Could not read the clipboard (${(err && err.message) || err}).`);
    const html = native.readHTML();
    const text = native.readText();
    return html || text ? { html, text } : null;
  }
}

/** Whether the cursor sits inside a fenced code block, where pasted text must stay as it is. */
function cursorInCode(editor) {
  const line = editor.getCursor('from').line;
  return VP.insideFence(Array.from({ length: line }, (_, i) => editor.getLine(i)));
}

const STRUCTURED_HTML = /<(?:h[1-6]|li|table|pre|strong|b|em|blockquote)\b/i;

/** The image embed at the editor's cursor: { embed, line, text } or null. */
function embedAtCursor(editor) {
  const cur = editor.getCursor('from');
  const text = editor.getLine(cur.line);
  const embed = VP.pickEmbed(VP.findImageEmbeds(text), cur.ch);
  return embed ? { embed, line: cur.line, text: text.slice(embed.from, embed.to) } : null;
}

class VisionPastePlugin extends Plugin {
  async onload() {
    this.accepted = new Map(); // what a model took after rejecting something: see askOne
    this.waiting = new Set(); // placeholders of this session that still get an answer
    this.backupFirstUntil = 0;
    await this.loadSettings();

    this.addCommand({
      id: 'paste-image-auto',
      name: T('Paste clipboard image (detect type)'),
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'auto', false),
    });

    this.addCommand({
      id: 'paste-image-as-markdown',
      name: T('Paste clipboard image as Markdown'),
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'markdown', false),
    });

    this.addCommand({
      id: 'paste-image-as-pseudocode',
      name: T('Paste clipboard image as pseudocode (needs Pseudocode Suite)'),
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'pseudocode', false),
    });

    this.addCommand({
      id: 'paste-image-as-figure',
      name: T('Paste clipboard image as figure (needs Figure Suite)'),
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'figure', false),
    });

    // The same for an image already in the note, shown only when the cursor is on one.
    const embedCommands = [
      ['auto', T('Transcribe image at cursor (detect type)')],
      ['markdown', T('Transcribe image at cursor as Markdown')],
      ['pseudocode', T('Transcribe image at cursor as pseudocode (needs Pseudocode Suite)')],
      ['figure', T('Redraw image at cursor as figure (needs Figure Suite)')],
    ];
    for (const [mode, name] of embedCommands) {
      this.addCommand({
        id: `transcribe-embed-${mode}`,
        name,
        editorCheckCallback: (checking, editor, ctx) => {
          if (!embedAtCursor(editor)) return false;
          if (!checking) this.runImage(editor, ctx, mode, true);
          return true;
        },
      });
    }

    this.addCommand({
      id: 'retry-placeholder',
      name: T('Retry leftover placeholder at cursor'),
      editorCheckCallback: (checking, editor, ctx) => {
        if (!this.leftoverAtCursor(editor)) return false;
        if (!checking) this.retryLeftover(editor, ctx);
        return true;
      },
    });

    this.addCommand({
      id: 'clean-placeholders',
      name: T('Remove leftover placeholders from all notes'),
      callback: () => this.cleanLeftovers(),
    });

    this.registerEvent(this.app.workspace.on('editor-menu', (menu, editor, info) => {
      const add = (to, title, icon, run) => to.addItem((item) => item.setTitle(title).setIcon(icon).setSection('clipboard').onClick(run));
      // What the cursor is on comes first; the rest is one item with a submenu.
      if (this.leftoverAtCursor(editor)) add(menu, T('Retry this transcription'), 'rotate-cw', () => this.retryLeftover(editor, info));
      else if (embedAtCursor(editor)) add(menu, T('Transcribe this image (detect type)'), 'scan-text', () => this.runImage(editor, info, 'auto', true));
      const paste = (to) => {
        add(to, T('Paste image (detect type)'), 'scan-text', () => this.runImage(editor, info, 'auto', false));
        add(to, T('Paste image as Markdown'), 'scan-text', () => this.runImage(editor, info, 'markdown', false));
        add(to, T('Paste image as pseudocode (Pseudocode Suite)'), 'square-code', () => this.runImage(editor, info, 'pseudocode', false));
        add(to, T('Paste image as figure (Figure Suite)'), 'shapes', () => this.runImage(editor, info, 'figure', false));
        add(to, T('Paste AI chat text'), 'clipboard-check', () => this.pasteAiText(editor));
      };
      let submenu = null;
      menu.addItem((item) => {
        item.setTitle(T('Vision Paste')).setIcon('scan-text').setSection('clipboard');
        // Not in Obsidian's published API: without it the item pastes with "detect type".
        if (typeof item.setSubmenu === 'function') submenu = item.setSubmenu();
        else item.setTitle(T('Paste image (detect type)')).onClick(() => this.runImage(editor, info, 'auto', false));
      });
      if (submenu) paste(submenu);
    }));

    this.addCommand({
      id: 'paste-ai-text',
      name: T('Paste text from an AI chat'),
      editorCallback: (editor) => this.pasteAiText(editor),
    });

    this.addCommand({
      id: 'fix-ai-formatting',
      name: T('Fix AI chat formatting in selection or note'),
      editorCallback: (editor) => this.fixFormatting(editor),
    });

    // Normal paste: keep formulas copied from rendered pages and, if enabled, fix AI Markdown.
    this.registerEvent(this.app.workspace.on('editor-paste', (evt, editor) => {
      if (evt.defaultPrevented || !evt.clipboardData) return;
      if (evt.clipboardData.files && evt.clipboardData.files.length) return;
      if (!this.settings.pasteMath && !this.settings.fixOnPaste) return;
      if (cursorInCode(editor)) return;
      let out = null;
      try {
        out = this.convertText({ html: evt.clipboardData.getData('text/html'), text: evt.clipboardData.getData('text/plain') }, false);
      } catch (err) {
        console.error('[vision-paste]', err);
        return; // fall back to Obsidian's own paste
      }
      if (out == null) return;
      evt.preventDefault();
      editor.replaceSelection(out);
    }));

    this.addSettingTab(new VisionPasteSettingTab(this.app, this));
  }

  async loadSettings() {
    this.settings = VP.readSettings(await this.loadData());
  }

  async saveSettings() {
    await this.saveData(VP.storedSettings(this.settings));
  }

  /**
   * Turn clipboard contents into Markdown. fromCommand: the user asked for it, so
   * always convert; on a normal paste return null to let Obsidian paste as usual
   * unless there is something to fix.
   */
  convertText({ html, text }, fromCommand) {
    if (html && (fromCommand || this.settings.pasteMath)) {
      const result = VPClip.htmlToAiMarkdown(html, htmlToMarkdown);
      if (result.mathCount) return result.markdown;
      // Rendered text without formulas: its HTML keeps headings, lists and tables that the plain text lost.
      if (fromCommand && !VP.looksLikeMarkdown(text) && STRUCTURED_HTML.test(html)) return result.markdown;
    }
    if (!text) return fromCommand ? '' : null;
    if (!fromCommand && !this.settings.fixOnPaste) return null;
    const fixed = VP.fixAiMarkdown(text);
    if (!fromCommand && fixed === text) return null;
    return fromCommand ? fixed.trim() : fixed;
  }

  async pasteAiText(editor) {
    let clip;
    try {
      clip = await readClipboardText();
    } catch (err) {
      new Notice(T(`Vision Paste: ${err.message || err}`), 8000);
      return;
    }
    const out = clip ? this.convertText(clip, true) : '';
    if (!out) {
      new Notice(T('There is no text on the clipboard.'));
      return;
    }
    editor.replaceSelection(out);
  }

  fixFormatting(editor) {
    const hasSelection = editor.somethingSelected();
    const before = hasSelection ? editor.getSelection() : editor.getValue();
    const after = VP.fixAiMarkdown(before);
    if (after === before) {
      new Notice(T('Nothing to fix.'));
      return;
    }
    if (hasSelection) editor.replaceSelection(after);
    else editor.replaceRange(after, { line: 0, ch: 0 }, editor.offsetToPos(before.length));
    new Notice(T(hasSelection ? 'Fixed the selection.' : 'Fixed the note.'), 2000);
  }

  /** Whether another plugin is installed and turned on. */
  pluginEnabled(id) {
    const plugins = this.app.plugins;
    return !!(plugins && plugins.enabledPlugins && plugins.enabledPlugins.has(id));
  }

  /** Figure Suite's public API (Figure Suite 1.2.0 or later), or null. */
  figureSuite() {
    const plugins = this.app.plugins;
    const plugin = plugins && typeof plugins.getPlugin === 'function' ? plugins.getPlugin('figure-suite') : null;
    return plugin && plugin.api && plugin.api.version >= 1 ? plugin.api : null;
  }

  /** Figure Suite's API, or null after telling the user what to install. */
  figureSuiteOrNotice() {
    const api = this.figureSuite();
    if (!api) {
      new Notice(T(this.pluginEnabled('figure-suite')
        ? 'Redrawing as a figure needs Figure Suite 1.2.0 or later. Update it in Settings → Community plugins.'
        : 'Redrawing as a figure needs the Figure Suite plugin. Install and enable it from Settings → Community plugins.'), 8000);
    }
    return api;
  }

  /**
   * The kinds "detect type" may choose: pseudocode and figures only when their plugin is there
   * to show them; "picture" is a drawing or photo that is better kept as an image.
   */
  detectableKinds() {
    const kinds = ['markdown'];
    if (this.pluginEnabled('pseudocode-suite')) kinds.push('pseudocode');
    if (this.figureSuite()) kinds.push('figure');
    kinds.push('picture');
    return kinds;
  }

  /** Save a pasted image where Obsidian puts attachments; resolves to the embed link. */
  async saveImage(blob, sourcePath) {
    const { fileManager, vault } = this.app;
    const ext = Object.keys(MIME).find((k) => MIME[k] === blob.type) || 'png';
    const d = new Date();
    const two = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
    const path = await fileManager.getAvailablePathForAttachment(`Pasted image ${stamp}.${ext}`, sourcePath);
    const file = await vault.createBinary(path, await blob.arrayBuffer());
    return fileManager.generateMarkdownLink(file, sourcePath).replace(/^(?!!)/, '!');
  }

  /** Find a linked image in the vault: by Obsidian's link resolution, then as a path relative to the note. */
  resolveImage(link, sourcePath) {
    const { metadataCache, vault } = this.app;
    let file = metadataCache.getFirstLinkpathDest(link, sourcePath || '');
    if (!file) {
      const folder = sourcePath && sourcePath.includes('/') ? sourcePath.slice(0, sourcePath.lastIndexOf('/')) : '';
      file = vault.getAbstractFileByPath(VP.joinPath(folder, link));
    }
    return file && typeof file.extension === 'string' ? file : null;
  }

  /** Read an embedded image (vault file or web address), prepared for sending. */
  async loadEmbedImage(embed, sourcePath) {
    const maxSide = Number(this.settings.maxSide) || 0;
    if (embed.external) {
      let res;
      try {
        res = await requestUrl({ url: embed.link, throw: false });
      } catch (err) {
        throw new Error(`Could not download ${embed.link}.`);
      }
      if (res.status < 200 || res.status >= 300) throw new Error(`Downloading ${embed.link} failed (HTTP ${res.status}).`);
      const header = Object.entries(res.headers || {}).find(([k]) => k.toLowerCase() === 'content-type');
      const ext = (embed.link.split(/[?#]/)[0].match(/\.(\w+)$/) || [])[1];
      const type = (header && String(header[1]).split(';')[0].trim()) || MIME[String(ext).toLowerCase()] || 'image/png';
      if (!type.startsWith('image/')) throw new Error(`${embed.link} is not an image.`);
      return prepareImage(new Blob([res.arrayBuffer], { type }), maxSide);
    }
    const file = this.resolveImage(embed.link, sourcePath);
    if (!file) throw new Error(`Could not find ${embed.link} in the vault.`);
    const data = await this.app.vault.readBinary(file);
    return prepareImage(new Blob([data], { type: MIME[file.extension.toLowerCase()] || 'image/png' }), maxSide);
  }

  /**
   * Send one image and prompt to the configured API; resolves to { text, truncated }.
   * opts: see VP.buildRequest and VP.ask.
   */
  async askModel(image, prompt, opts) {
    const s = this.settings;
    const wait = (ms) => new Promise((resolve) => { window.setTimeout(resolve, ms); });
    const ask = (model, once) => this.askOne(model, image, prompt, { ...opts, once });
    const main = String(s.model).trim();
    const backup = String(s.backupModel || '').trim();
    if (!backup || backup === main) return ask(main, false);
    // Once the backup had to step in, it goes first for a while: the next request would likely wait as well.
    const order = Date.now() < this.backupFirstUntil ? [backup, main] : [main, backup];
    const answer = await VP.firstAnswer(...order.map((model) => async () => ({ model, ...(await ask(model, true)) })),
      wait, (opts && opts.slow) || VP.SLOW.text);
    // A failed comparison says nothing about quick requests.
    if (answer.model !== order[0] && !(opts && opts.think)) this.backupFirstUntil = answer.model === backup ? Date.now() + 5 * 60000 : 0;
    return answer;
  }

  /** Ask one model, main or backup. */
  async askOne(model, image, prompt, opts) {
    const s = Object.assign({}, this.settings, { model });
    const send = (request, seconds) => new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => reject(Object.assign(new Error('timeout'), { timeout: true })), seconds * 1000);
      requestUrl({ url: request.url, method: 'POST', headers: request.headers, body: request.body, throw: false }).then((res) => {
        let json = null;
        try { json = res.json; } catch (e) { json = null; }
        resolve({ status: res.status, json, text: res.text });
      }).catch(reject).finally(() => window.clearTimeout(timer));
    });
    const wait = (ms) => new Promise((resolve) => { window.setTimeout(resolve, ms); });
    // A switch the model rejected once is not offered again.
    const target = [s.format, s.baseUrl, model, opts.think, !!opts.brief].join('\n');
    const answer = await VP.ask(send, wait, s, image, prompt, { ...opts, ...this.accepted.get(target) });
    this.accepted.set(target, { how: answer.how, brief: answer.brief });
    return answer;
  }

  /** Send a small test picture to the model and the backup model: [{ model, ok, text }]. */
  async testConnection() {
    const s = this.settings;
    const models = [...new Set([s.model, s.backupModel].map((m) => String(m || '').trim()).filter(Boolean))];
    if (!VP.trimSlash(s.baseUrl)) throw new Error('Enter the base URL first.');
    if (!models.length) throw new Error('Enter a model first.');
    const number = 1000 + Math.floor(Math.random() * 9000);
    const image = await testImage(number);
    return Promise.all(models.map(async (model) => {
      const started = Date.now();
      try {
        const answer = await this.askOne(model, image, 'Which number is in the image? Answer with its digits only.', { think: false, once: true, seconds: 60 });
        const text = VP.testVerdict(answer.text, number, ((Date.now() - started) / 1000).toFixed(1));
        return { model, ok: text.startsWith('works'), text };
      } catch (err) {
        return { model, ok: false, text: err.message || String(err) };
      }
    }));
  }

  /** The leftover placeholder on the cursor's line, or null. */
  leftoverAtCursor(editor) {
    const { line } = editor.getCursor();
    if (!editor.getLine(line).includes(PLACEHOLDER_PREFIX)) return null;
    return VP.leftovers(editor.getValue(), this.waiting).find((l) => editor.offsetToPos(l.to).line === line) || null;
  }

  /** Read again the image a leftover placeholder was waiting for: the one above it, or the clipboard's. */
  async retryLeftover(editor, ctx) {
    const left = this.leftoverAtCursor(editor);
    if (!left) return;
    if (left.embed < 0 && !(await readClipboardImage().catch(() => null))) {
      new Notice(T('This placeholder stood for an image from the clipboard. Copy the image again, then retry.'), 6000);
      return;
    }
    const now = this.leftoverAtCursor(editor);
    if (!now) return;
    editor.replaceRange('', editor.offsetToPos(now.from), editor.offsetToPos(now.to));
    editor.setCursor(editor.offsetToPos(now.embed < 0 ? now.from : now.embed));
    await this.runImage(editor, ctx, 'auto', now.embed >= 0);
  }

  /** Take the leftover placeholders out of every note. */
  async cleanLeftovers() {
    let count = 0;
    let notes = 0;
    let failed = 0;
    for (const file of this.app.vault.getMarkdownFiles()) {
      try {
        if (!(await this.app.vault.cachedRead(file)).includes(PLACEHOLDER_PREFIX)) continue;
        let here = 0;
        await this.app.vault.process(file, (value) => {
          here = VP.leftovers(value, this.waiting).length;
          return here ? VP.removeLeftovers(value, this.waiting) : value;
        });
        count += here;
        if (here) notes += 1;
      } catch (err) {
        failed += 1;
        console.error('[vision-paste]', err);
      }
    }
    new Notice(T(count ? `Removed ${count} leftover placeholder${count > 1 ? 's' : ''} from ${notes} note${notes > 1 ? 's' : ''}.` : 'No leftover placeholders found.')
      + (failed ? T(` ${failed} note(s) could not be read or changed.`) : ''), 5000);
  }

  /** Ask which kind of image this is. */
  async detectKind(image) {
    const kinds = this.detectableKinds();
    return VP.parseKind((await this.askModel(image, VP.detectPrompt(kinds), { think: false, slow: VP.SLOW.detect })).text, kinds);
  }

  /** Figure Suite source for an image, sent back once with what Figure Suite finds wrong in it. */
  async figureSource(api, image, progress) {
    const instruction = this.settings.figurePrompt || VP.FIGURE_PROMPT;
    const reference = api.syntaxReference('en');
    let think = !!this.settings.figureThinking;
    const ask = async (prompt) => VP.normalizeFigureSource((await this.askModel(image, prompt,
      { think, seconds: think ? VP.TIMEOUT.think : VP.TIMEOUT.figure, slow: think ? VP.SLOW.think : VP.SLOW.figure })).text);
    const started = Date.now();
    let source = '';
    try {
      source = await ask(VP.figurePrompt(instruction, reference));
    } catch (err) {
      if (!think) throw err;
    }
    if (!source && think) {
      // Some models think until they run out of time or tokens; ask once more without thinking.
      progress.setMessage(T('Redrawing the figure (without thinking)…'));
      think = false;
      source = await ask(VP.figurePrompt(instruction, reference));
    }
    if (!source) throw new Error('The model did not return figure source.');
    let problems = await api.check(source);
    const better = async (text) => {
      const next = VP.applyHints(text, await api.check(text));
      return { next, left: await api.check(next) };
    };
    if (problems.length) ({ next: source, left: problems } = await better(source));
    // Send the complaints back. Errors are always worth it, warnings only while the model is quick.
    for (let round = 0; round < (think ? 1 : VP.FIX_ROUNDS) && problems.length; round++) {
      if (!problems.some((e) => !e.warn) && Date.now() - started > 30000) break;
      progress.setMessage(T('Fixing the figure source…'));
      try {
        const retry = await ask(VP.figureRetryPrompt(instruction, reference, source, problems));
        const { next, left } = retry ? await better(retry) : {};
        if (left && VP.problemScore(left) < VP.problemScore(problems)) { source = next; problems = left; }
      } catch (err) {
        console.warn('[vision-paste] keeping the figure source as it is:', err);
        break;
      }
    }
    return { source, errors: problems.filter((e) => !e.warn), problems, thought: think };
  }

  /**
   * Compare the figure with the image once more, with thinking: the quick first answer gets about one edge
   * in fifteen wrong. Resolves to the corrected source ('' if the answer is of no use) or rejects.
   */
  async compareFigure(api, image, source, problems, seconds) {
    const opts = { think: true, seconds, slow: seconds };
    const until = Date.now() + seconds * 1000;
    const edges = VP.checkKind(source) === 'edges';
    // The limit covers everything, also a second attempt after a server error and the backup model.
    const ask = (images, prompt, more) => Promise.race([
      this.askModel(images, prompt, Object.assign({}, opts, more)),
      new Promise((_, reject) => window.setTimeout(() => reject(new Error('The comparison took too long.')), until - Date.now())),
    ]);
    const picture = async (s) => {
      const png = await api.render(s, { maxSize: 1100 });
      return png && { base64: arrayBufferToBase64(png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength)), mime: 'image/png' };
    };
    let answer;
    // Dense graphs take too long to think through in full.
    if (edges) answer = await ask(image, VP.figureCheckPrompt(source), { brief: VP.figureParts(source).edges > 18 });
    else {
      const drawing = await picture(source);
      if (!drawing) return '';
      answer = await ask([image, drawing], VP.figureDrawingPrompt(source, problems, api.syntaxReference('en')), { brief: true });
    }
    let checked = answer.truncated ? '' : VP.normalizeFigureSource(answer.text);
    if (!checked) return '';
    checked = VP.applyHints(checked, await api.check(checked));
    if (edges && !VP.sameGraphs(source, checked)) return '';
    if (VP.problemScore(await api.check(checked)) > VP.problemScore(problems)) return '';
    if (edges || !VP.bigChange(source, checked)) return checked;
    // A rebuilt figure is taken only if it is chosen over the first one in both orders.
    const [before, after] = await Promise.all([picture(source), picture(checked)]);
    if (!before || !after) return '';
    const picks = await Promise.all([[before, after], [after, before]].map((pair) => ask([image, ...pair], VP.FIGURE_CHOICE_PROMPT, { brief: true }).then((a) => VP.choice(a.text))));
    return picks[0] === 'B' && picks[1] === 'A' ? checked : '';
  }

  /**
   * The comparison takes from 10 seconds to two minutes, so it runs while the panel is open and can be used.
   * The panel takes the result over unless the user has changed the source by then.
   * `panel` is the handle from Figure Suite's api.open.
   */
  async compareInPanel(api, panel, image, source, problems) {
    if (!VP.checkKind(source)) return;
    panel.status(T('Comparing with the image… You can already edit or insert the figure.'));
    let checked = '';
    try {
      checked = await this.compareFigure(api, image, source, problems, VP.CHECK_SECONDS);
    } catch (err) {
      console.warn('[vision-paste] keeping the unchecked figure:', err);
    }
    if (!checked) panel.status(T('The comparison with the image brought no result. Please check the figure yourself.'));
    else if (checked === source) panel.status(T('Compared with the image: nothing to correct.'));
    else if (!panel.propose(checked, T('Corrections from comparing with the image:')) && panel.state() === 'saved') {
      const notice = new Notice(T('Comparing with the image found corrections to the figure you inserted. Click to see the corrected version.'), 15000);
      (notice.messageEl || notice.noticeEl).addEventListener('click', () => api.open(checked), { once: true });
    }
  }

  /** For Figure Suite before 1.5.0, whose open panel cannot be updated: check graphs first, for a shorter time. */
  async compareFirst(api, image, source, problems, progress) {
    if (VP.checkKind(source) !== 'edges' || VP.figureParts(source).edges > 18) return source;
    progress.setMessage(T('Comparing the edges with the image… Click to skip.'));
    const skip = new Promise((resolve) => {
      (progress.messageEl || progress.noticeEl).addEventListener('click', () => resolve(''), { once: true });
    });
    const check = this.compareFigure(api, image, source, problems, VP.CHECK_FIRST_SECONDS)
      .catch((err) => { console.warn('[vision-paste] keeping the unchecked figure:', err); return ''; });
    return (await Promise.race([check, skip])) || source;
  }

  /** Whether `editor` still shows `file` (a tab is reused for the next note, or closed). */
  stillOpen(editor, ctx, file) {
    if (!file) return true; // nothing else to fall back to
    if (ctx.file !== file) return false;
    if (!ctx.containerEl || ctx.containerEl.isConnected) return true;
    let open = false;
    this.app.workspace.iterateAllLeaves((leaf) => { if (leaf.view === ctx) open = true; });
    return open;
  }

  /**
   * Turn an image into note content.
   * mode: 'auto' (ask the model what it shows), 'markdown', 'pseudocode' or 'figure'.
   * In auto mode a picture from the clipboard is saved and embedded as it is, also when redrawing it fails.
   * fromEmbed: use the image embed at the cursor instead of the clipboard. The result goes
   * below it, or replaces it when "embedAction" is "replace".
   * Text results go where a placeholder was put, so the user can keep writing meanwhile;
   * figures open in Figure Suite's panel, whose Insert puts them at the same place.
   */
  async runImage(editor, ctx, mode, fromEmbed) {
    const s = this.settings;
    if (!VP.trimSlash(s.baseUrl) || !String(s.model).trim()) {
      new Notice(T('Vision Paste: set the API base URL and model in the plugin settings first.'));
      return;
    }
    let api = null;
    if (mode === 'figure') {
      api = this.figureSuiteOrNotice();
      if (!api) return;
    }

    const file = (ctx && ctx.file) || null;
    const sourcePath = file ? file.path : '';
    let image;
    let blob = null;
    let at = null;
    try {
      if (fromEmbed) {
        at = embedAtCursor(editor);
        if (!at) {
          new Notice(T('Put the cursor on an image in the note, such as ![[screenshot.png]].'));
          return;
        }
        image = await this.loadEmbedImage(at.embed, sourcePath);
      } else {
        blob = await readClipboardImage();
        if (!blob) {
          new Notice(T('There is no image on the clipboard.'));
          return;
        }
        image = await prepareImage(blob, Number(s.maxSide) || 0);
      }
    } catch (err) {
      new Notice(T(`Vision Paste: ${err.message || err}`), 8000);
      return;
    }

    // Loading the image took a moment: the note may have changed, or another one may be open by now.
    if (!this.stillOpen(editor, ctx, file)) {
      new Notice(T('Vision Paste: the note was closed before the image was ready.'));
      return;
    }
    if (at) {
      const has = (n) => n >= 0 && n < editor.lineCount() && editor.getLine(n).includes(at.text);
      for (let d = 0; !has(at.line) && d < editor.lineCount(); d++) {
        const near = [at.line - d, at.line + d].find(has);
        if (near != null) at.line = near;
      }
      if (!has(at.line)) {
        new Notice(T('Vision Paste: the image is no longer in the note.'));
        return;
      }
    }

    // Mark where the result goes: at the cursor, or on its own paragraph below the embed.
    const replaceEmbed = !!at && s.embedAction === 'replace';
    const tag = `${PLACEHOLDER_PREFIX} (${Date.now().toString(36)})`;
    this.waiting.add(tag);
    if (at) {
      const end = { line: at.line, ch: editor.getLine(at.line).length };
      editor.replaceRange(`\n\n${tag}`, end, end);
    } else {
      editor.replaceSelection(tag);
    }
    // Put text in place of the placeholder, or remove it (null). The user may have edited the note
    // meanwhile, or gone on to another one: then the file is changed instead. Null when it is gone.
    const settle = async (text) => {
      const edit = (value) => VP.placeholderEdit(value, tag, { at, replaceEmbed }, text);
      if (this.stillOpen(editor, ctx, file)) {
        const e = edit(editor.getValue());
        if (e) editor.replaceRange(e.insert, editor.offsetToPos(e.from), editor.offsetToPos(e.to));
        return e;
      }
      let e = null;
      try {
        await this.app.vault.process(file, (value) => {
          e = edit(value);
          return e ? value.slice(0, e.from) + e.insert + value.slice(e.to) : value;
        });
      } catch (err) {
        console.error('[vision-paste]', err); // the note was deleted
        return null;
      }
      return e && { ...e, elsewhere: true };
    };
    const inNote = (e) => (e.elsewhere ? T(` (in ${file.basename})`) : '');

    // Keep a pasted picture as an image: saved like a normal paste, embedded at the placeholder.
    const putPicture = async () => {
      const link = await this.saveImage(blob, sourcePath);
      if (await settle(link)) return;
      await writeClipboardText(link);
      new Notice(T('The placeholder was removed, so the link to the saved image was copied to the clipboard.'));
    };

    const started = Date.now();
    const secs = () => ((Date.now() - started) / 1000).toFixed(1);
    let progress = null;
    try {
      let kind = mode;
      if (mode === 'auto') {
        kind = await this.detectKind(image);
        if (kind === 'figure') api = this.figureSuite();
      }

      if (kind === 'picture') {
        if (at) {
          await settle(null);
          new Notice(T('This is a drawing or photo that text cannot replace; the image stays as it is.'), 5000);
        } else {
          await putPicture();
          new Notice(T('Kept as a picture: nothing in it to turn into text.'), 4000);
        }
        return;
      }

      if (kind === 'figure') {
        progress = new Notice(T(mode === 'auto' ? 'This looks like a figure; redrawing it…' : 'Redrawing the figure…'), 0);
        let result;
        try {
          result = await this.figureSource(api, image, progress);
        } catch (err) {
          // The user did not ask for a figure here, so a pasted image must not get lost over it.
          if (mode !== 'auto' || !blob) throw err;
          progress.hide();
          await putPicture();
          new Notice(T(`Redrawing it as a figure failed, so the image was pasted as it is. ${err.message || err}`), 8000);
          return;
        }
        const { errors, problems, thought } = result;
        let { source } = result;
        const compare = s.figureCheck && !thought;
        // Figure Suite 1.5.0 can take a correction while its panel is open; before that it has to come first.
        if (compare && !api.render && !(errors.length && mode === 'auto' && blob)) {
          source = await this.compareFirst(api, image, source, problems, progress);
        }
        progress.hide();
        if (errors.length && mode === 'auto' && blob) {
          // What Figure Suite cannot draw is better off as the picture it was.
          await putPicture();
          new Notice(T('Figure Suite cannot draw this one properly, so the image was pasted as it is. "Paste clipboard image as figure" still opens the attempt.'), 8000);
          return;
        }
        // Hand the spot over to Figure Suite: its Insert replaces the selection.
        const loc = await settle(null);
        if (loc && loc.elsewhere) {
          new Notice(T(`You moved on from ${file.basename}: Insert puts the figure into the note that is open now.`), 8000);
        } else if (loc) {
          if (replaceEmbed && loc.embed >= 0) {
            editor.setSelection(editor.offsetToPos(loc.embed), editor.offsetToPos(loc.embed + at.text.length));
          } else {
            // At the end of the embed's line (where the placeholder was appended), or where it was pasted.
            editor.setCursor(editor.offsetToPos(loc.start));
          }
        }
        const panel = await api.open(source);
        if (compare && api.render && panel) this.compareInPanel(api, panel, image, source, problems);
        new Notice(T(errors.length
          ? `Figure source ready in ${secs()} s; Figure Suite reports ${errors.length} problem(s) to fix in the panel.`
          : `Figure source ready in ${secs()} s. Compare the preview with the image, then press Insert.`), 6000);
        return;
      }

      const pseudo = kind === 'pseudocode';
      const answer = await this.askModel(image, pseudo ? (s.pseudoPrompt || VP.PSEUDOCODE_PROMPT) : s.prompt, { think: false });
      const markdown = pseudo ? VP.normalizePseudocode(answer.text) : VP.normalizeMarkdown(answer.text);
      if (!markdown) throw new Error(pseudo ? 'The model did not return pseudocode.' : 'The model returned no text.');
      if (answer.truncated) new Notice(T('The answer stopped at the model\'s length limit, so the end is missing. Try a smaller part of the image.'), 10000);
      const took = secs();
      let result = markdown;
      if (s.reviewResult) {
        const review = new ReviewModal(this.app, {
          image, text: markdown, title: T(pseudo ? 'Check the pseudocode' : 'Check the transcription'), sourcePath, canKeepImage: !!blob,
        });
        review.open();
        const choice = await review.result;
        if (choice.image) {
          await putPicture();
          return;
        }
        if (choice.text == null) {
          await settle(null);
          const notice = new Notice(T('Nothing was inserted. Click to copy the result instead.'), 8000);
          (notice.messageEl || notice.noticeEl).addEventListener('click', () => writeClipboardText(choice.dropped), { once: true });
          return;
        }
        result = choice.text;
      }
      const placed = await settle(result);
      if (!placed) {
        await writeClipboardText(result);
        new Notice(T('The placeholder was removed, so the result was copied to the clipboard.'));
        return;
      }
      const what = T(mode === 'auto' ? (pseudo ? 'Read as pseudocode' : 'Read as text') : (pseudo ? 'Pseudocode inserted' : 'Image transcribed'));
      if (pseudo && !this.pluginEnabled('pseudocode-suite')) {
        new Notice(T(`${what} in ${took} s${inNote(placed)}. Install and enable the Pseudocode Suite plugin to see it typeset; without it the block shows as plain code.`), 8000);
      } else {
        new Notice(T(`${what} in ${took} s${inNote(placed)}.`), mode === 'auto' ? 3000 : 2000);
      }
    } catch (err) {
      if (progress) progress.hide();
      await settle(null);
      new Notice(T(`Vision Paste: ${err.message || err}`), 8000);
      console.error('[vision-paste]', err);
    } finally {
      this.waiting.delete(tag);
    }
  }
}

class VisionPasteSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    const s = this.plugin.settings;
    const save = () => this.plugin.saveSettings();

    containerEl.createEl('p', {
      text: T('Copy a screenshot, then run one of the "Paste clipboard image …" commands (bind hotkeys in Settings → Hotkeys) '
        + 'or use the editor\'s right-click menu; for an image already in a note, put the cursor on it and run "Transcribe image at cursor …". '
        + 'The image is sent to the vision model set up below. '
        + 'Pseudocode needs the Pseudocode Suite plugin and figures need the Figure Suite plugin; "detect type" only picks them when they are enabled. '
        + 'It pastes photos and drawings it cannot turn into text as ordinary images.'),
      cls: 'setting-item-description',
    });

    new Setting(containerEl).setName(T('Pasting from AI chats')).setHeading();

    new Setting(containerEl)
      .setName(T('Keep formulas when pasting from web pages'))
      .setDesc(T('Select an answer in ChatGPT, DeepSeek, Claude, Gemini, Qwen, Doubao, Zhihu and the like, copy it and paste it as usual: '
        + 'formulas arrive as $…$ and $$…$$ LaTeX instead of garbled text. Works offline; pages that keep no formula source (such as Kimi) cannot be recovered.'))
      .addToggle((t) => t.setValue(s.pasteMath).onChange(async (v) => { s.pasteMath = v; await save(); }));

    new Setting(containerEl)
      .setName(T('Fix AI Markdown on every paste'))
      .setDesc(T('Also fix text copied with a chat\'s copy button when pasting as usual: \\( \\) and \\[ \\] math, citation markers, '
        + 'bold ending in punctuation. Off: use "Paste text from an AI chat" or "Fix AI chat formatting" instead.'))
      .addToggle((t) => t.setValue(s.fixOnPaste).onChange(async (v) => { s.fixOnPaste = v; await save(); }));

    new Setting(containerEl).setName(T('Vision model')).setHeading();

    const preset = VP.presetFor(s);
    new Setting(containerEl)
      .setName(T('Preset'))
      .setDesc(T('Fills in the API format and base URL for a common provider.'))
      .addDropdown((d) => {
        d.addOption('', T('Custom'));
        for (const p of VP.PRESETS) d.addOption(p.id, p.name);
        d.setValue(preset ? preset.id : '');
        d.onChange(async (id) => {
          const p = VP.PRESETS.find((x) => x.id === id);
          if (!p) return;
          s.format = p.format;
          s.baseUrl = p.baseUrl;
          await save();
          this.display();
        });
      });

    new Setting(containerEl)
      .setName(T('API format'))
      .setDesc(T('Most providers and local servers (Ollama, LM Studio, gateways) speak the OpenAI format.'))
      .addDropdown((d) => {
        for (const [id, name] of Object.entries(VP.FORMATS)) d.addOption(id, T(name));
        d.setValue(s.format);
        d.onChange(async (v) => { s.format = v; await save(); this.display(); });
      });

    const urlHint = {
      openai: 'e.g. https://api.openai.com/v1 — requests go to {base}/chat/completions',
      anthropic: 'e.g. https://api.anthropic.com/v1 — requests go to {base}/messages',
      gemini: 'e.g. https://generativelanguage.googleapis.com/v1beta — requests go to {base}/models/{model}:generateContent',
    }[s.format];
    new Setting(containerEl)
      .setName(T('Base URL'))
      .setDesc(T(urlHint))
      .addText((t) => t.setPlaceholder('https://…').setValue(s.baseUrl).onChange(async (v) => { s.baseUrl = v; await save(); }));

    new Setting(containerEl)
      .setName(T('API key'))
      .setDesc(T('Stored in this plugin\'s data.json in your vault. Leave empty for local servers that need none.'))
      .addText((t) => {
        t.inputEl.type = 'password';
        t.setValue(s.apiKey).onChange(async (v) => { s.apiKey = v; await save(); });
      });

    new Setting(containerEl)
      .setName(T('Model'))
      .setDesc(T('A model that accepts images, as the provider names it.'))
      .addText((t) => t.setValue(s.model).onChange(async (v) => { s.model = v; await save(); }));

    new Setting(containerEl)
      .setName(T('Backup model'))
      .setDesc(T('Optional, at the same base URL. Asked as well when the model above fails or is slow to answer (6 seconds for detecting the type, '
        + '12 for text, 20 for figures); whichever answers first is used. Slow answers are then paid for twice.'))
      .addText((t) => t.setValue(s.backupModel).onChange(async (v) => { s.backupModel = v; await save(); }));

    const test = new Setting(containerEl)
      .setName(T('Test connection'))
      .setDesc(T('Sends a small picture of a number to the model (and the backup model) and checks that it is read. Costs one short request each.'))
      .addButton((b) => b.setButtonText(T('Test')).onClick(async () => {
        b.setDisabled(true).setButtonText(T('Testing…'));
        results.empty();
        const line = (text, ok) => results.createDiv({ text, cls: ok ? 'vision-paste-ok' : 'vision-paste-failed' });
        try {
          for (const r of await this.plugin.testConnection()) line(`${r.model}: ${T(r.text)}`, r.ok);
        } catch (err) {
          line(T(err.message || String(err)), false);
        }
        b.setDisabled(false).setButtonText(T('Test'));
      }));
    const results = test.infoEl.createDiv({ cls: 'vision-paste-test', attr: { 'aria-live': 'polite' } });

    new Setting(containerEl)
      .setName(T('Maximum image size'))
      .setDesc(T('Longer side in pixels. Larger screenshots are scaled down before sending; 0 keeps their size. '
        + 'Files above 1.5 MB are sent as JPEG when that is clearly smaller. Images saved in the vault are never changed.'))
      .addText((t) => t.setValue(String(s.maxSide)).onChange(async (v) => {
        const n = parseInt(v, 10);
        s.maxSide = Number.isFinite(n) && n >= 0 ? n : VP.DEFAULT_SETTINGS.maxSide;
        await save();
      }));

    new Setting(containerEl)
      .setName(T('Prompt'))
      .setDesc(T('What the model is asked to do with the image. A drawing next to the text is left out and marked [figure].'))
      .addExtraButton((b) => b.setIcon('reset').setTooltip(T('Restore the default prompt')).onClick(async () => {
        s.prompt = VP.DEFAULT_PROMPT;
        await save();
        this.display();
      }));
    const area = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    area.rows = 9;
    area.value = s.prompt;
    area.addEventListener('change', async () => { s.prompt = area.value; await save(); });

    new Setting(containerEl)
      .setName(T('Images already in a note'))
      .setDesc(T('What "Transcribe image at cursor" does with the image: keep it and put the result below, or replace it with the result. '
        + 'For figures, "replace" means Figure Suite\'s Insert replaces the image.'))
      .addDropdown((d) => d
        .addOption('below', T('Keep the image, result below'))
        .addOption('replace', T('Replace the image'))
        .setValue(s.embedAction)
        .onChange(async (v) => { s.embedAction = v; await save(); }));

    new Setting(containerEl)
      .setName(T('Check the result before inserting'))
      .setDesc(T('Show the image and the result side by side first, where the result can be corrected. Useful for screenshots with many formulas. '
        + 'Figures always open in Figure Suite\'s panel first.'))
      .addToggle((t) => t.setValue(s.reviewResult).onChange(async (v) => { s.reviewResult = v; await save(); }));

    const requirement = (id, name, minVersion) => {
      const plugins = this.app.plugins;
      const loaded = plugins && typeof plugins.getPlugin === 'function' ? plugins.getPlugin(id) : null;
      if (!this.plugin.pluginEnabled(id)) return T(`${name} is not enabled: install it from Settings → Community plugins, then turn it on.`);
      if (minVersion && !(loaded && loaded.api && loaded.api.version >= 1)) {
        const current = loaded && loaded.manifest ? ` ${loaded.manifest.version}` : '';
        return T(`${name}${current} is enabled, but version ${minVersion} or later is needed: update it in Settings → Community plugins.`);
      }
      return T(`${name} is enabled.`);
    };

    new Setting(containerEl)
      .setName(T('Pseudocode (needs Pseudocode Suite)'))
      .setDesc(T(`"Paste clipboard image as pseudocode" inserts a pseudo code block in the format of the Pseudocode Suite plugin, `
        + `which renders it in textbook style; without that plugin the block shows as plain code. ${requirement('pseudocode-suite', 'Pseudocode Suite')}`))
      .setHeading();

    new Setting(containerEl)
      .setName(T('Pseudocode prompt'))
      .setDesc(T('What the model is asked to do for pseudocode.'))
      .addExtraButton((b) => b.setIcon('reset').setTooltip(T('Restore the default prompt')).onClick(async () => {
        s.pseudoPrompt = VP.PSEUDOCODE_PROMPT;
        await save();
        this.display();
      }));
    const pseudoArea = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    pseudoArea.rows = 12;
    pseudoArea.value = s.pseudoPrompt;
    pseudoArea.addEventListener('change', async () => { s.pseudoPrompt = pseudoArea.value; await save(); });

    new Setting(containerEl)
      .setName(T('Figures (needs Figure Suite 1.2.0 or later)'))
      .setDesc(T(`"Paste clipboard image as figure" redraws a screenshot of an array, tree, graph, table, automaton, plot… as Figure Suite source `
        + `and opens it in Figure Suite's panel; check the preview and press Insert. It does nothing without that plugin. `
        + `${requirement('figure-suite', 'Figure Suite', '1.2.0')}`))
      .setHeading();

    new Setting(containerEl)
      .setName(T('Figure prompt'))
      .setDesc(T('What the model is asked to do for figures. Figure Suite\'s syntax reference is added after it automatically.'))
      .addExtraButton((b) => b.setIcon('reset').setTooltip(T('Restore the default prompt')).onClick(async () => {
        s.figurePrompt = VP.FIGURE_PROMPT;
        await save();
        this.display();
      }));
    const figureArea = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    figureArea.rows = 9;
    figureArea.value = s.figurePrompt;
    figureArea.addEventListener('change', async () => { s.figurePrompt = figureArea.value; await save(); });

    new Setting(containerEl)
      .setName(T('Let the model think first'))
      .setDesc(T('Can help with dense graphs, but takes much longer, and some models think until they run out of time. '
        + 'If that happens, the figure is asked for once more without thinking. Sent as Anthropic "thinking" or Gemini "thinkingConfig"; OpenAI-compatible APIs decide this through the model you choose.'))
      .addToggle((t) => t.setValue(s.figureThinking).onChange(async (v) => { s.figureThinking = v; await save(); }));

    new Setting(containerEl)
      .setName(T('Compare figures with the image'))
      .setDesc(T('After the figure opens in the panel, the drawing is compared with the image once more, with thinking, and corrected in place. '
        + 'This goes on in the background for 10 seconds to 2½ minutes; you can edit or insert the figure meanwhile. It costs a second, longer request. Needs Figure Suite 1.5.0 or later.'))
      .addToggle((t) => t.setValue(s.figureCheck).onChange(async (v) => { s.figureCheck = v; await save(); }));
  }
}

module.exports = VisionPastePlugin;
