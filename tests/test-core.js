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

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
