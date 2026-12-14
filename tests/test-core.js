// Offline tests for src/core.js:  node tests/test-core.js
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'core.js'), 'utf8');
const scope = { exports: {} };
new Function('module', `${src}\nmodule.exports = VP;`)(scope);
const VP = scope.exports;

let passed = 0;
let failed = 0;
function eq(got, want, label) {
  const a = JSON.stringify(got);
  const b = JSON.stringify(want);
  if (a === b) { passed++; return; }
  failed++;
  console.log(`FAIL ${label}\n  got:  ${a}\n  want: ${b}`);
}

// ---- normalizeMarkdown ----
const N = VP.normalizeMarkdown;
eq(N('当 \\(r<R\\) 时\n\\[\nE=\\frac{a}{b}\n\\]\n完'), '当 $r<R$ 时\n\n$$\nE=\\frac{a}{b}\n$$\n\n完', '\\( \\) and \\[ \\] become $ and $$');
eq(N('```markdown\n其中 $ x^2 $ 成立\n```'), '其中 $x^2$ 成立', 'outer code fence removed, inline spaces trimmed');
eq(N('$$x=1$$'), '$$\nx=1\n$$', 'one-line display math split onto its own lines');
eq(N('<think>hmm</think>价格 $5 和 $6'), '价格 $5 和 $6', 'think block removed, prices untouched');
eq(N('当 $r<R$ 时有 $E=1$，其中'), '当 $r<R$ 时有 $E=1$，其中', 'adjacent inline formulas keep the text between them');
eq(N('设 $ x $ 和 $ y^2 $ 满足 \\$3'), '设 $x$ 和 $y^2$ 满足 \\$3', 'several padded formulas fixed, escaped dollar ignored');
eq(N('a\n\n\n\nb'), 'a\n\nb', 'blank lines collapsed');
eq(N('```\ncode stays\n```\nafter'), '```\ncode stays\n```\nafter', 'a fence that is not the whole answer stays');
eq(N(''), '', 'empty');

// ---- fitIntoLine ----
const F = VP.fitIntoLine;
eq(F('a\n$$\nx\n$$', '', '测试：'), 'a\n$$\nx\n$$\n', 'block before text on the same line gets a trailing newline');
eq(F('a\nb', 'intro ', ''), '\na\nb', 'block after text gets a leading newline');
eq(F('a\nb', 'intro\n', '\nmore'), 'a\nb', 'block on its own line is untouched');
eq(F('$x$', 'see ', ' here'), '$x$', 'one-line result stays inline');
eq(F('', 'a', 'b'), '', 'empty stays empty');

// ---- buildRequest ----
const image = { base64: 'QUJD', mime: 'image/png' };
const base = { baseUrl: 'https://x.test/v1/', apiKey: ' k ', model: ' m ', prompt: 'P' };

let r = VP.buildRequest({ ...base, format: 'openai' }, image);
let body = JSON.parse(r.body);
eq(r.url, 'https://x.test/v1/chat/completions', 'openai url');
eq(r.headers.Authorization, 'Bearer k', 'openai key');
eq(body.model, 'm', 'openai model trimmed');
eq(body.messages[0].content[1].image_url.url, 'data:image/png;base64,QUJD', 'openai image');
eq('temperature' in body || 'max_tokens' in body, false, 'openai sends no sampling limits');

r = VP.buildRequest({ ...base, format: 'openai', apiKey: '' }, image);
eq('Authorization' in r.headers, false, 'no key, no auth header');

r = VP.buildRequest({ ...base, format: 'anthropic' }, image);
body = JSON.parse(r.body);
eq(r.url, 'https://x.test/v1/messages', 'anthropic url');
eq([r.headers['x-api-key'], r.headers['anthropic-version']], ['k', '2023-06-01'], 'anthropic headers');
eq(body.messages[0].content[0].source, { type: 'base64', media_type: 'image/png', data: 'QUJD' }, 'anthropic image');
eq(body.messages[0].content[1].text, 'P', 'anthropic prompt');

r = VP.buildRequest({ ...base, format: 'gemini', baseUrl: 'https://g.test/v1beta', model: 'vendor/model-1' }, image);
body = JSON.parse(r.body);
eq(r.url, 'https://g.test/v1beta/models/vendor/model-1:generateContent', 'gemini url keeps slashes');
eq(r.headers['x-goog-api-key'], 'k', 'gemini key header');
eq(body.contents[0].parts[1].inline_data, { mime_type: 'image/png', data: 'QUJD' }, 'gemini image');

