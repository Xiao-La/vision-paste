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


// ---- the "picture" kind
const four = ['markdown', 'pseudocode', 'figure', 'picture'];
eq([VP.parseKind('picture', four), VP.parseKind('Picture.', ['markdown', 'picture']), VP.parseKind('picture', all)], ['picture', 'picture', 'markdown'], 'picture kind');
eq([VP.detectPrompt(four).includes('a picture, not a figure'), VP.detectPrompt(['markdown', 'picture']).includes('not a figure')], [true, false], 'picture rule only next to figure');

// ---- requests: switching reasoning off
const bodyOf = (format, opts) => JSON.parse(VP.buildRequest({ ...VP.DEFAULT_SETTINGS, format, baseUrl: 'u', model: 'm' }, img, 'p', opts).body);
eq([bodyOf('anthropic', { think: false }).thinking.type, bodyOf('openai', { think: false }).thinking.type, bodyOf('gemini', { think: false }).generationConfig.thinkingConfig.thinkingBudget], ['disabled', 'disabled', 0], 'direct request switches');
eq(['anthropic', 'openai', 'gemini'].map((f) => JSON.stringify(bodyOf(f, { think: false, plain: true })).match(/thinking/g)), [null, null, null], 'plain leaves the switches out');
eq(['anthropic', 'openai', 'gemini'].map((f) => JSON.stringify(bodyOf(f, { think: false, plain: true })).includes(VP.DIRECT_HINT)), [true, true, true], 'plain keeps the hint');
eq([VP.isTruncated('anthropic', { stop_reason: 'max_tokens' }), VP.isTruncated('openai', { choices: [{ finish_reason: 'length' }] }), VP.isTruncated('gemini', { candidates: [{ finishReason: 'MAX_TOKENS' }] }), VP.isTruncated('openai', { choices: [{ finish_reason: 'stop' }] }), VP.isTruncated('openai', null)], [true, true, true, false, false], 'truncation');

// ---- settings
const oldDefault = { prompt: 'mine', figurePrompt: '', model: 'x' };
eq([VP.readSettings(oldDefault).prompt, VP.readSettings(oldDefault).figurePrompt === VP.FIGURE_PROMPT, VP.readSettings(null).prompt === VP.DEFAULT_PROMPT], ['mine', true, true], 'own prompts kept, empty ones filled');
eq(Object.keys(VP.storedSettings(VP.readSettings({ prompt: 'mine' }))).filter((k) => /prompt/i.test(k)), ['prompt'], 'default prompts are not stored');
try {
  const was = { exports: {} };
  new Function('module', `${require('child_process').execSync('git show 1.4.0:src/core.js', { cwd: path.join(__dirname, '..'), stdio: ['ignore', 'pipe', 'ignore'] })}\nmodule.exports = VP;`)(was);
  const s = VP.readSettings(was.exports.DEFAULT_SETTINGS);
  eq([s.prompt === VP.DEFAULT_PROMPT, s.pseudoPrompt === VP.PSEUDOCODE_PROMPT, s.figurePrompt === VP.FIGURE_PROMPT], [true, true, true], 'defaults stored by 1.4.0 are upgraded');
} catch (e) { console.log('(tag 1.4.0 not available, upgrade test skipped)'); }

// ---- transcription cleanup
eq(N('• one\n• two'), '- one\n- two', 'bullets');
eq(N('text\n\n[figure]\n\nmore [figure] end').split(VP.FIGURE_MARK).length, 3, 'figure marks');
eq(N('| a | b |\n|---|---|\n| $|x|$ | 1 |').split('\n')[2], '| $\\vert x\\vert$ | 1 |', 'pipes in table math');
eq(N('We have $$\na=b\n$$').includes('\n$$'), true, 'display math closes on its own line');
eq(N('$0<p<1$ and $x>2$'), '$0<p<1$ and $x>2$', 'comparisons are not tags');

