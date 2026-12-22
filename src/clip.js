// Clipboard HTML from AI chats and web pages: recover each formula's TeX source
// (KaTeX's annotation, MathJax / MathML, data attributes), drop copy buttons and
// code-block banners, then let Obsidian turn the rest into Markdown.
// Needs a DOM; the pure parts (restoreMath, fixAiMarkdown) are in core.js.

const VPClip = {};

const MO_TEX = {
  '−': '-', '×': '\\times', '÷': '\\div', '·': '\\cdot', '⋅': '\\cdot', '±': '\\pm', '∓': '\\mp',
  '≤': '\\le', '≥': '\\ge', '≠': '\\ne', '≈': '\\approx', '≡': '\\equiv', '∼': '\\sim', '≅': '\\cong',
  '∝': '\\propto', '≪': '\\ll', '≫': '\\gg', '→': '\\to', '←': '\\leftarrow', '⇒': '\\Rightarrow',
  '⇐': '\\Leftarrow', '⇔': '\\Leftrightarrow', '↔': '\\leftrightarrow', '↦': '\\mapsto', '∞': '\\infty',
  '∈': '\\in', '∉': '\\notin', '∋': '\\ni', '⊂': '\\subset', '⊆': '\\subseteq', '⊃': '\\supset', '⊇': '\\supseteq',
  '∪': '\\cup', '∩': '\\cap', '∅': '\\emptyset', '∀': '\\forall', '∃': '\\exists', '∂': '\\partial',
  '∇': '\\nabla', '∑': '\\sum', '∏': '\\prod', '∫': '\\int', '∬': '\\iint', '∭': '\\iiint', '∮': '\\oint',
  '…': '\\ldots', '⋯': '\\cdots', '⋮': '\\vdots', '⋱': '\\ddots', '′': "'", '″': "''", '∠': '\\angle',
  '⊥': '\\perp', '∥': '\\parallel', '°': '^\\circ', '⟨': '\\langle', '⟩': '\\rangle', '∧': '\\land',
  '∨': '\\lor', '¬': '\\neg', '⊕': '\\oplus', '⊗': '\\otimes', '∘': '\\circ', '{': '\\{', '}': '\\}',
  '%': '\\%', '#': '\\#', '&': '\\&', $: '\\$', _: '\\_', '≔': ':=',
  '‖': '\\|', '⌊': '\\lfloor', '⌋': '\\rfloor', '⌈': '\\lceil', '⌉': '\\rceil', '∗': '*', '∣': '\\mid',
  '⁡': '', '⁢': '', '⁣': '', '⁤': '',
};
const GREEK = {
  'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'δ': 'delta', 'ε': 'varepsilon', 'ϵ': 'epsilon', 'ζ': 'zeta',
  'η': 'eta', 'θ': 'theta', 'ϑ': 'vartheta', 'ι': 'iota', 'κ': 'kappa', 'λ': 'lambda', 'μ': 'mu', 'ν': 'nu',
  'ξ': 'xi', 'π': 'pi', 'ϖ': 'varpi', 'ρ': 'rho', 'ϱ': 'varrho', 'σ': 'sigma', 'ς': 'varsigma', 'τ': 'tau',
  'υ': 'upsilon', 'φ': 'varphi', 'ϕ': 'phi', 'χ': 'chi', 'ψ': 'psi', 'ω': 'omega', 'Γ': 'Gamma',
  'Δ': 'Delta', 'Θ': 'Theta', 'Λ': 'Lambda', 'Ξ': 'Xi', 'Π': 'Pi', 'Σ': 'Sigma', 'Υ': 'Upsilon',
  'Φ': 'Phi', 'Ψ': 'Psi', 'Ω': 'Omega', 'ℏ': 'hbar', 'ℓ': 'ell',
};
const FUNCS = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh',
  'tanh', 'log', 'ln', 'lg', 'exp', 'lim', 'max', 'min', 'sup', 'inf', 'det', 'dim', 'ker', 'deg', 'gcd', 'arg', 'Pr']);
const VARIANT = { bold: 'mathbf', 'double-struck': 'mathbb', script: 'mathcal', fraktur: 'mathfrak', 'sans-serif': 'mathsf', monospace: 'mathtt' };
const BIG_OPS = /^\\(?:sum|prod|int|iint|iiint|oint|lim|max|min|sup|inf|bigcup|bigcap)$/;

/** Join TeX pieces, keeping a space where a command would run into a letter. */
function joinTex(parts) {
  let out = '';
  for (const p of parts) {
    if (!p) continue;
    if (/\\[A-Za-z]+$/.test(out) && /^[A-Za-z]/.test(p)) out += ' ';
    out += p;
  }
  return out;
}
const group = (s) => (s.length === 1 || /^\\[A-Za-z]+$/.test(s) ? s : `{${s}}`);

