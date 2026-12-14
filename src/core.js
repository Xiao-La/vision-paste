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