eq(N('• Zero Extension\n  • 01110101 filled\n    • 0000000001110101&emsp;&emsp;&emsp;&emsp;{{8{a7}}a71110101}\n• Sign'), '- Zero Extension\n    - 01110101 filled\n        - 0000000001110101 {{8{a7}}a71110101}\n- Sign', 'two-space nesting and gap entities');
eq(N('•Zero\n    •01110101 filled'), '- Zero\n    - 01110101 filled', 'bullets without a space');
eq(N('1. a\n   - b\n     more\n2. c\n\ntext\n    - d'), '1. a\n    - b\n      more\n2. c\n\ntext\n- d', 'numbered parents, continuation lines');
eq(N('- a\n    - b\n        - c\n    - d'), '- a\n    - b\n        - c\n    - d', 'four-space nesting stays');
eq(N('- a\n\n  ```c\n  - x;\n    y&nbsp;z\n  ```\n- b'), '- a\n\n  ```c\n  - x;\n    y&nbsp;z\n  ```\n- b', 'code inside a list stays');
eq(N('- a\n  - b\n\n    $$\n    x=1\n    $$'), '- a\n    - b\n\n      $$\n      x=1\n      $$', 'math moves with its item');

// ---- figure source repairs
eq(G('graph box\n  i (0,3) "a"'), 'graph shape=box\n  i (0,3) "a"', 'shape written as name');
eq(G('tree\n  S\n    "\\\\text{she}"'), 'tree\n  S\n    "\\text{she}"', 'doubled backslash');
eq(G('graph\n  r (0,0) "Rain\\\\{\\\\text{none}\\\\}" box'), 'graph\n  r (0,0) "Rain\\\\\\{\\text{none}\\}" box', 'line break before a brace');
eq(G('graph\n  r (0,0) "\\alpha = 3 \\\\ \\beta = 2" box'), 'graph\n  r (0,0) "\\alpha = 3 \\\\ \\beta = 2" box', 'real line break untouched');
eq(G('tree\n  \\forall x\n    \\langle 1,2 \\rangle box edge=\\le thick\n    1:2 edge=>\n    [G M P]\n  level: 0 c n'), 'tree\n  "\\forall x"\n    "\\langle 1,2 \\rangle" box edge=\\le thick\n    1:2 edge=>\n    [G M P]\n  level: 0 c n', 'tree labels quoted');
eq(G('graph\n  v1 (0,2) above=v_1\n  a (1,2) "a" left\n  s (0,0) "0" gray below=s\n  t (1,0) "t" circle@tan\n  y (2,0) "y" below="\\text{free}"@blue'),
  'graph\n  v1 (0,2) "" point above=v_1\n  a (1,2) "a"\n  s (0,0) "0" gray below=s\n  t (1,0) "t" circle tan\n  y (2,0) "y" below="\\text{free}"', 'node lines');
eq(G('graph\n  r -- m "p" left\n  a -> c above'), 'graph\n  r -- m "p"\n  a -> c above', 'edge label side');
eq(G('array A\n  1 2\n  index: none'), 'array A index=none\n  1 2', 'index switch moved to the header');
eq(VP.problemScore([{ warn: true }, { warn: true }]) < VP.problemScore([{ msg: 'x' }]), true, 'errors outweigh warnings');

// ---- leftover placeholders
{
  const tag = (x) => `⏳ Transcribing image… (${x})`;
  const note = `a ![[p.png]]\n\n${tag('m1')}\nb ${tag('m2')} c\n\n${tag('m3')}`;
  eq(VP.leftovers(note, new Set([tag('m2')])).map((l) => l.embed), [2, -1], 'the image a placeholder belongs to; one in use is skipped');
  eq(VP.removeLeftovers(note), 'a ![[p.png]]\nb  c\n\n', 'removed, with the blank line put before them');
  eq(VP.removeLeftovers('⏳ Transcribing image… is what it says'), '⏳ Transcribing image… is what it says', 'only real placeholders');
  eq([VP.testVerdict('4 729.', 4729, '1.0'), VP.testVerdict('I cannot see', 4729, '1.0').startsWith('answers, but')], ['works and reads images (1.0 s)', true], 'connection test verdict');
}