eq(JSON.parse(VP.buildRequest({ ...base, format: 'openai', prompt: '' }, image).body).messages[0].content[0].text, VP.DEFAULT_PROMPT, 'empty prompt falls back to default');

// ---- parseResponse ----
eq(VP.parseResponse('openai', { choices: [{ message: { content: 'hi' } }] }), 'hi', 'openai string');
eq(VP.parseResponse('openai', { choices: [{ message: { content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] } }] }), 'ab', 'openai parts');
eq(VP.parseResponse('anthropic', { content: [{ type: 'thinking', thinking: 'x' }, { type: 'text', text: 'hi' }] }), 'hi', 'anthropic skips thinking');
eq(VP.parseResponse('gemini', { candidates: [{ content: { parts: [{ text: 'x', thought: true }, { text: 'hi' }] } }] }), 'hi', 'gemini skips thoughts');
eq(VP.parseResponse('openai', null), '', 'no body');

// ---- describeError / presets ----
eq(VP.describeError(401, { error: { message: 'bad key' } }), 'The API key was rejected: bad key', 'openai-style error');
eq(VP.describeError(404, null, ''), 'Not found (check the base URL and model name)', 'bare 404');
eq(VP.describeError(503, null, 'down'), 'The server had an error: down', '5xx with text');
eq(VP.presetFor({ format: 'openai', baseUrl: 'https://api.openai.com/v1/' }).id, 'openai', 'preset found despite trailing slash');
eq(VP.presetFor({ format: 'openai', baseUrl: 'http://127.0.0.1:3425/v1' }), null, 'custom URL has no preset');
eq(new Set(VP.PRESETS.map((p) => p.id)).size, VP.PRESETS.length, 'preset ids unique');
eq(VP.PRESETS.every((p) => p.format in VP.FORMATS), true, 'preset formats valid');

// ---- normalizePseudocode ----
const P = VP.normalizePseudocode;
const wrap = (...body) => ['```pseudo', '\\begin{algorithm}', ...body, '\\end{algorithm}', '```'].join('\n');
eq(P('Here it is:\n```latex\n\\begin{algorithm}\n\\caption{排序}\n\\begin{algorithmic}\n\\Procedure{Sort}{$A$}\n\\For{$i = 1$ \\To $n$}\n\\State $x = 1$\n\\EndFor\n\\EndProcedure\n\\end{algorithmic}\n\\end{algorithm}\n```\nDone.'),
  wrap('\\caption{排序}', '\\begin{algorithmic}', '  \\Procedure{Sort}{$A$}', '    \\For{$i = 1$ \\To $n$}', '      \\State $x = 1$', '    \\EndFor', '  \\EndProcedure', '\\end{algorithmic}'),
  'prose and fence dropped, caption kept, re-indented');
eq(P('\\If{$a$}\n\\State $x$\n\\ElsIf{$b$}\n\\State $y$\n\\Else\n\\State $z$\n\\EndIf\n\\Return \\(x\\)'),
  wrap('\\begin{algorithmic}', '  \\If{$a$}', '    \\State $x$', '  \\ElsIf{$b$}', '    \\State $y$', '  \\Else', '    \\State $z$', '  \\EndIf', '  \\Return $x$', '\\end{algorithmic}'),
  'bare commands wrapped, else branches at the if level, \\( \\) to $');
eq(P('\\begin{algorithmic}[1]\n\\Repeat\n\\State $i = i + 1$\n\\Until{$i > n$}\n\\end{algorithmic}'),
  wrap('\\begin{algorithmic}[1]', '  \\Repeat', '    \\State $i = i + 1$', '  \\Until{$i > n$}', '\\end{algorithmic}'),
  'algorithmic only: numbering option kept, repeat closed by until');
eq(P('\\begin{algorithm}\\begin{algorithmic}\n\\State $a$\n\\end{algorithmic}\\end{algorithm}\n\n\\begin{algorithm}\n\\begin{algorithmic}\n\\State $b$\n\\end{algorithmic}\n\\end{algorithm}').split('```pseudo').length - 1, 2,
  'two algorithms become two blocks');
