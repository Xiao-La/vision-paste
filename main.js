/*
 * Vision Paste — generated bundle. Edit files in src/ and run build.py.
 */

const {
  Plugin,
  PluginSettingTab,
  Setting,
  Notice,
  requestUrl,
  arrayBufferToBase64,
} = require('obsidian');

// Vision Paste core: API presets, request building, response parsing and
// Markdown cleanup. No Obsidian dependency; tests/ loads this file directly.

const VP = {};

VP.DEFAULT_PROMPT = [
  'Transcribe the image into Markdown exactly as it appears.',
  'Rules:',
  '1. Inline math uses $...$. Display math uses $$...$$ with each $$ on a line of its own. Never use \\( \\) or \\[ \\].',
  '2. Keep the original language, paragraphs, line breaks, numbering and punctuation. Do not translate, summarize or add anything.',
  '3. Use aligned, cases, pmatrix and similar environments for multi-line math.',
  '4. Turn tables into Markdown tables.',
  '5. Output only the transcription: no explanations and no code fences.',
].join('\n');

VP.PSEUDOCODE_PROMPT = [
  'Transcribe the algorithm in the image as LaTeX algorithmicx (algpseudocode) code, in this shape:',
  '\\begin{algorithm}',
  '\\caption{Title}',
  '\\begin{algorithmic}',
  '  \\Procedure{Insertion-Sort}{$A, n$}',
  '    \\For{$j = 2$ \\To $n$}',
  '      \\State $\\mathit{key} = A[j]$ \\Comment{a trailing comment}',
  '      \\While{$i > 0$ and $A[i] > \\mathit{key}$}',
  '        \\State $i = i - 1$',
  '      \\EndWhile',
  '    \\EndFor',
  '  \\EndProcedure',
  '\\end{algorithmic}',
  '\\end{algorithm}',
  'Rules:',
  '1. Use only these commands: \\Procedure, \\Function, \\If, \\ElsIf, \\Else, \\For (with \\To or \\DownTo), \\ForAll{$v \\in S$} for for-each loops (the word each is added for you), \\While, \\Repeat ... \\Until{}, \\Loop, each closed by its \\End command; \\State, \\Return, \\Require, \\Ensure, \\Comment{}, \\Call{Name}{$args$}. A comment on a line of its own is \\State \\Comment{...}.',
  '2. Drop the line numbers. Indent two spaces per nesting level, following the indentation (or begin/end, braces) in the image.',
  '3. Math goes in $...$. Multi-letter variable names are \\mathit{name}. Use \\le, \\ge, \\ne, \\gets (only if the image shows ←), \\infty, \\lfloor \\rfloor. Write and, or, not as plain words between math runs.',
  '4. Procedure names in Title-Case with hyphens (INSERTION-SORT becomes Insertion-Sort). Calls go outside math: \\State $x =$ \\Call{Extract-Min}{$Q$}. Constants NIL, TRUE, FALSE are \\textsc{nil}, \\textsc{true}, \\textsc{false}.',
  '5. Keep the original language of names, comments and plain-text statements. Omit \\caption if the image shows no title. Several algorithms in one image become several algorithm environments.',
  '6. If the image shows real code (Python, C, Java…), turn it into this pseudocode in the same way.',
  '7. Output only the LaTeX: no explanations and no code fences.',
].join('\n');

/** API formats, keyed by settings.format. */
VP.FORMATS = {
  openai: 'OpenAI compatible (chat completions)',
  anthropic: 'Anthropic (messages)',
  gemini: 'Google Gemini (generateContent)',
};