// Blocks of styled letters (𝐀 𝒜 𝔸 …), first code point → command; italic ones are plain math letters.
const LETTER_BLOCKS = [
  [0x1d400, 'mathbf'], [0x1d434, ''], [0x1d468, 'mathbf'], [0x1d49c, 'mathcal'], [0x1d504, 'mathfrak'], [0x1d538, 'mathbb'],
  [0x1d56c, 'mathfrak'], [0x1d5a0, 'mathsf'], [0x1d670, 'mathtt'], [0x1d6a4, ''], [0x1d7ce, 'mathbf'], [0x1d7d8, 'mathbb'], [0x1d7e2, 'mathsf'], [0x1d7f6, 'mathtt'],
];

function charTex(ch) {
  if (GREEK[ch]) return `\\${GREEK[ch]}`;
  if (ch in MO_TEX) return MO_TEX[ch];
  const code = ch.codePointAt(0);
  const plain = ch.normalize('NFKC');
  let font = '';
  if (code >= 0x1d400 && code <= 0x1d7ff) font = LETTER_BLOCKS.filter(([from]) => from <= code).pop()[1];
  else if (/[ℂℍℕℙℚℝℤ]/.test(ch)) font = 'mathbb';
  else if (/[ℬℰℱℋℐℒℳℛ]/.test(ch)) font = 'mathcal';
  else if (ch !== 'ℎ') return ch;
  if (GREEK[plain]) return `\\${GREEK[plain]}`;
  return font ? `\\${font}{${plain}}` : plain;
}

function tokenTex(text) {
  return Array.from(text).map(charTex).reduce((a, c) => joinTex([a, c]), '');
}

/** base^sup; a prime is written behind the base (f'), a degree sign is its own superscript. */
function supTex(base, sup) {
  return /^'+$/.test(sup) ? base + sup : `${base}^${group(sup.replace(/^\^/, ''))}`;
}

const FENCED = { '(': [')', 'pmatrix'], '[': [']', 'bmatrix'], '|': ['|', 'vmatrix'], '‖': ['‖', 'Vmatrix'], '{': ['}', 'Bmatrix'] };
const moText = (el) => (el && el.localName === 'mo' ? el.textContent.trim() : null);
/** The mtable in `el`, looking through elements that only wrap it. */
function tableIn(el) {
  let t = el;
  while (t && /^(?:mrow|mstyle|mpadded)$/.test(t.localName) && t.children.length === 1) t = t.children[0];
  return t && t.localName === 'mtable' ? t : null;
}
const rowsTex = (table) => Array.from(table.children).map((row) => VPClip.mathmlToTex(row)).join(' \\\\ ');