eq(P('\\Switch{$x$}\n\\Case{$1$}\n\\State $a$\n\\Case{$2$}\n\\State $b$\n\\Default\n\\State $c$\n\\EndSwitch\n\\State $d$'),
  wrap('\\begin{algorithmic}', '  \\Switch{$x$}', '    \\Case{$1$}', '      \\State $a$', '    \\Case{$2$}', '      \\State $b$', '    \\Default', '      \\State $c$', '  \\EndSwitch', '  \\State $d$', '\\end{algorithmic}'),
  'switch cases without \\EndCase');
eq(P('\\ForAll{each vertex $v \\in V$}\n\\State $x$\n\\EndFor').split('\n')[3], '  \\ForAll{vertex $v \\in V$}', 'a leading "each" in \\ForAll is dropped');
eq(P('Sorry, I cannot read this image.'), '', 'no pseudocode in the answer');
eq(P('<think>\\State x</think>'), '', 'reasoning ignored');
eq(VP.fitIntoLine(P('\\State $x$'), 'abc', 'def').startsWith('\n```pseudo'), true, 'block inserted mid-line starts on a new line');
eq(JSON.parse(VP.buildRequest({ ...VP.DEFAULT_SETTINGS, baseUrl: 'u', model: 'm' }, { base64: 'AA', mime: 'image/png' }, 'PSEUDO').body).messages[0].content[0].text, 'PSEUDO', 'prompt argument overrides settings.prompt');
eq(JSON.parse(VP.buildRequest({ ...VP.DEFAULT_SETTINGS, baseUrl: 'u', model: 'm' }, { base64: 'AA', mime: 'image/png' }).body).messages[0].content[0].text, VP.DEFAULT_PROMPT, 'settings.prompt is the default');

// ---- fixAiMarkdown ----
const A = VP.fixAiMarkdown;
eq(A('由 \\(E=mc^2\\) 可得：\n\\[\n\\int_0^1 x\\,dx = \\frac12\n\\]\n完'), '由 $E=mc^2$ 可得：\n$$\n\\int_0^1 x\\,dx = \\frac12\n$$\n完', 'ChatGPT \\( \\) and \\[ \\] on their own lines');
eq(A('1. 第一步\n   \\[\n   a^2+b^2=c^2\n   \\]'), '1. 第一步\n   $$\n   a^2+b^2=c^2\n   $$', 'display math under a list item keeps its indent');
eq(A('公式 \\[x^2\\] 在行内'), '公式 $$x^2$$ 在行内', 'one-line \\[ \\] inside text');
eq(A('\\[1\\] 见文献 \\[2\\]'), '\\[1\\] 见文献 \\[2\\]', 'escaped brackets around plain numbers stay');
eq(A('$$E=mc^2$$'), '$$\nE=mc^2\n$$', 'one-line $$ block split');
eq(A('**注意：**这里很重要，**结论。**之后'), '**注意**：这里很重要，**结论**。之后', 'bold ending in punctuation before text');
eq(A('**注意：** 这里'), '**注意：** 这里', 'bold followed by a space left alone');
eq(A('**$x$**后'), '**$x$**后', 'bold ending in math left alone');
eq(A('这是结论【4:0†source】。参见[citation:3]'), '这是结论。参见', 'ChatGPT and DeepSeek citation markers removed');
eq(A('a\u200bb\u00a0c'), 'ab c', 'zero-width and non-breaking spaces');
eq(A('• 一\n• 二'), '- 一\n- 二', 'bullet characters become list items');
eq(A('段落\n---\n下一段'), '段落\n\n---\n\n下一段'.replace('---\n\n', '---\n'), 'a rule under text no longer makes it a heading');
eq(A('---\ntitle: x\n---\n正文'), '---\ntitle: x\n---\n正文', 'front matter untouched');
eq(A('| a | b |\n|---|---|\n| 1 | 2 |'), '| a | b |\n|---|---|\n| 1 | 2 |', 'tables untouched');
eq(A('```python\nprint("\\(x\\)")  # $ y $\n```\n用 `\\(a\\)` 和 \\(b\\)'), '```python\nprint("\\(x\\)")  # $ y $\n```\n用 `\\(a\\)` 和 $b$', 'code blocks and inline code untouched');
eq(A('a\n\n\n\nb\n   \nc'), 'a\n\nb\n\nc', 'blank lines collapsed');
eq(A('文本 \\[链接\\]', { fromHtml: true }), '文本 \\[链接\\]', 'HTML-converted text keeps escaped brackets');
eq(A('普通文本，没有问题。'), '普通文本，没有问题。', 'plain text unchanged');

