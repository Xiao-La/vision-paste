/*
 * Vision Paste — generated bundle. Edit files in src/ and run build.py.
 */

const {
  Plugin,
  PluginSettingTab,
  Setting,
  Notice,
  requestUrl,
  arrayBufferToBase64,
  htmlToMarkdown,
} = require('obsidian');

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

VP.PSEUDOCODE_PROMPT = [
  'Transcribe the algorithm in the image as LaTeX algorithmicx (algpseudocode) code, in this shape:',
  '\\begin{algorithm}',
  '\\caption{Title}',
  '\\begin{algorithmic}',
  '  \\Procedure{Insertion-Sort}{$A, n$}',
  '    \\For{$j = 2$ \\To $n$}',
  '      \\State $\\mathit{key} = A[j]$ \\Comment{a trailing comment}',
  '      \\While{$i > 0$ and $A[i] > \\mathit{key}$}',
  '        \\State $i = i - 1$',
  '      \\EndWhile',
  '    \\EndFor',
  '  \\EndProcedure',
  '\\end{algorithmic}',
  '\\end{algorithm}',
  'Rules:',
  '1. Use only these commands: \\Procedure, \\Function, \\If, \\ElsIf, \\Else, \\For (with \\To or \\DownTo), \\ForAll{$v \\in S$} for for-each loops (the word each is added for you), \\While, \\Repeat ... \\Until{}, \\Loop, each closed by its \\End command; \\State, \\Return, \\Require, \\Ensure, \\Comment{}, \\Call{Name}{$args$}. A comment on a line of its own is \\State \\Comment{...}.',
  '2. Drop the line numbers. Indent two spaces per nesting level, following the indentation (or begin/end, braces) in the image.',
  '3. Math goes in $...$. Multi-letter variable names are \\mathit{name}. Use \\le, \\ge, \\ne, \\gets (only if the image shows ←), \\infty, \\lfloor \\rfloor. Write and, or, not as plain words between math runs.',
  '4. Procedure names in Title-Case with hyphens (INSERTION-SORT becomes Insertion-Sort). Calls go outside math: \\State $x =$ \\Call{Extract-Min}{$Q$}. Constants NIL, TRUE, FALSE are \\textsc{nil}, \\textsc{true}, \\textsc{false}.',
  '5. Keep the original language of names, comments and plain-text statements. Omit \\caption if the image shows no title. Several algorithms in one image become several algorithm environments.',
  '6. If the image shows real code (Python, C, Java…), turn it into this pseudocode in the same way.',
  '7. Output only the LaTeX: no explanations and no code fences.',
].join('\n');

