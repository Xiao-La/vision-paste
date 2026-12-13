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
 * image: { base64, mime } (mime like 'image/png').
 * Returns { url, headers, body } with body already a JSON string.
 */
VP.buildRequest = function buildRequest(settings, image) {
  const base = VP.trimSlash(settings.baseUrl);
  const key = String(settings.apiKey || '').trim();
  const model = String(settings.model || '').trim();
  const prompt = settings.prompt || VP.DEFAULT_PROMPT;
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
      editorCallback: (editor) => this.pasteImage(editor),
    });

    this.registerEvent(this.app.workspace.on('editor-menu', (menu, editor) => {
      menu.addItem((item) => item
        .setTitle('Paste image as Markdown')
        .setIcon('scan-text')
        .setSection('clipboard')
        .onClick(() => this.pasteImage(editor)));
    }));

    this.addSettingTab(new VisionPasteSettingTab(this.app, this));
  }

  async loadSettings() {
    this.settings = Object.assign({}, VP.DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  async pasteImage(editor) {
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
    const request = VP.buildRequest(s, image);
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

      const markdown = VP.normalizeMarkdown(VP.parseResponse(s.format, json));
      if (!markdown) throw new Error('The model returned no text.');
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
      text: 'Copy a screenshot, then run "Paste clipboard image as Markdown" (bind a hotkey in Settings → Hotkeys) '
        + 'or use the editor\'s right-click menu. The image is sent to the API below.',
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
  }
}

module.exports = VisionPastePlugin;

