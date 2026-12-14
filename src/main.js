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
  let fence = null;
  for (let i = 0; i < line; i++) {
    const m = editor.getLine(i).match(/^\s*(`{3,}|~{3,})/);
    if (!m) continue;
    if (!fence) fence = m[1];
    else if (m[1][0] === fence[0] && m[1].length >= fence.length) fence = null;
  }
  return !!fence;
}

const STRUCTURED_HTML = /<(?:h[1-6]|li|table|pre|strong|b|em|blockquote)\b/i;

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
      name: 'Paste clipboard image as pseudocode (needs Pseudocode Suite)',
      editorCallback: (editor) => this.pasteImage(editor, 'pseudocode'),
    });

    this.registerEvent(this.app.workspace.on('editor-menu', (menu, editor) => {
      menu.addItem((item) => item
        .setTitle('Paste image as Markdown')
        .setIcon('scan-text')
        .setSection('clipboard')
        .onClick(() => this.pasteImage(editor, 'markdown')));
      menu.addItem((item) => item
        .setTitle('Paste image as pseudocode (Pseudocode Suite)')
        .setIcon('square-code')
        .setSection('clipboard')
        .onClick(() => this.pasteImage(editor, 'pseudocode')));
      menu.addItem((item) => item
        .setTitle('Paste image as figure (Figure Suite)')
        .setIcon('shapes')
        .setSection('clipboard')
        .onClick(() => this.pasteFigure(editor)));
      menu.addItem((item) => item
        .setTitle('Paste AI chat text')
        .setIcon('clipboard-check')
        .setSection('clipboard')
        .onClick(() => this.pasteAiText(editor)));
    }));

    this.addCommand({
      id: 'paste-image-as-figure',
      name: 'Paste clipboard image as figure (needs Figure Suite)',
      editorCallback: (editor) => this.pasteFigure(editor),
    });

    this.addCommand({
      id: 'paste-ai-text',
      name: 'Paste text from an AI chat',
      editorCallback: (editor) => this.pasteAiText(editor),
    });

    this.addCommand({
      id: 'fix-ai-formatting',
      name: 'Fix AI chat formatting in selection or note',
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
    this.settings = Object.assign({}, VP.DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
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
      new Notice(`Vision Paste: ${err.message || err}`, 8000);
      return;
    }
    const out = clip ? this.convertText(clip, true) : '';
    if (!out) {
      new Notice('There is no text on the clipboard.');
      return;
    }
    editor.replaceSelection(out);
  }

  fixFormatting(editor) {
    const hasSelection = editor.somethingSelected();
    const before = hasSelection ? editor.getSelection() : editor.getValue();
    const after = VP.fixAiMarkdown(before);
    if (after === before) {
      new Notice('Nothing to fix.');
      return;
    }
    if (hasSelection) editor.replaceSelection(after);
    else editor.replaceRange(after, { line: 0, ch: 0 }, editor.offsetToPos(before.length));
    new Notice(hasSelection ? 'Fixed the selection.' : 'Fixed the note.', 2000);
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

  /** Check the settings and read the clipboard image; shows a notice and returns null when it cannot go on. */
  async clipboardImageForModel() {
    const s = this.settings;
    if (!VP.trimSlash(s.baseUrl) || !String(s.model).trim()) {
      new Notice('Vision Paste: set the API base URL and model in the plugin settings first.');
      return null;
    }
    let image;
    try {
      image = await readClipboardImage(Number(s.maxSide) || 0);
    } catch (err) {
      new Notice(`Vision Paste: ${err.message || err}`, 8000);
      return null;
    }
    if (!image) new Notice('There is no image on the clipboard.');
    return image;
  }

  /** Send one image and prompt to the configured API; resolves to the answer text. */
  async askModel(image, prompt, opts) {
    const s = this.settings;
    const request = VP.buildRequest(s, image, prompt, opts);
    let res;
    try {
      res = await requestUrl({ url: request.url, method: 'POST', headers: request.headers, body: request.body, throw: false });
    } catch (err) {
      throw new Error(`Could not reach ${request.url}. Is the server running and the base URL right?`);
    }
    let json = null;
    try { json = res.json; } catch (e) { json = null; }
    if (res.status < 200 || res.status >= 300) throw new Error(VP.describeError(res.status, json, res.text));
    return VP.parseResponse(s.format, json);
  }

  /**
   * Redraw a screenshot of a figure as Figure Suite source and open it in
   * Figure Suite's panel, where Insert puts the figure at the cursor.
   */
  async pasteFigure(editor) {
    const api = this.figureSuite();
    if (!api) {
      new Notice(this.pluginEnabled('figure-suite')
        ? 'Paste as figure needs Figure Suite 1.2.0 or later. Update it in Settings → Community plugins.'
        : 'Paste as figure needs the Figure Suite plugin. Install and enable it from Settings → Community plugins.', 8000);
      return;
    }
    const image = await this.clipboardImageForModel();
    if (!image) return;

    const started = Date.now();
    const progress = new Notice('Redrawing the figure…', 0);
    try {
      const instruction = this.settings.figurePrompt || VP.FIGURE_PROMPT;
      const reference = api.syntaxReference('en');
      const think = { think: !!this.settings.figureThinking };
      let source = VP.normalizeFigureSource(await this.askModel(image, VP.figurePrompt(instruction, reference), think));
      if (!source && think.think) {
        // Some models think until they run out of tokens; ask once more without thinking.
        progress.setMessage('Redrawing the figure (without thinking)…');
        think.think = false;
        source = VP.normalizeFigureSource(await this.askModel(image, VP.figurePrompt(instruction, reference), think));
      }
      if (!source) throw new Error('The model did not return figure source.');
      let errors = (await api.check(source)).filter((e) => !e.warn);
      if (errors.length) {
        // One more try with Figure Suite's error messages.
        progress.setMessage('Fixing the figure source…');
        const retry = VP.normalizeFigureSource(await this.askModel(image, VP.figureRetryPrompt(instruction, reference, source, errors), think));
        if (retry) {
          const retryErrors = (await api.check(retry)).filter((e) => !e.warn);
          if (retryErrors.length <= errors.length) { source = retry; errors = retryErrors; }
        }
      }
      progress.hide();
      await api.open(source);
      const secs = ((Date.now() - started) / 1000).toFixed(1);
      new Notice(errors.length
        ? `Figure source ready in ${secs} s; Figure Suite reports ${errors.length} problem(s) to fix in the panel.`
        : `Figure source ready in ${secs} s. Compare the preview with your screenshot, then press Insert.`, 6000);
    } catch (err) {
      progress.hide();
      new Notice(`Vision Paste: ${err.message || err}`, 8000);
      console.error('[vision-paste]', err);
    }
  }

  /** mode: 'markdown' (text and math) or 'pseudocode' (a ```pseudo block for Pseudocode Suite). */
  async pasteImage(editor, mode) {
    const pseudo = mode === 'pseudocode';
    const s = this.settings;
    const image = await this.clipboardImageForModel();
    if (!image) return;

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
    try {
      const answer = await this.askModel(image, pseudo ? (s.pseudoPrompt || VP.PSEUDOCODE_PROMPT) : s.prompt);
      const markdown = pseudo ? VP.normalizePseudocode(answer) : VP.normalizeMarkdown(answer);
      if (!markdown) throw new Error(pseudo && answer.trim() ? 'The model did not return pseudocode.' : 'The model returned no text.');
      if (!replaceTag(markdown)) {
        await writeClipboardText(markdown);
        new Notice('The placeholder was removed, so the result was copied to the clipboard.');
        return;
      }
      const secs = ((Date.now() - started) / 1000).toFixed(1);
      if (pseudo && !this.pluginEnabled('pseudocode-suite')) {
        new Notice(`Pseudocode inserted in ${secs} s. Install and enable the Pseudocode Suite plugin to see it typeset; without it the block shows as plain code.`, 8000);
      } else {
        new Notice(`Image transcribed in ${secs} s.`, 2000);
      }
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
      text: 'Copy a screenshot, then run one of the "Paste clipboard image as …" commands (bind hotkeys in Settings → Hotkeys) '
        + 'or use the editor\'s right-click menu. The image is sent to the vision model set up below. '
        + 'Pasting as pseudocode needs the Pseudocode Suite plugin; pasting as a figure needs the Figure Suite plugin.',
      cls: 'setting-item-description',
    });

    new Setting(containerEl).setName('Pasting from AI chats').setHeading();

    new Setting(containerEl)
      .setName('Keep formulas when pasting from web pages')
      .setDesc('Select an answer in ChatGPT, DeepSeek, Claude, Gemini, Qwen, Doubao, Zhihu and the like, copy it and paste it as usual: '
        + 'formulas arrive as $…$ and $$…$$ LaTeX instead of garbled text. Works offline; pages that keep no formula source (such as Kimi) cannot be recovered.')
      .addToggle((t) => t.setValue(s.pasteMath).onChange(async (v) => { s.pasteMath = v; await save(); }));

    new Setting(containerEl)
      .setName('Fix AI Markdown on every paste')
      .setDesc('Also fix text copied with a chat\'s copy button when pasting as usual: \\( \\) and \\[ \\] math, citation markers, '
        + 'bold ending in punctuation. Off: use "Paste text from an AI chat" or "Fix AI chat formatting" instead.')
      .addToggle((t) => t.setValue(s.fixOnPaste).onChange(async (v) => { s.fixOnPaste = v; await save(); }));

    new Setting(containerEl).setName('Vision model').setHeading();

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

    const requirement = (id, name, minVersion) => {
      const plugins = this.app.plugins;
      const loaded = plugins && typeof plugins.getPlugin === 'function' ? plugins.getPlugin(id) : null;
      if (!this.plugin.pluginEnabled(id)) return `${name} is not enabled: install it from Settings → Community plugins, then turn it on.`;
      if (minVersion && !(loaded && loaded.api && loaded.api.version >= 1)) {
        const current = loaded && loaded.manifest ? ` ${loaded.manifest.version}` : '';
        return `${name}${current} is enabled, but version ${minVersion} or later is needed: update it in Settings → Community plugins.`;
      }
      return `${name} is enabled.`;
    };

    new Setting(containerEl)
      .setName('Pseudocode (needs Pseudocode Suite)')
      .setDesc(`"Paste clipboard image as pseudocode" inserts a pseudo code block in the format of the Pseudocode Suite plugin, `
        + `which renders it in textbook style; without that plugin the block shows as plain code. ${requirement('pseudocode-suite', 'Pseudocode Suite')}`)
      .setHeading();

    new Setting(containerEl)
      .setName('Pseudocode prompt')
      .setDesc('What the model is asked to do for pseudocode.')
      .addExtraButton((b) => b.setIcon('reset').setTooltip('Restore the default prompt').onClick(async () => {
        s.pseudoPrompt = VP.PSEUDOCODE_PROMPT;
        await save();
        this.display();
      }));
    const pseudoArea = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    pseudoArea.rows = 12;
    pseudoArea.value = s.pseudoPrompt;
    pseudoArea.addEventListener('change', async () => { s.pseudoPrompt = pseudoArea.value; await save(); });

    new Setting(containerEl)
      .setName('Figures (needs Figure Suite 1.2.0 or later)')
      .setDesc(`"Paste clipboard image as figure" redraws a screenshot of an array, tree, graph, table, automaton, plot… as Figure Suite source `
        + `and opens it in Figure Suite's panel; check the preview and press Insert. It does nothing without that plugin. `
        + `${requirement('figure-suite', 'Figure Suite', '1.2.0')}`)
      .setHeading();

    new Setting(containerEl)
      .setName('Figure prompt')
      .setDesc('What the model is asked to do for figures. Figure Suite\'s syntax reference is added after it automatically.')
      .addExtraButton((b) => b.setIcon('reset').setTooltip('Restore the default prompt').onClick(async () => {
        s.figurePrompt = VP.FIGURE_PROMPT;
        await save();
        this.display();
      }));
    new Setting(containerEl)
      .setName('Let the model think first')
      .setDesc('Figures come out far more accurate (edge directions, labels, layout) when the model reasons before answering. '
        + 'Sent as Anthropic "thinking" or Gemini "thinkingConfig"; OpenAI-compatible APIs decide this through the model you choose.')
      .addToggle((t) => t.setValue(s.figureThinking).onChange(async (v) => { s.figureThinking = v; await save(); }));

    const figureArea = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    figureArea.rows = 9;
    figureArea.value = s.figurePrompt;
    figureArea.addEventListener('change', async () => { s.figurePrompt = figureArea.value; await save(); });
  }
}

module.exports = VisionPastePlugin;
