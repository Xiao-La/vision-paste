// Tests for src/clip.js, which needs a DOM:  npm install --no-save jsdom && node tests/test-clip.js
// (or JSDOM=/path/to/node_modules/jsdom). Not run by CI, which installs nothing.
const fs = require('fs');
const path = require('path');

let JSDOM;
try { ({ JSDOM } = require(process.env.JSDOM || 'jsdom')); } catch (err) {
  console.log('SKIPPED: jsdom is not installed');
  process.exit(0);
}
const { DOMParser } = new JSDOM('').window;
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const [VP, VPClip] = new Function('DOMParser', `${read('core.js')}\n${read('clip.js')}\nreturn [VP, VPClip];`)(DOMParser);

let passed = 0;
let failed = 0;
function eq(got, want, label) {
  if (JSON.stringify(got) === JSON.stringify(want)) { passed++; return; }
  failed++;
  console.log(`FAIL ${label}\n  got:  ${JSON.stringify(got)}\n  want: ${JSON.stringify(want)}`);
}
const parse = (html) => new DOMParser().parseFromString(html, 'text/html');
const clean = (html) => { const doc = parse(html); VPClip.cleanDoc(doc); return doc.body.innerHTML; };
const maths = (html) => VPClip.extractMath(parse(html));
const tex = (mathml) => (maths(`<math>${mathml}</math>`)[0] || {}).tex;

// ---- cleanDoc ----
eq(clean('<pre><code class="language-js">let x = 1;</code></pre>'), '<pre><code class="language-js">let x = 1;</code></pre>', 'a short code block is no banner');
eq(clean('<h3 class="header">Title</h3><pre>code</pre><p class="lang-zh">text</p>'), '<h3 class="header">Title</h3><pre><code>code</code></pre><p class="lang-zh">text</p>', 'headings and paragraphs stay');
eq(clean('<div class="header">python<button>Copy</button></div><pre><code>x</code></pre>'), '<pre><code class="language-python">x</code></pre>', 'a banner names the language');
eq(clean('<pre><div class="bar"><span>js</span><button>Copy</button></div><code>x</code></pre>'), '<pre><code class="language-js">x</code></pre>', 'a banner inside the block');
eq(clean('<pre><span class="lang-kw">let</span> x</pre>'), '<pre><code>let x</code></pre>', 'highlighted code without <code>');

// ---- extractMath ----
eq(maths('<div data-copy-text="my_var_name = 3">x</div><button data-copy-text="$x$">Copy</button><pre data-copy-text="a^2">a</pre>'), [], 'copy attributes of code are no formulas');
eq(maths('<span data-copy-text="\\frac{a}{b}">x</span>'), [{ tex: '\\frac{a}{b}', display: false }], 'copy attribute with TeX');
eq(maths('<span class="katex-display"><span class="katex"><math><mi>x</mi></math></span></span>'), [{ tex: 'x', display: true }], 'display KaTeX without its source');

// ---- MathML ----
const table = '<mtable><mtr><mtd><mi>a</mi></mtd><mtd><mi>b</mi></mtd></mtr><mtr><mtd><mi>c</mi></mtd><mtd><mi>d</mi></mtd></mtr></mtable>';
eq(tex(table), '\\begin{aligned}a & b \\\\ c & d\\end{aligned}', 'bare table');
eq(tex(`<mrow><mi>A</mi><mo>=</mo><mo>(</mo>${table}<mo>)</mo><mo>+</mo><mi>B</mi></mrow>`), 'A=\\begin{pmatrix}a & b \\\\ c & d\\end{pmatrix}+B', 'matrix inside a longer row');
eq(tex(`<mrow><mi>f</mi><mo>=</mo><mrow><mo>{</mo>${table}<mo></mo></mrow></mrow>`), 'f=\\begin{cases}a & b \\\\ c & d\\end{cases}', 'cases');
eq(tex('<msup><mi>f</mi><mo>′</mo></msup><msubsup><mi>x</mi><mn>1</mn><mo>′</mo></msubsup>'), "f'x_1'", 'primes');
eq(tex('<msup><mn>90</mn><mo>°</mo></msup>'), '{90}^\\circ', 'degrees');
eq(tex('<mn>50%</mn><mtext>a_b &amp; c</mtext>'), '50\\%\\text{a\\_b \\& c}', 'TeX specials are escaped');
eq(tex('<mi>𝑥</mi><mi>𝐀</mi><mi>ℝ</mi><mi>𝛼</mi>'), 'x\\mathbf{A}\\mathbb{R}\\alpha', 'styled letters');

// ---- tables ----
const row = (body) => `| h |\n| --- |\n| ${body.textContent.trim()} |`;
eq(VPClip.htmlToAiMarkdown('<math><mi>P</mi><mo>(</mo><mi>A</mi><mo>|</mo><mi>B</mi><mo>)</mo></math>', row).markdown, '| h |\n| --- |\n| $P(A\\vert B)$ |', '| of a formula in a table cell');

console.log(`${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