// ---- asking: what goes wrong and what is done about it
(async () => {
  const ok = (text, extra) => ({ status: 200, json: { content: [{ type: 'text', text }], ...extra } });
  const st = { ...VP.DEFAULT_SETTINGS, format: 'anthropic', baseUrl: 'http://x', model: 'm' };
  const run = async (answers, opts) => {
    const sent = [];
    const send = async (request, seconds) => { sent.push({ body: JSON.parse(request.body), seconds }); const a = answers[sent.length - 1]; if (a instanceof Error || (a && a.timeout)) throw a; return a; };
    let out; try { out = await VP.ask(send, async () => {}, st, img, 'p', opts); } catch (e) { out = e.message; }
    return { out, n: sent.length, sent };
  };
  let r = await run([{ status: 400, json: { error: { message: 'thinking: unknown' } } }, ok('hi')], { think: false });
  eq([r.out, r.n, 'thinking' in r.sent[1].body], [{ text: 'hi', truncated: false, how: 'plain', brief: false }, 2, false], 'switch rejected: asked without it');
  r = await run([{ status: 400, json: { error: 'no images' } }, { status: 400, json: { error: 'no images' } }], { think: false });
  eq([r.n, /no images/.test(r.out)], [2, true], 'a real 400 is reported');
  r = await run([{ status: 502, json: null, text: 'bad gateway' }, ok('hi')], { think: false });
  eq([r.out.text, r.n], ['hi', 2], 'server error retried');
  r = await run([ok(''), ok('<think>x</think>')], { think: false });
  eq([r.out, r.n], ['The model returned no text.', 2], 'empty twice');
  r = await run([{ status: 401, json: {} }], { think: false });
  eq([r.n, /API key/.test(r.out)], [1, true], 'a rejected key is not retried');
  r = await run([{ timeout: true }], { think: false, seconds: 7 });
  eq([r.n, r.sent[0].seconds, r.out], [1, 7, 'The model did not answer within 7 seconds.'], 'timeout is not repeated');
  r = await run([new Error('ECONNREFUSED'), new Error('ECONNREFUSED')], { think: false });
  eq([r.n, /Could not reach/.test(r.out)], [2, true], 'unreachable server');
  r = await run([ok('half', { stop_reason: 'max_tokens' })], { think: false });
  eq(r.out.truncated, true, 'truncation reported');

  // thinking switches by model: what each Claude generation takes
  const bad = { status: 400, json: { error: { message: 'thinking.type' } } };
  const steps = async (model, answers, opts) => {
    const sent = [];
    const send = async (request) => { const b = JSON.parse(request.body); sent.push([(b.thinking && b.thinking.type) || '', (b.output_config && b.output_config.effort) || ''].join('/')); return answers[sent.length - 1]; };
    const out = await VP.ask(send, async () => {}, { ...st, model }, img, 'p', opts);
    return [sent, out.how];
  };
  eq(await steps('claude-opus-5-6', [ok('x')], { think: true }), [['adaptive/'], 'adaptive'], 'new Claude: adaptive thinking');
  eq(await steps('claude-opus-5-6', [bad, ok('x')], { think: false }), [['disabled/', '/low'], 'effort'], 'new Claude: little effort where thinking cannot be turned off');
  eq(await steps('claude-haiku-4-5-20251001', [bad, ok('x')], { think: true, brief: true }), [['enabled/low', 'enabled/'], 'enabled'], 'Claude 4.5: a budget');
  eq(await steps('anthropic/claude-sonnet-4.6', [bad, bad, ok('x')], { think: true }), [['adaptive/', 'enabled/', '/'], 'plain'], 'a gateway that knows no switch');
  eq(await steps('deepseek-v4', [ok('x')], { think: true }), [['enabled/'], 'enabled'], 'other models keep the budget');
  eq(await steps('claude-opus-5-6', [ok('x')], { think: false, how: 'effort' }), [['/low'], 'effort'], 'what worked last time is used at once');
  eq(['claude-3-7-sonnet-latest', 'claude-sonnet-4-20250514', 'claude-opus-4-1', 'claude-opus-4-8', 'claude-haiku-5-5'].map((model) => VP.thinkSteps({ format: 'anthropic', model }, true)[0]), ['enabled', 'enabled', 'enabled', 'adaptive', 'adaptive'], 'first choice by generation');

  // the backup model
  const later = (ms, v) => () => new Promise((res, rej) => setTimeout(() => (v instanceof Error ? rej(v) : res(v)), ms));
  const pause = (ms) => new Promise((res) => setTimeout(res, ms));
  let asked = 0;
  const counted = (fn) => () => { asked++; return fn(); };
  eq([await VP.firstAnswer(later(5, 'main'), counted(later(1, 'backup')), pause, 0.04), (await pause(60), asked)], ['main', 0], 'a quick main model needs no backup');
  eq(await VP.firstAnswer(later(200, 'main'), later(5, 'backup'), pause, 0.01), 'backup', 'slow main model');
  eq(await VP.firstAnswer(later(40, 'main'), later(200, 'backup'), pause, 0.01), 'main', 'the main model may still win');
  eq(await VP.firstAnswer(later(1, new Error('down')), later(5, 'backup'), pause, 9), 'backup', 'failed main model: backup at once');
  eq(await VP.firstAnswer(later(1, new Error('main down')), later(1, new Error('backup down')), pause, 9).catch((e) => e.message), 'main down', 'both fail');
  eq(await VP.firstAnswer(later(30, new Error('main down')), later(1, new Error('backup down')), pause, 0.005).catch((e) => e.message), 'main down', 'backup fails first');

  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();

// ---- found on random pages of slides and textbooks ----
eq(N('> 证明: \\(a\\)\n> \\[\nx = 1\n\\]\n> 完'), '> 证明: $a$\n> $$\n> x = 1\n> $$\n> 完', 'display math in a quote keeps the quote mark on every line');
eq(N('> $$x = 1$$'), '> $$\n> x = 1\n> $$', 'one-line display math in a quote');
eq(N('| C | D |\n|---|---|\n| 0 | X | no change |\n| 1 | 0 | Q |'), '| C | D |  |\n|---|---| --- |\n| 0 | X | no change |\n| 1 | 0 | Q |', 'a header narrower than its rows is widened');
eq(N('| a | b |\n|---|---|\n| $|x|$ | 1 |'), '| a | b |\n|---|---|\n| $\\vert x\\vert$ | 1 |', 'a bare | in math is not taken for an extra column');
eq(N('- •Monocytes\n- • Mast cells'), '- Monocytes\n- Mast cells', 'a bullet copied after the list mark is dropped');
eq(N('➢ The Master Theorem\n\n1. If'), 'The Master Theorem\n\n1. If', 'the arrow in front of a title is dropped');
eq(N('**➢ Introduction**\n\n# ▶ Insert\n\n▶ **BFS**'), '**Introduction**\n\n# Insert\n\n**BFS**', 'also inside bold and headings');
eq(N('➢ one\n➢ two'), '- one\n- two', 'several lines with the same arrow are a list');
eq(N('证毕 ■\n\n■'), '证毕 ■\n\n■', 'an end-of-proof square stays');
eq(N('in \\textit{Science}. [\\textbf{Hint}: $\\textit{key} = 1$]'), 'in *Science*. [**Hint**: $\\textit{key} = 1$]', 'TeX text commands outside math become Markdown');
eq(N('$&$ and $50%$ and $a \\& b$'), '$\\&$ and $50\\%$ and $a \\& b$', 'stray & and % in a formula are escaped');
eq(N('$\\begin{matrix} a & b \\end{matrix}$'), '$\\begin{matrix} a & b \\end{matrix}$', 'the & of an environment stays');
eq(N('$$\nx = 1. \\qquad (7.94)\n$$'), '$$\nx = 1. \\tag{7.94}\n$$', 'an equation number becomes a tag');
eq(N('$$\nx = 1\n$$\n(5.73)\n\nwhere'), '$$\nx = 1 \\tag{5.73}\n$$\n\nwhere', 'an equation number below the formula becomes a tag');
eq(N('$$\nx = 1 \\tag{1}\n$$\n\n(2)'), '$$\nx = 1 \\tag{1}\n$$\n\n(2)', 'a formula gets one tag only');
eq(N('$$\na = 1\n$$\n\n(a) Show'), '$$\na = 1\n$$\n\n(a) Show', 'a question letter is no equation number');
eq(N('第 6 题 . . . . . . . . . 89'), '第 6 题 … 89', 'dot leaders are shortened');
eq(N('[Lab 4 行为建模](Lab 4 行为建模) [a](https://a.b)'), 'Lab 4 行为建模 [a](https://a.b)', 'a link without an address becomes text');
eq(N('** —From Simulation**'), '**—From Simulation**', 'spaces inside bold markers go');
eq(N('**a** b **c**'), '**a** b **c**', 'text between two bold parts is left alone');
eq(N('**Short Answer --**Write'), '**Short Answer** --Write', 'bold ending in dashes');
eq(N('**注意：**后文，**（一）**后文'), '**注意**：后文，**（一）** 后文', 'bold ending in punctuation or a bracket');
eq(VP.parseKind('text', ['markdown', 'figure']), 'markdown', 'kind word text');

eq(N('2. For any events $A, B$, P(A \\setminus B) = P(A) - P(A \\cap B).'), '2. For any events $A, B$, $P(A \\setminus B) = P(A) - P(A \\cap B)$.', 'a formula without its $ gets them');
eq(N('- x \\in A holds, and a \\le b 时'), '- $x \\in A$ holds, and $a \\le b$ 时', 'also in a list and before Chinese');
eq(N('C:\\Program Files\\Java and `x \\in A`'), 'C:\\Program Files\\Java and `x \\in A`', 'paths and code are no formulas');
eq(N('| a | b |\n|---|---|\n| $$\\frac{1}{2}$$ | 1 |'), '| a | b |\n|---|---|\n| $\\displaystyle \\frac{1}{2}$ | 1 |', 'display math inside a table cell');

eq(N('- – $c$ is the image\n- –5 stays'), '- $c$ is the image\n- –5 stays', 'a dash copied after the list mark is dropped');
eq(N('$a$ \\quad $b \\quad c$'), '$a$ $b \\quad c$', '\\quad between formulas becomes a space');
eq(N('| a | b |\n|---|---|\n| $\\begin{array}{|c|}\\hline x \\\\ y \\\\ \\hline\\end{array}$ | 1 |'), '| a | b |\n|---|---|\n| $\\boxed{\\begin{array}{c} x \\\\ y \\\\ \\end{array}}$ | 1 |', 'a box drawn with array rules in a table cell');
eq(N('3. ```\n   a\n     • b\n   ```\n\n• c'), '3. ```\n   a\n     • b\n   ```\n\n- c', 'a code block that starts behind a list number');

const figureOf = (t) => VP.normalizeFigureSource(t).replace(/^```\w+\n|\n```$/g, '');
eq(figureOf('tree shape=circle\n  11 black\n    2 lightgray\n      1 grey below=y'), 'tree shape=circle\n  11 black\n    2 light\n      1 gray below=y', 'unknown colour names in a tree become known ones');
eq(figureOf('graph\n  a (0,0) "cyan" cyan\n  a -> b "x" color=darkred'), 'graph\n  a (0,0) "cyan" lightblue\n  a -> b "x" color=red', 'also in a graph, while labels stay');
eq(figureOf('array A\n  5@lightgray 2 4'), 'array A\n  5@light 2 4', 'and for coloured cells');

eq(figureOf('array A\n  silver gold 3@grey'), 'array A\n  silver gold 3@gray', 'words in an array are values, not colours');
eq(N('- ```a``` b\n\n• c'), '- ```a``` b\n\n- c', 'a code span in a list item opens no block');

eq(VP.normalizePseudocode('\\begin{algorithmic}\n\\State $c =$ \\Call{F}{$a$}\n  \\State \\hspace{2em} $+$ \\Call{F}{$b$}\n\\State \\hspace{1em} $d = 1$\n\\end{algorithmic}').match(/\\State/g).length, 2, 'a wrapped statement is joined, an indented one is not');

eq(N('```text\nF(x)\n1 if x == 1\n2   return x\n3 return 0\n\nG(x)\n1 a\n2   b\n```'), '```text\nF(x)\nif x == 1\n  return x\nreturn 0\n\nG(x)\na\n  b\n```', 'printed line numbers are dropped from code');
eq(N('```\n1  a\n2  b\n3  c\n4  d\n5  e\n6  f\n7  g\n8  while x\n9      h\n10     i\n11 j\n```'), '```\na\nb\nc\nd\ne\nf\ng\nwhile x\n    h\n    i\nj\n```', 'line numbers in a column of their own');
eq(N('```\n1 2 3\n4 5 6\n7 8 9\n```\nb'), '```\n1 2 3\n4 5 6\n7 8 9\n```\nb', 'numbers that do not count the lines stay');
eq(N('```\nx = [\n1 a\n2 b\n3 c\n]\n```\nb'), '```\nx = [\n1 a\n2 b\n3 c\n]\n```\nb', 'numbers inside other code stay');

eq(N('```\n第一行\n- 列表\n    - $x$\n```'), '第一行\n- 列表\n    - $x$', 'a bare fence around Markdown is still dropped');
eq(N('```text\nif a:\n    b()\n```'), '```text\nif a:\n    b()\n```', 'an image of nothing but code keeps its fence');

eq(N('```text\nx = -\\infty\nif u \\in S\n  a_1 \\le \\foo{b}\n```'), '```text\nx = -∞\nif u ∈ S\n  a_1 ≤ \\foo{b}\n```', 'LaTeX symbols in pseudocode become characters');
eq(N('```java\nString s = "\\in";\n```\na'), '```java\nString s = "\\in";\n```\na', 'program code is left alone');
eq(N('a\n\n![ripple](image)\n\nb ![x](https://a.b/c.png)'), 'a\n\n*[figure]*\n\nb ![x](https://a.b/c.png)', 'an invented image link becomes the figure mark');

eq(N('when $A \\cap B = $ for $i$, not $5 and $6'), 'when $A \\cap B =$ for $i$, not $5 and $6', 'a space before the closing $ is trimmed in math only');

eq(figureOf('tree\n  2\n    5\n      7'), 'tree\n  2\n    5\n      7', 'a tree without a fork does not tell its sides');
eq(figureOf('tree\n  15\n    6\n      3\n      7\n        13\n          9\n    18'), 'tree\n  15\n    6\n      3\n      7\n        _\n        13\n          9\n          _\n    18', 'a lone child of a search tree is put on its side');
eq(figureOf('tree\n  16\n    14\n      8\n      7\n        1\n    10\n      9\n      3'), 'tree\n  16\n    14\n      8\n      7\n        1\n        _\n    10\n      9\n      3', 'the last child in a heap goes left');
eq(figureOf('tree\n  4\n    3\n      2\n        1\n    2\n    1'), 'tree\n  4\n    3\n      2\n        1\n    2\n    1', 'a recursion tree stays as it is');
eq(figureOf('tree\n  y black\n    x\n      \\alpha\n      \\beta\n    \\gamma'), 'tree\n  y black\n    x\n      \\alpha none\n      \\beta none\n    \\gamma none', 'Greek letters below a node are subtrees without an outline');
eq(figureOf('tree\n  _\n    _\n    _ box'), 'tree\n  ""\n    _\n    "" box', 'an empty slot with children is a node without a label');
eq(figureOf('tree\n  a b hl'), 'tree\n  "a b" hl', 'hl is an option, not part of the label');
eq(figureOf('array A\n  index=left\n  _ gray 3'), 'array A index=left vertical\n  _@gray 3', 'index on its own line, and a shaded empty cell');
eq(figureOf('graph\n  a -> b\n  text (2,0) "S" gray\n  text "note" below\n  b -> c\narray A\n  1'), 'graph\n  a -> b\n  note1 (2,0) "S" none\n  b -> c\ntext "note"\narray A\n  1', 'text inside a graph');

const chain = (n) => `graph\n${Array.from({ length: n }, (_, i) => `  a${i} -> a${i + 1} "x -- y"`).join('\n')}`;
eq([chain(6), chain(7), chain(40), `${chain(9)}\narray A\n  1`, 'tree\n  1\n    2', 'text "a"'].map((x) => String(VP.checkKind(x))).join(), 'drawing,edges,edges,drawing,drawing,null', 'graphs are checked by their edges, the rest by the drawing');
eq(VP.figureParts('graph\n  a -> b -- c "x -> y"\n  rank: a -> b\ntree\n  1').edges, 2, 'edges in labels and directives do not count');
eq(VP.sameGraphs(chain(9), chain(8)), true, 'a check may drop an edge');
eq(VP.sameGraphs(chain(9), chain(3)), false, 'but not most of the drawing');
eq(VP.sameGraphs(chain(9), `${chain(9)}\narray A\n  1`), false, 'nor add a block');

eq(VP.figurePrompt(VP.FIGURE_PROMPT, 'a -> b hl') === VP.figurePrompt('', 'a -> b hl'), true, 'the default prompt gets the rules for newer syntax');
eq(VP.figurePrompt('', 'a -> b hl').includes('broad coloured ring') && !VP.figurePrompt('', 'nothing').includes('broad coloured ring'), true, 'only when the installed Figure Suite knows it');
eq(VP.figurePrompt('Draw it.', 'a -> b hl').includes('broad coloured ring'), false, 'a prompt of your own stays as written');

// slips that cost whole figures
eq(figureOf('figure cols=2\npanel (a) caption\ngraph unit=50\ns (0,0) "0" black\ns -> b 0\n</br>'), 'figure cols=2\npanel (a)\ngraph unit=50\n  s (0,0) "0" black\n  s -> b 0', 'a body without indentation, the word caption, a stray tag');
eq(figureOf('array S\n  size=14\n  15 6 2\n  ptr: S.top=3 i=1 Q.\\text{head}=2 below'), 'array S size=14\n  15 6 2\n  ptr: S.top 3 i=1 Q.\\text{head} 2 below', 'options on their own line, pointer names with a dot');
eq(figureOf('array A index=above\n  _ 2 4 _\n  index: 9 10\n  shade: 9..10 gray'), 'array A index=above start=8\n  _ 2 4 _\n  shade: 9..10 gray', 'printed indices become the indices');
eq(figureOf('array A\n  2 4\n  index: 1 3'), 'array A\n  2 4\n  index: 1 3', 'other index labels stay');
eq(figureOf('graph\n  n1 (0,0) "2" w=2 gray\n  n2 (1,0) "3" label=above=v\n  n1 left=x_1\n  n1 -- n2 11 right\n  above: n2 "P"'), 'graph\n  n1 (0,0) "2" gray left=x_1\n  n2 (1,0) "3" above=v above="P"\n  n1 -- n2 11', 'a node named twice, sides on edge labels, remarks as directives');
eq(figureOf('tree\n  s "H"\n    "a" ... "b"\n    x edge=left\n    y edge=0\n  level: 0 1 hl=gray'), 'tree\n  "H" left=s\n    "a"\n    "\\cdots" none\n    "b"\n    x\n    y edge=0\n  level: 0 1', 'tree lines with a name, several children, a side');
eq(figureOf('table M\n  rows: a b\n  cols: 1 2\n  1 2\n  3 4\n  shade: (0,0) (1,1) lightgray\nlink\n  M[(1,2)] -> M[(2,1)] hl=gray'), 'table M\n  rows: a b\n  cols: 1 2\n  1 2\n  3 4\n  shade: (1,1) (2,2) light\nlink\n  M[1,2] -> M[2,1] color=gray', 'table cells counted from 0');
eq(figureOf('text "\\\\text{Total: } \\\\Theta(n^2)"\narray A\n  1'), 'text "\\text{Total: } \\Theta(n^2)" math\narray A\n  1', 'a formula without $ in a text block');
eq(figureOf('text "the list a_1 is sorted"\narray A\n  1'), 'text "the list a_1 is sorted"\narray A\n  1', 'words stay text');
eq(figureOf('graph\n  a -> b hl=gray\n  group: a b gray\ngraph\n  a -> b\n  group: a b gray'), 'graph\n  a -> b hl=gray\n  group: a b light\ngraph\n  a -> b\n  group: a b gray', 'gray highlights stay visible on groups');
eq(VP.applyHints('graph unit=50 r=16\n  a -> b', [{ line: 1, msg: 'graph r=16 is too small for the labels (they need about r=27)' }]), 'graph unit=50 r=27\n  a -> b', 'a complaint that names its cure');

const two = VP.buildRequest({ format: 'anthropic', baseUrl: 'http://x/v1', model: 'm' }, [{ base64: 'A', mime: 'image/png' }, { base64: 'B', mime: 'image/png' }], 'p', { think: true, brief: true });
eq([JSON.parse(two.body).messages[0].content.map((c) => c.type), JSON.parse(two.body).output_config], [['image', 'image', 'text'], { effort: 'low' }], 'two images, little effort');

// a comparison that rebuilds the figure instead of correcting it
{
  const column = 'array A vertical index=none\n  329\n  355\n  436\n  457\n  657\n  720\n  shade: 1 gray';
  eq(VP.bigChange(column, column.replace('shade: 1 gray', 'shade: 2 gray')), false, 'a small correction is no rebuild');
  eq(VP.bigChange(column, 'array A vertical index=none\n  3 2 9\n  3 5 5\n  4 3 6\n  4 5 7\n  6 5 7\n  7 2 0\n  shade: 1 gray'), true, 'numbers lost: a rebuild');
  eq(VP.bigChange('array\n  1 2\narray\n  3 4', 'graph\n  a\n  b\n  a -> b'), true, 'other blocks: a rebuild');
  eq(VP.bigChange('graph\n  a\n  b\n  a -> b', 'graph\n  a\n  b\n  c\n  a -> b\n  b -> c\n  c -> a'), true, 'twice as long: a rebuild');
  eq([VP.choice('B'), VP.choice('Drawing A misses a node, so: A'), VP.choice('neither')], ['B', 'A', ''], 'reads the chosen letter');
}

/* ---- regressions: row breaks, fences, lists, embeds, placeholder ---- */
{
  const matrix = '$$\n\\begin{aligned}\na &= b \\\\[4pt]\nc &= d \\\\[2pt]\n\\end{aligned}\n$$\n\nand \\(x\\)';
  eq(VP.normalizeMarkdown(matrix), matrix.replace('\\(x\\)', '$x$'), 'row break \\\\[4pt] is not a formula start');
  eq(VP.fixAiMarkdown('\\[\na=1 \\\\[4pt]\nb=2\n\\]'), '$$\na=1 \\\\[4pt]\nb=2\n$$', 'AI text: row break inside \\[ \\]');
  eq(VP.fixAiMarkdown('so \\[x^2\\] and \\(y\\)\\(z\\)'), 'so $$x^2$$ and $y$$z$', 'AI text: delimiters next to each other');
  eq(VP.normalizeMarkdown('- $$\n  x=1\n  $$\n- next\n\ntext $y$ end'), '- $$\n  x=1\n  $$\n- next\n\ntext $y$ end', 'display math right behind a list mark');
  eq(VP.splitDisplayMath('1. $$\nx=1\n$$\nend'), '1. $$\n   x=1\n   $$\nend', 'flush-left formula in a list item is indented');
  eq(VP.splitDisplayMath('```md\n```js\n$$x$$\n```\n$$y$$'), '```md\n```js\n$$x$$\n```\n$$\ny\n$$', '```js does not close a fence');
  eq(VP.fixListIndent('```md\n```js\n- a\n  - b\n```\n- a\n  - b'), '```md\n```js\n- a\n  - b\n```\n- a\n    - b', 'list indent outside the fence only');
  eq([['```'], ['```js', 'x', '```'], ['- ```js'], ['```x```'], ['```md', '```js']].map((l) => VP.insideFence(l)), [true, false, true, false, true], 'insideFence');
  eq(VP.fixAiMarkdown('👨\u200d👩\u200d👧 ❤\ufe0f\u200d🔥 a\u200db\u200bc'), '👨\u200d👩\u200d👧 ❤\ufe0f\u200d🔥 abc', 'joined emoji stay whole');
  eq(VP.findImageEmbeds('| ![[a.png\\|300]] | ![x](img(1).png) |').map((e) => e.link), ['a.png', 'img(1).png'], 'embeds in tables and with parentheses');
  eq(VP.normalizePseudocode('\\begin{algorithm}\n\\caption{A {B}}\\label{alg:a}\n\\begin{algorithmic}\n\\State $x$\n\\end{algorithmic}\n\\end{algorithm}').split('\n')[2], '\\caption{A {B}}', 'caption followed by a label');

  const put = (value, where, text) => { const e = VP.placeholderEdit(value, 'TAG', where, text); return e && value.slice(0, e.from) + e.insert + value.slice(e.to); };
  const at = { text: '![[a.png]]' };
  eq(put('x TAG y', { at: null }, 'one'), 'x one y', 'placeholder: at the cursor');
  eq(put('x ![[a.png]] z\n\nTAG\nend', { at, replaceEmbed: false }, null), 'x ![[a.png]] z\nend', 'placeholder: removed');
  eq(put('![[a.png]]\n\nTAG', { at, replaceEmbed: false }, 'a\nb'), '![[a.png]]\n\na\nb', 'placeholder: below the embed');
  eq(put('x ![[a.png]] z\n\nTAG\nend', { at, replaceEmbed: true }, 'one'), 'x one z\nend', 'placeholder: embed replaced inline');
  eq(put('nothing', { at: null }, 'one'), null, 'placeholder: gone');
}

(async () => {
  let message = '';
  try {
    await VP.ask(async () => ({ status: 200, json: { error: { code: 429, message: 'slow down' } }, text: '' }), async () => {}, VP.DEFAULT_SETTINGS, { mime: 'image/png', data: '' }, 'p', { once: true });
  } catch (err) { message = err.message; }
  eq(message, 'Rate limited or out of quota: slow down', 'an error inside HTTP 200 is shown');
})();