VP.FIGURE_PROMPT = [
  'Redraw the figure in the image as source for Figure Suite, an Obsidian plugin that draws algorithm, data-structure and theory figures from text. Its syntax reference follows the rules.',
  'Rules:',
  '1. Pick the block kinds that match the picture (array, table, tree, graph, list, chains, plot, sets, seq, timeline). Combine them with panel, arrow, link and text when the image has several parts or pointers between parts.',
  '2. Reproduce the content exactly: every value, label, node, edge, weight, pointer, index, brace, highlighted or coloured cell or node (shade: or @colour), caption and sub-figure letter such as (a).',
  '3. Labels are TeX math: x_1, \\infty, \\le, NIL. Quote labels that contain spaces. Keep text in its original language.',
  '4. Check every edge: which end has the arrowhead, and which label belongs to it. Two curved edges between the same nodes usually go in opposite directions.',
  '5. Match the arrangement: choose the layout option that puts nodes where the image has them (layered with dir=right or dir=down, line, circle, grid), or give coordinates when none does. Put pointers, braces and notes on the same side (above or below) as in the image, and pick the nearest named colour.',
  '6. Output only the Figure Suite source: no explanations and no code fences.',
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
  pseudoPrompt: VP.PSEUDOCODE_PROMPT,
  maxSide: 2000,
  figurePrompt: VP.FIGURE_PROMPT,
  figureThinking: true,
  embedAction: 'below',
  pasteMath: true,
  fixOnPaste: false,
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
 * image: { base64, mime } (mime like 'image/png'). prompt: the instruction; defaults to settings.prompt.
 * opts.think: ask the model to reason first (Anthropic thinking, Gemini thinkingConfig;
 * OpenAI-compatible APIs have no common switch, so nothing is added there).
 * Returns { url, headers, body } with body already a JSON string.
 */
VP.buildRequest = function buildRequest(settings, image, prompt, opts) {
  const think = !!(opts && opts.think);
  const base = VP.trimSlash(settings.baseUrl);
  const key = String(settings.apiKey || '').trim();
  const model = String(settings.model || '').trim();
  prompt = prompt || settings.prompt || VP.DEFAULT_PROMPT;
  const headers = { 'Content-Type': 'application/json' };

  if (settings.format === 'anthropic') {
    if (key) headers['x-api-key'] = key;
    headers['anthropic-version'] = '2023-06-01';
    return {
      url: `${base}/messages`,
      headers,
      body: JSON.stringify({
        model,
        max_tokens: think ? 24000 : 8192,
        ...(think ? { thinking: { type: 'enabled', budget_tokens: 12000 } } : {}),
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
        ...(think ? { generationConfig: { thinkingConfig: { thinkingBudget: 12000 } } } : {}),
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

/** Keep inserted text a block of its own: a blank line before and after it, unless it is at the start or end. */
VP.fitAsBlock = function fitAsBlock(text, before, after) {
  let out = text;
  if (before && !before.endsWith('\n\n')) out = (before.endsWith('\n') ? '\n' : '\n\n') + out;
  if (after && !after.startsWith('\n\n')) out += after.startsWith('\n') ? '\n' : '\n\n';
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

/* ------------------------------------------------------------------ */
/* Pseudocode                                                          */
/* ------------------------------------------------------------------ */

// algorithmicx commands that open, continue (at the opener's level) and close a block.
const PSEUDO_OPEN = /^\\(?:Procedure|Function|If|For|ForAll|ForEach|ParFor|While|Repeat|Loop|Switch|Case|Default)\b/;
const PSEUDO_MIDDLE = /^\\(?:ElsIf|Elif|Else)\b/;
const PSEUDO_CLOSE = /^\\(?:End(?:Procedure|Function|If|For|While|Loop|Switch|Case)|Until)\b/;

/**
 * Re-indent the body of one algorithmic environment: two spaces per level, as
 * Pseudocode Suite writes it. \Default and \Case close an open case first.
 */
VP.indentAlgorithmic = function indentAlgorithmic(lines) {
  const stack = [];
  return lines.map((raw) => {
    const line = raw.trim();
    if (!line) return '';
    if (/^\\(?:Case|Default)\b/.test(line) && stack[stack.length - 1] === 'Case') stack.pop();
    if (PSEUDO_CLOSE.test(line)) {
      if (/^\\EndSwitch\b/.test(line) && stack[stack.length - 1] === 'Case') stack.pop();
      if (stack.length) stack.pop();
      return '  '.repeat(stack.length + 1) + line;
    }
    if (PSEUDO_MIDDLE.test(line)) return '  '.repeat(Math.max(stack.length, 1)) + line;
    const out = '  '.repeat(stack.length + 1) + line;
    const open = line.match(PSEUDO_OPEN);
    if (open) stack.push(/^\\(?:Case|Default)\b/.test(line) ? 'Case' : 'Block');
    return out;
  });
};

/** One ```pseudo block from the LaTeX of one algorithm (with or without its environments). */
VP.pseudoBlock = function pseudoBlock(latex) {
  const lines = latex.split('\n');
  let caption = '';
  let numbering = '';
  const body = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (/^\\(?:begin|end)\{algorithm\}/.test(line)) continue;
    const opts = line.match(/^\\begin\{algorithmic\}(\[\d+\])?/);
    if (opts) { numbering = opts[1] || ''; continue; }
    if (/^\\end\{algorithmic\}/.test(line)) continue;
    const cap = line.match(/^\\caption\{(.*)\}\s*$/);
    if (cap && !body.length) { caption = cap[1].trim(); continue; }
    body.push(raw);
  }
  while (body.length && !body[0].trim()) body.shift();
  while (body.length && !body[body.length - 1].trim()) body.pop();
  const out = ['```pseudo', '\\begin{algorithm}'];
  if (caption) out.push(`\\caption{${caption}}`);
  out.push(`\\begin{algorithmic}${numbering}`, ...VP.indentAlgorithmic(body).filter((l) => l), '\\end{algorithmic}', '\\end{algorithm}', '```');
  return out.join('\n');
};

/**
 * Clean a model's pseudocode answer into ```pseudo blocks for Pseudocode Suite:
 * drop reasoning, fences and prose around the LaTeX, turn \( \) into $, split
 * several algorithms into several blocks and re-indent them.
 */
VP.normalizePseudocode = function normalizePseudocode(text) {
  let s = String(text || '').replace(/\r\n/g, '\n');
  s = s.replace(/<think>[\s\S]*?<\/think>/gi, '');
  // Keep only the inside of code fences when there are any (models add prose around them).
  const fences = [...s.matchAll(/```[^\n`]*\n([\s\S]*?)\n?```/g)].map((m) => m[1]);
  if (fences.length) s = fences.join('\n');
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => `$${inner.trim()}$`);
  // Pseudocode Suite writes "for each" itself.
  s = s.replace(/\\(ForAll|ForEach)\{\s*(?:each|all)\s+/g, '\\$1{');

  const algorithms = [...s.matchAll(/\\begin\{algorithm\}[\s\S]*?\\end\{algorithm\}/g)].map((m) => m[0]);
  if (!algorithms.length) {
    const body = s.match(/\\begin\{algorithmic\}[\s\S]*?\\end\{algorithmic\}/g);
    if (body) algorithms.push(...body);
    else if (/^\s*\\[A-Z]/m.test(s)) {
      // Bare commands: keep the lines from the first command on.
      const lines = s.split('\n');
      const first = lines.findIndex((l) => /^\s*\\[A-Za-z]/.test(l));
      algorithms.push(lines.slice(first).join('\n'));
    }
  }
  return algorithms.map(VP.pseudoBlock).filter((b) => /\\(?:State|Procedure|Function|If|For|While|Repeat|Loop|Return|Require|Ensure)\b/.test(b)).join('\n\n');
};

/* ------------------------------------------------------------------ */
/* Text from AI chats                                                  */
/* ------------------------------------------------------------------ */

/**
 * Run fn on the parts of a Markdown text that are not code: fenced blocks are
 * left out, inline code is masked while fn runs.
 */
VP.outsideCode = function outsideCode(text, fn) {
  const lines = text.split('\n');
  const parts = [];
  let buf = [];
  let fence = null;
  const flush = () => {
    if (!buf.length) return;
    const chunk = buf.join('\n');
    const codes = [];
    const masked = chunk.replace(/``[^\n]*?``|`[^`\n]+`/g, (m) => `\u0000${codes.push(m) - 1}\u0000`);
    parts.push(fn(masked).replace(/\u0000(\d+)\u0000/g, (_, i) => codes[Number(i)]));
    buf = [];
  };
  for (const line of lines) {
    const m = line.match(/^\s*(`{3,}|~{3,})/);
    if (fence) {
      parts.push(line);
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length && !line.trim().slice(m[1].length).trim()) fence = null;
    } else if (m) {
      flush();
      fence = m[1];
      parts.push(line);
    } else {
      buf.push(line);
    }
  }
  flush();
  return parts.join('\n');
};

// Sentence punctuation that may sit inside **…** right before the closing marker.
const TRAILING_PUNCT = /[：:，,。．.；;！!？?、…]+$/;

/**
 * Bold that ends in punctuation and runs straight into text (**注意：**后文) is
 * not bold in CommonMark, so Obsidian shows the asterisks. Move the punctuation
 * out: **注意**：后文.
 */
VP.fixEmphasisPunctuation = function fixEmphasisPunctuation(line) {
  const idx = [];
  for (let i = 0; i < line.length - 1; i++) {
    if (line[i] === '*' && line[i + 1] === '*' && line[i - 1] !== '\\' && line[i - 1] !== '*' && line[i + 2] !== '*') { idx.push(i); i++; }
  }
  let out = '';
  let last = 0;
  for (let k = 0; k + 1 < idx.length; k += 2) {
    const a = idx[k];
    const b = idx[k + 1];
    const inner = line.slice(a + 2, b);
    const next = line[b + 2];
    const punct = inner.match(TRAILING_PUNCT);
    if (punct && punct[0].length < inner.length && next && !/[\s\p{P}\p{S}]/u.test(next)) {
      out += `${line.slice(last, a)}**${inner.slice(0, -punct[0].length)}**${punct[0]}`;
      last = b + 2;
    }
  }
  return out + line.slice(last);
};

/** Whether \[…\] / \(…\) content looks like math rather than escaped brackets. */
const looksTex = (s) => /[\\^_=+{}<>]/.test(s) || /^[A-Za-z]$/.test(s.trim());

/**
 * Fix the usual problems of Markdown copied from AI chats (ChatGPT, Claude,
 * DeepSeek, Gemini, Qwen, Doubao, Kimi…): \( \) and \[ \] math, padded $ x $,
 * one-line $$…$$, citation markers, invisible characters, • bullets, bold that
 * ends in punctuation, a --- rule that would turn the line above into a heading.
 * Code is left alone. opts.fromHtml: the text came from HTML conversion, where
 * \[ is an escaped bracket, so math delimiters are not converted.
 */
VP.fixAiMarkdown = function fixAiMarkdown(text, opts) {
  const fromHtml = !!(opts && opts.fromHtml);
  let s = String(text || '').replace(/\r\n?/g, '\n');
  // Leave YAML front matter alone.
  let front = '';
  const fm = s.match(/^---\n[\s\S]*?\n---(?:\n|$)/);
  if (fm) { front = fm[0]; s = s.slice(front.length); }

  s = VP.outsideCode(s, (t) => {
    t = t.replace(/[​‌‍⁠﻿]/g, '').replace(/[  ]/g, ' ');
    // ChatGPT citation markers, then private-use characters around them; DeepSeek [citation:N].
    t = t.replace(/[a-z_]*[^]*/g, '').replace(/[-]/g, '');
    t = t.replace(/【\d+(?::\d+)?†[^】\n]*】/g, '').replace(/\[citation:\s*\d+(?:\s*,\s*\d+)*\]/gi, '');
    t = t.replace(/^(\s*)[•·◦▪●]\s+/gm, '$1- ');

    if (!fromHtml) {
      // \[ and \] on lines of their own (often indented under a list item).
      t = t.replace(/^([ \t>]*)\\\[[ \t]*$/gm, '$1$$$$').replace(/^([ \t>]*)\\\][ \t]*$/gm, '$1$$$$');
      t = t.replace(/\\\[([^\n]*?)\\\]/g, (m, inner) => (looksTex(inner) ? `$$${inner.trim()}$$` : m));
      t = t.replace(/\\\[([\s\S]*?)\\\]/g, (m, inner) => (looksTex(inner) ? `\n$$\n${inner.trim()}\n$$\n` : m));
      t = t.replace(/\\\(([^\n]*?)\\\)/g, (m, inner) => (inner.trim() ? `$${inner.trim()}$` : m));
    }
    // $$x$$ alone on a line → a block, keeping the line's indent.
    t = t.replace(/^([ \t>]*)\$\$([^\n$]+)\$\$[ \t]*$/gm, (_, ind, inner) => `${ind}$$\n${ind}${inner.trim()}\n${ind}$$`);

    const lines = t.split('\n').map((line) => {
      if (!line.trim()) return '';
      return VP.fixEmphasisPunctuation(VP.fixInlineMathSpaces(line));
    });
    // A --- line right under text makes that text a heading: separate them.
    for (let i = lines.length - 1; i > 0; i--) {
      if (/^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i]) && lines[i - 1].trim() && !/^\s*\|/.test(lines[i - 1]) && !/^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i - 1])) {
        lines.splice(i, 0, '');
      }
    }
    return lines.join('\n').replace(/\n{3,}/g, '\n\n');
  });
  return front + s;
};

/** Whether plain text already carries Markdown (copy buttons) rather than rendered text. */
VP.looksLikeMarkdown = function looksLikeMarkdown(text) {
  return /(^|\n)\s{0,3}(#{1,6}\s|[-*+]\s|\d+[.)]\s|>\s?|```|\|.*\|)|\*\*[^*\n]+\*\*|\$[^$\n]+\$|\\\(|\\\[/.test(String(text || ''));
};

/** Placeholder for formula i while HTML is converted to Markdown: letters only, so nothing escapes it. */
VP.mathToken = (i) => `VPMATH${String.fromCharCode(...String(i).split('').map((d) => 65 + Number(d)))}X`;

/**
 * Put formulas back in place of their placeholders. maths: [{ tex, display }].
 * A display formula alone on its line becomes a $$ block with that line's indent.
 */
VP.restoreMath = function restoreMath(markdown, maths) {
  const byToken = new Map(maths.map((m, i) => [VP.mathToken(i), m]));
  const re = /VPMATH([A-J]+)X/g;
  return markdown.split('\n').map((line) => {
    const only = line.match(/^([ \t>]*)(VPMATH[A-J]+X)\s*$/);
    if (only && byToken.has(only[2]) && byToken.get(only[2]).display) {
      const ind = only[1];
      const body = byToken.get(only[2]).tex.split('\n').map((l) => ind + l);
      return [`${ind}$$`, ...body, `${ind}$$`].join('\n');
    }
    return line.replace(re, (tok) => {
      const m = byToken.get(tok);
      if (!m) return tok;
      const tex = m.tex.replace(/\s*\n\s*/g, ' ');
      return m.display ? `$$${tex}$$` : `$${tex}$`;
    });
  }).join('\n');
};

/**
 * Strip delimiters some sites keep in their copy attributes (\( \), \[ \], $, $$)
 * and tell whether they marked display math.
 */
VP.unwrapTex = function unwrapTex(value, display) {
  let tex = String(value || '').trim();
  let m;
  if ((m = tex.match(/^\\\[([\s\S]*)\\\]$/)) || (m = tex.match(/^\$\$([\s\S]*)\$\$$/))) return { tex: m[1].trim(), display: true };
  if ((m = tex.match(/^\\\(([\s\S]*)\\\)$/)) || (m = tex.match(/^\$([\s\S]*)\$$/))) return { tex: m[1].trim(), display: false };
  return { tex, display: !!display };
};

/* ------------------------------------------------------------------ */
/* Figure Suite                                                        */
/* ------------------------------------------------------------------ */

const FIGURE_BLOCK = /^(?:figure|panel|array|table|tree|graph|list|chains|plot|sets|seq|timeline|link|arrow|text|space)\b/;

/** The prompt for a figure: the instruction, then Figure Suite's own syntax reference. */
VP.figurePrompt = function figurePrompt(instruction, reference) {
  return `${instruction || VP.FIGURE_PROMPT}\n\n# Figure Suite syntax reference\n\n${reference}`;
};

/** A second request when Figure Suite found errors in the first answer. */
VP.figureRetryPrompt = function figureRetryPrompt(instruction, reference, source, errors) {
  const list = errors.map((e) => `Line ${e.line}: ${e.msg}`).join('\n');
  return `${VP.figurePrompt(instruction, reference)}\n\n# Your previous answer\n\n${source}\n\n`
    + `# Problems Figure Suite reported\n\n${list}\n\nLook at the image again and output the corrected source only.`;
};

/** Figure source out of a model answer: no reasoning, fences or prose before the first block. */
VP.normalizeFigureSource = function normalizeFigureSource(text) {
  let s = String(text || '').replace(/\r\n?/g, '\n').replace(/<think>[\s\S]*?<\/think>/gi, '');
  const fence = s.match(/```[^\n`]*\n([\s\S]*?)\n?```/);
  if (fence) s = fence[1];
  const lines = s.split('\n');
  const first = lines.findIndex((l) => FIGURE_BLOCK.test(l));
  if (first < 0) return '';
  return lines.slice(first).map((l) => l.replace(/\s+$/, '')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
};

/* ------------------------------------------------------------------ */
/* Images already in a note                                            */
/* ------------------------------------------------------------------ */

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp|avif)$/i;

VP.isImagePath = (path) => IMAGE_EXT.test(String(path || '').split(/[?#]/)[0]);

/**
 * Image embeds on one line of Markdown: ![[name.png|300]] and ![alt](path "title").
 * Returns [{ from, to, link, external }] with link decoded and stripped of size, heading and title.
 */
VP.findImageEmbeds = function findImageEmbeds(line) {
  const out = [];
  const text = String(line || '');
  for (const m of text.matchAll(/!\[\[([^\]|#^]+)(?:[#^][^\]|]*)?(?:\|[^\]]*)?\]\]/g)) {
    const link = m[1].trim();
    if (VP.isImagePath(link)) out.push({ from: m.index, to: m.index + m[0].length, link, external: false });
  }
  for (const m of text.matchAll(/!\[[^\]]*\]\(\s*(?:<([^>]+)>|([^\s)]+))(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g)) {
    let link = (m[1] || m[2]).trim();
    const external = /^https?:\/\//i.test(link);
    if (!external) { try { link = decodeURIComponent(link); } catch (e) { /* keep as written */ } }
    if (external || VP.isImagePath(link)) out.push({ from: m.index, to: m.index + m[0].length, link, external });
  }
  return out.sort((a, b) => a.from - b.from);
};

/** The embed the cursor (column ch) is on or next to; with none touching it, the only one on the line. */
VP.pickEmbed = function pickEmbed(embeds, ch) {
  const hit = embeds.find((e) => ch >= e.from && ch <= e.to);
  if (hit) return hit;
  return embeds.length === 1 ? embeds[0] : null;
};

/** Resolve a relative link (./a.png, ../img/a.png, img/a.png) against the folder of the note. */
VP.joinPath = function joinPath(folder, link) {
  const parts = link.startsWith('/') ? [] : String(folder || '').split('/').filter(Boolean);
  for (const p of link.split('/')) {
    if (!p || p === '.') continue;
    if (p === '..') parts.pop();
    else parts.push(p);
  }
  return parts.join('/');
};

/* ------------------------------------------------------------------ */
/* Detecting what an image shows                                       */
/* ------------------------------------------------------------------ */

const KIND_WORDS = {
  markdown: ['text', 'text: slides, a page of a book or paper, notes, formulas, tables, program code, or a mix of text with small pictures'],
  pseudocode: ['pseudocode', 'pseudocode: an algorithm written as pseudocode (CLRS style, LaTeX algorithmic, numbered steps with if/while/for). Real program code in a language like Python or C is text, not pseudocode'],
  figure: ['figure', 'figure: a diagram that is the whole point of the image, such as an array with pointers, a tree, a graph, an automaton, a linked list, a stack or queue, a DP table grid, a Venn diagram, a timeline or a function plot'],
};

/** kinds: the modes on offer, e.g. ['markdown', 'pseudocode', 'figure']. */
VP.detectPrompt = function detectPrompt(kinds) {
  const list = kinds.map((k) => `- ${KIND_WORDS[k][1]}`).join('\n');
  return 'What does this image mainly show? Answer with exactly one word from this list:\n'
    + `${list}\n`
    + 'If it mixes kinds, answer text, unless one algorithm or one diagram takes up nearly all of the image (a title or caption may come with it).';
};

/** The mode named in a detection answer; markdown when none of the offered words appears. */
VP.parseKind = function parseKind(answer, kinds) {
  const s = String(answer || '').replace(/<think>[\s\S]*?<\/think>/gi, '').toLowerCase();
  let best = null;
  for (const k of kinds) {
    const i = s.search(new RegExp(`\\b${KIND_WORDS[k][0]}\\b`));
    if (i >= 0 && (!best || i < best.i)) best = { k, i };
  }
  return best ? best.k : 'markdown';
};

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

// Plugin entry: command, editor menu item, clipboard handling and settings tab.

const PLACEHOLDER_PREFIX = '⏳ Transcribing image…';

/** Electron's clipboard on desktop, or null. */
function nativeClipboard() {
  try {
    return window.require('electron').clipboard || null;
  } catch (err) {
    return null;
  }
}

/** Put text on the clipboard, falling back to Electron's clipboard when the window is not focused. */
async function writeClipboardText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    const native = nativeClipboard();
    if (!native) throw err;
    native.writeText(text);
  }
}

const SENDABLE = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif' };

/** Scale an image so its longer side is at most maxSide, and re-encode formats the APIs refuse (BMP, AVIF) as PNG. */
async function prepareImage(blob, maxSide) {
  let mime = blob.type || 'image/png';
  const sendable = SENDABLE.includes(mime);
  if (maxSide > 0 || !sendable) {
    const bitmap = await createImageBitmap(blob);
    const longest = Math.max(bitmap.width, bitmap.height);
    const scale = maxSide > 0 && longest > maxSide ? maxSide / longest : 1;
    if (scale < 1 || !sendable) {
      const canvas = activeDocument.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      mime = 'image/png';
    }
    bitmap.close();
  }
  return { base64: arrayBufferToBase64(await blob.arrayBuffer()), mime };
}

/** Read the first image on the clipboard, prepared for sending; null when there is none. */
async function readClipboardImage(maxSide) {
  let blob = null;
  let items = null;
  try {
    items = await navigator.clipboard.read();
  } catch (err) {
    // An empty or text-only clipboard is not an error.
    if (err && err.name === 'DataError') return null;
    // The web API refuses when the window is not focused; the desktop app's own clipboard does not.
    const native = nativeClipboard();
    if (!native) throw new Error(`Could not read the clipboard (${(err && err.message) || err}).`);
    const img = native.readImage();
    if (img.isEmpty()) return null;
    blob = new Blob([img.toPNG()], { type: 'image/png' });
  }
  if (items) {
    for (const item of items) {
      const type = item.types.find((t) => t.startsWith('image/'));
      if (type) { blob = await item.getType(type); break; }
    }
  }
  return blob ? prepareImage(blob, maxSide) : null;
}

/** The clipboard's HTML and plain text (either may be empty), or null when it holds neither. */
async function readClipboardText() {
  try {
    const items = await navigator.clipboard.read();
    let html = '';
    let text = '';
    for (const item of items) {
      if (!html && item.types.includes('text/html')) html = await (await item.getType('text/html')).text();
      if (!text && item.types.includes('text/plain')) text = await (await item.getType('text/plain')).text();
    }
    return html || text ? { html, text } : null;
  } catch (err) {
    if (err && err.name === 'DataError') return null;
    const native = nativeClipboard();
    if (!native) throw new Error(`Could not read the clipboard (${(err && err.message) || err}).`);
    const html = native.readHTML();
    const text = native.readText();
    return html || text ? { html, text } : null;
  }
}

/** Whether the cursor sits inside a fenced code block, where pasted text must stay as it is. */
function cursorInCode(editor) {
  const line = editor.getCursor('from').line;
  let fence = null;
  for (let i = 0; i < line; i++) {
    const m = editor.getLine(i).match(/^\s*(`{3,}|~{3,})/);
    if (!m) continue;
    if (!fence) fence = m[1];
    else if (m[1][0] === fence[0] && m[1].length >= fence.length) fence = null;
  }
  return !!fence;
}

const STRUCTURED_HTML = /<(?:h[1-6]|li|table|pre|strong|b|em|blockquote)\b/i;

const KIND_LABEL = { markdown: 'text', pseudocode: 'pseudocode', figure: 'a figure' };

/** The image embed at the editor's cursor: { embed, line, text } or null. */
function embedAtCursor(editor) {
  const cur = editor.getCursor('from');
  const text = editor.getLine(cur.line);
  const embed = VP.pickEmbed(VP.findImageEmbeds(text), cur.ch);
  return embed ? { embed, line: cur.line, text: text.slice(embed.from, embed.to) } : null;
}

class VisionPastePlugin extends Plugin {
  async onload() {
    await this.loadSettings();

    this.addCommand({
      id: 'paste-image-auto',
      name: 'Paste clipboard image (detect type)',
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'auto', false),
    });

    this.addCommand({
      id: 'paste-image-as-markdown',
      name: 'Paste clipboard image as Markdown',
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'markdown', false),
    });

    this.addCommand({
      id: 'paste-image-as-pseudocode',
      name: 'Paste clipboard image as pseudocode (needs Pseudocode Suite)',
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'pseudocode', false),
    });

    this.addCommand({
      id: 'paste-image-as-figure',
      name: 'Paste clipboard image as figure (needs Figure Suite)',
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'figure', false),
    });

    // The same for an image already in the note, shown only when the cursor is on one.
    const embedCommands = [
      ['auto', 'Transcribe image at cursor (detect type)'],
      ['markdown', 'Transcribe image at cursor as Markdown'],
      ['pseudocode', 'Transcribe image at cursor as pseudocode (needs Pseudocode Suite)'],
      ['figure', 'Redraw image at cursor as figure (needs Figure Suite)'],
    ];
    for (const [mode, name] of embedCommands) {
      this.addCommand({
        id: `transcribe-embed-${mode}`,
        name,
        editorCheckCallback: (checking, editor, ctx) => {
          if (!embedAtCursor(editor)) return false;
          if (!checking) this.runImage(editor, ctx, mode, true);
          return true;
        },
      });
    }

    this.registerEvent(this.app.workspace.on('editor-menu', (menu, editor, info) => {
      if (embedAtCursor(editor)) {
        menu.addItem((item) => item
          .setTitle('Transcribe this image (detect type)')
          .setIcon('scan-text')
          .setSection('clipboard')
          .onClick(() => this.runImage(editor, info, 'auto', true)));
      }
      menu.addItem((item) => item
        .setTitle('Paste image (detect type)')
        .setIcon('scan-text')
        .setSection('clipboard')
        .onClick(() => this.runImage(editor, info, 'auto', false)));
      menu.addItem((item) => item
        .setTitle('Paste image as Markdown')
        .setIcon('scan-text')
        .setSection('clipboard')
        .onClick(() => this.runImage(editor, info, 'markdown', false)));
      menu.addItem((item) => item
        .setTitle('Paste image as pseudocode (Pseudocode Suite)')
        .setIcon('square-code')
        .setSection('clipboard')
        .onClick(() => this.runImage(editor, info, 'pseudocode', false)));
      menu.addItem((item) => item
        .setTitle('Paste image as figure (Figure Suite)')
        .setIcon('shapes')
        .setSection('clipboard')
        .onClick(() => this.runImage(editor, info, 'figure', false)));
      menu.addItem((item) => item
        .setTitle('Paste AI chat text')
        .setIcon('clipboard-check')
        .setSection('clipboard')
        .onClick(() => this.pasteAiText(editor)));
    }));

    this.addCommand({
      id: 'paste-ai-text',
      name: 'Paste text from an AI chat',
      editorCallback: (editor) => this.pasteAiText(editor),
    });

    this.addCommand({
      id: 'fix-ai-formatting',
      name: 'Fix AI chat formatting in selection or note',
      editorCallback: (editor) => this.fixFormatting(editor),
    });

    // Normal paste: keep formulas copied from rendered pages and, if enabled, fix AI Markdown.
    this.registerEvent(this.app.workspace.on('editor-paste', (evt, editor) => {
      if (evt.defaultPrevented || !evt.clipboardData) return;
      if (evt.clipboardData.files && evt.clipboardData.files.length) return;
      if (!this.settings.pasteMath && !this.settings.fixOnPaste) return;
      if (cursorInCode(editor)) return;
      let out = null;
      try {
        out = this.convertText({ html: evt.clipboardData.getData('text/html'), text: evt.clipboardData.getData('text/plain') }, false);
      } catch (err) {
        console.error('[vision-paste]', err);
        return; // fall back to Obsidian's own paste
      }
      if (out == null) return;
      evt.preventDefault();
      editor.replaceSelection(out);
    }));

    this.addSettingTab(new VisionPasteSettingTab(this.app, this));
  }

  async loadSettings() {
    this.settings = Object.assign({}, VP.DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  /**
   * Turn clipboard contents into Markdown. fromCommand: the user asked for it, so
   * always convert; on a normal paste return null to let Obsidian paste as usual
   * unless there is something to fix.
   */
  convertText({ html, text }, fromCommand) {
    if (html && (fromCommand || this.settings.pasteMath)) {
      const result = VPClip.htmlToAiMarkdown(html, htmlToMarkdown);
      if (result.mathCount) return result.markdown;
      // Rendered text without formulas: its HTML keeps headings, lists and tables that the plain text lost.
      if (fromCommand && !VP.looksLikeMarkdown(text) && STRUCTURED_HTML.test(html)) return result.markdown;
    }
    if (!text) return fromCommand ? '' : null;
    if (!fromCommand && !this.settings.fixOnPaste) return null;
    const fixed = VP.fixAiMarkdown(text);
    if (!fromCommand && fixed === text) return null;
    return fromCommand ? fixed.trim() : fixed;
  }

  async pasteAiText(editor) {
    let clip;
    try {
      clip = await readClipboardText();
    } catch (err) {
      new Notice(`Vision Paste: ${err.message || err}`, 8000);
      return;
    }
    const out = clip ? this.convertText(clip, true) : '';
    if (!out) {
      new Notice('There is no text on the clipboard.');
      return;
    }
    editor.replaceSelection(out);
  }

  fixFormatting(editor) {
    const hasSelection = editor.somethingSelected();
    const before = hasSelection ? editor.getSelection() : editor.getValue();
    const after = VP.fixAiMarkdown(before);
    if (after === before) {
      new Notice('Nothing to fix.');
      return;
    }
    if (hasSelection) editor.replaceSelection(after);
    else editor.replaceRange(after, { line: 0, ch: 0 }, editor.offsetToPos(before.length));
    new Notice(hasSelection ? 'Fixed the selection.' : 'Fixed the note.', 2000);
  }

  /** Whether another plugin is installed and turned on. */
  pluginEnabled(id) {
    const plugins = this.app.plugins;
    return !!(plugins && plugins.enabledPlugins && plugins.enabledPlugins.has(id));
  }

  /** Figure Suite's public API (Figure Suite 1.2.0 or later), or null. */
  figureSuite() {
    const plugins = this.app.plugins;
    const plugin = plugins && typeof plugins.getPlugin === 'function' ? plugins.getPlugin('figure-suite') : null;
    return plugin && plugin.api && plugin.api.version >= 1 ? plugin.api : null;
  }

  /** Figure Suite's API, or null after telling the user what to install. */
  figureSuiteOrNotice() {
    const api = this.figureSuite();
    if (!api) {
      new Notice(this.pluginEnabled('figure-suite')
        ? 'Redrawing as a figure needs Figure Suite 1.2.0 or later. Update it in Settings → Community plugins.'
        : 'Redrawing as a figure needs the Figure Suite plugin. Install and enable it from Settings → Community plugins.', 8000);
    }
    return api;
  }

  /** The modes "detect type" may choose: pseudocode and figures only when their plugin is there to show them. */
  detectableKinds() {
    const kinds = ['markdown'];
    if (this.pluginEnabled('pseudocode-suite')) kinds.push('pseudocode');
    if (this.figureSuite()) kinds.push('figure');
    return kinds;
  }

  /** Find a linked image in the vault: by Obsidian's link resolution, then as a path relative to the note. */
  resolveImage(link, sourcePath) {
    const { metadataCache, vault } = this.app;
    let file = metadataCache.getFirstLinkpathDest(link, sourcePath || '');
    if (!file) {
      const folder = sourcePath && sourcePath.includes('/') ? sourcePath.slice(0, sourcePath.lastIndexOf('/')) : '';
      file = vault.getAbstractFileByPath(VP.joinPath(folder, link));
    }
    return file && typeof file.extension === 'string' ? file : null;
  }

  /** Read an embedded image (vault file or web address), prepared for sending. */
  async loadEmbedImage(embed, sourcePath) {
    const maxSide = Number(this.settings.maxSide) || 0;
    if (embed.external) {
      let res;
      try {
        res = await requestUrl({ url: embed.link, throw: false });
      } catch (err) {
        throw new Error(`Could not download ${embed.link}.`);
      }
      if (res.status < 200 || res.status >= 300) throw new Error(`Downloading ${embed.link} failed (HTTP ${res.status}).`);
      const header = Object.entries(res.headers || {}).find(([k]) => k.toLowerCase() === 'content-type');
      const ext = (embed.link.split(/[?#]/)[0].match(/\.(\w+)$/) || [])[1];
      const type = (header && String(header[1]).split(';')[0].trim()) || MIME[String(ext).toLowerCase()] || 'image/png';
      if (!type.startsWith('image/')) throw new Error(`${embed.link} is not an image.`);
      return prepareImage(new Blob([res.arrayBuffer], { type }), maxSide);
    }
    const file = this.resolveImage(embed.link, sourcePath);
    if (!file) throw new Error(`Could not find ${embed.link} in the vault.`);
    const data = await this.app.vault.readBinary(file);
    return prepareImage(new Blob([data], { type: MIME[file.extension.toLowerCase()] || 'image/png' }), maxSide);
  }

  /** Send one image and prompt to the configured API; resolves to the answer text. */
  async askModel(image, prompt, opts) {
    const s = this.settings;
    const request = VP.buildRequest(s, image, prompt, opts);
    let res;
    try {
      res = await requestUrl({ url: request.url, method: 'POST', headers: request.headers, body: request.body, throw: false });
    } catch (err) {
      throw new Error(`Could not reach ${request.url}. Is the server running and the base URL right?`);
    }
    let json = null;
    try { json = res.json; } catch (e) { json = null; }
    if (res.status < 200 || res.status >= 300) throw new Error(VP.describeError(res.status, json, res.text));
    return VP.parseResponse(s.format, json);
  }

  /** Ask which kind of image this is; skips the request when only one kind is on offer. */
  async detectKind(image) {
    const kinds = this.detectableKinds();
    if (kinds.length === 1) return kinds[0];
    return VP.parseKind(await this.askModel(image, VP.detectPrompt(kinds)), kinds);
  }

  /** Figure Suite source for an image: one retry with Figure Suite's error messages, one without thinking if thinking yields nothing. */
  async figureSource(api, image, progress) {
    const instruction = this.settings.figurePrompt || VP.FIGURE_PROMPT;
    const reference = api.syntaxReference('en');
    const think = { think: !!this.settings.figureThinking };
    let source = VP.normalizeFigureSource(await this.askModel(image, VP.figurePrompt(instruction, reference), think));
    if (!source && think.think) {
      // Some models think until they run out of tokens; ask once more without thinking.
      progress.setMessage('Redrawing the figure (without thinking)…');
      think.think = false;
      source = VP.normalizeFigureSource(await this.askModel(image, VP.figurePrompt(instruction, reference), think));
    }
    if (!source) throw new Error('The model did not return figure source.');
    let errors = (await api.check(source)).filter((e) => !e.warn);
    if (errors.length) {
      progress.setMessage('Fixing the figure source…');
      const retry = VP.normalizeFigureSource(await this.askModel(image, VP.figureRetryPrompt(instruction, reference, source, errors), think));
      if (retry) {
        const retryErrors = (await api.check(retry)).filter((e) => !e.warn);
        if (retryErrors.length <= errors.length) { source = retry; errors = retryErrors; }
      }
    }
    return { source, errors };
  }

  /**
   * Turn an image into note content.
   * mode: 'auto' (ask the model what it shows), 'markdown', 'pseudocode' or 'figure'.
   * fromEmbed: use the image embed at the cursor instead of the clipboard. The result goes
   * below it, or replaces it when "embedAction" is "replace".
   * Text results go where a placeholder was put, so the user can keep writing meanwhile;
   * figures open in Figure Suite's panel, whose Insert puts them at the same place.
   */
  async runImage(editor, ctx, mode, fromEmbed) {
    const s = this.settings;
    if (!VP.trimSlash(s.baseUrl) || !String(s.model).trim()) {
      new Notice('Vision Paste: set the API base URL and model in the plugin settings first.');
      return;
    }
    let api = null;
    if (mode === 'figure') {
      api = this.figureSuiteOrNotice();
      if (!api) return;
    }

    let image;
    let at = null;
    try {
      if (fromEmbed) {
        at = embedAtCursor(editor);
        if (!at) {
          new Notice('Put the cursor on an image in the note, such as ![[screenshot.png]].');
          return;
        }
        image = await this.loadEmbedImage(at.embed, ctx && ctx.file ? ctx.file.path : '');
      } else {
        image = await readClipboardImage(Number(s.maxSide) || 0);
        if (!image) {
          new Notice('There is no image on the clipboard.');
          return;
        }
      }
    } catch (err) {
      new Notice(`Vision Paste: ${err.message || err}`, 8000);
      return;
    }

    // Mark where the result goes: at the cursor, or on its own paragraph below the embed.
    const replaceEmbed = !!at && s.embedAction === 'replace';
    const tag = `${PLACEHOLDER_PREFIX} (${Date.now().toString(36)})`;
    const sep = at ? '\n\n' : '';
    if (at) {
      const end = { line: at.line, ch: editor.getLine(at.line).length };
      editor.replaceRange(sep + tag, end, end);
    } else {
      editor.replaceSelection(tag);
    }
    // Locate the placeholder (and the embed before it) now, since the user may have edited meanwhile.
    const locate = () => {
      const value = editor.getValue();
      const offset = value.indexOf(tag);
      if (offset < 0) return null;
      let start = offset;
      if (sep && value.slice(offset - sep.length, offset) === sep) start = offset - sep.length;
      // The embed is on the line the placeholder was appended to.
      const embedStart = at ? value.lastIndexOf(at.text, start) : -1;
      const embed = embedStart >= 0 && !value.slice(embedStart + at.text.length, start).includes('\n') ? embedStart : -1;
      return { value, offset, start, end: offset + tag.length, embed };
    };
    const removeTag = () => {
      const loc = locate();
      if (loc) editor.replaceRange('', editor.offsetToPos(loc.start), editor.offsetToPos(loc.end));
      return loc;
    };
    const putText = (text) => {
      const loc = locate();
      if (!loc) return false;
      const { value } = loc;
      if (replaceEmbed && loc.embed >= 0) {
        // Drop the placeholder and put the text where the embed was: inline for one line, as a block otherwise.
        const embedEnd = loc.embed + at.text.length;
        const before = value.slice(0, loc.embed);
        const after = value.slice(embedEnd, loc.start) + value.slice(loc.end);
        const fitted = text.includes('\n') ? VP.fitAsBlock(text, before, after) : text;
        editor.replaceRange(fitted + value.slice(embedEnd, loc.start), editor.offsetToPos(loc.embed), editor.offsetToPos(loc.end));
      } else {
        const before = value.slice(0, loc.offset);
        const after = value.slice(loc.end);
        const fitted = at ? VP.fitAsBlock(text, before, after) : VP.fitIntoLine(text, before, after);
        editor.replaceRange(fitted, editor.offsetToPos(loc.offset), editor.offsetToPos(loc.end));
      }
      return true;
    };

    const started = Date.now();
    const secs = () => ((Date.now() - started) / 1000).toFixed(1);
    let progress = null;
    try {
      let kind = mode;
      if (mode === 'auto') {
        kind = await this.detectKind(image);
        if (kind === 'figure') api = this.figureSuite();
      }

      if (kind === 'figure') {
        progress = new Notice(mode === 'auto' ? 'This looks like a figure; redrawing it…' : 'Redrawing the figure…', 0);
        const { source, errors } = await this.figureSource(api, image, progress);
        progress.hide();
        // Hand the spot over to Figure Suite: its Insert replaces the selection.
        const loc = removeTag();
        if (loc) {
          if (replaceEmbed && loc.embed >= 0) {
            editor.setSelection(editor.offsetToPos(loc.embed), editor.offsetToPos(loc.embed + at.text.length));
          } else {
            // At the end of the embed's line (where the placeholder was appended), or where it was pasted.
            editor.setCursor(editor.offsetToPos(loc.start));
          }
        }
        await api.open(source);
        new Notice(errors.length
          ? `Figure source ready in ${secs()} s; Figure Suite reports ${errors.length} problem(s) to fix in the panel.`
          : `Figure source ready in ${secs()} s. Compare the preview with the image, then press Insert.`, 6000);
        return;
      }

      const pseudo = kind === 'pseudocode';
      const answer = await this.askModel(image, pseudo ? (s.pseudoPrompt || VP.PSEUDOCODE_PROMPT) : s.prompt);
      const markdown = pseudo ? VP.normalizePseudocode(answer) : VP.normalizeMarkdown(answer);
      if (!markdown) throw new Error(pseudo && answer.trim() ? 'The model did not return pseudocode.' : 'The model returned no text.');
      if (!putText(markdown)) {
        await writeClipboardText(markdown);
        new Notice('The placeholder was removed, so the result was copied to the clipboard.');
        return;
      }
      const what = mode === 'auto' ? `Read as ${KIND_LABEL[kind]}` : (pseudo ? 'Pseudocode inserted' : 'Image transcribed');
      if (pseudo && !this.pluginEnabled('pseudocode-suite')) {
        new Notice(`${what} in ${secs()} s. Install and enable the Pseudocode Suite plugin to see it typeset; without it the block shows as plain code.`, 8000);
      } else {
        new Notice(`${what} in ${secs()} s.`, mode === 'auto' ? 3000 : 2000);
      }
    } catch (err) {
      if (progress) progress.hide();
      removeTag();
      new Notice(`Vision Paste: ${err.message || err}`, 8000);
      console.error('[vision-paste]', err);
    }
  }
}

class VisionPasteSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    const s = this.plugin.settings;
    const save = () => this.plugin.saveSettings();

    containerEl.createEl('p', {
      text: 'Copy a screenshot, then run one of the "Paste clipboard image …" commands (bind hotkeys in Settings → Hotkeys) '
        + 'or use the editor\'s right-click menu; for an image already in a note, put the cursor on it and run "Transcribe image at cursor …". '
        + 'The image is sent to the vision model set up below. '
        + 'Pseudocode needs the Pseudocode Suite plugin and figures need the Figure Suite plugin; "detect type" only picks them when they are enabled.',
      cls: 'setting-item-description',
    });

    new Setting(containerEl).setName('Pasting from AI chats').setHeading();

    new Setting(containerEl)
      .setName('Keep formulas when pasting from web pages')
      .setDesc('Select an answer in ChatGPT, DeepSeek, Claude, Gemini, Qwen, Doubao, Zhihu and the like, copy it and paste it as usual: '
        + 'formulas arrive as $…$ and $$…$$ LaTeX instead of garbled text. Works offline; pages that keep no formula source (such as Kimi) cannot be recovered.')
      .addToggle((t) => t.setValue(s.pasteMath).onChange(async (v) => { s.pasteMath = v; await save(); }));

    new Setting(containerEl)
      .setName('Fix AI Markdown on every paste')
      .setDesc('Also fix text copied with a chat\'s copy button when pasting as usual: \\( \\) and \\[ \\] math, citation markers, '
        + 'bold ending in punctuation. Off: use "Paste text from an AI chat" or "Fix AI chat formatting" instead.')
      .addToggle((t) => t.setValue(s.fixOnPaste).onChange(async (v) => { s.fixOnPaste = v; await save(); }));

    new Setting(containerEl).setName('Vision model').setHeading();

    const preset = VP.presetFor(s);
    new Setting(containerEl)
      .setName('Preset')
      .setDesc('Fills in the API format and base URL for a common provider.')
      .addDropdown((d) => {
        d.addOption('', 'Custom');
        for (const p of VP.PRESETS) d.addOption(p.id, p.name);
        d.setValue(preset ? preset.id : '');
        d.onChange(async (id) => {
          const p = VP.PRESETS.find((x) => x.id === id);
          if (!p) return;
          s.format = p.format;
          s.baseUrl = p.baseUrl;
          await save();
          this.display();
        });
      });

    new Setting(containerEl)
      .setName('API format')
      .setDesc('Most providers and local servers (Ollama, LM Studio, gateways) speak the OpenAI format.')
      .addDropdown((d) => {
        for (const [id, name] of Object.entries(VP.FORMATS)) d.addOption(id, name);
        d.setValue(s.format);
        d.onChange(async (v) => { s.format = v; await save(); this.display(); });
      });

    const urlHint = {
      openai: 'e.g. https://api.openai.com/v1 — requests go to {base}/chat/completions',
      anthropic: 'e.g. https://api.anthropic.com/v1 — requests go to {base}/messages',
      gemini: 'e.g. https://generativelanguage.googleapis.com/v1beta — requests go to {base}/models/{model}:generateContent',
    }[s.format];
    new Setting(containerEl)
      .setName('Base URL')
      .setDesc(urlHint)
      .addText((t) => t.setPlaceholder('https://…').setValue(s.baseUrl).onChange(async (v) => { s.baseUrl = v; await save(); }));

    new Setting(containerEl)
      .setName('API key')
      .setDesc('Stored in this plugin\'s data.json in your vault. Leave empty for local servers that need none.')
      .addText((t) => {
        t.inputEl.type = 'password';
        t.setValue(s.apiKey).onChange(async (v) => { s.apiKey = v; await save(); });
      });

    new Setting(containerEl)
      .setName('Model')
      .setDesc('A model that accepts images, as the provider names it.')
      .addText((t) => t.setValue(s.model).onChange(async (v) => { s.model = v; await save(); }));

    new Setting(containerEl)
      .setName('Maximum image size')
      .setDesc('Longer side in pixels. Larger screenshots are scaled down before sending; 0 sends them as they are.')
      .addText((t) => t.setValue(String(s.maxSide)).onChange(async (v) => {
        const n = parseInt(v, 10);
        s.maxSide = Number.isFinite(n) && n >= 0 ? n : VP.DEFAULT_SETTINGS.maxSide;
        await save();
      }));

    new Setting(containerEl)
      .setName('Prompt')
      .setDesc('What the model is asked to do with the image.')
      .addExtraButton((b) => b.setIcon('reset').setTooltip('Restore the default prompt').onClick(async () => {
        s.prompt = VP.DEFAULT_PROMPT;
        await save();
        this.display();
      }));
    const area = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    area.rows = 9;
    area.value = s.prompt;
    area.addEventListener('change', async () => { s.prompt = area.value; await save(); });

    new Setting(containerEl)
      .setName('Images already in a note')
      .setDesc('What "Transcribe image at cursor" does with the image: keep it and put the result below, or replace it with the result. '
        + 'For figures, "replace" means Figure Suite\'s Insert replaces the image.')
      .addDropdown((d) => d
        .addOption('below', 'Keep the image, result below')
        .addOption('replace', 'Replace the image')
        .setValue(s.embedAction)
        .onChange(async (v) => { s.embedAction = v; await save(); }));

    const requirement = (id, name, minVersion) => {
      const plugins = this.app.plugins;
      const loaded = plugins && typeof plugins.getPlugin === 'function' ? plugins.getPlugin(id) : null;
      if (!this.plugin.pluginEnabled(id)) return `${name} is not enabled: install it from Settings → Community plugins, then turn it on.`;
      if (minVersion && !(loaded && loaded.api && loaded.api.version >= 1)) {
        const current = loaded && loaded.manifest ? ` ${loaded.manifest.version}` : '';
        return `${name}${current} is enabled, but version ${minVersion} or later is needed: update it in Settings → Community plugins.`;
      }
      return `${name} is enabled.`;
    };

    new Setting(containerEl)
      .setName('Pseudocode (needs Pseudocode Suite)')
      .setDesc(`"Paste clipboard image as pseudocode" inserts a pseudo code block in the format of the Pseudocode Suite plugin, `
        + `which renders it in textbook style; without that plugin the block shows as plain code. ${requirement('pseudocode-suite', 'Pseudocode Suite')}`)
      .setHeading();

    new Setting(containerEl)
      .setName('Pseudocode prompt')
      .setDesc('What the model is asked to do for pseudocode.')
      .addExtraButton((b) => b.setIcon('reset').setTooltip('Restore the default prompt').onClick(async () => {
        s.pseudoPrompt = VP.PSEUDOCODE_PROMPT;
        await save();
        this.display();
      }));
    const pseudoArea = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    pseudoArea.rows = 12;
    pseudoArea.value = s.pseudoPrompt;
    pseudoArea.addEventListener('change', async () => { s.pseudoPrompt = pseudoArea.value; await save(); });

    new Setting(containerEl)
      .setName('Figures (needs Figure Suite 1.2.0 or later)')
      .setDesc(`"Paste clipboard image as figure" redraws a screenshot of an array, tree, graph, table, automaton, plot… as Figure Suite source `
        + `and opens it in Figure Suite's panel; check the preview and press Insert. It does nothing without that plugin. `
        + `${requirement('figure-suite', 'Figure Suite', '1.2.0')}`)
      .setHeading();

    new Setting(containerEl)
      .setName('Figure prompt')
      .setDesc('What the model is asked to do for figures. Figure Suite\'s syntax reference is added after it automatically.')
      .addExtraButton((b) => b.setIcon('reset').setTooltip('Restore the default prompt').onClick(async () => {
        s.figurePrompt = VP.FIGURE_PROMPT;
        await save();
        this.display();
      }));
    new Setting(containerEl)
      .setName('Let the model think first')
      .setDesc('Figures come out far more accurate (edge directions, labels, layout) when the model reasons before answering. '
        + 'Sent as Anthropic "thinking" or Gemini "thinkingConfig"; OpenAI-compatible APIs decide this through the model you choose.')
      .addToggle((t) => t.setValue(s.figureThinking).onChange(async (v) => { s.figureThinking = v; await save(); }));

    const figureArea = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    figureArea.rows = 9;
    figureArea.value = s.figurePrompt;
    figureArea.addEventListener('change', async () => { s.figurePrompt = figureArea.value; await save(); });
  }
}

module.exports = VisionPastePlugin;

