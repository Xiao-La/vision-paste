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
