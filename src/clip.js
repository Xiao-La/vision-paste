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

function tokenTex(text) {
  return Array.from(text).map((ch) => (GREEK[ch] ? `\\${GREEK[ch]}` : (ch in MO_TEX ? MO_TEX[ch] : ch))).reduce((a, c) => joinTex([a, c]), '');
}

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
      if (name === 'mrow' && kids.length >= 2) {
        const first = kids[0];
        const last = kids[kids.length - 1];
        const table = kids.find((k) => k.localName === 'mtable');
        if (table && first.localName === 'mo') {
          const env = { '(': 'pmatrix', '[': 'bmatrix', '|': 'vmatrix', '‖': 'Vmatrix', '{': last.localName === 'mo' && last.textContent.trim() === '}' ? 'Bmatrix' : 'cases' }[first.textContent.trim()];
          if (env) return `\\begin{${env}}${conv(table)}\\end{${env}}`;
        }
      }
      return all();
    case 'semantics': {
      const ann = kids.find((k) => k.localName === 'annotation' && /tex/i.test(k.getAttribute('encoding') || ''));
      return ann ? ann.textContent.trim() : conv(kids[0]);
    }
    case 'annotation': case 'annotation-xml': case 'mphantom': case 'none': case 'mprescripts': return '';
    case 'mi': {
      const variant = VARIANT[node.getAttribute('mathvariant')];
      if (text.length > 1 && !GREEK[text]) return FUNCS.has(text) ? `\\${text}` : `\\mathrm{${text}}`;
      const t = tokenTex(text);
      if (variant) return `\\${variant}{${t}}`;
      return node.getAttribute('mathvariant') === 'normal' && /^[A-Za-z]$/.test(text) ? `\\mathrm{${text}}` : t;
    }
    case 'mn': return text;
    case 'mo': return FUNCS.has(text) ? `\\${text}` : tokenTex(text);
    case 'mtext': return text ? `\\text{${text}}` : '';
    case 'ms': return `\\text{"${text}"}`;
    case 'mspace': return '\\ ';
    case 'msup': return `${group(conv(kids[0]))}^${group(conv(kids[1]))}`;
    case 'msub': return `${group(conv(kids[0]))}_${group(conv(kids[1]))}`;
    case 'msubsup': return `${group(conv(kids[0]))}_${group(conv(kids[1]))}^${group(conv(kids[2]))}`;
    case 'mfrac': return node.getAttribute('linethickness') === '0' || node.getAttribute('linethickness') === '0px'
      ? `\\binom{${conv(kids[0])}}{${conv(kids[1])}}` : `\\frac{${conv(kids[0])}}{${conv(kids[1])}}`;
    case 'msqrt': return `\\sqrt{${all()}}`;
    case 'mroot': return `\\sqrt[${conv(kids[1])}]{${conv(kids[0])}}`;
    case 'mover': {
      const base = conv(kids[0]);
      const over = (kids[1] && kids[1].textContent || '').trim();
      const accent = { '^': 'hat', 'ˆ': 'hat', '¯': 'bar', '‾': 'overline', '_': 'overline', '→': 'vec', '⃗': 'vec', '˙': 'dot', '¨': 'ddot', '~': 'tilde', '˜': 'tilde', '⏞': 'overbrace', '⌢': 'overarc' }[over];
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
    case 'mtable': return kids.map(conv).join(' \\\\ ');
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
  for (const el of all('.katex-display')) { const t = annotationTex(el); if (t != null) put(el, t, true); }
  for (const el of all('.katex')) {
    if (!live(el)) continue;
    const t = annotationTex(el);
    if (t != null) put(el, t, false);
    else { const m = el.querySelector('math'); if (m) put(el, VPClip.mathmlToTex(m), false); }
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
    if (/copy-text/.test(name) && !/[\\^_$]/.test(value)) continue;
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
  const isBanner = (el) => el && !el.querySelector('pre, code, table')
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
  const markdown = VP.restoreMath(toMarkdown(doc.body), maths);
  return { markdown: VP.fixAiMarkdown(markdown, { fromHtml: true }).trim(), mathCount: maths.length };
};