/** Quick-fill presets for the settings tab. They set the format and base URL; the model is up to the user. */
VP.PRESETS = [
  { id: 'openai', name: 'OpenAI', format: 'openai', baseUrl: 'https://api.openai.com/v1' },
  { id: 'anthropic', name: 'Anthropic', format: 'anthropic', baseUrl: 'https://api.anthropic.com/v1' },
  { id: 'gemini', name: 'Google Gemini', format: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta' },
  { id: 'openrouter', name: 'OpenRouter', format: 'openai', baseUrl: 'https://openrouter.ai/api/v1' },
  { id: 'deepseek', name: 'DeepSeek', format: 'openai', baseUrl: 'https://api.deepseek.com/v1' },
  { id: 'dashscope', name: 'Alibaba Cloud Model Studio (Qwen)', format: 'openai', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  { id: 'zhipu', name: 'Zhipu (GLM)', format: 'openai', baseUrl: 'https://open.bigmodel.cn/api/paas/v4' },
  { id: 'moonshot', name: 'Moonshot (Kimi)', format: 'openai', baseUrl: 'https://api.moonshot.cn/v1' },
  { id: 'ollama', name: 'Ollama (local)', format: 'openai', baseUrl: 'http://localhost:11434/v1' },
  { id: 'lmstudio', name: 'LM Studio (local)', format: 'openai', baseUrl: 'http://localhost:1234/v1' },
];

VP.DEFAULT_SETTINGS = {
  format: 'openai',
  baseUrl: '',
  apiKey: '',
  model: '',
  prompt: VP.DEFAULT_PROMPT,
  pseudoPrompt: VP.PSEUDOCODE_PROMPT,
  maxSide: 2000,
};

VP.trimSlash = function trimSlash(url) {
  return String(url || '').trim().replace(/\/+$/, '');
};

VP.presetFor = function presetFor(settings) {
  const base = VP.trimSlash(settings.baseUrl);
  return VP.PRESETS.find((p) => p.format === settings.format && p.baseUrl === base) || null;
};

/**
 * Build the HTTP request for one image.
 * image: { base64, mime } (mime like 'image/png'). prompt: the instruction; defaults to settings.prompt.
 * Returns { url, headers, body } with body already a JSON string.
 */
VP.buildRequest = function buildRequest(settings, image, prompt) {
  const base = VP.trimSlash(settings.baseUrl);
  const key = String(settings.apiKey || '').trim();
  const model = String(settings.model || '').trim();
  prompt = prompt || settings.prompt || VP.DEFAULT_PROMPT;
  const headers = { 'Content-Type': 'application/json' };

  if (settings.format === 'anthropic') {
    if (key) headers['x-api-key'] = key;
    headers['anthropic-version'] = '2023-06-01';
    return {
      url: `${base}/messages`,
      headers,
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: image.mime, data: image.base64 } },
            { type: 'text', text: prompt },
          ],
        }],
      }),
    };
  }

  if (settings.format === 'gemini') {
    if (key) headers['x-goog-api-key'] = key;
    return {
      url: `${base}/models/${encodeURI(model)}:generateContent`,
      headers,
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            { text: prompt },
            { inline_data: { mime_type: image.mime, data: image.base64 } },
          ],
        }],
      }),
    };
  }

  // OpenAI compatible. No temperature or max_tokens: some reasoning models reject them.
  if (key) headers.Authorization = `Bearer ${key}`;
  return {
    url: `${base}/chat/completions`,
    headers,
    body: JSON.stringify({
      model,
      stream: false,
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:${image.mime};base64,${image.base64}` } },
        ],
      }],
    }),
  };
};

/** Pull the generated text out of a response body. */
VP.parseResponse = function parseResponse(format, json) {
  if (!json || typeof json !== 'object') return '';
  if (format === 'anthropic') {
    return (json.content || []).filter((p) => p && p.type === 'text').map((p) => p.text).join('');
  }
  if (format === 'gemini') {
    const parts = (((json.candidates || [])[0] || {}).content || {}).parts || [];
    return parts.filter((p) => p && typeof p.text === 'string' && !p.thought).map((p) => p.text).join('');
  }
  const content = (((json.choices || [])[0] || {}).message || {}).content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.filter((p) => p && p.type === 'text').map((p) => p.text).join('');
  return '';
};

/** A short, human-readable reason for a failed HTTP response. */
VP.describeError = function describeError(status, json, text) {
  let detail = '';
  const err = json && (json.error || (Array.isArray(json) && json[0] && json[0].error));
  if (err) detail = typeof err === 'string' ? err : (err.message || JSON.stringify(err));
  else if (json && json.message) detail = json.message;
  else if (text) detail = String(text);
  detail = detail.replace(/\s+/g, ' ').trim().slice(0, 200);

  const reason = {
    400: 'Bad request (does this model accept images?)',
    401: 'The API key was rejected',
    403: 'Access denied (check the API key and billing)',
    404: 'Not found (check the base URL and model name)',
    429: 'Rate limited or out of quota',
  }[status] || (status >= 500 ? 'The server had an error' : `HTTP ${status}`);
  return detail ? `${reason}: ${detail}` : reason;
};

/**
 * Pair single $ signs left to right within one line (skipping $$ and \$) and
 * trim the inside of pairs that start with whitespace: Obsidian does not render
 * "$ x $". Pairs that start with a non-space are left alone, so prices like
 * "$5 and $6" survive.
 */
VP.fixInlineMathSpaces = function fixInlineMathSpaces(line) {
  const idx = [];
  for (let i = 0; i < line.length; i++) {
    if (line[i] !== '$' || line[i - 1] === '\\') continue;
    if (line[i + 1] === '$') { i++; continue; }
    idx.push(i);
  }
  let out = '';
  let last = 0;
  for (let k = 0; k + 1 < idx.length; k += 2) {
    const a = idx[k];
    const b = idx[k + 1];
    const inner = line.slice(a + 1, b);
    if (/^\s/.test(inner) && inner.trim()) {
      out += `${line.slice(last, a)}$${inner.trim()}$`;
      last = b + 1;
    }
  }
  return out + line.slice(last);
};

/**
 * Multi-line results are blocks: put them on lines of their own, so a closing $$
 * does not run into the text that followed the cursor. One-line results stay inline.
 */
VP.fitIntoLine = function fitIntoLine(text, before, after) {
  if (!text.includes('\n')) return text;
  let out = text;
  if (before && !before.endsWith('\n')) out = `\n${out}`;
  if (after && !after.startsWith('\n')) out = `${out}\n`;
  return out;
};

/** Clean model output into Markdown that Obsidian renders. */
VP.normalizeMarkdown = function normalizeMarkdown(text) {
  let s = String(text || '').replace(/\r\n/g, '\n');
  s = s.replace(/<think>[\s\S]*?<\/think>/gi, '');
  const fence = s.trim().match(/^```[a-zA-Z]*\n([\s\S]*?)\n```$/);
  if (fence) s = fence[1];
  s = s.replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => `\n$$\n${inner.trim()}\n$$\n`);
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => `$${inner.trim()}$`);
  s = s.replace(/^[ \t]*\$\$([^\n$]+)\$\$[ \t]*$/gm, (_, inner) => `$$\n${inner.trim()}\n$$`);
  s = s.split('\n').map(VP.fixInlineMathSpaces).join('\n');
  s = s.replace(/\n{3,}/g, '\n\n');
  return s.trim();
};

/* ------------------------------------------------------------------ */
/* Pseudocode                                                          */
/* ------------------------------------------------------------------ */

// algorithmicx commands that open, continue (at the opener's level) and close a block.
const PSEUDO_OPEN = /^\\(?:Procedure|Function|If|For|ForAll|ForEach|ParFor|While|Repeat|Loop|Switch|Case|Default)\b/;
const PSEUDO_MIDDLE = /^\\(?:ElsIf|Elif|Else)\b/;
const PSEUDO_CLOSE = /^\\(?:End(?:Procedure|Function|If|For|While|Loop|Switch|Case)|Until)\b/;

/**
 * Re-indent the body of one algorithmic environment: two spaces per level, as
 * Pseudocode Suite writes it. \Default and \Case close an open case first.
 */
VP.indentAlgorithmic = function indentAlgorithmic(lines) {
  const stack = [];
  return lines.map((raw) => {
    const line = raw.trim();
    if (!line) return '';
    if (/^\\(?:Case|Default)\b/.test(line) && stack[stack.length - 1] === 'Case') stack.pop();
    if (PSEUDO_CLOSE.test(line)) {
      if (/^\\EndSwitch\b/.test(line) && stack[stack.length - 1] === 'Case') stack.pop();
      if (stack.length) stack.pop();
      return '  '.repeat(stack.length + 1) + line;
    }
    if (PSEUDO_MIDDLE.test(line)) return '  '.repeat(Math.max(stack.length, 1)) + line;
    const out = '  '.repeat(stack.length + 1) + line;
    const open = line.match(PSEUDO_OPEN);
    if (open) stack.push(/^\\(?:Case|Default)\b/.test(line) ? 'Case' : 'Block');
    return out;
  });
};

/** One ```pseudo block from the LaTeX of one algorithm (with or without its environments). */
VP.pseudoBlock = function pseudoBlock(latex) {
  const lines = latex.split('\n');
  let caption = '';
  let numbering = '';
  const body = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (/^\\(?:begin|end)\{algorithm\}/.test(line)) continue;
    const opts = line.match(/^\\begin\{algorithmic\}(\[\d+\])?/);
    if (opts) { numbering = opts[1] || ''; continue; }
    if (/^\\end\{algorithmic\}/.test(line)) continue;
    const cap = line.match(/^\\caption\{(.*)\}\s*$/);
    if (cap && !body.length) { caption = cap[1].trim(); continue; }
    body.push(raw);
  }
  while (body.length && !body[0].trim()) body.shift();
  while (body.length && !body[body.length - 1].trim()) body.pop();
  const out = ['```pseudo', '\\begin{algorithm}'];
  if (caption) out.push(`\\caption{${caption}}`);
  out.push(`\\begin{algorithmic}${numbering}`, ...VP.indentAlgorithmic(body).filter((l) => l), '\\end{algorithmic}', '\\end{algorithm}', '```');
  return out.join('\n');
};

/**
 * Clean a model's pseudocode answer into ```pseudo blocks for Pseudocode Suite:
 * drop reasoning, fences and prose around the LaTeX, turn \( \) into $, split
 * several algorithms into several blocks and re-indent them.
 */
VP.normalizePseudocode = function normalizePseudocode(text) {
  let s = String(text || '').replace(/\r\n/g, '\n');
  s = s.replace(/<think>[\s\S]*?<\/think>/gi, '');
  // Keep only the inside of code fences when there are any (models add prose around them).
  const fences = [...s.matchAll(/```[^\n`]*\n([\s\S]*?)\n?```/g)].map((m) => m[1]);
  if (fences.length) s = fences.join('\n');
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => `$${inner.trim()}$`);
  // Pseudocode Suite writes "for each" itself.
  s = s.replace(/\\(ForAll|ForEach)\{\s*(?:each|all)\s+/g, '\\$1{');

  const algorithms = [...s.matchAll(/\\begin\{algorithm\}[\s\S]*?\\end\{algorithm\}/g)].map((m) => m[0]);
  if (!algorithms.length) {
    const body = s.match(/\\begin\{algorithmic\}[\s\S]*?\\end\{algorithmic\}/g);
    if (body) algorithms.push(...body);
    else if (/^\s*\\[A-Z]/m.test(s)) {
      // Bare commands: keep the lines from the first command on.
      const lines = s.split('\n');
      const first = lines.findIndex((l) => /^\s*\\[A-Za-z]/.test(l));
      algorithms.push(lines.slice(first).join('\n'));
    }
  }
  return algorithms.map(VP.pseudoBlock).filter((b) => /\\(?:State|Procedure|Function|If|For|While|Repeat|Loop|Return|Require|Ensure)\b/.test(b)).join('\n\n');
};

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

/** Read the first image on the clipboard, downscaled so its longer side is at most maxSide. */
async function readClipboardImage(maxSide) {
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
  if (!blob) return null;

  let mime = blob.type || 'image/png';
  if (maxSide > 0) {
    const bitmap = await createImageBitmap(blob);
    const longest = Math.max(bitmap.width, bitmap.height);
    if (longest > maxSide) {
      const scale = maxSide / longest;
      const canvas = activeDocument.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      mime = 'image/png';
    }
    bitmap.close();
  }
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(mime)) mime = 'image/png';
  return { base64: arrayBufferToBase64(await blob.arrayBuffer()), mime };
}

class VisionPastePlugin extends Plugin {
  async onload() {
    await this.loadSettings();

    this.addCommand({
      id: 'paste-image-as-markdown',
      name: 'Paste clipboard image as Markdown',
      editorCallback: (editor) => this.pasteImage(editor, 'markdown'),
    });

    this.addCommand({
      id: 'paste-image-as-pseudocode',
      name: 'Paste clipboard image as pseudocode',
      editorCallback: (editor) => this.pasteImage(editor, 'pseudocode'),
    });

    this.registerEvent(this.app.workspace.on('editor-menu', (menu, editor) => {
      menu.addItem((item) => item
        .setTitle('Paste image as Markdown')
        .setIcon('scan-text')
        .setSection('clipboard')
        .onClick(() => this.pasteImage(editor, 'markdown')));
      menu.addItem((item) => item
        .setTitle('Paste image as pseudocode')
        .setIcon('square-code')
        .setSection('clipboard')
        .onClick(() => this.pasteImage(editor, 'pseudocode')));
    }));

    this.addSettingTab(new VisionPasteSettingTab(this.app, this));
  }

  async loadSettings() {
    this.settings = Object.assign({}, VP.DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  /** mode: 'markdown' (text and math) or 'pseudocode' (a ```pseudo block for Pseudocode Suite). */
  async pasteImage(editor, mode) {
    const pseudo = mode === 'pseudocode';
    const s = this.settings;
    if (!VP.trimSlash(s.baseUrl) || !String(s.model).trim()) {
      new Notice('Vision Paste: set the API base URL and model in the plugin settings first.');
      return;
    }

    let image;
    try {
      image = await readClipboardImage(Number(s.maxSide) || 0);
    } catch (err) {
      new Notice(`Vision Paste: ${err.message || err}`, 8000);
      return;
    }
    if (!image) {
      new Notice('There is no image on the clipboard.');
      return;
    }

    // Insert a placeholder and replace it when the answer arrives, so the user can keep writing.
    const tag = `${PLACEHOLDER_PREFIX} (${Date.now().toString(36)})`;
    editor.replaceSelection(tag);
    const replaceTag = (text) => {
      const value = editor.getValue();
      const offset = value.indexOf(tag);
      if (offset < 0) return false;
      const end = offset + tag.length;
      const fitted = VP.fitIntoLine(text, value.slice(0, offset), value.slice(end));
      editor.replaceRange(fitted, editor.offsetToPos(offset), editor.offsetToPos(end));
      return true;
    };

    const started = Date.now();
    const request = VP.buildRequest(s, image, pseudo ? (s.pseudoPrompt || VP.PSEUDOCODE_PROMPT) : s.prompt);
    try {
      let res;
      try {
        res = await requestUrl({ url: request.url, method: 'POST', headers: request.headers, body: request.body, throw: false });
      } catch (err) {
        throw new Error(`Could not reach ${request.url}. Is the server running and the base URL right?`);
      }
      let json = null;
      try { json = res.json; } catch (e) { json = null; }
      if (res.status < 200 || res.status >= 300) throw new Error(VP.describeError(res.status, json, res.text));

      const answer = VP.parseResponse(s.format, json);
      const markdown = pseudo ? VP.normalizePseudocode(answer) : VP.normalizeMarkdown(answer);
      if (!markdown) throw new Error(pseudo && answer.trim() ? 'The model did not return pseudocode.' : 'The model returned no text.');
      if (!replaceTag(markdown)) {
        await writeClipboardText(markdown);
        new Notice('The placeholder was removed, so the result was copied to the clipboard.');
        return;
      }
      new Notice(`Image transcribed in ${((Date.now() - started) / 1000).toFixed(1)} s.`, 2000);
    } catch (err) {
      replaceTag('');
      new Notice(`Vision Paste: ${err.message || err}`, 8000);
      console.error('[vision-paste]', err);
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
      text: 'Copy a screenshot, then run "Paste clipboard image as Markdown" or "Paste clipboard image as pseudocode" '
        + '(bind hotkeys in Settings → Hotkeys) or use the editor\'s right-click menu. The image is sent to the API below.',
      cls: 'setting-item-description',
    });

    const preset = VP.presetFor(s);
    new Setting(containerEl)
      .setName('Preset')
      .setDesc('Fills in the API format and base URL for a common provider.')
      .addDropdown((d) => {
        d.addOption('', 'Custom');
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
      .setName('API format')
      .setDesc('Most providers and local servers (Ollama, LM Studio, gateways) speak the OpenAI format.')
      .addDropdown((d) => {
        for (const [id, name] of Object.entries(VP.FORMATS)) d.addOption(id, name);
        d.setValue(s.format);
        d.onChange(async (v) => { s.format = v; await save(); this.display(); });
      });

    const urlHint = {
      openai: 'e.g. https://api.openai.com/v1 — requests go to {base}/chat/completions',
      anthropic: 'e.g. https://api.anthropic.com/v1 — requests go to {base}/messages',
      gemini: 'e.g. https://generativelanguage.googleapis.com/v1beta — requests go to {base}/models/{model}:generateContent',
    }[s.format];
    new Setting(containerEl)
      .setName('Base URL')
      .setDesc(urlHint)
      .addText((t) => t.setPlaceholder('https://…').setValue(s.baseUrl).onChange(async (v) => { s.baseUrl = v; await save(); }));

    new Setting(containerEl)
      .setName('API key')
      .setDesc('Stored in this plugin\'s data.json in your vault. Leave empty for local servers that need none.')
      .addText((t) => {
        t.inputEl.type = 'password';
        t.setValue(s.apiKey).onChange(async (v) => { s.apiKey = v; await save(); });
      });

    new Setting(containerEl)
      .setName('Model')
      .setDesc('A model that accepts images, as the provider names it.')
      .addText((t) => t.setValue(s.model).onChange(async (v) => { s.model = v; await save(); }));

    new Setting(containerEl)
      .setName('Maximum image size')
      .setDesc('Longer side in pixels. Larger screenshots are scaled down before sending; 0 sends them as they are.')
      .addText((t) => t.setValue(String(s.maxSide)).onChange(async (v) => {
        const n = parseInt(v, 10);
        s.maxSide = Number.isFinite(n) && n >= 0 ? n : VP.DEFAULT_SETTINGS.maxSide;
        await save();
      }));

    new Setting(containerEl)
      .setName('Prompt')
      .setDesc('What the model is asked to do with the image.')
      .addExtraButton((b) => b.setIcon('reset').setTooltip('Restore the default prompt').onClick(async () => {
        s.prompt = VP.DEFAULT_PROMPT;
        await save();
        this.display();
      }));
    const area = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    area.rows = 9;
    area.value = s.prompt;
    area.addEventListener('change', async () => { s.prompt = area.value; await save(); });

    new Setting(containerEl)
      .setName('Pseudocode prompt')
      .setDesc('Used by "Paste clipboard image as pseudocode". The answer is turned into a pseudo code block, '
        + 'which the Pseudocode Suite plugin renders in textbook style.')
      .addExtraButton((b) => b.setIcon('reset').setTooltip('Restore the default prompt').onClick(async () => {
        s.pseudoPrompt = VP.PSEUDOCODE_PROMPT;
        await save();
        this.display();
      }));
    const pseudoArea = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    pseudoArea.rows = 12;
    pseudoArea.value = s.pseudoPrompt;
    pseudoArea.addEventListener('change', async () => { s.pseudoPrompt = pseudoArea.value; await save(); });
  }
}

module.exports = VisionPastePlugin;

