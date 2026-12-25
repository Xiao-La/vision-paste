// "Check the result before inserting": the image and what was read from it, side by side.

class ReviewModal extends Modal {
  /**
   * options: { image: { base64, mime }, text, title, sourcePath, canKeepImage }.
   * `result` resolves when the panel closes: { text } to insert, { image: true } to keep
   * the picture instead, { dropped } (the text as it was left) when it was closed.
   */
  constructor(app, options) {
    super(app);
    this.options = options;
    this.answer = null;
    this.result = new Promise((resolve) => { this.resolve = resolve; });
  }

  onOpen() {
    const { modalEl, contentEl, options } = this;
    modalEl.addClass('vision-paste-review');
    this.titleEl.setText(options.title);
    const main = contentEl.createDiv('vision-paste-sides');

    const left = main.createDiv('vision-paste-original');
    const picture = left.createEl('img', {
      attr: { src: `data:${options.image.mime};base64,${options.image.base64}`, alt: T('The image'), title: T('Click to change the size') },
    });
    picture.addEventListener('click', () => left.toggleClass('is-full-size', !left.hasClass('is-full-size')));

    const right = main.createDiv('vision-paste-result');
    this.preview = right.createDiv({ cls: 'vision-paste-preview markdown-rendered', attr: { tabindex: '-1' } });
    this.area = right.createEl('textarea', { cls: 'vision-paste-source', attr: { spellcheck: 'false', 'aria-label': T('Markdown source') } });
    this.area.value = options.text;
    this.area.addEventListener('input', () => {
      window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => this.draw(), 250);
    });

    const foot = contentEl.createDiv('vision-paste-buttons');
    foot.createDiv({ cls: 'vision-paste-hint', text: T('Compare the two; mistakes can be corrected in the source below the preview.') });
    const button = (text, run, cls) => {
      const b = foot.createEl('button', { text, cls });
      b.addEventListener('click', run);
      return b;
    };
    button(T('Discard'), () => this.close());
    if (options.canKeepImage) button(T('Paste the image instead'), () => this.finish({ image: true }));
    button(T('Insert'), () => this.insert(), 'mod-cta').setAttribute('aria-label', 'Mod+Enter');
    this.scope.register(['Mod'], 'Enter', () => { this.insert(); return false; });

    this.draw();
    // Not a field or a button: the user may be in the middle of typing in the note.
    window.setTimeout(() => this.preview.focus({ preventScroll: true }), 0);
  }

  insert() {
    if (this.area.value.trim()) this.finish({ text: this.area.value });
  }

  finish(answer) {
    this.answer = answer;
    this.close();
  }

  async draw() {
    const turn = this.turn = (this.turn || 0) + 1;
    const component = new Component();
    component.load();
    const holder = createDiv();
    try {
      await MarkdownRenderer.render(this.app, this.area.value, holder, this.options.sourcePath, component);
    } catch (err) {
      holder.setText(String((err && err.message) || err));
    }
    if (this.closed || turn !== this.turn) { // closed, or the text has changed again meanwhile
      component.unload();
      return;
    }
    const { scrollTop } = this.preview;
    this.preview.replaceChildren(...holder.childNodes);
    this.preview.scrollTop = scrollTop;
    if (this.component) this.component.unload();
    this.component = component;
  }

  onClose() {
    window.clearTimeout(this.timer);
    this.closed = true;
    if (this.component) this.component.unload();
    const text = this.area.value;
    this.contentEl.empty();
    this.resolve(this.answer || { dropped: text });
  }
}
