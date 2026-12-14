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

/** Scale an image so its longer side is at most maxSide, and re-encode formats the APIs refuse (BMP, AVIF) as PNG. */
async function prepareImage(blob, maxSide) {
  let mime = blob.type || 'image/png';
  const sendable = SENDABLE.includes(mime);
  if (maxSide > 0 || !sendable) {
    const bitmap = await createImageBitmap(blob);
    const longest = Math.max(bitmap.width, bitmap.height);
    const scale = maxSide > 0 && longest > maxSide ? maxSide / longest : 1;
    if (scale < 1 || !sendable) {
      const canvas = activeDocument.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      mime = 'image/png';
    }
    bitmap.close();
  }
  return { base64: arrayBufferToBase64(await blob.arrayBuffer()), mime };
}

/** Read the first image on the clipboard, prepared for sending; null when there is none. */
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
  return blob ? prepareImage(blob, maxSide) : null;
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

const KIND_LABEL = { markdown: 'text', pseudocode: 'pseudocode', figure: 'a figure' };

/** The image embed at the editor's cursor: { embed, line, text } or null. */
function embedAtCursor(editor) {
  const cur = editor.getCursor('from');
  const text = editor.getLine(cur.line);
  const embed = VP.pickEmbed(VP.findImageEmbeds(text), cur.ch);
  return embed ? { embed, line: cur.line, text: text.slice(embed.from, embed.to) } : null;
}

class VisionPastePlugin extends Plugin {
  async onload() {
    await this.loadSettings();

    this.addCommand({
      id: 'paste-image-auto',
      name: 'Paste clipboard image (detect type)',
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'auto', false),
    });

