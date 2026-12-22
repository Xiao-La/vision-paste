// Chinese interface:  node tests/test-i18n.js
// Every text the interface can show needs a Chinese one in src/zh.js, and nothing else belongs there.
const fs = require('fs');
const path = require('path');
const { scan } = require('./scan-texts.js');

let passed = 0;
let failed = 0;
const eq = (got, want, label) => {
  if (JSON.stringify(got) === JSON.stringify(want)) { passed++; return; }
  failed++;
  console.log(`FAIL ${label}\n  got:  ${JSON.stringify(got)}\n  want: ${JSON.stringify(want)}`);
};
const read = (file) => fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8');
const load = (lang) => new Function('require', `${read('i18n.js')}\n${read('zh.js')}\nreturn { T, ZH };`)(() => ({ getLanguage: () => lang }));
const { T, ZH } = load('zh');

const files = ['main.js', 'review.js'];
const used = new Set(files.flatMap((file) => scan(read(file))));
files.concat('core.js').forEach((file) => scan(read(file), /new Error\(/g).forEach((text) => used.add(text)));
// texts made in core.js, translated where they are shown
const { VP } = new Function(`${read('core.js')}\nreturn { VP };`)();
Object.values(VP.FORMATS).forEach((text) => used.add(text));
for (const status of [400, 401, 403, 404, 429, 500]) used.add(VP.describeError(status, null, ''));
used.add('{}: {}').add('works and reads images ({} s)').add('answers, but did not read the test image, so it may not accept images. It said: {}');
scan(read('main.js'), /\b(?:openai|anthropic|gemini): /g).forEach((text) => used.add(text));

const real = [...used].filter((text) => /[A-Za-z]{2}/.test(text) && !['figure-suite', 'timeout'].includes(text));
eq(real.filter((text) => !(text in ZH)), [], 'texts without a Chinese one');
eq(Object.keys(ZH).filter((text) => !used.has(text)), [], 'Chinese texts that nothing uses');
for (const [en, zh] of Object.entries(ZH)) {
  const parts = en.split('{}').length - 1;
  const taken = [...zh.matchAll(/\{(\d)T?\}/g)].map((m) => Number(m[1]));
  if (taken.some((n) => n < 1 || n > parts)) eq(zh, en, 'a part that does not exist');
}
// A text that is shown without T() would stay English.
for (const file of files) {
  const bare = [...read(file).matchAll(/(?:new Notice|\.setName|\.setDesc|\.setTitle|\.setButtonText|\.setTooltip)\((?=['"`])[^\n]{0,60}/g)].map((m) => m[0]);
  eq(bare, [], `${file}: texts shown without T()`);
}

eq(T(`Vision Paste: ${VP.describeError(401, { error: 'bad key' }, '')}`), 'Vision Paste：API 密钥被拒绝: bad key', 'a server error');
eq(T(VP.testVerdict('1234', 1234, '1.0')), '可用，能识别图片（1.0 秒）', 'the connection test');
eq(/[一-鿿]/.test(T(VP.testVerdict('no idea', 1234, '1.0'))), true, 'the connection test, not read');
eq(T('Removed 2 leftover placeholders from 1 note.'), '已从 1 篇笔记中清除 2 个残留的占位符。', 'parts in another order');

eq(load('en').T('Nothing to fix.'), 'Nothing to fix.', 'English stays English');
eq(T('something new'), 'something new', 'an unknown text stays as it is');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