/** A small MathML → LaTeX converter for pages that keep MathML but no TeX (MathJax 3, Zhihu). */
VPClip.mathmlToTex = function mathmlToTex(node) {
  if (!node) return '';
  if (node.nodeType === 3) return tokenTex(node.textContent.trim());
  if (node.nodeType !== 1) return '';
  const name = (node.localName || '').toLowerCase();
  const kids = Array.from(node.children);
  const conv = (n) => VPClip.mathmlToTex(n);
  const all = () => joinTex(kids.map(conv));
  const text = (node.textContent || '').trim();
  switch (name) {
    case 'math': case 'mrow': case 'mstyle': case 'mpadded': case 'menclose': case 'mtd':
      if (kids.some(tableIn)) {
        // A table between brackets is a matrix; behind a lone { it lists cases.
        const parts = [];
        for (let i = 0; i < kids.length; i++) {
          const pair = FENCED[moText(kids[i])];
          const table = pair && tableIn(kids[i + 1]);
          const closed = table && moText(kids[i + 2]) === pair[0];
          const env = closed ? pair[1] : table && moText(kids[i]) === '{' ? 'cases' : null;
          if (!env) { parts.push(conv(kids[i])); continue; }
          parts.push(`\\begin{${env}}${rowsTex(table)}\\end{${env}}`);
          i += closed || moText(kids[i + 2]) === '' ? 2 : 1;
        }
        return joinTex(parts);
      }
      return all();
    case 'semantics': {
      const ann = kids.find((k) => k.localName === 'annotation' && /tex/i.test(k.getAttribute('encoding') || ''));
      return ann ? ann.textContent.trim() : conv(kids[0]);
    }
    case 'annotation': case 'annotation-xml': case 'mphantom': case 'none': case 'mprescripts': return '';
    case 'mi': {
      const variant = VARIANT[node.getAttribute('mathvariant')];
      if (Array.from(text).length > 1) return FUNCS.has(text) ? `\\${text}` : `\\mathrm{${text}}`;
      const t = tokenTex(text);
      if (variant && !t.startsWith('\\math')) return `\\${variant}{${t}}`;
      return node.getAttribute('mathvariant') === 'normal' && /^[A-Za-z]$/.test(text) ? `\\mathrm{${text}}` : t;
    }
    case 'mn': return tokenTex(text);
    case 'mo': return FUNCS.has(text) ? `\\${text}` : tokenTex(text);
    case 'mtext': return text ? `\\text{${text.replace(/[%#&$_{}]/g, '\\$&')}}` : '';
    case 'ms': return `\\text{"${text}"}`;
    case 'mspace': return '\\ ';
    case 'msup': return supTex(group(conv(kids[0])), conv(kids[1]));
    case 'msub': return `${group(conv(kids[0]))}_${group(conv(kids[1]))}`;
    case 'msubsup': return supTex(`${group(conv(kids[0]))}_${group(conv(kids[1]))}`, conv(kids[2]));
    case 'mfrac': return node.getAttribute('linethickness') === '0' || node.getAttribute('linethickness') === '0px'
      ? `\\binom{${conv(kids[0])}}{${conv(kids[1])}}` : `\\frac{${conv(kids[0])}}{${conv(kids[1])}}`;
    case 'msqrt': return `\\sqrt{${all()}}`;
    case 'mroot': return `\\sqrt[${conv(kids[1])}]{${conv(kids[0])}}`;
    case 'mover': {
      const base = conv(kids[0]);
      const over = (kids[1] && kids[1].textContent || '').trim();
      const accent = { '^': 'hat', 'ˆ': 'hat', '¯': 'bar', '‾': 'overline', '_': 'overline', '→': 'vec', '⃗': 'vec', '˙': 'dot', '¨': 'ddot', '~': 'tilde', '˜': 'tilde', '⏞': 'overbrace', '⌢': 'overparen' }[over];
      if (accent) return `\\${accent}{${base}}`;
      if (BIG_OPS.test(base)) return `${base}^${group(conv(kids[1]))}`;
      return `\\overset{${conv(kids[1])}}{${base}}`;
    }
    case 'munder': {
      const base = conv(kids[0]);
      const under = (kids[1] && kids[1].textContent || '').trim();
      if (under === '⏟') return `\\underbrace{${base}}`;
      if (under === '_' || under === '¯') return `\\underline{${base}}`;
      if (BIG_OPS.test(base)) return `${base}_${group(conv(kids[1]))}`;
      return `\\underset{${conv(kids[1])}}{${base}}`;
    }
    case 'munderover': return `${group(conv(kids[0]))}_${group(conv(kids[1]))}^${group(conv(kids[2]))}`;
    case 'mfenced': {
      const open = node.getAttribute('open') ?? '(';
      const close = node.getAttribute('close') ?? ')';
      const sep = node.getAttribute('separators') ?? ',';
      return `\\left${tokenTex(open) || '.'}${kids.map(conv).join(sep.trim()[0] || '')}\\right${tokenTex(close) || '.'}`;
    }
    case 'mtable': {
      const columns = Math.max(0, ...kids.map((row) => row.children.length));
      const env = columns < 2 ? 'gathered' : columns === 2 ? 'aligned' : 'matrix';
      return `\\begin{${env}}${rowsTex(node)}\\end{${env}}`;
    }
    case 'mtr': case 'mlabeledtr': return kids.map(conv).join(' & ');
    default: return all();
  }
};

/** The TeX source inside a KaTeX / MathML element, if the page kept it. */
function annotationTex(el) {
  const a = el.querySelector('annotation[encoding="application/x-tex"], annotation[encoding="TeX"], annotation[encoding="application/x-latex"]');
  return a ? a.textContent : null;
}

const ATTRS = ['data-math', 'data-latex', 'data-tex', 'data-formula', 'data-custom-copy-text', 'data-copy-text'];