// ---- restoreMath / unwrapTex / looksLikeMarkdown ----
const maths = [{ tex: 'x^2', display: false }, { tex: '\\int f\n= 1', display: true }, { tex: 'y', display: true }];
eq(VP.restoreMath(`设 ${VP.mathToken(0)} 有\n\n  ${VP.mathToken(1)}\n\n行内 ${VP.mathToken(2)} 完`, maths),
  '设 $x^2$ 有\n\n  $$\n  \\int f\n  = 1\n  $$\n\n行内 $$y$$ 完', 'tokens restored, display block keeps indent');
eq(VP.mathToken(10), 'VPMATHBAX', 'tokens are letters only');
eq(VP.unwrapTex('\\[a\\]'), { tex: 'a', display: true }, 'unwrap \\[ \\]');
eq(VP.unwrapTex('$b$', true), { tex: 'b', display: false }, 'unwrap $ $');
eq(VP.unwrapTex('c', true), { tex: 'c', display: true }, 'bare tex keeps the hint');
eq([VP.looksLikeMarkdown('## 标题'), VP.looksLikeMarkdown('普通句子。'), VP.looksLikeMarkdown('用 \\(x\\)')], [true, false, true], 'looksLikeMarkdown');

// ---- Figure Suite ----
const G = VP.normalizeFigureSource;
eq(G('Here is the figure:\n```\ntree\n  5\n    3\n    8\n```\nHope it helps.'), 'tree\n  5\n    3\n    8', 'fence and prose dropped');
eq(G('<think>array?</think>Sure.\narray A\n  1 2 3   \n\n\n\ngraph\n  a -> b'), 'array A\n  1 2 3\n\ngraph\n  a -> b', 'prose before the first block dropped, blank lines collapsed');
eq(G('I cannot see a figure.'), '', 'no figure source');
eq(VP.figurePrompt('', 'REF').endsWith('# Figure Suite syntax reference\n\nREF'), true, 'reference appended');
eq(VP.figurePrompt('', 'REF').startsWith(VP.FIGURE_PROMPT), true, 'default instruction');
eq(VP.figureRetryPrompt('I', 'R', 'tree\n  x', [{ line: 2, msg: 'bad' }]).includes('Line 2: bad'), true, 'retry lists the problems');
eq(VP.DEFAULT_SETTINGS.figurePrompt, VP.FIGURE_PROMPT, 'figure prompt setting');
const img = { base64: 'AA', mime: 'image/png' };
const thinkA = JSON.parse(VP.buildRequest({ ...VP.DEFAULT_SETTINGS, format: 'anthropic', baseUrl: 'u', model: 'm' }, img, 'p', { think: true }).body);
eq([thinkA.thinking.type, thinkA.thinking.budget_tokens < thinkA.max_tokens], ['enabled', true], 'anthropic thinking request');
eq('thinking' in JSON.parse(VP.buildRequest({ ...VP.DEFAULT_SETTINGS, format: 'anthropic', baseUrl: 'u', model: 'm' }, img, 'p').body), false, 'no thinking by default');
eq(JSON.parse(VP.buildRequest({ ...VP.DEFAULT_SETTINGS, format: 'gemini', baseUrl: 'u', model: 'm' }, img, 'p', { think: true }).body).generationConfig.thinkingConfig.thinkingBudget > 0, true, 'gemini thinking request');
eq(Object.keys(JSON.parse(VP.buildRequest({ ...VP.DEFAULT_SETTINGS, baseUrl: 'u', model: 'm' }, img, 'p', { think: true }).body)).sort(), ['messages', 'model', 'stream'], 'openai request unchanged');

