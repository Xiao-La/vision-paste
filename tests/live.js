// Send a real image through a real API, using the same code as the plugin.
// Not run in CI. Usage:
//   [VP_MODE=pseudocode] VP_FORMAT=openai VP_BASE_URL=http://localhost:11434/v1 VP_MODEL=… [VP_API_KEY=…] node tests/live.js image.png
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'core.js'), 'utf8');
const scope = { exports: {} };
new Function('module', `${src}\nmodule.exports = VP;`)(scope);
const VP = scope.exports;

(async () => {
  const file = process.argv[2];
  if (!file) { console.error('usage: node tests/live.js image.png'); process.exit(2); }
  const settings = {
    ...VP.DEFAULT_SETTINGS,
    format: process.env.VP_FORMAT || 'openai',
    baseUrl: process.env.VP_BASE_URL || '',
    apiKey: process.env.VP_API_KEY || '',
    model: process.env.VP_MODEL || '',
  };
  const mime = file.endsWith('.jpg') || file.endsWith('.jpeg') ? 'image/jpeg' : 'image/png';
  const pseudo = process.env.VP_MODE === 'pseudocode';
  const req = VP.buildRequest(settings, { base64: fs.readFileSync(file).toString('base64'), mime }, pseudo ? VP.PSEUDOCODE_PROMPT : undefined);
  const started = Date.now();
  const res = await fetch(req.url, { method: 'POST', headers: req.headers, body: req.body });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) { /* not JSON */ }
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  if (!res.ok) {
    console.log(`${settings.format} ${settings.model}: ${VP.describeError(res.status, json, text)} (${secs} s)`);
    process.exit(1);
  }
  console.log(`===== ${settings.format} ${settings.model} (${secs} s)\n${(pseudo ? VP.normalizePseudocode : VP.normalizeMarkdown)(VP.parseResponse(settings.format, json))}`);
})();
