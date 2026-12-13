// Vision Paste core: API presets, request building, response parsing and
// Markdown cleanup. No Obsidian dependency; tests/ loads this file directly.

const VP = {};

VP.DEFAULT_PROMPT = [
  'Transcribe the image into Markdown exactly as it appears.',
  'Rules:',
  '1. Inline math uses $...$. Display math uses $$...$$ with each $$ on a line of its own. Never use \\( \\) or \\[ \\].',
  '2. Keep the original language, paragraphs, line breaks, numbering and punctuation. Do not translate, summarize or add anything.',
  '3. Use aligned, cases, pmatrix and similar environments for multi-line math.',
  '4. Turn tables into Markdown tables.',
  '5. Output only the transcription: no explanations and no code fences.',
].join('\n');

/** API formats, keyed by settings.format. */
VP.FORMATS = {
  openai: 'OpenAI compatible (chat completions)',
  anthropic: 'Anthropic (messages)',
  gemini: 'Google Gemini (generateContent)',
};

/** Quick-fill presets for the settings tab. They set the format and base URL; the model is up to the user. */
VP.PRESETS = [
  { id: 'openai', name: 'OpenAI', format: 'openai', baseUrl: 'https://api.openai.com/v1' },
  { id: 'anthropic', name: 'Anthropic', format: 'anthropic', baseUrl: 'https://api.anthropic.com/v1' },
  { id: 'gemini', name: 'Google Gemini', format: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta' },
  { id: 'openrouter', name: 'OpenRouter', format: 'openai', baseUrl: 'https://openrouter.ai/api/v1' },
  { id: 'deepseek', name: 'DeepSeek', format: 'openai', baseUrl: 'https://api.deepseek.com/v1' },
  { id: 'dashscope', name: 'Alibaba Cloud Model Studio (Qwen)', format: 'openai', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  { id: 'zhipu', name: 'Zhipu (GLM)', format: 'openai', baseUrl: 'https://open.bigmodel.cn/api/paas/v4' },
  { id: 'moonshot', name: 'Moonshot (Kimi)', format: 'openai', baseUrl: 'https://api.moonshot.cn/v1' },
  { id: 'ollama', name: 'Ollama (local)', format: 'openai', baseUrl: 'http://localhost:11434/v1' },
  { id: 'lmstudio', name: 'LM Studio (local)', format: 'openai', baseUrl: 'http://localhost:1234/v1' },
];

VP.DEFAULT_SETTINGS = {
  format: 'openai',
  baseUrl: '',
  apiKey: '',
  model: '',
  prompt: VP.DEFAULT_PROMPT,
  maxSide: 2000,
};

VP.trimSlash = function trimSlash(url) {
  return String(url || '').trim().replace(/\/+$/, '');
};

VP.presetFor = function presetFor(settings) {
  const base = VP.trimSlash(settings.baseUrl);
  return VP.PRESETS.find((p) => p.format === settings.format && p.baseUrl === base) || null;
};

/**
 * Build the HTTP request for one image.
 * image: { base64, mime } (mime like 'image/png').
 * Returns { url, headers, body } with body already a JSON string.
 */
VP.buildRequest = function buildRequest(settings, image) {
  const base = VP.trimSlash(settings.baseUrl);
  const key = String(settings.apiKey || '').trim();
  const model = String(settings.model || '').trim();
  const prompt = settings.prompt || VP.DEFAULT_PROMPT;
  const headers = { 'Content-Type': 'application/json' };

  if (settings.format === 'anthropic') {
    if (key) headers['x-api-key'] = key;
    headers['anthropic-version'] = '2023-06-01';
    return {
      url: `${base}/messages`,
      headers,
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: image.mime, data: image.base64 } },
            { type: 'text', text: prompt },
          ],
        }],
      }),
    };
  }

  if (settings.format === 'gemini') {
    if (key) headers['x-goog-api-key'] = key;
    return {
      url: `${base}/models/${encodeURI(model)}:generateContent`,
      headers,
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            { text: prompt },
            { inline_data: { mime_type: image.mime, data: image.base64 } },
          ],
        }],
      }),
    };
  }

  // OpenAI compatible. No temperature or max_tokens: some reasoning models reject them.
  if (key) headers.Authorization = `Bearer ${key}`;
  return {
    url: `${base}/chat/completions`,
    headers,
    body: JSON.stringify({
      model,
      stream: false,
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:${image.mime};base64,${image.base64}` } },
        ],
      }],
    }),
  };
};

/** Pull the generated text out of a response body. */
VP.parseResponse = function parseResponse(format, json) {
  if (!json || typeof json !== 'object') return '';
  if (format === 'anthropic') {
    return (json.content || []).filter((p) => p && p.type === 'text').map((p) => p.text).join('');
  }
  if (format === 'gemini') {
    const parts = (((json.candidates || [])[0] || {}).content || {}).parts || [];
    return parts.filter((p) => p && typeof p.text === 'string' && !p.thought).map((p) => p.text).join('');
  }
  const content = (((json.choices || [])[0] || {}).message || {}).content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.filter((p) => p && p.type === 'text').map((p) => p.text).join('');
  return '';
};

/** A short, human-readable reason for a failed HTTP response. */
VP.describeError = function describeError(status, json, text) {
  let detail = '';
  const err = json && (json.error || (Array.isArray(json) && json[0] && json[0].error));
  if (err) detail = typeof err === 'string' ? err : (err.message || JSON.stringify(err));
  else if (json && json.message) detail = json.message;
  else if (text) detail = String(text);
  detail = detail.replace(/\s+/g, ' ').trim().slice(0, 200);

  const reason = {
    400: 'Bad request (does this model accept images?)',
    401: 'The API key was rejected',
    403: 'Access denied (check the API key and billing)',
    404: 'Not found (check the base URL and model name)',
    429: 'Rate limited or out of quota',
  }[status] || (status >= 500 ? 'The server had an error' : `HTTP ${status}`);
  return detail ? `${reason}: ${detail}` : reason;
};

/**
 * Pair single $ signs left to right within one line (skipping $$ and \$) and
 * trim the inside of pairs that start with whitespace: Obsidian does not render
 * "$ x $". Pairs that start with a non-space are left alone, so prices like
 * "$5 and $6" survive.
 */
VP.fixInlineMathSpaces = function fixInlineMathSpaces(line) {
  const idx = [];
  for (let i = 0; i < line.length; i++) {
    if (line[i] !== '$' || line[i - 1] === '\\') continue;
    if (line[i + 1] === '$') { i++; continue; }
    idx.push(i);
  }
  let out = '';
  let last = 0;
  for (let k = 0; k + 1 < idx.length; k += 2) {
    const a = idx[k];
    const b = idx[k + 1];
    const inner = line.slice(a + 1, b);
    if (/^\s/.test(inner) && inner.trim()) {
      out += `${line.slice(last, a)}$${inner.trim()}$`;
      last = b + 1;
    }
  }
  return out + line.slice(last);
};

/**
 * Multi-line results are blocks: put them on lines of their own, so a closing $$
 * does not run into the text that followed the cursor. One-line results stay inline.
 */
VP.fitIntoLine = function fitIntoLine(text, before, after) {
  if (!text.includes('\n')) return text;
  let out = text;
  if (before && !before.endsWith('\n')) out = `\n${out}`;
  if (after && !after.startsWith('\n')) out = `${out}\n`;
  return out;
};

/** Clean model output into Markdown that Obsidian renders. */
VP.normalizeMarkdown = function normalizeMarkdown(text) {
  let s = String(text || '').replace(/\r\n/g, '\n');
  s = s.replace(/<think>[\s\S]*?<\/think>/gi, '');
  const fence = s.trim().match(/^```[a-zA-Z]*\n([\s\S]*?)\n```$/);
  if (fence) s = fence[1];
  s = s.replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => `\n$$\n${inner.trim()}\n$$\n`);
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => `$${inner.trim()}$`);
  s = s.replace(/^[ \t]*\$\$([^\n$]+)\$\$[ \t]*$/gm, (_, inner) => `$$\n${inner.trim()}\n$$`);
  s = s.split('\n').map(VP.fixInlineMathSpaces).join('\n');
  s = s.replace(/\n{3,}/g, '\n\n');
  return s.trim();
};