// Every block the normalizer writes must parse in Pseudocode Suite without raw (unknown) lines.
const psDir = path.join(__dirname, '..', '..', 'pseudocode-suite', 'src');
if (fs.existsSync(psDir)) {
  const ps = { exports: {} };
  new Function('module', `${fs.readFileSync(path.join(psDir, 'core.js'), 'utf8')}\nmodule.exports = PS;`)(ps);
  const PS = ps.exports;
  const sample = P('\\begin{algorithm}\n\\caption{Heap}\n\\begin{algorithmic}\n\\Procedure{Max-Heapify}{$A, i$}\n\\State $l =$ \\Call{Left}{$i$}\n\\If{$l \\le n$ and $A[l] > A[i]$}\n\\State $\\mathit{largest} = l$ \\Comment{左孩子}\n\\Else\n\\State $\\mathit{largest} = i$\n\\EndIf\n\\While{$x \\ne \\textsc{nil}$}\n\\State $x = x.\\mathit{next}$\n\\EndWhile\n\\EndProcedure\n\\end{algorithmic}\n\\end{algorithm}');
  const model = PS.parseLatex(sample.replace(/^```pseudo\n|\n```$/g, ''));
  let raw = 0;
  PS.walk(model.nodes, (n) => { if (n.type === 'raw') raw++; });
  eq([model.caption, model.nodes.length, raw], ['Heap', 1, 0], 'Pseudocode Suite parses the block');
}

// ---- images already in a note
const E = (line) => VP.findImageEmbeds(line).map((e) => [e.link, e.external, line.slice(e.from, e.to)]);
eq(E('see ![[Pasted image 20261214.png]] here'), [['Pasted image 20261214.png', false, '![[Pasted image 20261214.png]]']], 'wiki embed');
eq(E('![[shot.PNG|400]] and ![[notes.md]] and ![[a.jpg#x]]'), [['shot.PNG', false, '![[shot.PNG|400]]'], ['a.jpg', false, '![[a.jpg#x]]']], 'size, notes skipped, subpath');
eq(E('![alt](img/my%20shot.png "t")'), [['img/my shot.png', false, '![alt](img/my%20shot.png "t")']], 'markdown embed decoded, title dropped');
eq(E('![](<img/a b.webp>)'), [['img/a b.webp', false, '![](<img/a b.webp>)']], 'angle-bracket path');
eq(E('![x](https://example.org/render?id=3)'), [['https://example.org/render?id=3', true, '![x](https://example.org/render?id=3)']], 'web image without extension');
eq(E('[link](a.png) ![[doc.pdf]]'), [], 'links and pdfs are not images');
const embeds = VP.findImageEmbeds('![[a.png]] text ![[b.png]]');
eq([VP.pickEmbed(embeds, 3).link, VP.pickEmbed(embeds, 10).link, VP.pickEmbed(embeds, 13)], ['a.png', 'a.png', null], 'pick by cursor');
eq(VP.pickEmbed(VP.findImageEmbeds('intro ![[a.png]]'), 0).link, 'a.png', 'single embed on the line');
eq([VP.joinPath('notes/week1', './img/a.png'), VP.joinPath('notes/week1', '../a.png'), VP.joinPath('', 'a.png'), VP.joinPath('x', '/abs/a.png')],
  ['notes/week1/img/a.png', 'notes/a.png', 'a.png', 'abs/a.png'], 'relative paths');

// ---- detecting the kind
const all = ['markdown', 'pseudocode', 'figure'];
eq(['figure', 'Pseudocode.', '**text**', 'It is a figure (a tree).', '<think>maybe text</think>\nfigure', 'diagram', 'figure'].map((a, i) => VP.parseKind(a, i === 6 ? ['markdown'] : all)),
  ['figure', 'pseudocode', 'markdown', 'figure', 'figure', 'markdown', 'markdown'], 'parse kind');
eq([VP.detectPrompt(all).includes('- figure:'), VP.detectPrompt(['markdown', 'pseudocode']).includes('figure:')], [true, false], 'prompt offers only enabled kinds');
eq(VP.DEFAULT_SETTINGS.embedAction, 'below', 'embed default keeps the image');
eq([VP.fitAsBlock('A\nB', '# W1\n', '\nnext'), VP.fitAsBlock('A', 'x ', ' y'), VP.fitAsBlock('A', '', ''), VP.fitAsBlock('A', 'p\n\n', '\n\nq')],
  ['\nA\nB\n', '\n\nA\n\n', 'A', 'A'], 'fit as block');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