const TEX_SOURCE = /\\[A-Za-z([]|[A-Za-z0-9)}]\^|_\{|^\$[\s\S]*\$$|^[A-Za-z]_[A-Za-z0-9]$/;

/**
 * Replace every formula in doc with a placeholder token (see VP.mathToken) and
 * return [{ tex, display }] in token order.
 */
VPClip.extractMath = function extractMath(doc) {
  const maths = [];
  const live = (el) => doc.body.contains(el);
  const put = (el, tex, display) => {
    tex = String(tex || '').trim();
    if (!tex || !live(el)) return;
    const token = VP.mathToken(maths.push({ tex, display: !!display }) - 1);
    if (display) {
      const p = doc.createElement('p');
      p.textContent = token;
      el.replaceWith(p);
    } else {
      el.replaceWith(doc.createTextNode(token));
    }
  };
  const all = (sel) => Array.from(doc.querySelectorAll(sel));

  // KaTeX (ChatGPT, DeepSeek, Claude, Qwen…): display wrappers first.
  const sourceOf = (el) => {
    const t = annotationTex(el);
    const m = t == null && el.querySelector('math');
    return m ? VPClip.mathmlToTex(m) : t;
  };
  for (const el of all('.katex-display')) put(el, sourceOf(el), true);
  for (const el of all('.katex')) {
    if (live(el)) put(el, sourceOf(el), false);
  }
  // MathJax 3: the assistive MathML holds the formula.
  for (const el of all('mjx-container')) {
    const m = el.querySelector('math');
    if (!m) continue;
    const display = el.getAttribute('display') === 'true' || m.getAttribute('display') === 'block';
    put(el, annotationTex(m) ?? VPClip.mathmlToTex(m), display);
  }
  // MathJax 2: <script type="math/tex">, with rendered copies beside it.
  for (const el of all('script[type^="math/tex"]')) {
    let prev = el.previousElementSibling;
    while (prev && /MathJax/.test(prev.getAttribute('class') || '')) { const p = prev.previousElementSibling; prev.remove(); prev = p; }
    put(el, el.textContent, /mode\s*=\s*display/.test(el.getAttribute('type')));
  }
  // Sites that store the source in an attribute (Gemini data-math, Zhihu data-tex, …).
  for (const el of all(ATTRS.map((a) => `[${a}]`).join(','))) {
    const name = ATTRS.find((a) => el.hasAttribute(a));
    const value = el.getAttribute(name);
    // Copy attributes also hold code (my_var = 3): only what reads as TeX is a formula.
    if (/copy-text/.test(name) && (!TEX_SOURCE.test(value.trim()) || el.localName === 'button' || el.closest('pre, code') || el.querySelector('pre, code'))) continue;
    const cls = el.getAttribute('class') || '';
    const { tex, display } = VP.unwrapTex(value, /block|display/i.test(cls) || el.localName === 'div');
    put(el, tex, display);
  }
  for (const el of all('img[eeimg]')) put(el, el.getAttribute('alt'), false);
  // Bare MathML.
  for (const el of all('math')) put(el, annotationTex(el) ?? VPClip.mathmlToTex(el), el.getAttribute('display') === 'block');
  return maths;
};

/** Drop what copying a chat answer drags along: buttons, icons, code-block banners. */
VPClip.cleanDoc = function cleanDoc(doc) {
  const CONTENT = 'pre, code, table, h1, h2, h3, h4, h5, h6, ul, ol, blockquote';
  const isBanner = (el) => el && !el.matches(`${CONTENT}, p`) && !el.querySelector(CONTENT)
    // highlighted code without a <code> consists of spans right inside the <pre>
    && !(el.localName === 'span' && el.parentElement.localName === 'pre' && !el.parentElement.querySelector('code'))
    && (el.querySelector('button') || /banner|header|toolbar|lang|copy/i.test(el.getAttribute('class') || ''))
    && (el.textContent || '').trim().length < 60;
  for (const pre of Array.from(doc.querySelectorAll('pre'))) {
    // Banners next to or inside a code block ("python  Copy  Download") name the language and hold buttons.
    let lang = '';
    const banners = [pre.previousElementSibling, pre.nextElementSibling, ...Array.from(pre.children)].filter(isBanner);
    for (const b of banners) {
      Array.from(b.querySelectorAll('button')).forEach((x) => x.remove());
      const word = (b.textContent || '').trim().split(/\s+/)[0] || '';
      if (!lang && /^[A-Za-z][\w+#.-]{0,19}$/.test(word)) lang = word.toLowerCase();
      b.remove();
    }
    let code = pre.querySelector('code');
    if (!code) {
      code = doc.createElement('code');
      code.textContent = pre.textContent;
    }
    if (lang && !/language-/.test(code.getAttribute('class') || '')) code.setAttribute('class', `language-${lang}`);
    pre.replaceChildren(code);
  }
  for (const el of Array.from(doc.querySelectorAll('button, svg, style, script, noscript, template'))) el.remove();
};

/**
 * Clipboard HTML → Markdown with formulas as $…$ / $$…$$.
 * Returns { markdown, mathCount }.
 */
VPClip.htmlToAiMarkdown = function htmlToAiMarkdown(html, toMarkdown) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const maths = VPClip.extractMath(doc);
  VPClip.cleanDoc(doc);
  // A formula in a table cell must not bring | or a $$ block into the row.
  const markdown = VP.outsideCode(VP.restoreMath(toMarkdown(doc.body), maths), (part) => VP.fixTablePipes(VP.inlineTableMath(part)));
  return { markdown: VP.fixAiMarkdown(markdown, { fromHtml: true }).trim(), mathCount: maths.length };
};