    this.addCommand({
      id: 'paste-image-as-markdown',
      name: 'Paste clipboard image as Markdown',
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'markdown', false),
    });

    this.addCommand({
      id: 'paste-image-as-pseudocode',
      name: 'Paste clipboard image as pseudocode (needs Pseudocode Suite)',
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'pseudocode', false),
    });

    this.addCommand({
      id: 'paste-image-as-figure',
      name: 'Paste clipboard image as figure (needs Figure Suite)',
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'figure', false),
    });

    // The same for an image already in the note, shown only when the cursor is on one.
    const embedCommands = [
      ['auto', 'Transcribe image at cursor (detect type)'],
      ['markdown', 'Transcribe image at cursor as Markdown'],
      ['pseudocode', 'Transcribe image at cursor as pseudocode (needs Pseudocode Suite)'],
      ['figure', 'Redraw image at cursor as figure (needs Figure Suite)'],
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

    this.registerEvent(this.app.workspace.on('editor-menu', (menu, editor, info) => {
      if (embedAtCursor(editor)) {
        menu.addItem((item) => item
          .setTitle('Transcribe this image (detect type)')
          .setIcon('scan-text')
          .setSection('clipboard')
          .onClick(() => this.runImage(editor, info, 'auto', true)));
      }
      menu.addItem((item) => item
        .setTitle('Paste image (detect type)')
        .setIcon('scan-text')
        .setSection('clipboard')
        .onClick(() => this.runImage(editor, info, 'auto', false)));
      menu.addItem((item) => item
        .setTitle('Paste image as Markdown')
        .setIcon('scan-text')
        .setSection('clipboard')
        .onClick(() => this.runImage(editor, info, 'markdown', false)));
      menu.addItem((item) => item
        .setTitle('Paste image as pseudocode (Pseudocode Suite)')
        .setIcon('square-code')
        .setSection('clipboard')
        .onClick(() => this.runImage(editor, info, 'pseudocode', false)));
      menu.addItem((item) => item
        .setTitle('Paste image as figure (Figure Suite)')
        .setIcon('shapes')
        .setSection('clipboard')
        .onClick(() => this.runImage(editor, info, 'figure', false)));
      menu.addItem((item) => item
        .setTitle('Paste AI chat text')
        .setIcon('clipboard-check')
        .setSection('clipboard')
        .onClick(() => this.pasteAiText(editor)));
    }));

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

  /** Figure Suite's API, or null after telling the user what to install. */
  figureSuiteOrNotice() {
    const api = this.figureSuite();
    if (!api) {
      new Notice(this.pluginEnabled('figure-suite')
        ? 'Redrawing as a figure needs Figure Suite 1.2.0 or later. Update it in Settings → Community plugins.'
        : 'Redrawing as a figure needs the Figure Suite plugin. Install and enable it from Settings → Community plugins.', 8000);
    }
    return api;
  }

  /** The modes "detect type" may choose: pseudocode and figures only when their plugin is there to show them. */
  detectableKinds() {
    const kinds = ['markdown'];
    if (this.pluginEnabled('pseudocode-suite')) kinds.push('pseudocode');
    if (this.figureSuite()) kinds.push('figure');
    return kinds;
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

  /** Ask which kind of image this is; skips the request when only one kind is on offer. */
  async detectKind(image) {
    const kinds = this.detectableKinds();
    if (kinds.length === 1) return kinds[0];
    return VP.parseKind(await this.askModel(image, VP.detectPrompt(kinds)), kinds);
  }

  /** Figure Suite source for an image: one retry with Figure Suite's error messages, one without thinking if thinking yields nothing. */
  async figureSource(api, image, progress) {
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
      progress.setMessage('Fixing the figure source…');
      const retry = VP.normalizeFigureSource(await this.askModel(image, VP.figureRetryPrompt(instruction, reference, source, errors), think));
      if (retry) {
        const retryErrors = (await api.check(retry)).filter((e) => !e.warn);
        if (retryErrors.length <= errors.length) { source = retry; errors = retryErrors; }
      }
    }
    return { source, errors };
  }

  /**
   * Turn an image into note content.
   * mode: 'auto' (ask the model what it shows), 'markdown', 'pseudocode' or 'figure'.
   * fromEmbed: use the image embed at the cursor instead of the clipboard. The result goes
   * below it, or replaces it when "embedAction" is "replace".
   * Text results go where a placeholder was put, so the user can keep writing meanwhile;
   * figures open in Figure Suite's panel, whose Insert puts them at the same place.
   */
  async runImage(editor, ctx, mode, fromEmbed) {
    const s = this.settings;
    if (!VP.trimSlash(s.baseUrl) || !String(s.model).trim()) {
      new Notice('Vision Paste: set the API base URL and model in the plugin settings first.');
      return;
    }
    let api = null;
    if (mode === 'figure') {
      api = this.figureSuiteOrNotice();
      if (!api) return;
    }

    let image;
    let at = null;
    try {
      if (fromEmbed) {
        at = embedAtCursor(editor);
        if (!at) {
          new Notice('Put the cursor on an image in the note, such as ![[screenshot.png]].');
          return;
        }
        image = await this.loadEmbedImage(at.embed, ctx && ctx.file ? ctx.file.path : '');
      } else {
        image = await readClipboardImage(Number(s.maxSide) || 0);
        if (!image) {
          new Notice('There is no image on the clipboard.');
          return;
        }
      }
    } catch (err) {
      new Notice(`Vision Paste: ${err.message || err}`, 8000);
      return;
    }

    // Mark where the result goes: at the cursor, or on its own paragraph below the embed.
    const replaceEmbed = !!at && s.embedAction === 'replace';
    const tag = `${PLACEHOLDER_PREFIX} (${Date.now().toString(36)})`;
    const sep = at ? '\n\n' : '';
    if (at) {
      const end = { line: at.line, ch: editor.getLine(at.line).length };
      editor.replaceRange(sep + tag, end, end);
    } else {
      editor.replaceSelection(tag);
    }
    // Locate the placeholder (and the embed before it) now, since the user may have edited meanwhile.
    const locate = () => {
      const value = editor.getValue();
      const offset = value.indexOf(tag);
      if (offset < 0) return null;
      let start = offset;
      if (sep && value.slice(offset - sep.length, offset) === sep) start = offset - sep.length;
      // The embed is on the line the placeholder was appended to.
      const embedStart = at ? value.lastIndexOf(at.text, start) : -1;
      const embed = embedStart >= 0 && !value.slice(embedStart + at.text.length, start).includes('\n') ? embedStart : -1;
      return { value, offset, start, end: offset + tag.length, embed };
    };
    const removeTag = () => {
      const loc = locate();
      if (loc) editor.replaceRange('', editor.offsetToPos(loc.start), editor.offsetToPos(loc.end));
      return loc;
    };
    const putText = (text) => {
      const loc = locate();
      if (!loc) return false;
      const { value } = loc;
      if (replaceEmbed && loc.embed >= 0) {
        // Drop the placeholder and put the text where the embed was: inline for one line, as a block otherwise.
        const embedEnd = loc.embed + at.text.length;
        const before = value.slice(0, loc.embed);
        const after = value.slice(embedEnd, loc.start) + value.slice(loc.end);
        const fitted = text.includes('\n') ? VP.fitAsBlock(text, before, after) : text;
        editor.replaceRange(fitted + value.slice(embedEnd, loc.start), editor.offsetToPos(loc.embed), editor.offsetToPos(loc.end));
      } else {
        const before = value.slice(0, loc.offset);
        const after = value.slice(loc.end);
        const fitted = at ? VP.fitAsBlock(text, before, after) : VP.fitIntoLine(text, before, after);
        editor.replaceRange(fitted, editor.offsetToPos(loc.offset), editor.offsetToPos(loc.end));
      }
      return true;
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

      if (kind === 'figure') {
        progress = new Notice(mode === 'auto' ? 'This looks like a figure; redrawing it…' : 'Redrawing the figure…', 0);
        const { source, errors } = await this.figureSource(api, image, progress);
        progress.hide();
        // Hand the spot over to Figure Suite: its Insert replaces the selection.
        const loc = removeTag();
        if (loc) {
          if (replaceEmbed && loc.embed >= 0) {
            editor.setSelection(editor.offsetToPos(loc.embed), editor.offsetToPos(loc.embed + at.text.length));
          } else {
            // At the end of the embed's line (where the placeholder was appended), or where it was pasted.
            editor.setCursor(editor.offsetToPos(loc.start));
          }
        }
        await api.open(source);
        new Notice(errors.length
          ? `Figure source ready in ${secs()} s; Figure Suite reports ${errors.length} problem(s) to fix in the panel.`
          : `Figure source ready in ${secs()} s. Compare the preview with the image, then press Insert.`, 6000);
        return;
      }

      const pseudo = kind === 'pseudocode';
      const answer = await this.askModel(image, pseudo ? (s.pseudoPrompt || VP.PSEUDOCODE_PROMPT) : s.prompt);
      const markdown = pseudo ? VP.normalizePseudocode(answer) : VP.normalizeMarkdown(answer);
      if (!markdown) throw new Error(pseudo && answer.trim() ? 'The model did not return pseudocode.' : 'The model returned no text.');
      if (!putText(markdown)) {
        await writeClipboardText(markdown);
        new Notice('The placeholder was removed, so the result was copied to the clipboard.');
        return;
      }
      const what = mode === 'auto' ? `Read as ${KIND_LABEL[kind]}` : (pseudo ? 'Pseudocode inserted' : 'Image transcribed');
      if (pseudo && !this.pluginEnabled('pseudocode-suite')) {
        new Notice(`${what} in ${secs()} s. Install and enable the Pseudocode Suite plugin to see it typeset; without it the block shows as plain code.`, 8000);
      } else {
        new Notice(`${what} in ${secs()} s.`, mode === 'auto' ? 3000 : 2000);
      }
    } catch (err) {
      if (progress) progress.hide();
      removeTag();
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
      text: 'Copy a screenshot, then run one of the "Paste clipboard image …" commands (bind hotkeys in Settings → Hotkeys) '
        + 'or use the editor\'s right-click menu; for an image already in a note, put the cursor on it and run "Transcribe image at cursor …". '
        + 'The image is sent to the vision model set up below. '
        + 'Pseudocode needs the Pseudocode Suite plugin and figures need the Figure Suite plugin; "detect type" only picks them when they are enabled.',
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

    new Setting(containerEl)
      .setName('Images already in a note')
      .setDesc('What "Transcribe image at cursor" does with the image: keep it and put the result below, or replace it with the result. '
        + 'For figures, "replace" means Figure Suite\'s Insert replaces the image.')
      .addDropdown((d) => d
        .addOption('below', 'Keep the image, result below')
        .addOption('replace', 'Replace the image')
        .setValue(s.embedAction)
        .onChange(async (v) => { s.embedAction = v; await save(); }));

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
