// Interface language: T('English text') gives the Chinese text when Obsidian runs in Chinese.
// The English text is the key of ZH (zh.js). `{}` in a key stands for a part that varies; the
// Chinese text takes the parts back as {1}, {2} …, and {1T} translates that part as well.

/** Obsidian's interface language: 'zh' or 'en'. */
function uiLanguage() {
  let l = '';
  try {
    const obs = require('obsidian');
    if (typeof obs.getLanguage === 'function') l = obs.getLanguage(); // Obsidian 1.8.7+
    else if (obs.moment) l = obs.moment.locale(); // older: moment follows the interface language
  } catch (e) { /* fall back to English */ }
  return String(l || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

const I18N = { lang: null, patterns: null };

function T(text) {
  if (I18N.lang == null) I18N.lang = uiLanguage(); // a new language needs a restart anyway
  if (I18N.lang !== 'zh' || typeof text !== 'string') return text;
  if (Object.prototype.hasOwnProperty.call(ZH, text)) return ZH[text];
  if (!I18N.patterns) {
    // The most specific first.
    I18N.patterns = Object.keys(ZH).filter((key) => key.includes('{}'))
      .sort((a, b) => b.replace(/\{\}/g, '').length - a.replace(/\{\}/g, '').length)
      .map((key) => [new RegExp(`^${key.split('{}').map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('([\\s\\S]*?)')}$`), ZH[key]]);
  }
  for (const [pattern, zh] of I18N.patterns) {
    const m = pattern.exec(text);
    if (m) return zh.replace(/\{(\d)(T?)\}/g, (_, n, again) => (again ? T(m[n]) : m[n]));
  }
  return text;
}
