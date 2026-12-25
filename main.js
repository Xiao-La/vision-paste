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
  Modal,
  Component,
  MarkdownRenderer,
} = require('obsidian');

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

// Chinese interface texts, by their English ones (see i18n.js).
const ZH = {
  /* ---- commands and menus ---- */
  'Paste clipboard image (detect type)': '粘贴剪贴板图片（自动识别类型）',
  'Paste clipboard image as Markdown': '将剪贴板图片粘贴为 Markdown',
  'Paste clipboard image as pseudocode (needs Pseudocode Suite)': '将剪贴板图片粘贴为伪代码（需要 Pseudocode Suite）',
  'Paste clipboard image as figure (needs Figure Suite)': '将剪贴板图片粘贴为图形（需要 Figure Suite）',
  'Transcribe image at cursor (detect type)': '转写光标处的图片（自动识别类型）',
  'Transcribe image at cursor as Markdown': '将光标处的图片转写为 Markdown',
  'Transcribe image at cursor as pseudocode (needs Pseudocode Suite)': '将光标处的图片转写为伪代码（需要 Pseudocode Suite）',
  'Redraw image at cursor as figure (needs Figure Suite)': '将光标处的图片重绘为图形（需要 Figure Suite）',
  'Retry leftover placeholder at cursor': '重试光标处残留的占位符',
  'Remove leftover placeholders from all notes': '清除所有笔记中残留的占位符',
  'Retry this transcription': '重试这次转写',
  'Transcribe this image (detect type)': '转写这张图片（自动识别类型）',
  'Paste image (detect type)': '粘贴图片（自动识别类型）',
  'Paste image as Markdown': '将图片粘贴为 Markdown',
  'Paste image as pseudocode (Pseudocode Suite)': '将图片粘贴为伪代码（Pseudocode Suite）',
  'Paste image as figure (Figure Suite)': '将图片粘贴为图形（Figure Suite）',
  'Paste AI chat text': '粘贴 AI 对话文本',
  'Vision Paste': 'Vision Paste',
  'Paste text from an AI chat': '粘贴 AI 对话中的文本',
  'Fix AI chat formatting in selection or note': '修正选中内容或整篇笔记的 AI 对话格式',

  /* ---- notices ---- */
  'Vision Paste: {}': 'Vision Paste：{1T}',
  'There is no text on the clipboard.': '剪贴板里没有文本。',
  'Nothing to fix.': '没有需要修正的内容。',
  'Fixed the selection.': '已修正选中内容。',
  'Fixed the note.': '已修正整篇笔记。',
  'Redrawing as a figure needs Figure Suite 1.2.0 or later. Update it in Settings → Community plugins.': '重绘为图形需要 Figure Suite 1.2.0 或更高版本。请在“设置 → 第三方插件”中更新。',
  'Redrawing as a figure needs the Figure Suite plugin. Install and enable it from Settings → Community plugins.': '重绘为图形需要 Figure Suite 插件。请在“设置 → 第三方插件”中安装并启用。',
  'This placeholder stood for an image from the clipboard. Copy the image again, then retry.': '这个占位符对应剪贴板里的图片。请重新复制图片，然后重试。',
  'Removed {} leftover placeholder{} from {} note{}.': '已从 {3} 篇笔记中清除 {1} 个残留的占位符。',
  'No leftover placeholders found.': '没有找到残留的占位符。',
  ' {} note(s) could not be read or changed.': '有 {1} 篇笔记无法读取或修改。',
  'Vision Paste: set the API base URL and model in the plugin settings first.': 'Vision Paste：请先在插件设置中填写接口地址和模型。',
  'Put the cursor on an image in the note, such as ![[screenshot.png]].': '请把光标放在笔记中的图片上，例如 ![[screenshot.png]]。',
  'There is no image on the clipboard.': '剪贴板里没有图片。',
  'Vision Paste: the note was closed before the image was ready.': 'Vision Paste：图片还没准备好，笔记就已关闭。',
  'Vision Paste: the image is no longer in the note.': 'Vision Paste：图片已不在笔记中。',
  ' (in {})': '（在 {1} 中）',
  'The placeholder was removed, so the link to the saved image was copied to the clipboard.': '占位符已被删除，因此已将图片链接复制到剪贴板。',
  'The placeholder was removed, so the result was copied to the clipboard.': '占位符已被删除，因此已将结果复制到剪贴板。',
  'This is a drawing or photo that text cannot replace; the image stays as it is.': '这是无法用文字代替的绘图或照片，图片保持不变。',
  'Kept as a picture: nothing in it to turn into text.': '已保留为图片：其中没有可转成文字的内容。',
  'The answer stopped at the model\'s length limit, so the end is missing. Try a smaller part of the image.': '回答达到了模型的长度上限，末尾有缺失。请截取图片中较小的一部分再试。',
  'Read as pseudocode': '已识别为伪代码',
  'Read as text': '已识别为文本',
  'Pseudocode inserted': '已插入伪代码',
  'Image transcribed': '图片已转写',
  '{} in {} s{}. Install and enable the Pseudocode Suite plugin to see it typeset; without it the block shows as plain code.':
    '{1}{3}，用时 {2} 秒。安装并启用 Pseudocode Suite 插件后可看到排版效果；否则只显示为普通代码。',
  '{} in {} s{}.': '{1}{3}，用时 {2} 秒。',

  /* ---- figures ---- */
  'This looks like a figure; redrawing it…': '看起来是图形，正在重绘…',
  'Redrawing the figure…': '正在重绘图形…',
  'Redrawing the figure (without thinking)…': '正在重绘图形（不启用思考）…',
  'Fixing the figure source…': '正在修正图形源码…',
  'Redrawing it as a figure failed, so the image was pasted as it is. {}': '重绘为图形失败，已按原图粘贴。{1T}',
  'Figure Suite cannot draw this one properly, so the image was pasted as it is. "Paste clipboard image as figure" still opens the attempt.':
    'Figure Suite 无法正确画出这张图，已按原图粘贴。仍可用“将剪贴板图片粘贴为图形”打开重绘的结果。',
  'You moved on from {}: Insert puts the figure into the note that is open now.': '你已离开 {1}：点“插入”会把图形放进当前打开的笔记。',
  'Figure source ready in {} s; Figure Suite reports {} problem(s) to fix in the panel.': '图形源码已就绪，用时 {1} 秒；Figure Suite 报告了 {2} 个问题，请在面板中修正。',
  'Figure source ready in {} s. Compare the preview with the image, then press Insert.': '图形源码已就绪，用时 {1} 秒。请对照原图检查预览，然后点“插入”。',
  'Comparing with the image… You can already edit or insert the figure.': '正在与原图对比……现在就可以编辑或插入图形。',
  'The comparison with the image brought no result. Please check the figure yourself.': '与原图的对比没有得到结果，请自行检查图形。',
  'Compared with the image: nothing to correct.': '已与原图对比：没有需要修正的地方。',
  'Corrections from comparing with the image:': '与原图对比后的修正：',
  'Comparing with the image found corrections to the figure you inserted. Click to see the corrected version.': '与原图对比后，发现已插入的图形需要修正。点击查看修正后的版本。',
  'Comparing the edges with the image… Click to skip.': '正在与原图对比各条边……点击可跳过。',

  /* ---- errors ---- */
  '{}: {}': '{1T}: {2}',
  'The model did not answer within {} seconds.': '模型在 {1} 秒内没有回答。',
  'Could not reach {}. Is the server running and the base URL right?': '无法连接 {1}。请确认服务器正在运行，且接口地址正确。',
  'The model returned no text.': '模型没有返回文本。',
  'Bad request (does this model accept images?)': '请求有误（这个模型支持图片吗？）',
  'The API key was rejected': 'API 密钥被拒绝',
  'Access denied (check the API key and billing)': '访问被拒绝（请检查 API 密钥和账户余额）',
  'Not found (check the base URL and model name)': '未找到（请检查接口地址和模型名称）',
  'Rate limited or out of quota': '请求过于频繁或额度已用完',
  'The server had an error': '服务器出错',
  'The image could not be converted.': '无法转换这张图片。',
  'Could not read the clipboard ({}).': '无法读取剪贴板（{1}）。',
  'Could not download {}.': '无法下载 {1}。',
  'Downloading {} failed (HTTP {}).': '下载 {1} 失败（HTTP {2}）。',
  '{} is not an image.': '{1} 不是图片。',
  'Could not find {} in the vault.': '在仓库中找不到 {1}。',
  'Enter the base URL first.': '请先填写接口地址。',
  'Enter a model first.': '请先填写模型。',
  'The model did not return figure source.': '模型没有返回图形源码。',
  'The model did not return pseudocode.': '模型没有返回伪代码。',
  'The comparison took too long.': '对比超时。',

  /* ---- checking the result before inserting ---- */
  'Check the transcription': '检查转写结果',
  'Check the pseudocode': '检查伪代码',
  'The image': '原图',
  'Click to change the size': '点击切换大小',
  'Markdown source': 'Markdown 源码',
  'Compare the two; mistakes can be corrected in the source below the preview.': '请对照两边；如有错误，可在预览下方的源码中修改。',
  Discard: '放弃',
  'Paste the image instead': '改为粘贴图片',
  Insert: '插入',
  'Nothing was inserted. Click to copy the result instead.': '没有插入任何内容。点击可复制结果。',

  /* ---- settings ---- */
  'Copy a screenshot, then run one of the "Paste clipboard image …" commands (bind hotkeys in Settings → Hotkeys) or use the editor\'s right-click menu; for an image already in a note, put the cursor on it and run "Transcribe image at cursor …". The image is sent to the vision model set up below. Pseudocode needs the Pseudocode Suite plugin and figures need the Figure Suite plugin; "detect type" only picks them when they are enabled. It pastes photos and drawings it cannot turn into text as ordinary images.':
    '复制一张截图，然后运行“粘贴剪贴板图片…”一类的命令（可在“设置 → 快捷键”中绑定），或使用编辑器的右键菜单；对于已在笔记中的图片，把光标放在图片上，运行“转写光标处的图片…”。图片会发送给下面设置的视觉模型。伪代码需要 Pseudocode Suite 插件，图形需要 Figure Suite 插件；“自动识别类型”只在它们启用时才会选用。无法转成文字的照片和绘图会按普通图片粘贴。',
  'Pasting from AI chats': '从 AI 对话粘贴',
  'Keep formulas when pasting from web pages': '从网页粘贴时保留公式',
  'Select an answer in ChatGPT, DeepSeek, Claude, Gemini, Qwen, Doubao, Zhihu and the like, copy it and paste it as usual: formulas arrive as $…$ and $$…$$ LaTeX instead of garbled text. Works offline; pages that keep no formula source (such as Kimi) cannot be recovered.':
    '在 ChatGPT、DeepSeek、Claude、Gemini、通义千问、豆包、知乎等页面选中回答，照常复制粘贴：公式会变成 $…$ 和 $$…$$ 形式的 LaTeX，而不是乱码。无需联网；不保留公式源码的页面（如 Kimi）无法还原。',
  'Fix AI Markdown on every paste': '每次粘贴时修正 AI 的 Markdown',
  'Also fix text copied with a chat\'s copy button when pasting as usual: \\( \\) and \\[ \\] math, citation markers, bold ending in punctuation. Off: use "Paste text from an AI chat" or "Fix AI chat formatting" instead.':
    '普通粘贴时，也修正用对话的复制按钮得到的文本：\\( \\) 和 \\[ \\] 公式、引用标记、以标点结尾的粗体。关闭时，可改用“粘贴 AI 对话中的文本”或“修正…AI 对话格式”命令。',
  'Vision model': '视觉模型',
  Preset: '预设',
  'Fills in the API format and base URL for a common provider.': '为常见服务商填好接口格式和接口地址。',
  Custom: '自定义',
  'API format': '接口格式',
  'Most providers and local servers (Ollama, LM Studio, gateways) speak the OpenAI format.': '多数服务商和本地服务（Ollama、LM Studio、网关）使用 OpenAI 格式。',
  'OpenAI compatible (chat completions)': 'OpenAI 兼容（chat completions）',
  'Anthropic (messages)': 'Anthropic（messages）',
  'Google Gemini (generateContent)': 'Google Gemini（generateContent）',
  'Base URL': '接口地址',
  'e.g. https://api.openai.com/v1 — requests go to {base}/chat/completions': '例如 https://api.openai.com/v1，请求会发往 {base}/chat/completions',
  'e.g. https://api.anthropic.com/v1 — requests go to {base}/messages': '例如 https://api.anthropic.com/v1，请求会发往 {base}/messages',
  'e.g. https://generativelanguage.googleapis.com/v1beta — requests go to {base}/models/{model}:generateContent':
    '例如 https://generativelanguage.googleapis.com/v1beta，请求会发往 {base}/models/{model}:generateContent',
  'API key': 'API 密钥',
  'Stored in this plugin\'s data.json in your vault. Leave empty for local servers that need none.': '保存在仓库内本插件的 data.json 中。本地服务不需要密钥时留空。',
  Model: '模型',
  'A model that accepts images, as the provider names it.': '支持图片的模型，按服务商给出的名称填写。',
  'Backup model': '备用模型',
  'Optional, at the same base URL. Asked as well when the model above fails or is slow to answer (6 seconds for detecting the type, 12 for text, 20 for figures); whichever answers first is used. Slow answers are then paid for twice.':
    '可选，使用同一个接口地址。上面的模型出错或回答较慢时（识别类型 6 秒、文本 12 秒、图形 20 秒）会同时询问它，采用先返回的回答。这时较慢的回答会产生两份费用。',
  'Test connection': '测试连接',
  'Sends a small picture of a number to the model (and the backup model) and checks that it is read. Costs one short request each.': '向模型（和备用模型）发送一张写有数字的小图，检查能否读出。每个模型各产生一次很短的请求。',
  Test: '测试',
  'Testing…': '测试中…',
  'works and reads images ({} s)': '可用，能识别图片（{1} 秒）',
  'answers, but did not read the test image, so it may not accept images. It said: {}': '有回答，但没有读出测试图片，可能不支持图片。它的回答：{1}',
  'Maximum image size': '图片最大尺寸',
  'Longer side in pixels. Larger screenshots are scaled down before sending; 0 keeps their size. Files above 1.5 MB are sent as JPEG when that is clearly smaller. Images saved in the vault are never changed.':
    '长边的像素数。更大的截图会先缩小再发送；填 0 则不缩小。超过 1.5 MB 的文件，如果转成 JPEG 明显更小，就以 JPEG 发送。仓库中保存的图片不会被改动。',
  Prompt: '提示词',
  'What the model is asked to do with the image. A drawing next to the text is left out and marked [figure].': '要求模型如何处理图片。文字旁边的绘图会被略去，并标记为 [figure]。',
  'Restore the default prompt': '恢复默认提示词',
  'Images already in a note': '已在笔记中的图片',
  'What "Transcribe image at cursor" does with the image: keep it and put the result below, or replace it with the result. For figures, "replace" means Figure Suite\'s Insert replaces the image.':
    '“转写光标处的图片”如何处理原图：保留原图并把结果放在下方，或用结果替换原图。对于图形，“替换”是指在 Figure Suite 中点“插入”时替换原图。',
  'Keep the image, result below': '保留图片，结果放在下方',
  'Replace the image': '替换图片',
  'Check the result before inserting': '插入前先检查结果',
  'Show the image and the result side by side first, where the result can be corrected. Useful for screenshots with many formulas. Figures always open in Figure Suite\'s panel first.':
    '先并排显示原图和结果，可以在其中修改。适合公式较多的截图。图形总是先在 Figure Suite 的面板中打开。',
  '{} is not enabled: install it from Settings → Community plugins, then turn it on.': '{1} 未启用：请在“设置 → 第三方插件”中安装并启用。',
  '{}{} is enabled, but version {} or later is needed: update it in Settings → Community plugins.': '已启用 {1}{2}，但需要 {3} 或更高版本：请在“设置 → 第三方插件”中更新。',
  '{} is enabled.': '{1} 已启用。',
  'Pseudocode (needs Pseudocode Suite)': '伪代码（需要 Pseudocode Suite）',
  '"Paste clipboard image as pseudocode" inserts a pseudo code block in the format of the Pseudocode Suite plugin, which renders it in textbook style; without that plugin the block shows as plain code. {}':
    '“将剪贴板图片粘贴为伪代码”会插入 Pseudocode Suite 插件格式的 pseudo 代码块，由它按教材样式排版；没有该插件时只显示为普通代码。{1T}',
  'Pseudocode prompt': '伪代码提示词',
  'What the model is asked to do for pseudocode.': '要求模型如何转写伪代码。',
  'Figures (needs Figure Suite 1.2.0 or later)': '图形（需要 Figure Suite 1.2.0 或更高版本）',
  '"Paste clipboard image as figure" redraws a screenshot of an array, tree, graph, table, automaton, plot… as Figure Suite source and opens it in Figure Suite\'s panel; check the preview and press Insert. It does nothing without that plugin. {}':
    '“将剪贴板图片粘贴为图形”会把数组、树、图、表格、自动机、函数图等截图重绘为 Figure Suite 源码，并在它的面板中打开；检查预览后点“插入”。没有该插件时不起作用。{1T}',
  'Figure prompt': '图形提示词',
  'What the model is asked to do for figures. Figure Suite\'s syntax reference is added after it automatically.': '要求模型如何重绘图形。后面会自动附上 Figure Suite 的语法速查。',
  'Let the model think first': '让模型先思考',
  'Can help with dense graphs, but takes much longer, and some models think until they run out of time. If that happens, the figure is asked for once more without thinking. Sent as Anthropic "thinking" or Gemini "thinkingConfig"; OpenAI-compatible APIs decide this through the model you choose.':
    '对复杂的图可能有帮助，但耗时长得多，有些模型会一直思考到超时。遇到这种情况，会不启用思考再请求一次。以 Anthropic 的“thinking”或 Gemini 的“thinkingConfig”发送；OpenAI 兼容接口则取决于所选的模型。',
  'Compare figures with the image': '将图形与原图对比',
  'After the figure opens in the panel, the drawing is compared with the image once more, with thinking, and corrected in place. This goes on in the background for 10 seconds to 2½ minutes; you can edit or insert the figure meanwhile. It costs a second, longer request. Needs Figure Suite 1.5.0 or later.':
    '图形在面板中打开后，会启用思考，再与原图对比一次并直接修正。对比在后台进行，需要 10 秒到 2 分半钟，期间可以编辑或插入图形。会多产生一次较长的请求。需要 Figure Suite 1.5.0 或更高版本。',
};

// Vision Paste core: API presets, request building, response parsing and
// Markdown cleanup. No Obsidian dependency; tests/ loads this file directly.

const VP = {};

VP.DEFAULT_PROMPT = [
  'Transcribe the image into Markdown exactly as it appears.',
  'Rules:',
  '1. Every formula, variable and mathematical symbol goes in math, however short: $...$ inline, $$...$$ for display math with each $$ on a line of its own. Never use \\( \\) or \\[ \\], and never put plain variables in \\text{}.',
  '2. Keep the original language, wording, numbering, punctuation and bold. Do not translate, summarize, correct or add anything, and write each part once.',
  '3. Keep paragraphs, but join lines that were only wrapped to fit the width. Bullets become "- " items, nested by four spaces. A wide gap between two parts of a line becomes one space.',
  '4. Use aligned, cases, pmatrix and similar environments for multi-line math.',
  '5. Turn tables into Markdown tables; truth tables, Karnaugh maps and numbered proofs with a reason for each step are tables too. When the image shows no header row, leave the header cells empty. Write | inside math in a table as \\mid or \\lvert \\rvert.',
  '6. Put program code and pseudocode in a fenced code block with its language (text for pseudocode), with the indentation of the image and without printed line numbers; inside it write plain characters (≤, ∈, ∞, a_1), no $ and no LaTeX. Code inside a sentence (operators, names, calls) goes in `backticks`, not in math.',
  '7. Do not describe drawings (circuits, diagrams, plots, photos) and do not copy the labels inside them: write [figure] on a line of its own where the drawing is.',
  '8. Leave out page headers, footers (course name, chapter, page or slide number), logos, watermarks, icons and the arrows or squares that decorate titles; write no [figure] for them. Use no HTML, also no entities such as &nbsp; or &emsp;.',
  '9. Output only the transcription: no explanations and no code fence around it.',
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
  '1. Use only these commands: \\Procedure, \\Function, \\If, \\ElsIf, \\Else, \\For (with \\To or \\DownTo), \\ForAll{vertex $v \\in S$} for for-each loops (the word each is added for you; keep a noun such as vertex when the image has one), \\While, \\Repeat ... \\Until{}, \\Loop, each closed by its \\End command; \\State, \\Return, \\Require, \\Ensure, \\Comment{}, \\Call{Name}{$args$}. A comment on a line of its own is \\State \\Comment{...}.',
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
  '1. Pick the block kinds that match the picture (array, table, tree, graph, list, chains, plot, sets, seq, timeline). Anything with a root and children is a tree, also syntax trees, decision trees and heaps; a column of numbered slots with a list hanging from each (adjacency lists, hash tables) is chains; use graph for the rest. Combine blocks with panel, arrow, link and text when the image has several parts; these start at the left margin, never inside a graph. Steps drawn below each other are joined by arrow dir=down. The caption of a part goes on its panel line: panel (a) before. Drawings that stand beside each other or carry their own letter are panels of their own, in reading order, with figure cols= as in the image (figure is written once, on the first line). A letter such as (a) belongs to everything above or beside it up to the next letter: blocks that share it stay in one panel, side by side with panel (a) dir=row. A heading above some drawings is a text block at the top of the first of those panels.',
  '2. Reproduce the content exactly: every value, label, node, edge, weight, pointer, brace, coloured cell or node, caption and sub-figure letter such as (a). Add nothing that is not there, no names and no self-loops either: write array index=none on the block line unless the image shows indices, and _ for a cell that is empty (_@gray when it is shaded). A column of cells is array A vertical. Row and column numbers of a table go into rows: and cols:, not into the cells.',
  '3. Node shapes as drawn: rectangles are box (tree shape=box, or box on the node line), circles are circle, and labels without any outline are none (tree shape=none).',
  '4. Labels are TeX math: x_1, \\infty, \\le, \\alpha, NIL. Words are \\text{rainy}. Commands take one backslash, also inside quotes; two backslashes and a space start a new line: "\\alpha = 3 \\\\ \\beta = 2". A label with a space anywhere in it must be in double quotes: "\\langle 1,2,3 \\rangle", "n - 1". Do not use \\left, \\right or $ in labels. Keep text in its original language.',
  '5. Tree: the label of the edge to the parent and its style go on the line of the child: "\\langle 1,2,3 \\rangle" box edge=\\le thick ecolor=orange. A lone child on the right needs _ as its left sibling, and one on the left needs _ after it. Trees side by side under one caption (a forest) are one tree block: every root starts at the same indentation. A node without a label is "", never _ (that is an empty slot). Greek letters or values hanging without an outline are none: \\alpha none. Arrows that point to the parent are tree arrows=up, and a root with an arrow to itself is written with loop: c loop. A triangle hanging from a node is a subtree, written as a child: "" tri.',
  '6. Graph: give every node a short unique id on one line of its own, with all its options, then list the edges: a (0,1) "x" above=3. When several nodes show the same label, their ids differ: p1 (0,0) "P" and p2 (2,0) "P". A small dot is v1 (0,1) "" point, with above=v_1 (or left=, right=, below=, as in the image) only if it has a name. An empty circle is a (0,0) "" circle.',
  '7. Graph edges: a -> b, a -- b for lines without arrowheads, then the label, then options: a -> b "x" bend=20 red thick. Never attach @colour to an edge label. Check every edge: which end has the arrowhead, which nodes it really joins where lines cross, and which label belongs to it. Two curved edges between the same nodes usually go in opposite directions.',
  '8. Arrangement: unless the graph is a plain chain, give every node coordinates read off the image (x to the right, y up, neighbours about 1 to 2 apart), so that rows, columns and shapes stay as drawn. Put pointers, braces and notes on the same side as in the image.',
  '9. Draw on the default white background with the default black lines, also when the image is light on dark. Use colour only where it carries meaning (highlighted nodes, cells or edges), as the nearest named colour, and the same one for the same thing in every panel. Keep black, dark and gray nodes as they are. A cream or beige fill that all ordinary nodes share is decoration: leave it out.',
  '10. Output only the Figure Suite source: no explanations and no code fences.',
].join('\n');

/** The second look at a figure: how long it may take in the open panel and before it, and how often complaints are sent back before that. */
VP.CHECK_SECONDS = 150;
VP.CHECK_FIRST_SECONDS = 45;
VP.FIX_ROUNDS = 3;

/** The blocks that draw something, by name, and how many edges the graphs have. */
VP.figureParts = function figureParts(source) {
  const blocks = [];
  let edges = 0;
  for (const line of String(source || '').split('\n')) {
    const head = line.match(/^(\w+)\b/);
    if (head) { if (!/^(?:figure|panel|text|arrow|space|link)$/.test(head[1])) blocks.push(head[1]); }
    else if (blocks[blocks.length - 1] === 'graph' && !/^\s+\w+:/.test(line)) {
      edges += (line.replace(/"[^"]*"/g, '').match(/\s(?:<->|->|<-|--)\s/g) || []).length;
    }
  }
  return { blocks, edges };
};

/**
 * Which second look suits a figure: 'edges' compares the source of a graph with the image line by line;
 * 'drawing' compares the drawing itself, which shows children on the wrong side, misplaced pointers and the like.
 */
VP.checkKind = function checkKind(source) {
  const { blocks, edges } = VP.figureParts(source);
  if (!blocks.length) return null;
  return blocks.every((b) => b === 'graph') && edges >= 7 ? 'edges' : 'drawing';
};

/** Is `checked` still the same drawing: as many blocks, and about as many lines? */
VP.sameGraphs = function sameGraphs(source, checked) {
  const blocks = (s) => s.split('\n').filter((l) => /^(?!figure|panel|text|link|space)\w/.test(l)).length;
  const lines = (s) => s.split('\n').filter((l) => l.trim()).length;
  return blocks(source) === blocks(checked) && lines(checked) > lines(source) * 0.7 && lines(checked) < lines(source) * 1.5;
};

/**
 * Did the comparison rebuild the figure rather than correct it: other kinds of blocks, a much longer or
 * shorter source, or most of its words gone? Such answers are sometimes right and sometimes much worse.
 */
VP.bigChange = function bigChange(source, checked) {
  const kinds = (s) => s.split('\n').filter((l) => /^(?!figure|panel|text|link|space)\w/.test(l)).map((l) => l.split(/\s/)[0]).join(' ');
  const lines = (s) => s.split('\n').filter((l) => l.trim()).length;
  const words = (s) => new Set(s.match(/[A-Za-z0-9]{2,}/g) || []);
  const [before, after] = [words(source), words(checked)];
  const kept = [...before].filter((w) => after.has(w)).length / Math.max(1, before.size);
  const ratio = lines(checked) / Math.max(1, lines(source));
  return kinds(source) !== kinds(checked) || ratio > 1.5 || ratio < 0.67 || kept < 0.6;
};

/** Which of two drawings, the second and third image, is closer to the original, the first. */
VP.FIGURE_CHOICE_PROMPT = 'The first image is a figure. The next two images, A and B, are two attempts to redraw it. Compare each with the original part by part: the shapes, lines, arrows, and every label, number and value written in them. Which one has fewer differences? Fonts, sizes, colours and exact positions do not matter. Answer with the single letter A or B.';

/** 'A', 'B' or '' from the answer to FIGURE_CHOICE_PROMPT. */
VP.choice = (text) => ((String(text).match(/\b[AB]\b/g) || []).pop() || '');

/** Ask for the edges of a drawn graph to be compared with the image. */
VP.figureCheckPrompt = (source) => [
  'The text below redraws the figure in the image for Figure Suite, an Obsidian plugin. Check it against the image edge by edge: for every line or arrow in the image, which two nodes it joins, at which end the arrowhead is, its label, and whether it is highlighted. Go through the edges once; leave positions, curves and captions as they are.',
  'Then output the complete source with the wrong edges corrected, in the same syntax, and nothing else.',
  '',
  source,
].join('\n');

/** Ask for the drawing to be compared with the original; the request carries both images. */
VP.figureDrawingPrompt = (source, problems, reference) => [
  'The first image is the original figure. The second image is what Figure Suite, an Obsidian plugin, drew from the source below. Compare the two and correct the source so that the drawing shows the same content as the original.',
  'Go through it once: is every part of the original there and nothing added? For every line or arrow, does it join the same two nodes, with the arrowhead at the same end, the same label and the same highlight? Are children on the same side, in the same order? Are cell values, pointers, notes and fills the same? Fonts, exact positions, sizes and shades do not matter. Do not fill nodes that are pale in the original.',
  ...(problems.length ? [`Figure Suite reported these problems, fix them too:\n${problems.map((e) => `Line ${e.line}: ${e.msg}`).join('\n')}`] : []),
  'Then output the complete corrected source in the same syntax and nothing else.',
  '',
  source,
  '',
  '# Figure Suite syntax reference',
  '',
  reference,
].join('\n');

/** Rules for syntax that only newer versions of Figure Suite have: [text in the reference, rule]. */
VP.FIGURE_EXTRAS = [
  ['a -> b hl', 'An edge drawn over a broad coloured or gray band is highlighted, with the colour of the band: a -- b 4 hl=gray, hl=blue, hl=orange. Do not write it as thick or as a coloured edge. A node with a broad coloured ring around it gets hl=orange on its line; its own fill is separate. Give each edge its own hl by looking at that edge.'],
  ['a -> b wavy', 'A wavy line that joins two nodes is an edge with the word wavy: u -> v wavy "p_1".'],
  ['span: a b c -> d', 'A brace over or under some nodes is a span: line, not a curve: line.'],
  ['points: (0,0) (4,8) (4,2) line', 'In a plot, a line made of straight pieces is points: with the word line, read off at its corners.'],
  ['curve: (', 'A long curved line that does not join nodes as an edge is a curve: line inside the graph with three to seven points read off the image: a cut through the graph, a path drawn beside the nodes. A shaded area around nodes is never a curve but group: a b c.'],
  ['list S_1 set', 'A linked list with an object that holds head and tail, where the nodes point back to the object, is list S_1 set with only the elements in its body: f g d. Several such lists are several list blocks.'],
];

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
  backupModel: '',
  prompt: VP.DEFAULT_PROMPT,
  pseudoPrompt: VP.PSEUDOCODE_PROMPT,
  maxSide: 2000,
  figurePrompt: VP.FIGURE_PROMPT,
  figureThinking: false,
  figureCheck: true, // compare the figure with the image again, with thinking, while the panel is open
  embedAction: 'below',
  reviewResult: false, // show the image and the result side by side before inserting
  pasteMath: true,
  fixOnPaste: false,
};

/** Fingerprints of the default prompts up to 1.4.0, which that version wrote into data.json. */
const FORMER_DEFAULTS = { prompt: ['1nbvw1v'], pseudoPrompt: ['z4m41t'], figurePrompt: ['1n24vir'] };
const PROMPT_KEYS = Object.keys(FORMER_DEFAULTS);

const fingerprint = (s) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

/** Settings from data.json: a stored prompt that is an older default becomes the current one. */
VP.readSettings = function readSettings(stored) {
  const s = Object.assign({}, VP.DEFAULT_SETTINGS, stored);
  for (const k of PROMPT_KEYS) {
    if (typeof s[k] !== 'string' || !s[k].trim() || FORMER_DEFAULTS[k].includes(fingerprint(s[k]))) s[k] = VP.DEFAULT_SETTINGS[k];
  }
  return s;
};

/** Settings for data.json: default prompts are left out, so they follow the plugin's updates. */
VP.storedSettings = function storedSettings(settings) {
  const s = Object.assign({}, settings);
  for (const k of PROMPT_KEYS) if (s[k] === VP.DEFAULT_SETTINGS[k]) delete s[k];
  return s;
};

/** Stands for a drawing that was left out of a transcription. */
VP.FIGURE_MARK = '*[figure]*';

/** Drop <think> blocks, also one that was opened before the answer began. */
VP.stripThinking = function stripThinking(text) {
  return String(text || '').replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '').replace(/^[\s\S]*<\/think(?:ing)?>/i, '');
};

VP.trimSlash = function trimSlash(url) {
  return String(url || '').trim().replace(/\/+$/, '');
};

VP.presetFor = function presetFor(settings) {
  const base = VP.trimSlash(settings.baseUrl);
  return VP.PRESETS.find((p) => p.format === settings.format && p.baseUrl === base) || null;
};

/** Some models reason at length whatever the request says; on plain copying work that only costs time or ends in an empty answer. */
VP.DIRECT_HINT = 'Answer right away, without deliberating or double-checking.';

/**
 * The ways to ask for thinking (think true) or against it (false), best first; each is tried
 * when the server rejects the one before. 'plain' sends no switch.
 * Anthropic: Claude 4.6 and later take "adaptive", and the newest reject both "enabled" and
 * "disabled" (little effort is as close to off as they get). Older Claude models and the
 * other models behind Anthropic-style gateways take a token budget.
 */
VP.thinkSteps = function thinkSteps(settings, think) {
  if (think === undefined) return ['plain'];
  if (settings.format !== 'anthropic') return ['switch', 'plain'];
  const model = String(settings.model || '');
  const claude = /claude/i.test(model);
  if (!think) return claude ? ['disabled', 'effort', 'plain'] : ['disabled', 'plain'];
  if (!claude) return ['enabled', 'plain'];
  const old = /claude-(?:2|3|instant)|-4[-.][015](?!\d)|-4-20\d{6}/i.test(model);
  return old ? ['enabled', 'adaptive', 'plain'] : ['adaptive', 'enabled', 'plain'];
};

/**
 * Build the HTTP request for one image.
 * image: { base64, mime } (mime like 'image/png'), or several of them in an array. prompt: the instruction; defaults to settings.prompt.
 * opts.think: true asks the model to reason first (Anthropic thinking, Gemini thinkingConfig;
 * OpenAI-compatible APIs decide it through the model). false asks it not to, with the
 * format's switch and DIRECT_HINT. Left out: nothing is added.
 * opts.brief: with think, ask for little effort (Anthropic's output_config).
 * opts.how: which of VP.thinkSteps to use; the first when left out.
 * opts.plain: leave the switches out, for servers and models that reject them.
 * Returns { url, headers, body } with body already a JSON string.
 */
VP.buildRequest = function buildRequest(settings, image, prompt, opts) {
  const think = !!(opts && opts.think);
  const direct = !!opts && opts.think === false;
  const how = (opts && opts.plain && 'plain') || (opts && opts.how) || VP.thinkSteps(settings, opts && opts.think)[0];
  const plain = how === 'plain';
  const images = [].concat(image);
  const base = VP.trimSlash(settings.baseUrl);
  const key = String(settings.apiKey || '').trim();
  const model = String(settings.model || '').trim();
  prompt = prompt || settings.prompt || VP.DEFAULT_PROMPT;
  if (direct) prompt += `\n\n${VP.DIRECT_HINT}`;
  const headers = { 'Content-Type': 'application/json' };

  if (settings.format === 'anthropic') {
    if (key) headers['x-api-key'] = key;
    headers['anthropic-version'] = '2023-06-01';
    return {
      url: `${base}/messages`,
      headers,
      body: JSON.stringify({
        model,
        // With 'effort' the model still thinks a little, within the same limit.
        max_tokens: think ? 24000 : how === 'effort' ? 16000 : 8192,
        ...(how === 'enabled' ? { thinking: { type: 'enabled', budget_tokens: 12000 } } : {}),
        ...(how === 'adaptive' || how === 'disabled' ? { thinking: { type: how } } : {}),
        ...(how === 'effort' || (think && !plain && opts.brief) ? { output_config: { effort: 'low' } } : {}),
        messages: [{
          role: 'user',
          content: [
            ...images.map((im) => ({ type: 'image', source: { type: 'base64', media_type: im.mime, data: im.base64 } })),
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
            ...images.map((im) => ({ inline_data: { mime_type: im.mime, data: im.base64 } })),
          ],
        }],
        ...(think && !plain ? { generationConfig: { thinkingConfig: { thinkingBudget: 12000 } } } : {}),
        ...(direct && !plain ? { generationConfig: { thinkingConfig: { thinkingBudget: 0 } } } : {}),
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
      ...(direct && !plain ? { thinking: { type: 'disabled' } } : {}),
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          ...images.map((im) => ({ type: 'image_url', image_url: { url: `data:${im.mime};base64,${im.base64}` } })),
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

/** Whether the answer stopped at the token limit, so its end is missing. */
VP.isTruncated = function isTruncated(format, json) {
  if (!json || typeof json !== 'object') return false;
  if (format === 'anthropic') return json.stop_reason === 'max_tokens';
  const first = (json.candidates || json.choices || [])[0] || {};
  return format === 'gemini' ? first.finishReason === 'MAX_TOKENS' : first.finish_reason === 'length';
};

/** Seconds to wait for an answer before giving up. */
VP.TIMEOUT = { direct: 90, figure: 180, think: 240 };

/** Seconds without an answer after which a backup model is asked as well. */
VP.SLOW = { detect: 6, text: 12, figure: 20, think: 90 };

/**
 * The first answer out of a main and a backup model. The backup is started when the main
 * one fails or has not answered after `seconds`; the main one can still win after that.
 * Rejects with the main model's error when both fail.
 */
VP.firstAnswer = function firstAnswer(main, backup, wait, seconds) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let started = false;
    let mainError = null;
    let backupFailed = false;
    const win = (answer) => { settled = true; resolve(answer); };
    const lose = () => { if (mainError && backupFailed) { settled = true; reject(mainError); } };
    const startBackup = () => {
      if (started || settled) return;
      started = true;
      backup().then(win, () => { backupFailed = true; lose(); });
    };
    main().then(win, (err) => { mainError = err; startBackup(); lose(); });
    wait(seconds * 1000).then(startBackup);
  });
};

/**
 * Ask the model, riding out what goes wrong in practice: a server that rejects the
 * thinking switch (asked again without it), a busy or failing server, an empty answer
 * or a dropped connection (asked once more, unless opts.once). A timeout is not repeated.
 * send(request, seconds) resolves to { status, json, text } and rejects with
 * { timeout: true } or a network error. wait(ms) pauses.
 * Resolves to { text, truncated, plain }; plain: the switches had to be left out.
 */
VP.ask = async function ask(send, wait, settings, image, prompt, opts) {
  const o = Object.assign({}, opts);
  const seconds = o.seconds || (o.think ? VP.TIMEOUT.think : VP.TIMEOUT.direct);
  let again = !o.once;
  const steps = VP.thinkSteps(settings, o.think);
  if (o.plain || !steps.includes(o.how)) o.how = o.plain ? 'plain' : steps[0];
  for (;;) {
    const request = VP.buildRequest(settings, image, prompt, o);
    let problem;
    let res = null;
    try {
      res = await send(request, seconds);
    } catch (err) {
      if (err && err.timeout) throw new Error(`The model did not answer within ${seconds} seconds.`);
      problem = new Error(`Could not reach ${request.url}. Is the server running and the base URL right?`);
    }
    if (res) {
      const ok = res.status >= 200 && res.status < 300;
      if (ok) {
        const text = VP.stripThinking(VP.parseResponse(settings.format, res.json));
        if (text.trim()) return { text, truncated: VP.isTruncated(settings.format, res.json), how: o.how, brief: !!o.brief };
        // Some gateways (OpenRouter) report a failure of the model behind them as HTTP 200.
        const failed = res.json && res.json.error;
        const code = Number(failed && failed.code);
        problem = new Error(failed ? VP.describeError(code >= 400 ? code : 500, res.json, res.text) : 'The model returned no text.');
      } else {
        problem = new Error(VP.describeError(res.status, res.json, res.text));
        if ((res.status === 400 || res.status === 422) && o.brief) {
          o.brief = false; // a model without effort levels can still think
          continue;
        }
        if ((res.status === 400 || res.status === 422) && o.how !== 'plain') {
          o.how = steps[steps.indexOf(o.how) + 1];
          continue;
        }
        if (res.status < 500 && res.status !== 408 && res.status !== 429) throw problem;
      }
    }
    if (!again) throw problem;
    again = false;
    await wait(res && res.status === 429 ? 3000 : 800);
  }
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
 * "$ x $". A space before the closing $ only counts when the inside is clearly
 * math, so prices like "$5 and $6" survive.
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
    if ((/^\s/.test(inner) || (/\s$/.test(inner) && /\\[A-Za-z]|[_^=]/.test(inner))) && inner.trim()) {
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

/**
 * The edit that puts `text` where the placeholder `tag` stands in `value`, or takes the
 * placeholder away (text null): { from, to, insert, start, embed }, or null when it is gone.
 * at: { text } of the image embed the placeholder was put below (null: it was pasted at the
 * cursor); replaceEmbed: the text takes the embed's place. start: where the placeholder was
 * put; embed: where that embed is (-1 when it cannot be found).
 */
VP.placeholderEdit = function placeholderEdit(value, tag, { at, replaceEmbed }, text) {
  const offset = value.indexOf(tag);
  if (offset < 0) return null;
  const sep = at ? '\n\n' : '';
  const start = sep && value.slice(0, offset).endsWith(sep) ? offset - sep.length : offset;
  const end = offset + tag.length;
  // The embed is on the line the placeholder was appended to.
  let embed = at ? value.lastIndexOf(at.text, start) : -1;
  if (embed >= 0 && value.slice(embed + at.text.length, start).includes('\n')) embed = -1;
  if (text == null) return { from: start, to: end, insert: '', start, embed };
  if (replaceEmbed && embed >= 0) {
    // Drop the placeholder and put the text where the embed was: inline for one line, as a block otherwise.
    const between = value.slice(embed + at.text.length, start);
    const fitted = text.includes('\n') ? VP.fitAsBlock(text, value.slice(0, embed), between + value.slice(end)) : text;
    return { from: embed, to: end, insert: fitted + between, start, embed };
  }
  const before = value.slice(0, offset);
  const after = value.slice(end);
  return { from: offset, to: end, insert: at ? VP.fitAsBlock(text, before, after) : VP.fitIntoLine(text, before, after), start, embed };
};

const LEFTOVER = /⏳ Transcribing image… \(([0-9a-z]+)\)/g;

/**
 * Placeholders nobody will fill any more (Obsidian was closed meanwhile): [{ from, to, embed }].
 * active: the tags still waiting for an answer. from/to: what to delete, with the blank line put
 * before it; embed: the offset of the image it belongs to, -1 when it came from the clipboard.
 */
VP.leftovers = function leftovers(value, active) {
  const found = [];
  for (const m of value.matchAll(LEFTOVER)) {
    if (active && active.has(m[0])) continue;
    let from = m.index;
    let embed = -1;
    if (value.slice(0, from).endsWith('\n\n')) {
      const start = value.lastIndexOf('\n', from - 3) + 1;
      const line = value.slice(start, from - 2);
      const last = VP.findImageEmbeds(line).pop();
      if (last) {
        embed = start + last.from;
        from -= 2;
      }
    }
    found.push({ from, to: m.index + m[0].length, embed });
  }
  return found;
};

/** `value` without its leftover placeholders. */
VP.removeLeftovers = function removeLeftovers(value, active) {
  return VP.leftovers(value, active).reverse().reduce((text, l) => text.slice(0, l.from) + text.slice(l.to), value);
};

/** What the answer to the connection test says: the number drawn in the test picture was read or not. */
VP.testVerdict = function testVerdict(answer, number, seconds) {
  const said = String(answer).replace(/\s+/g, ' ').trim();
  if (said.replace(/\D/g, '') === String(number)) return `works and reads images (${seconds} s)`;
  return `answers, but did not read the test image, so it may not accept images. It said: ${said.slice(0, 80)}`;
};

/** Put the $$ of multi-line display math on lines of their own; code blocks stay as they are. */
VP.splitDisplayMath = function splitDisplayMath(text) {
  const out = [];
  let fence = null;
  let open = null; // what stands before the $$ of the block being read: its indent and quote marks
  let inItem = false; // the block starts right behind a list mark, so its lines need the item's indent
  for (const line of text.split('\n')) {
    if (fence) {
      if (closesFence(line, fence)) fence = null;
      out.push(line);
      continue;
    }
    const f = open == null && line.match(FENCE_START);
    if (f) {
      fence = f[1];
      out.push(line);
      continue;
    }
    if (open == null) {
      const one = line.match(/^(\s*(?:>\s*)*)\$\$(.+?)\$\$\s*([.,;:。，；：]?)\s*$/);
      const start = line.match(/^(\s*(?:>\s*)*)((?:[-*+]|\d{1,9}[.)])\s+)?\$\$(.*)$/);
      if (one && !one[2].includes('$')) {
        out.push(`${one[1]}$$`, `${one[1]}${one[2].trim()}${one[3]}`, `${one[1]}$$`);
      } else if (start && !start[3].includes('$')) {
        const mark = start[2] || '';
        inItem = !!mark;
        open = start[1] + ' '.repeat(mark.length);
        out.push(`${start[1]}${mark}$$`);
        if (start[3].trim()) out.push(`${open}${start[3].trim()}`);
      } else out.push(line);
      continue;
    }
    // Inside a quote every line of the formula needs the quote mark too.
    const quoted = open.includes('>');
    const body = quoted ? line.replace(/^\s*(?:>\s*)+/, '') : inItem && !line.startsWith(open) ? open + line.trimStart() : line;
    const end = body.match(/^(.*?)\$\$\s*(.*)$/);
    if (!end) {
      if (body.trim()) out.push(quoted ? open + body : body); // a blank line inside $$ breaks the block
      continue;
    }
    if (end[1].trim()) out.push((quoted ? open : '') + end[1].replace(/\s+$/, ''));
    out.push(`${open}$$`);
    if (end[2].trim()) out.push(`${open}${end[2].trim()}`);
    open = null;
  }
  if (open != null) out.push(`${open}$$`); // never leave the rest of the note inside math
  return out.join('\n');
};

// The start of a code block, also right behind a list mark (3. ```). A block ends on a bare fence only.
const FENCE_START = /^\s*(?:(?:[-*+]|\d{1,9}[.)])\s+)?(`{3,}(?!.*`)|~{3,})/;
const FENCE = /^\s*(`{3,}|~{3,})\s*$/;

/** Whether `line` ends the code block that `fence` (its ``` or ~~~) started. "```js" does not. */
function closesFence(line, fence) {
  const m = line.match(FENCE);
  return !!m && m[1][0] === fence[0] && m[1].length >= fence.length;
}

/** Whether a line after `lines` stands inside a fenced code block. */
VP.insideFence = function insideFence(lines) {
  let fence = null;
  for (const line of lines) {
    if (fence) { if (closesFence(line, fence)) fence = null; } else fence = (line.match(FENCE_START) || [])[1] || null;
  }
  return !!fence;
};

/** Printed line numbers (1, 2, 3 … in front of the lines) are not part of the code. */
function dropLineNumbers(lines) {
  const found = lines.map((line) => line.match(/^\s*(\d{1,3})(?:[.:]?(\s+)(?=\S)|\s*$)/));
  let last = 0;
  let starts = 0;
  let count = 0;
  let others = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!found[i]) { if (lines[i].trim()) others++; continue; }
    const n = Number(found[i][1]);
    if (n === 1) starts++; else if (n !== last + 1 || !starts) return lines;
    last = n;
    count++;
  }
  // Each algorithm may have its name above line 1; more lines without a number mean that these are no line numbers.
  if (count < 3 || others > starts) return lines;
  const gaps = found.filter((m) => m && m[2] && m[1].length === 1).map((m) => m[2].length);
  const column = 1 + Math.min(...gaps, 9); // where the code starts
  return lines.map((line, i) => (found[i] ? line.slice(found[i][0].length - (found[i][2] || '').length + Math.max(1, column - found[i][1].length)) : line));
}

/** Indented or numbered lines without any Markdown: an image that shows nothing but code. */
function looksLikeCode(text) {
  if (/\$|\*\*|\\[([]|^\s*(?:#{1,6}|[-*+]|>)\s|^\s*\|/m.test(text)) return false;
  const lines = text.split('\n');
  return /^(?: {2,}|\t)\S/m.test(text) || dropLineNumbers(lines) !== lines;
}

const PLAIN_TEX = {
  infty: '∞', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', in: '∈', notin: '∉', emptyset: '∅', varnothing: '∅',
  cup: '∪', cap: '∩', setminus: '∖', subseteq: '⊆', gets: '←', leftarrow: '←', to: '→', rightarrow: '→', cdot: '·', times: '×',
  land: '∧', lor: '∨', neg: '¬', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ', phi: 'φ', Delta: 'Δ', Theta: 'Θ', Omega: 'Ω', Sigma: 'Σ',
};

/** Pseudocode is shown as it is, so a LaTeX symbol in it becomes the character. */
const plainTex = (line) => line.replace(/\\([A-Za-z]+)(?![A-Za-z{])/g, (all, name) => PLAIN_TEX[name] || all);

VP.cleanCodeBlocks = function cleanCodeBlocks(text) {
  return text.replace(/^([ \t]*)(`{3,})([^\n`]*)\n([\s\S]*?)\n\1\2[ \t]*$/gm, (_, indent, fence, lang, body) => {
    const lines = body.split('\n');
    const inner = lines.every((l) => !l.trim() || l.startsWith(indent)) ? lines.map((l) => l.slice(indent.length)) : null;
    const bare = inner ? dropLineNumbers(inner).map((l) => (l.trim() ? indent + l : l)) : lines;
    const code = /^\s*text\s*$/i.test(lang) ? bare.map(plainTex) : bare;
    return `${indent}${fence}${lang}\n${code.join('\n')}\n${indent}${fence}`;
  });
};

const cellCount = (row) => row.trim().replace(/\\\|/g, '').replace(/^\||\|$/g, '').split('|').length;

/** A bare | inside math splits a table cell. In rows with too many cells, write it as \vert. */
VP.fixTablePipes = function fixTablePipes(text) {
  const lines = text.split('\n');
  let cells = 0;
  return lines.map((line, i) => {
    if (!/^\s*\|/.test(line)) { cells = 0; return line; }
    if (!cells) {
      const sep = [lines[i + 1], line].find((l) => /^\s*\|[\s:|-]*-[\s:|-]*$/.test(l || ''));
      cells = sep ? cellCount(sep) : 0;
    }
    if (!cells || cellCount(line) <= cells) return line;
    const fixed = line.replace(/\$[^$\n]+\$/g, (m) => m.replace(/\\\|/g, '\\Vert ').replace(/\|/g, '\\vert ').replace(/ \$$/, '$'));
    return cellCount(fixed) === cells ? fixed : line;
  }).join('\n');
};

/** $$…$$ inside a table cell: a block cannot stand there, inline math in display size can. */
VP.inlineTableMath = function inlineTableMath(text) {
  return text.replace(/^[ \t]*\|.*$/gm, (row) => row
    .replace(/\$\$([^$\n]+)\$\$/g, (_, tex) => `$\\displaystyle ${tex.trim()}$`)
    // The | of \begin{array}{|c|} would split the cell: draw that box with \boxed, and drop other rules.
    .replace(/\\begin\{array\}\{\|([lcr])\|\}((?:(?!\\begin\{array\}).)*?)\\end\{array\}/g, (_, col, body) => `\\boxed{\\begin{array}{${col}}${body.replace(/\\hline/g, '')}\\end{array}}`)
    .replace(/(\\begin\{array\})\{([lcr| ]+)\}/g, (_, begin, cols) => `${begin}{${cols.replace(/[| ]/g, '')}}`));
};

/** Obsidian drops the cells of a row that go beyond the header, so give the header as many as the widest row. */
VP.widenTables = function widenTables(text) {
  const lines = text.split('\n');
  for (let i = 1; i < lines.length; i++) {
    if (!/^\s*\|[\s:|-]*-[\s:|-]*\|\s*$/.test(lines[i]) || !/^\s*\|.*\|\s*$/.test(lines[i - 1])) continue;
    const cells = cellCount(lines[i]);
    let widest = cells;
    let j = i + 1;
    for (; j < lines.length && /^\s*\|/.test(lines[j]); j++) widest = Math.max(widest, cellCount(lines[j]));
    if (widest > cells) {
      lines[i - 1] = lines[i - 1].trimEnd() + '  |'.repeat(widest - cellCount(lines[i - 1]));
      lines[i] = lines[i].trimEnd() + ' --- |'.repeat(widest - cells);
    }
    i = j;
  }
  return lines.join('\n');
};

const MATH = /(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/;
const TEXT_COMMANDS = { textit: '*', emph: '*', textsl: '*', textbf: '**', texttt: '`' };

/** LaTeX text commands left in the prose become Markdown; stray &, % and # inside a formula are escaped. */
VP.fixStrayTex = function fixStrayTex(text) {
  return text.split(MATH).map((part, i) => {
    if (i % 2 === 0) return VP.wrapBareTex(part.replace(/[ \t]*\\q?quad(?![A-Za-z])[ \t]*/g, ' ').replace(/\\(textit|emph|textsl|textbf|texttt)\{([^{}\n]*)\}/g, (_, cmd, inner) => TEXT_COMMANDS[cmd] + inner + TEXT_COMMANDS[cmd]));
    const marks = /\\begin\{/.test(part) ? /(^|[^\\])([%#])/g : /(^|[^\\])([&%#])/g;
    return part.replace(marks, '$1\\$2');
  }).join('');
};

// Commands that leave no doubt that the words around them are a formula.
const BARE_TEX = /\\(?:setminus|cap|cup|in|notin|subseteq?|le|leq|ge|geq|ne|neq|to|rightarrow|Rightarrow|times|cdot|frac|sqrt|sum|int|infty|alpha|beta|gamma|delta|epsilon|varepsilon|theta|lambda|mu|pi|rho|sigma|tau|phi|varphi|omega|Delta|Omega|Theta|Sigma|land|lor|neg|forall|exists|mathbb|mathrm|mathcal|emptyset|varnothing)(?![A-Za-z])/;
const isMathWord = (w) => !!w && !/[^!-~]|[`*]/.test(w) && !/[A-Za-z]{2}/.test(w.replace(/\\[A-Za-z]+(?:\{[A-Za-z]+\})?/g, ' '));
const countOf = (s, ch) => s.split(ch).length - 1;

/** A formula written without its $: the words around a TeX command that can only be math are wrapped. */
VP.wrapBareTex = function wrapBareTex(text) {
  return text.split('\n').map((line) => {
    if (!BARE_TEX.test(line)) return line;
    const words = line.split(/( +)/); // words at even places, gaps at odd ones
    const out = [];
    for (let i = 0; i < words.length; i++) {
      if (i % 2 || !isMathWord(words[i])) { out.push(words[i]); continue; }
      let to = i;
      while (isMathWord(words[to + 2])) to += 2;
      let from = i;
      // List marks and the article a are not part of the formula.
      while (from < to && /^(?:[-+|.,;:]+|\d+[.)]|\(?[a-z]\)|a|A|I)$/.test(words[from]) && !/^(?:[-+=<>]|\\)/.test(words[from + 2])) from += 2;
      const run = words.slice(from, to + 1).join('');
      if (!BARE_TEX.test(run) || run.includes('|') || countOf(run, '{') !== countOf(run, '}')) { out.push(words[i]); continue; }
      const end = run.match(/[.,;:]*$/)[0];
      out.push(words.slice(i, from).join(''), `$${run.slice(0, run.length - end.length)}$${end}`);
      i = to;
    }
    return out.join('');
  }).join('\n');
};

const EQUATION_NUMBER = '\\(((?:[A-Z]\\.?)?\\d+(?:[.-]\\d+)*[a-z]?)\\)';

/** An equation number beside or right below a displayed formula becomes its \tag. */
VP.tagEquations = function tagEquations(text) {
  return text
    .replace(new RegExp(`\\s*\\\\q?quad\\s*${EQUATION_NUMBER}[ \\t]*\\n([ \\t>]*\\$\\$)[ \\t]*$`, 'gm'), ' \\tag{$1}\n$2')
    .replace(new RegExp(`^(\\$\\$\\n)((?:(?!\\$\\$|.*\\\\tag\\{).*\\n)+)\\$\\$\\n+${EQUATION_NUMBER}[ \\t]*$`, 'gm'), (_, start, body, number) => `${start}${body.trimEnd()} \\tag{${number}}\n$$`);
};

const TITLE_MARK = '[▶►➢➤➔❖◆■◼❑❏]';

/** Arrows and squares in front of a line: bullets when several lines in a row have one, otherwise decoration. */
VP.fixTitleMarks = function fixTitleMarks(text) {
  const lines = text.split('\n');
  const bare = new RegExp(`^([ \\t]*)(${TITLE_MARK})[ \\t]+(?=\\S)`);
  const mark = (i) => { const m = lines[i] !== undefined && lines[i].match(bare); return m ? m[2] : ''; };
  const next = lines.map((line, i) => {
    const m = line.match(bare);
    if (m) return m[1] + (mark(i - 1) === m[2] || mark(i + 1) === m[2] ? '- ' : '') + line.slice(m[0].length);
    return line.replace(new RegExp(`^([ \\t]*(?:#{1,6} |> |[-*+] )?(?:\\*\\*)?)${TITLE_MARK}[ \\t]+(?=\\S)`), '$1');
  });
  return next.join('\n');
};

/**
 * Nest lists by four spaces per level, whatever step the model used (two spaces look flat
 * in the editor). Lines that belong to an item move along with it.
 */
VP.fixListIndent = function fixListIndent(text) {
  let open = []; // indents of the items the current line is nested in, as the model wrote them
  let fence = null;
  return text.split('\n').map((line) => {
    if (!line.trim()) return line;
    const lead = line.match(/^[ \t]*/)[0];
    const indent = lead.replace(/\t/g, '    ').length;
    const rest = line.slice(lead.length);
    const opener = fence ? null : (rest.match(FENCE_START) || [])[1];
    const mark = !!opener && rest.startsWith(opener);
    if (!fence && !mark && /^(?:[-*+]|\d{1,9}[.)])\s/.test(rest)) {
      open = open.filter((i) => i < indent).concat(indent);
      if (opener) fence = opener;
      return ' '.repeat((open.length - 1) * 4) + rest;
    }
    if (!fence) open = open.filter((i) => i < indent);
    const out = open.length ? ' '.repeat(Math.max(0, (open.length - 1) * 4 + indent - open[open.length - 1])) + rest : line;
    if (mark) fence = opener;
    else if (fence && closesFence(line, fence)) fence = null;
    return out;
  }).join('\n');
};

/** Entities and characters that only make a gap. */
const GAP = /(?:&(?:nbsp|ensp|emsp|thinsp|#160|#8194|#8195|#x2003);|[\u00a0\u2002-\u200a\u3000])+/gi;

// Written out in full, so that math such as 0<p<1, x>2 is not taken for a tag.
const LAYOUT_TAG = /<\/?(?:div|center|p|span|font)(?:\s+[\w-]+\s*=\s*(?:"[^"]*"|'[^']*'))*\s*\/?>/gi;

/** Clean model output into Markdown that Obsidian renders. */
VP.normalizeMarkdown = function normalizeMarkdown(text) {
  let s = VP.stripThinking(text).replace(/\r\n/g, '\n');
  // Only a fence around the whole answer is dropped, not a transcribed code block.
  const fence = s.trim().match(/^```(markdown|md|latex|tex|text)?[ \t]*\n([\s\S]*?)\n```$/i);
  if (fence && !/^```/m.test(fence[2]) && !(/^(?:text)?$/i.test(fence[1] || '') && looksLikeCode(fence[2]))) s = fence[2];
  s = VP.outsideCode(s, (part) => {
    let t = part;
    // The \\[4pt] of a row break is not the start of a formula (nor \\( after one).
    t = t.replace(/^([ \t]*(?:>[ \t]*)+)\\\[((?:\\[^\]]|[^\\])*?)\\\]/gm, (_, quote, inner) => `${quote}$$\n${inner.trim()}\n$$`);
    t = t.replace(/\\\\|\\\[((?:\\[^\]]|[^\\])*?)\\\]/g, (all, inner) => (inner == null ? all : `\n$$\n${inner.trim()}\n$$\n`));
    t = t.replace(/\\\\|\\\(((?:\\[^)]|[^\\])*?)\\\)/g, (all, inner) => (inner == null ? all : `$${inner.trim()}$`));
    // Page furniture and layout tags some models add.
    t = t.replace(/<div[^<>]*>\s*\d+(?:\s*\/\s*\d+)?\s*<\/div>/gi, ''); // a page number
    t = t.replace(LAYOUT_TAG, '');
    t = t.replace(/^((?:[ \t]|&(?:nbsp|ensp|emsp);|[\u00a0\u2002\u2003\u3000])+)/gim, (lead) => lead.replace(GAP, (g) => ' '.repeat(2 * (g.match(/&\w+;|[^&\w;]/g) || []).length)));
    t = t.replace(GAP, ' ').replace(/(\S) {2,}(?=\S)(?![^\n]*\|)/g, '$1 ');
    t = t.replace(/^([ \t]*)(?:[•●▪◦○‣∙][ \t]*|·[ \t]+)(?=\S)/gm, '$1- '); // some models leave no space after the bullet
    t = t.replace(/^([ \t]*[-*+][ \t]+)(?:[•●▪◦○‣∙·][ \t]*|[–—][ \t]+)(?=\S)/gm, '$1'); // a bullet or dash copied after the list mark
    t = VP.fixTitleMarks(t);
    t = t.replace(/!\[[^\[\]\n]*\]\((?!https?:)[^()\n]*\)/g, '[figure]'); // the model has no image file to link to
    t = t.replace(/[ \t]*(?:[.·…][ \t]?){6,}[ \t]*(\d+)[ \t]*$/gm, ' … $1'); // dot leaders of a table of contents
    t = t.replace(/(^|[^!\]])\[([^\[\]\n]+)\]\(([^()\n]*)\)/g, (all, before, label, target) => (target.trim() === label.trim() && !/^(?:https?:|mailto:|www\.)/i.test(target) ? before + label : all)); // a link whose address is only its text
    return t;
  });
  s = VP.fixListIndent(VP.splitDisplayMath(VP.cleanCodeBlocks(s)));
  s = VP.outsideCode(s, (part) => VP.fixStrayTex(VP.tagEquations(part.split('\n').map(VP.fixInlineMathSpaces).map(VP.fixEmphasisPunctuation).join('\n'))).replace(/\n{3,}/g, '\n\n'));
  s = VP.outsideCode(s, (part) => VP.widenTables(VP.fixTablePipes(VP.inlineTableMath(part))).replace(/[*_]*\[figure(?::[^\]\n]*)?\][*_]*(?!\()/gi, VP.FIGURE_MARK));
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
    if (!body.length && /^\\label\{[^{}]*\}$/.test(line)) continue;
    const cap = line.match(/^\\caption\{(.*?)\}(?:\s*\\label\{[^{}]*\})?\s*$/);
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
  let s = VP.stripThinking(String(text || '').replace(/\r\n/g, '\n'));
  // Keep only the inside of code fences when there are any (models add prose around them).
  const fences = [...s.matchAll(/```[^\n`]*\n([\s\S]*?)\n?```/g)].map((m) => m[1]);
  if (fences.length) s = fences.join('\n');
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => `$${inner.trim()}$`);
  // Pseudocode Suite writes "for each" itself.
  s = s.replace(/\\(ForAll|ForEach)\{\s*(?:each|all)\s+/g, '\\$1{');

  // A long statement that wraps in the image: the rest is not a line of its own.
  s = s.replace(/[ \t]*\n[ \t]*\\State[ \t]+\\(?:hspace\*?\{[^{}]*\}|q?quad)[ \t]*(?=\$?[ \t]*(?:[+\-*/=<>]|\\(?:cdot|times|land|lor|cup|cap|le|ge)\b))/g, ' ');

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
    const m = fence ? null : line.match(FENCE_START);
    if (fence) {
      parts.push(line);
      if (closesFence(line, fence)) fence = null;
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
const TRAILING_PUNCT = /\s*[：:，,。．.；;！!？?、…—–-]+$/;

/**
 * Bold that ends in punctuation and runs straight into text (**注意：**后文) is
 * not bold in CommonMark, so Obsidian shows the asterisks. Move the punctuation
 * out: **注意**：后文. After a closing bracket a space does the same, and spaces at
 * the inner edges (** a**) go outside.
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
    const raw = line.slice(a + 2, b);
    const inner = raw.trim();
    const next = line[b + 2];
    const punct = inner.match(TRAILING_PUNCT);
    if (inner && raw !== inner) {
      const gap = (edge, beside) => (edge && beside && !/\s/.test(beside) ? ' ' : '');
      out += `${line.slice(last, a)}${gap(/^\s/.test(raw), line[a - 1])}**${inner}**${gap(/\s$/.test(raw), next)}`;
      last = b + 2;
    } else if (/[)\]）】」”"]$/.test(inner) && next && !/[\s\p{P}\p{S}]/u.test(next)) {
      out += `${line.slice(last, b + 2)} `;
      last = b + 2;
    } else if (punct && punct[0].length < inner.length && next && !/[\s\p{P}\p{S}]/u.test(next)) {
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
    t = t.replace(/[\u200b\u2060\ufeff]/g, '').replace(/[\u00a0\u202f]/g, ' ');
    // A joiner between two emoji makes one of them (a family, a flag); anywhere else it is noise.
    t = t.replace(/[\u200c\u200d]/g, (ch, i, all) => (ch === '\u200d' && /(?:\p{Extended_Pictographic}|\ufe0f|[\u{1f3fb}-\u{1f3ff}])$/u.test(all.slice(Math.max(0, i - 2), i))
      && /^(?:\p{Extended_Pictographic}|[\u2640\u2642])/u.test(all.slice(i + 1, i + 3)) ? ch : ''));
    // ChatGPT citation markers, then private-use characters around them; DeepSeek [citation:N].
    t = t.replace(/[a-z_]*[^]*/g, '').replace(/[-]/g, '');
    t = t.replace(/【\d+(?::\d+)?†[^】\n]*】/g, '').replace(/\[citation:\s*\d+(?:\s*,\s*\d+)*\]/gi, '');
    t = t.replace(/^(\s*)[•·◦▪●]\s+/gm, '$1- ');

    if (!fromHtml) {
      // \[ and \] on lines of their own (often indented under a list item).
      t = t.replace(/^([ \t>]*)\\\[[ \t]*$/gm, '$1$$$$').replace(/^([ \t>]*)\\\][ \t]*$/gm, '$1$$$$');
      // Not the \\[4pt] of a row break.
      t = t.replace(/\\\\|\\\[((?:\\[^\]\n]|[^\\\n])*?)\\\]/g, (m, inner) => (inner != null && looksTex(inner) ? `$$${inner.trim()}$$` : m));
      t = t.replace(/\\\\|\\\[((?:\\[^\]]|[^\\])*?)\\\]/g, (m, inner) => (inner != null && looksTex(inner) ? `\n$$\n${inner.trim()}\n$$\n` : m));
      t = t.replace(/\\\\|\\\(((?:\\[^)\n]|[^\\\n])*?)\\\)/g, (m, inner) => (inner && inner.trim() ? `$${inner.trim()}$` : m));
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
  const rules = instruction && instruction !== VP.FIGURE_PROMPT ? instruction : [VP.FIGURE_PROMPT, ...VP.FIGURE_EXTRAS.filter(([word]) => String(reference).includes(word)).map(([, rule]) => `- ${rule}`)].join('\n');
  return `${rules}\n\n# Figure Suite syntax reference\n\n${reference}`;
};

/** A second request when Figure Suite found errors in the first answer. */
VP.figureRetryPrompt = function figureRetryPrompt(instruction, reference, source, errors) {
  const list = errors.map((e) => `Line ${e.line}: ${e.msg}`).join('\n');
  return `${VP.figurePrompt(instruction, reference)}\n\n# Your previous answer\n\n${source}\n\n`
    + `# Problems Figure Suite reported\n\n${list}\n\nLook at the image again and output the corrected source only.`;
};

const DOUBLED_TEX = /\\\\(?=(?:text(?:bf|sc)?|mathbb|mathcal|frac|sqrt|overline|hat|tilde|vec|langle|rangle|lceil|rceil|lfloor|rfloor|infty|leq?|geq?|neq?|in|cup|cap|cdots?|ldots|land|lor|neg|to|rightarrow|leftarrow|leftrightarrow|uparrow|downarrow|nwarrow|forall|exists|alpha|beta|gamma|delta|epsilon|varepsilon|theta|lambda|mu|pi|rho|sigma|tau|phi|varphi|omega|Delta|Gamma|Sigma|Omega|Theta|lg|log|min|max|sum|prod|equiv|approx|times|left|right|Phi|Pi|Psi|Lambda|textit|textrm|mathrm|vdots|ddots|emptyset|dots|pmod|bmod)(?![A-Za-z])|[{}])/g;

const TREE_WORD = /^(?:circle|box|tri|triangle|none|point|ellipse|thick|bold|dashed|dotted|noedge|loop|hl|double|gray-edge|white|light|shade|gray|dark|black|red|pink|blue|lightblue|green|lightgreen|yellow|orange|tan|purple|#[0-9a-f]{3,6}|\w+=.*|\/\/.*)$/i;

/** \forall x box -> "\forall x" box: the words before the first flag are the label. */
function quoteTreeLabel(line) {
  const m = line.match(/^(\s+)([^\s"[{].*)$/);
  if (!m || /^[\w-]+:(?:\s|$)/.test(m[2]) || /["[]/.test(m[2].split(/\s\w+=/)[0])) return line;
  const words = m[2].split(/\s+/);
  let n = 1;
  while (n < words.length && !TREE_WORD.test(words[n])) n++;
  if (n < 2) return line;
  return `${m[1]}"${words.slice(0, n).join(' ')}"${words.slice(n).map((w) => ` ${w}`).join('')}`;
}

// Colour names models use that Figure Suite does not have.
const COLOUR_NAMES = {
  lightgray: 'light', lightgrey: 'light', silver: 'light', grey: 'gray', darkgray: 'dark', darkgrey: 'dark',
  cyan: 'lightblue', skyblue: 'lightblue', teal: 'blue', navy: 'blue', darkblue: 'blue', darkgreen: 'green',
  darkred: 'red', lightred: 'pink', salmon: 'pink', lightyellow: 'yellow', gold: 'yellow', lightorange: 'orange',
  darkorange: 'orange', brown: 'tan', beige: 'tan', violet: 'purple', magenta: 'purple',
};
const colourAfter = (before) => new RegExp(`(${before})(${Object.keys(COLOUR_NAMES).join('|')})(?=\\s|$)`, 'gi');
const COLOUR_OPTION = colourAfter('\\S@|\\s\\w*color=');
const COLOUR_WORD = colourAfter('\\S(?:\\s+|@)|\\s\\w*color=');

/** The nearest colour Figure Suite knows, for @colour and options; a bare word is one only where `words` says so (in an array it is a value). */
function knownColours(line, words) {
  return line.split(/("[^"]*")/).map((part, i) => (i % 2 ? part : (i ? `x${part}` : part)
    .replace(words ? COLOUR_WORD : COLOUR_OPTION, (_, before, name) => before + COLOUR_NAMES[name.toLowerCase()]).slice(i ? 1 : 0))).join('');
}

/** A text block whose formula has no $ around it would show its commands as words. */
function repairText(source) {
  const line = source.replace(DOUBLED_TEX, '\\');
  const m = line.match(/^text\s+"([^"]*)"(.*)$/);
  if (!m || m[1].includes('$') || /\smath\b/.test(m[2]) || !/\\(?:[A-Za-z]+)|[\w})][_^][\w{]/.test(m[1])) return line;
  // all of it a formula, with its words in \text{…}; or only the formula at its end or start
  const bare = m[1].replace(/\\(?:text\w*|mbox|operatorname)\{[^}]*\}/g, '').replace(/\\[A-Za-z]+/g, '');
  return /[A-Za-z]{3,}\s|\s[A-Za-z]{3,}/.test(bare) || /\\textsc/.test(m[1]) ? line : `text "${m[1]}" math${m[2].replace(/\s(?:bold|italic)\b/, '')}`;
}

/** Options for a node written after its line; false when the node is not known. */
function addToNode(state, name, options) {
  const at = state.nodes.get(name);
  if (at === undefined) return false;
  state.out[at] += options.replace(/\s+/g, ' ').replace(/ [wh]=[\d.]+/g, '');
  return true;
}

function repairTreeLine(source) {
  let line = source;
  // a highlight belongs to an edge, not to the note of a level
  if (/^\s+level:/.test(line)) return line.replace(/\s+hl(?:=\w+)?\s*$/, '');
  line = line.replace(/\s[wh]=[\d.]+(?=\s|$)/g, '');
  // "edge=left" says where the child hangs; as a label it would be printed
  line = line.replace(/\sedge=(?:"?(?:left|right|below|above|down|\\_|_)"?)(?=\s|$)/, '');
  // two children on one line, in one pair of quotes: "_@gray _@gray"
  const pair = line.match(/^(\s+)"(_(?:@\w+)?) (_(?:@\w+)?)"$/);
  if (pair) return `${pair[1]}${pair[2]}\n${pair[1]}${pair[3]}`;
  // several children on one line: "a" … "b"
  const row = line.match(/^(\s+)("[^"]*"(?:\s+(?:"[^"]*"|\.\.\.|\\[cl]?dots))+)$/);
  if (row) return row[2].match(/"[^"]*"|\S+/g).map((t) => `${row[1]}${t[0] === '"' ? t : '"\\cdots" none'}`).join('\n');
  // a name before the label, as in a graph
  const named = line.match(/^(\s+)([A-Za-z]\w*) ("[^"]+")(.*)$/);
  if (named && !/\sleft=/.test(named[4])) return `${named[1]}${named[3]} left=${named[2]}${named[4]}`;
  return quoteTreeLabel(line);
}

/** Numbers written above the cells as "index:" are the indices themselves: start= makes shade and ptr count with them. */
function repairIndex(line, state) {
  const m = line.match(/^\s+index:\s+(-?\d+(?:\s+-?\d+)+)\s*$/);
  const v = m && m[1].split(/\s+/).map(Number);
  const k = state.out.map((x) => /^\w/.test(x)).lastIndexOf(true);
  if (!v || v.some((n, i) => i && n !== v[i - 1] + 1) || v[0] < 0 || k < 0 || /\sstart=/.test(state.out[k])) return line;
  const cells = (state.out.slice(k + 1).find((x) => !/^\s+\w+:/.test(x)) || '').trim().split(/\s+/);
  const extra = cells.length - v.length;
  // as many empty cells around the numbered ones stand for "…"
  if (extra < 0 || extra % 2 || !cells.slice(0, extra / 2).concat(cells.slice(cells.length - extra / 2)).every((c) => /^(?:_|\.\.\.|\\[cl]?dots)(?:@\w+)?$/.test(c))) return line;
  state.out[k] += ` start=${v[0] - extra / 2}`;
  return null;
}

/** A gray highlight cannot be seen on a gray group: such groups become light. */
VP.clearGroups = (source) => source.replace(/^graph\b.*(?:\n(?:[ \t].*)?)*/gm, (graph) => (/\shl=gr[ae]y\b/.test(graph)
  ? graph.replace(/^(\s+group:.*\s)gr[ae]y\b/gm, '$1light') : graph));

/** Answer the complaints that name their own cure. */
VP.applyHints = function applyHints(source, problems) {
  const lines = source.split('\n');
  for (const p of problems) {
    const r = /^graph r=\S+ is too small for the labels \(they need about r=(\d+)\)/.exec(p.msg || '');
    if (r && lines[p.line - 1]) lines[p.line - 1] = lines[p.line - 1].replace(/\sr=[\d.]+/, ` r=${r[1]}`);
  }
  return lines.join('\n');
};

/** Slips that models make again and again in Figure Suite source, where the meaning is clear. */
function repairFigureLine(source, state) {
  const head = source.match(/^(\w+)\b/);
  const line = knownColours(source, !head && (/^(?:tree|graph)$/.test(state.block) || /^\s+(?:shade|color):/.test(source)));
  if (head) {
    state.block = head[1];
    // "graph box" names the block "box"; what is meant is the node shape
    if (/^(?:graph|tree)$/.test(head[1])) return line.replace(/^(\w+) (box|circle|ellipse|none)(?=\s|$)/, '$1 shape=$2');
    return head[1] === 'text' ? repairText(line) : line;
  }
  // A command with a doubled backslash; right after a word it is a line break and the command.
  const out = line.replace(/([\w)\]])\\\\(?=\{)/g, '$1\\\\\\')
    .replace(DOUBLED_TEX, (m, at, all) => (all[at - 1] === '\\' ? m : !/[{}]/.test(all[at + 2]) && /[\w)}\]]/.test(all[at - 1] || '') ? '\\\\\\' : '\\'));
  if (state.block === 'array') {
    // "ptr: S.top=4": a name that is more than a word is written apart from its index
    if (/^\s+ptr:/.test(out)) return out.replace(/(\s)("[^"]*"|[^\s="]*[^\s="\w][^\s="]*)=(\d+)(?=\s|$)/g, '$1$2 $3');
    return repairIndex(out.replace(/(^|\s)_ (light|shade|gray|dark|black)(?=\s|$)/g, '$1_@$2'), state);
  }
  if (state.block === 'tree') return repairTreeLine(out);
  // cells counted from 0 where the rows and columns count from 1
  if (state.block === 'table' && /^\s+shade:.*\(0,|^\s+shade:.*,0\)/.test(out) && /\n\s+(?:rows|cols):/.test(`\n${state.out.slice(-12).join('\n')}`)) {
    return out.replace(/\((\d+),(\d+)\)/g, (_, r, c) => `(${+r + 1},${+c + 1})`);
  }
  if (state.block === 'link') return out.replace(/\[\((\d+),\s*(\d+)\)\]/g, '[$1,$2]').replace(/\shl=(\w+)/, ' color=$1').replace(/\shl(?=\s|$)/, ' thick');
  if (state.block !== 'graph') return out;
  // 'text (2,0) "S"' is meant as a label in the drawing, 'text "…"' as a remark below it
  const text = out.match(/^(\s+)text\s+(?:(\([^()]*\))\s*)?("[^"]*")(.*)$/);
  if (text) {
    if (text[2]) return `${text[1]}note${++state.notes} ${text[2]} ${text[3]} none`;
    state.after.push(`text ${text[3]}`);
    return null;
  }
  // "above: a "text"": a remark about a node, as if it were a directive
  const about = out.match(/^(\s+)(above|below|left|right):\s*(\S+)\s+("[^"]*")/);
  if (about) return addToNode(state, about[3], ` ${about[2]}=${about[4]}`) ? null : out;
  // An edge label has no left or right; "swap" and "bend" are for that.
  if (/\s(?:->|<-|--|<->)\s/.test(out)) {
    return out.replace(/(\s(?:"[^"]*"|-?[\w./\\]+))\s+(?:left|right|above|below)(?=\s|$)/, (all, label, at) => (/(?:->|<-|--|<->)$/.test(out.slice(0, at)) ? all : label))
      .replace(/\sedge=(?=["\w])/, ' label=');
  }
  // A node that is there already, with more options: they belong on its first line.
  const more = out.match(/^\s+([\w']+)((?:\s+(?:[a-z]+(?:=(?:"[^"]*"|[^\s"]+))?))+)$/);
  if (more && state.nodes.has(more[1]) && addToNode(state, more[1], more[2])) return null;
  const node = out.match(/^(\s+)(\S+)(\s+\([^()]*\))(.*)$/);
  if (!node || node[2].endsWith(':')) return out;
  node[4] = node[4].replace(/\slabel=(?=(?:above|below|left|right)=)/, ' ').replace(/\s[wh]=[\d.]+(?=\s|$)/g, '');
  if (!state.nodes.has(node[2])) state.nodes.set(node[2], state.out.length);
  // 'a (0,1) "a" left': a side without a note would replace the label
  let rest = node[4].replace(/\s(circle|box|ellipse|point|none|double)@(?=[\w#])/g, ' $1 ')
    .replace(/(\s\w+=(?:"[^"]*"|[^\s"@]+))@[\w#]+/g, '$1') // notes have no colour
    .replace(/\s(?:left|right|above|below)(?=\s|$)/g, '').replace(/\s+$/, '');
  // A note that repeats the label: the image has a dot with its name beside it.
  const note = rest.match(/\s(?:left|right|above|below)=("[^"]*"|\S+)/);
  const label = (rest.match(/^\s+("[^"]*")/) || [])[1];
  const bare = (x) => x.replace(/["_{}\s]/g, '');
  if (note && label !== '""' && bare(note[1]) === bare(label || node[2])) {
    rest = label ? rest.replace(label, '""') : ` ""${rest}`;
    if (!/\s(?:point|circle|box|ellipse|none)(?=\s|$)/.test(rest)) rest = rest.replace('""', '"" point');
  }
  return node[1] + node[2] + node[3] + rest;
}

const GREEK_LEAF = /^(\s+)("?)(\\(?:alpha|beta|gamma|delta|epsilon|varepsilon|zeta))\2$/;

/**
 * Trees: a "_" that has children is a node without a label; a Greek letter at the end of a
 * branch is a subtree without an outline; a lone child of a search tree or heap gets the
 * empty slot that puts it on its side.
 */
function repairTrees(lines) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    out.push(lines[i]);
    if (!/^tree\b/.test(lines[i])) continue;
    let end = i + 1;
    while (end < lines.length && !/^\S/.test(lines[end])) end++;
    out.push(...repairTree(lines.slice(i + 1, end), /\sshape=/.test(lines[i])));
    i = end - 1;
  }
  return out;
}

function repairTree(body, shaped) {
  const indent = (l) => l.match(/^\s*/)[0].length;
  const nodes = [];
  const stack = [];
  body.forEach((text, i) => {
    if (!text.trim() || /^\s+(?:level|shade|color):/.test(text) || /^\s*(?:\/\/|%)/.test(text)) return;
    const node = { i, text, depth: indent(text), kids: [] };
    while (stack.length && stack[stack.length - 1].depth >= node.depth) stack.pop();
    node.parent = stack[stack.length - 1] || null;
    if (node.parent) node.parent.kids.push(node);
    stack.push(node);
    nodes.push(node);
  });
  const out = body.slice();
  const plain = nodes.some((n) => /^\s+"?\w/.test(n.text));
  for (const n of nodes) {
    if (/^\s+_(?=\s|$)/.test(n.text) && (n.kids.length || /^\s+_ +(?:circle|box|ellipse|point)\b/.test(n.text))) {
      n.slot = false;
      out[n.i] = n.text.replace('_', '""');
    } else n.slot = /^\s+_\s*$/.test(n.text);
    if (!shaped && plain && n.parent && !n.kids.length) out[n.i] = out[n.i].replace(GREEK_LEAF, '$1$2$3$2 none');
  }
  const value = (n) => { const m = n.text.match(/^\s+"?(-?\d+(?:\.\d+)?)"?(?:@\w+)?(?=\s|$)/); return m ? Number(m[1]) : NaN; };
  const real = nodes.filter((n) => !n.slot);
  real.forEach((n) => { n.v = value(n); n.own = n.kids.filter((k) => !k.slot); });
  const lone = real.filter((n) => n.own.length === 1 && n.kids.length === 1);
  if (!lone.length || real.some((n) => Number.isNaN(n.v) || n.kids.length > 2) || !real.some((n) => n.own.length === 2)) return out;
  const all = (n) => n.own.flatMap((k) => [k.v, ...all(k)]);
  const search = real.every((n) => (n.kids.length === 2
    ? (n.kids[0].slot || [n.kids[0].v, ...all(n.kids[0])].every((v) => v <= n.v)) && (n.kids[1].slot || [n.kids[1].v, ...all(n.kids[1])].every((v) => v >= n.v))
    : [1, -1].some((side) => all(n).every((v) => (v - n.v) * side >= 0))));
  const heap = lone.length === 1 && !lone[0].own[0].kids.length && [1, -1].some((side) => real.every((n) => n.own.every((k) => (n.v - k.v) * side >= 0)));
  if (!search && !heap) return out;
  for (const n of lone) {
    const kid = n.own[0];
    const slot = `${' '.repeat(kid.depth)}_`;
    if (search && kid.v === n.v) continue;
    if (search && kid.v > n.v) out[kid.i] = `${slot}\n${out[kid.i]}`;
    else {
      // after the whole subtree of the child
      let last = kid;
      while (last.kids.length) last = last.kids[last.kids.length - 1];
      out[last.i] += `\n${slot}`;
    }
  }
  return out;
}

/** How bad a list of Figure Suite problems is: any error outweighs warnings. */
VP.problemScore = (problems) => problems.reduce((n, e) => n + (e.warn ? 1 : 100), 0);

/** Figure source out of a model answer: no reasoning, fences or prose before the first block. */
VP.normalizeFigureSource = function normalizeFigureSource(text) {
  let s = VP.stripThinking(String(text || '').replace(/\r\n?/g, '\n'));
  const fence = s.match(/```[^\n`]*\n([\s\S]*?)\n?```/);
  if (fence) s = fence[1];
  const lines = s.split('\n');
  const first = lines.findIndex((l) => FIGURE_BLOCK.test(l));
  if (first < 0) return '';
  const state = { block: '', notes: 0, after: [], nodes: new Map(), out: [] };
  const { out } = state;
  for (let l of lines.slice(first)) {
    if (/^\s*<\/?\w+\s*\/?>\s*$/.test(l)) continue; // a stray HTML tag
    l = l.replace(/^(\s*panel\s.*\S)\s+caption\s*$/, '$1'); // the word from the reference, not from the image
    // The body of a block without its indentation: every line of it would be an unknown block.
    if (/^\S/.test(l) && !FIGURE_BLOCK.test(l) && /^(?:graph|tree|array|table|list|chains|plot)$/.test(state.block)
      && !/^(?:%|\/\/|```)/.test(l)) l = `  ${l}`;
    // An option of the block on a line of its own
    const option = /^(?:array|list|chains|table|graph|tree)$/.test(state.block) && l.match(/^\s+((?:(?:size|w|h|r|unit|gap|start)=[\d.]+\s*)+)$/);
    if (option) {
      const k = out.map((x) => /^\w/.test(x)).lastIndexOf(true);
      if (k >= 0 && out[k].startsWith(state.block)) out[k] += ` ${option[1].trim()}`;
      continue;
    }
    // "index: none" would label the first cell "none"; the switch belongs on the header
    const index = l.match(/^\s+index\s*[:=]\s*(none|above|below|left|right)\s*$/);
    if (index) {
      const k = out.map((x) => /^array\b/.test(x)).lastIndexOf(true);
      if (k >= 0 && !/\sindex=/.test(out[k])) out[k] += ` index=${index[1]}`;
      if (k >= 0 && /left|right/.test(index[1]) && !/\svertical\b/.test(out[k])) out[k] += ' vertical';
      continue;
    }
    // text written inside a graph goes below it
    if (/^\S/.test(l)) { out.push(...state.after.splice(0)); state.nodes.clear(); }
    const fixed = repairFigureLine(l.replace(/\s+$/, ''), state);
    if (fixed != null) out.push(fixed);
  }
  out.push(...state.after);
  return VP.clearGroups(repairTrees(out).join('\n').replace(/\n{3,}/g, '\n\n').trim());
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
    const link = m[1].trim().replace(/\\$/, ''); // in a table the pipe is escaped: ![[a.png\|300]]
    if (VP.isImagePath(link)) out.push({ from: m.index, to: m.index + m[0].length, link, external: false });
  }
  for (const m of text.matchAll(/!\[[^\]]*\]\(\s*(?:<([^>]+)>|((?:[^()\s]|\([^()\s]*\))+))(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g)) {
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
  markdown: 'text',
  pseudocode: 'pseudocode',
  figure: 'figure',
  picture: 'picture',
};

const KIND_HINTS = {
  markdown: 'mostly words, formulas, program code, derivations, proofs or tables (truth tables and Karnaugh maps too), including slides that have sentences or formulas next to a drawing',
  pseudocode: 'an algorithm written as pseudocode (CLRS style, LaTeX algorithmic, numbered steps with if/while/for). Real program code in a language like Python or C is text',
  figure: 'a diagram made only of simple abstract parts: circles or boxes with short labels joined by lines or arrows (tree, graph, automaton, state diagram, flowchart, neural network, linked list, Hasse diagram, mapping between sets), rows of cells (array, stack, queue, heap), a Venn diagram, a timeline, or a plain function plot',
  picture: 'any other drawing: logic gates, flip-flops, registers, circuits and timing waveforms, physics, geometry, optics, biology or chemistry illustrations, field lines, vectors, 3-D objects, maps, photos, icons, book covers, scatter plots and data charts; also boxes or records nested inside other boxes with pointers between them, polygons and point sets in the plane, irregular blobs with points inside, and strips of different lengths aligned under each other',
};

/** kinds: the modes on offer, e.g. ['markdown', 'pseudocode', 'figure', 'picture']. */
VP.detectPrompt = function detectPrompt(kinds) {
  const hint = (k) => (k === 'picture' && !kinds.includes('figure')
    ? 'a drawing, diagram, chart or photo with no more than a few labels'
    : KIND_HINTS[k]);
  return [
    'What kind of image is this? Answer with exactly one word from this list:',
    ...kinds.map((k) => `- ${KIND_WORDS[k]}: ${hint(k)}`),
    'If there are sentences, bullet points, formulas, tables or code besides a drawing, answer text, also when the drawing is the larger part. The title or caption of a drawing, its labels and short remarks that point at a part of it do not count.',
    ...(kinds.includes('pseudocode') ? ['Answer pseudocode only when the algorithm is all there is, apart from a title or caption.'] : []),
    ...(kinds.includes('figure') && kinds.includes('picture')
      ? ['If any part of a drawing is a gate, a circuit element, a physical object or a shaded 3-D shape, it is a picture, not a figure.'] : []),
  ].join('\n');
};

/** The mode named in a detection answer; markdown when none of the offered words appears. */
VP.parseKind = function parseKind(answer, kinds) {
  const s = VP.stripThinking(answer).toLowerCase();
  let best = null;
  for (const k of kinds) {
    const i = s.search(new RegExp(`\\b${KIND_WORDS[k]}\\b`));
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
  '%': '\\%', '#': '\\#', '&': '\\&', $: '\\$', _: '\\_', '≔': ':=',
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

// Blocks of styled letters (𝐀 𝒜 𝔸 …), first code point → command; italic ones are plain math letters.
const LETTER_BLOCKS = [
  [0x1d400, 'mathbf'], [0x1d434, ''], [0x1d468, 'mathbf'], [0x1d49c, 'mathcal'], [0x1d504, 'mathfrak'], [0x1d538, 'mathbb'],
  [0x1d56c, 'mathfrak'], [0x1d5a0, 'mathsf'], [0x1d670, 'mathtt'], [0x1d6a4, ''], [0x1d7ce, 'mathbf'], [0x1d7d8, 'mathbb'], [0x1d7e2, 'mathsf'], [0x1d7f6, 'mathtt'],
];

function charTex(ch) {
  if (GREEK[ch]) return `\\${GREEK[ch]}`;
  if (ch in MO_TEX) return MO_TEX[ch];
  const code = ch.codePointAt(0);
  const plain = ch.normalize('NFKC');
  let font = '';
  if (code >= 0x1d400 && code <= 0x1d7ff) font = LETTER_BLOCKS.filter(([from]) => from <= code).pop()[1];
  else if (/[ℂℍℕℙℚℝℤ]/.test(ch)) font = 'mathbb';
  else if (/[ℬℰℱℋℐℒℳℛ]/.test(ch)) font = 'mathcal';
  else if (ch !== 'ℎ') return ch;
  if (GREEK[plain]) return `\\${GREEK[plain]}`;
  return font ? `\\${font}{${plain}}` : plain;
}

function tokenTex(text) {
  return Array.from(text).map(charTex).reduce((a, c) => joinTex([a, c]), '');
}

/** base^sup; a prime is written behind the base (f'), a degree sign is its own superscript. */
function supTex(base, sup) {
  return /^'+$/.test(sup) ? base + sup : `${base}^${group(sup.replace(/^\^/, ''))}`;
}

const FENCED = { '(': [')', 'pmatrix'], '[': [']', 'bmatrix'], '|': ['|', 'vmatrix'], '‖': ['‖', 'Vmatrix'], '{': ['}', 'Bmatrix'] };
const moText = (el) => (el && el.localName === 'mo' ? el.textContent.trim() : null);
/** The mtable in `el`, looking through elements that only wrap it. */
function tableIn(el) {
  let t = el;
  while (t && /^(?:mrow|mstyle|mpadded)$/.test(t.localName) && t.children.length === 1) t = t.children[0];
  return t && t.localName === 'mtable' ? t : null;
}
const rowsTex = (table) => Array.from(table.children).map((row) => VPClip.mathmlToTex(row)).join(' \\\\ ');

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
      if (kids.some(tableIn)) {
        // A table between brackets is a matrix; behind a lone { it lists cases.
        const parts = [];
        for (let i = 0; i < kids.length; i++) {
          const pair = FENCED[moText(kids[i])];
          const table = pair && tableIn(kids[i + 1]);
          const closed = table && moText(kids[i + 2]) === pair[0];
          const env = closed ? pair[1] : table && moText(kids[i]) === '{' ? 'cases' : null;
          if (!env) { parts.push(conv(kids[i])); continue; }
          parts.push(`\\begin{${env}}${rowsTex(table)}\\end{${env}}`);
          i += closed || moText(kids[i + 2]) === '' ? 2 : 1;
        }
        return joinTex(parts);
      }
      return all();
    case 'semantics': {
      const ann = kids.find((k) => k.localName === 'annotation' && /tex/i.test(k.getAttribute('encoding') || ''));
      return ann ? ann.textContent.trim() : conv(kids[0]);
    }
    case 'annotation': case 'annotation-xml': case 'mphantom': case 'none': case 'mprescripts': return '';
    case 'mi': {
      const variant = VARIANT[node.getAttribute('mathvariant')];
      if (Array.from(text).length > 1) return FUNCS.has(text) ? `\\${text}` : `\\mathrm{${text}}`;
      const t = tokenTex(text);
      if (variant && !t.startsWith('\\math')) return `\\${variant}{${t}}`;
      return node.getAttribute('mathvariant') === 'normal' && /^[A-Za-z]$/.test(text) ? `\\mathrm{${text}}` : t;
    }
    case 'mn': return tokenTex(text);
    case 'mo': return FUNCS.has(text) ? `\\${text}` : tokenTex(text);
    case 'mtext': return text ? `\\text{${text.replace(/[%#&$_{}]/g, '\\$&')}}` : '';
    case 'ms': return `\\text{"${text}"}`;
    case 'mspace': return '\\ ';
    case 'msup': return supTex(group(conv(kids[0])), conv(kids[1]));
    case 'msub': return `${group(conv(kids[0]))}_${group(conv(kids[1]))}`;
    case 'msubsup': return supTex(`${group(conv(kids[0]))}_${group(conv(kids[1]))}`, conv(kids[2]));
    case 'mfrac': return node.getAttribute('linethickness') === '0' || node.getAttribute('linethickness') === '0px'
      ? `\\binom{${conv(kids[0])}}{${conv(kids[1])}}` : `\\frac{${conv(kids[0])}}{${conv(kids[1])}}`;
    case 'msqrt': return `\\sqrt{${all()}}`;
    case 'mroot': return `\\sqrt[${conv(kids[1])}]{${conv(kids[0])}}`;
    case 'mover': {
      const base = conv(kids[0]);
      const over = (kids[1] && kids[1].textContent || '').trim();
      const accent = { '^': 'hat', 'ˆ': 'hat', '¯': 'bar', '‾': 'overline', '_': 'overline', '→': 'vec', '⃗': 'vec', '˙': 'dot', '¨': 'ddot', '~': 'tilde', '˜': 'tilde', '⏞': 'overbrace', '⌢': 'overparen' }[over];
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
    case 'mtable': {
      const columns = Math.max(0, ...kids.map((row) => row.children.length));
      const env = columns < 2 ? 'gathered' : columns === 2 ? 'aligned' : 'matrix';
      return `\\begin{${env}}${rowsTex(node)}\\end{${env}}`;
    }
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

const TEX_SOURCE = /\\[A-Za-z([]|[A-Za-z0-9)}]\^|_\{|^\$[\s\S]*\$$|^[A-Za-z]_[A-Za-z0-9]$/;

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
  const sourceOf = (el) => {
    const t = annotationTex(el);
    const m = t == null && el.querySelector('math');
    return m ? VPClip.mathmlToTex(m) : t;
  };
  for (const el of all('.katex-display')) put(el, sourceOf(el), true);
  for (const el of all('.katex')) {
    if (live(el)) put(el, sourceOf(el), false);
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
    // Copy attributes also hold code (my_var = 3): only what reads as TeX is a formula.
    if (/copy-text/.test(name) && (!TEX_SOURCE.test(value.trim()) || el.localName === 'button' || el.closest('pre, code') || el.querySelector('pre, code'))) continue;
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
  const CONTENT = 'pre, code, table, h1, h2, h3, h4, h5, h6, ul, ol, blockquote';
  const isBanner = (el) => el && !el.matches(`${CONTENT}, p`) && !el.querySelector(CONTENT)
    // highlighted code without a <code> consists of spans right inside the <pre>
    && !(el.localName === 'span' && el.parentElement.localName === 'pre' && !el.parentElement.querySelector('code'))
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
  // A formula in a table cell must not bring | or a $$ block into the row.
  const markdown = VP.outsideCode(VP.restoreMath(toMarkdown(doc.body), maths), (part) => VP.fixTablePipes(VP.inlineTableMath(part)));
  return { markdown: VP.fixAiMarkdown(markdown, { fromHtml: true }).trim(), mathCount: maths.length };
};

// "Check the result before inserting": the image and what was read from it, side by side.

class ReviewModal extends Modal {
  /**
   * options: { image: { base64, mime }, text, title, sourcePath, canKeepImage }.
   * `result` resolves when the panel closes: { text } to insert, { image: true } to keep
   * the picture instead, { dropped } (the text as it was left) when it was closed.
   */
  constructor(app, options) {
    super(app);
    this.options = options;
    this.answer = null;
    this.result = new Promise((resolve) => { this.resolve = resolve; });
  }

  onOpen() {
    const { modalEl, contentEl, options } = this;
    modalEl.addClass('vision-paste-review');
    this.titleEl.setText(options.title);
    const main = contentEl.createDiv('vision-paste-sides');

    const left = main.createDiv('vision-paste-original');
    const picture = left.createEl('img', {
      attr: { src: `data:${options.image.mime};base64,${options.image.base64}`, alt: T('The image'), title: T('Click to change the size') },
    });
    picture.addEventListener('click', () => left.toggleClass('is-full-size', !left.hasClass('is-full-size')));

    const right = main.createDiv('vision-paste-result');
    this.preview = right.createDiv({ cls: 'vision-paste-preview markdown-rendered', attr: { tabindex: '-1' } });
    this.area = right.createEl('textarea', { cls: 'vision-paste-source', attr: { spellcheck: 'false', 'aria-label': T('Markdown source') } });
    this.area.value = options.text;
    this.area.addEventListener('input', () => {
      window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => this.draw(), 250);
    });

    const foot = contentEl.createDiv('vision-paste-buttons');
    foot.createDiv({ cls: 'vision-paste-hint', text: T('Compare the two; mistakes can be corrected in the source below the preview.') });
    const button = (text, run, cls) => {
      const b = foot.createEl('button', { text, cls });
      b.addEventListener('click', run);
      return b;
    };
    button(T('Discard'), () => this.close());
    if (options.canKeepImage) button(T('Paste the image instead'), () => this.finish({ image: true }));
    button(T('Insert'), () => this.insert(), 'mod-cta').setAttribute('aria-label', 'Mod+Enter');
    this.scope.register(['Mod'], 'Enter', () => { this.insert(); return false; });

    this.draw();
    // Not a field or a button: the user may be in the middle of typing in the note.
    window.setTimeout(() => this.preview.focus({ preventScroll: true }), 0);
  }

  insert() {
    if (this.area.value.trim()) this.finish({ text: this.area.value });
  }

  finish(answer) {
    this.answer = answer;
    this.close();
  }

  async draw() {
    const turn = this.turn = (this.turn || 0) + 1;
    const component = new Component();
    component.load();
    const holder = createDiv();
    try {
      await MarkdownRenderer.render(this.app, this.area.value, holder, this.options.sourcePath, component);
    } catch (err) {
      holder.setText(String((err && err.message) || err));
    }
    if (this.closed || turn !== this.turn) { // closed, or the text has changed again meanwhile
      component.unload();
      return;
    }
    const { scrollTop } = this.preview;
    this.preview.replaceChildren(...holder.childNodes);
    this.preview.scrollTop = scrollTop;
    if (this.component) this.component.unload();
    this.component = component;
  }

  onClose() {
    window.clearTimeout(this.timer);
    this.closed = true;
    if (this.component) this.component.unload();
    const text = this.area.value;
    this.contentEl.empty();
    this.resolve(this.answer || { dropped: text });
  }
}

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

// A PNG above the first size is sent as JPEG when that is clearly smaller; nothing above the second
// is sent (in base64 it is a third larger, and some servers stop at 5 MB).
const HEAVY_IMAGE = 1.5e6;
const MAX_IMAGE = 3.6e6;

/** Draw an image at `scale` and encode it; JPEG has no transparency, so it gets a white ground. */
async function encodeImage(bitmap, scale, mime) {
  const canvas = activeDocument.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (mime === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, mime, 0.92); });
  if (!blob) throw new Error('The image could not be converted.');
  return blob;
}

/**
 * Make an image fit to send: its longer side at most maxSide (0: any), formats the APIs refuse
 * (BMP, AVIF) as PNG, and heavy files as JPEG, scaled down further only when that is not enough.
 */
async function prepareImage(blob, maxSide) {
  const sendable = SENDABLE.includes(blob.type || 'image/png');
  if (maxSide > 0 || !sendable || blob.size > HEAVY_IMAGE) {
    const bitmap = await createImageBitmap(blob);
    try {
      const longest = Math.max(bitmap.width, bitmap.height);
      let scale = maxSide > 0 && longest > maxSide ? maxSide / longest : 1;
      if (scale < 1 || !sendable) blob = await encodeImage(bitmap, scale, 'image/png');
      if (blob.size > HEAVY_IMAGE) {
        const jpeg = await encodeImage(bitmap, scale, 'image/jpeg');
        if (jpeg.size < blob.size * 0.7) blob = jpeg;
      }
      while (blob.size > MAX_IMAGE) {
        scale *= 0.8;
        blob = await encodeImage(bitmap, scale, 'image/jpeg');
      }
    } finally {
      bitmap.close();
    }
  }
  return { base64: arrayBufferToBase64(await blob.arrayBuffer()), mime: blob.type || 'image/png' };
}

/** A small picture of a number, to see whether a model reads images. */
async function testImage(number) {
  const canvas = activeDocument.createElement('canvas');
  canvas.width = 480;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 130px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(number), canvas.width / 2, canvas.height / 2);
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
  return { base64: arrayBufferToBase64(await blob.arrayBuffer()), mime: 'image/png' };
}

/** The first image on the clipboard as a Blob; null when there is none. */
async function readClipboardImage() {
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
  return blob;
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
  return VP.insideFence(Array.from({ length: line }, (_, i) => editor.getLine(i)));
}

const STRUCTURED_HTML = /<(?:h[1-6]|li|table|pre|strong|b|em|blockquote)\b/i;

/** The image embed at the editor's cursor: { embed, line, text } or null. */
function embedAtCursor(editor) {
  const cur = editor.getCursor('from');
  const text = editor.getLine(cur.line);
  const embed = VP.pickEmbed(VP.findImageEmbeds(text), cur.ch);
  return embed ? { embed, line: cur.line, text: text.slice(embed.from, embed.to) } : null;
}

class VisionPastePlugin extends Plugin {
  async onload() {
    this.accepted = new Map(); // what a model took after rejecting something: see askOne
    this.waiting = new Set(); // placeholders of this session that still get an answer
    this.backupFirstUntil = 0;
    await this.loadSettings();

    this.addCommand({
      id: 'paste-image-auto',
      name: T('Paste clipboard image (detect type)'),
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'auto', false),
    });

    this.addCommand({
      id: 'paste-image-as-markdown',
      name: T('Paste clipboard image as Markdown'),
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'markdown', false),
    });

    this.addCommand({
      id: 'paste-image-as-pseudocode',
      name: T('Paste clipboard image as pseudocode (needs Pseudocode Suite)'),
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'pseudocode', false),
    });

    this.addCommand({
      id: 'paste-image-as-figure',
      name: T('Paste clipboard image as figure (needs Figure Suite)'),
      editorCallback: (editor, ctx) => this.runImage(editor, ctx, 'figure', false),
    });

    // The same for an image already in the note, shown only when the cursor is on one.
    const embedCommands = [
      ['auto', T('Transcribe image at cursor (detect type)')],
      ['markdown', T('Transcribe image at cursor as Markdown')],
      ['pseudocode', T('Transcribe image at cursor as pseudocode (needs Pseudocode Suite)')],
      ['figure', T('Redraw image at cursor as figure (needs Figure Suite)')],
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

    this.addCommand({
      id: 'retry-placeholder',
      name: T('Retry leftover placeholder at cursor'),
      editorCheckCallback: (checking, editor, ctx) => {
        if (!this.leftoverAtCursor(editor)) return false;
        if (!checking) this.retryLeftover(editor, ctx);
        return true;
      },
    });

    this.addCommand({
      id: 'clean-placeholders',
      name: T('Remove leftover placeholders from all notes'),
      callback: () => this.cleanLeftovers(),
    });

    this.registerEvent(this.app.workspace.on('editor-menu', (menu, editor, info) => {
      const add = (to, title, icon, run) => to.addItem((item) => item.setTitle(title).setIcon(icon).setSection('clipboard').onClick(run));
      // What the cursor is on comes first; the rest is one item with a submenu.
      if (this.leftoverAtCursor(editor)) add(menu, T('Retry this transcription'), 'rotate-cw', () => this.retryLeftover(editor, info));
      else if (embedAtCursor(editor)) add(menu, T('Transcribe this image (detect type)'), 'scan-text', () => this.runImage(editor, info, 'auto', true));
      const paste = (to) => {
        add(to, T('Paste image (detect type)'), 'scan-text', () => this.runImage(editor, info, 'auto', false));
        add(to, T('Paste image as Markdown'), 'scan-text', () => this.runImage(editor, info, 'markdown', false));
        add(to, T('Paste image as pseudocode (Pseudocode Suite)'), 'square-code', () => this.runImage(editor, info, 'pseudocode', false));
        add(to, T('Paste image as figure (Figure Suite)'), 'shapes', () => this.runImage(editor, info, 'figure', false));
        add(to, T('Paste AI chat text'), 'clipboard-check', () => this.pasteAiText(editor));
      };
      let submenu = null;
      menu.addItem((item) => {
        item.setTitle(T('Vision Paste')).setIcon('scan-text').setSection('clipboard');
        // Not in Obsidian's published API: without it the item pastes with "detect type".
        if (typeof item.setSubmenu === 'function') submenu = item.setSubmenu();
        else item.setTitle(T('Paste image (detect type)')).onClick(() => this.runImage(editor, info, 'auto', false));
      });
      if (submenu) paste(submenu);
    }));

    this.addCommand({
      id: 'paste-ai-text',
      name: T('Paste text from an AI chat'),
      editorCallback: (editor) => this.pasteAiText(editor),
    });

    this.addCommand({
      id: 'fix-ai-formatting',
      name: T('Fix AI chat formatting in selection or note'),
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
    this.settings = VP.readSettings(await this.loadData());
  }

  async saveSettings() {
    await this.saveData(VP.storedSettings(this.settings));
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
      new Notice(T(`Vision Paste: ${err.message || err}`), 8000);
      return;
    }
    const out = clip ? this.convertText(clip, true) : '';
    if (!out) {
      new Notice(T('There is no text on the clipboard.'));
      return;
    }
    editor.replaceSelection(out);
  }

  fixFormatting(editor) {
    const hasSelection = editor.somethingSelected();
    const before = hasSelection ? editor.getSelection() : editor.getValue();
    const after = VP.fixAiMarkdown(before);
    if (after === before) {
      new Notice(T('Nothing to fix.'));
      return;
    }
    if (hasSelection) editor.replaceSelection(after);
    else editor.replaceRange(after, { line: 0, ch: 0 }, editor.offsetToPos(before.length));
    new Notice(T(hasSelection ? 'Fixed the selection.' : 'Fixed the note.'), 2000);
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
      new Notice(T(this.pluginEnabled('figure-suite')
        ? 'Redrawing as a figure needs Figure Suite 1.2.0 or later. Update it in Settings → Community plugins.'
        : 'Redrawing as a figure needs the Figure Suite plugin. Install and enable it from Settings → Community plugins.'), 8000);
    }
    return api;
  }

  /**
   * The kinds "detect type" may choose: pseudocode and figures only when their plugin is there
   * to show them; "picture" is a drawing or photo that is better kept as an image.
   */
  detectableKinds() {
    const kinds = ['markdown'];
    if (this.pluginEnabled('pseudocode-suite')) kinds.push('pseudocode');
    if (this.figureSuite()) kinds.push('figure');
    kinds.push('picture');
    return kinds;
  }

  /** Save a pasted image where Obsidian puts attachments; resolves to the embed link. */
  async saveImage(blob, sourcePath) {
    const { fileManager, vault } = this.app;
    const ext = Object.keys(MIME).find((k) => MIME[k] === blob.type) || 'png';
    const d = new Date();
    const two = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
    const path = await fileManager.getAvailablePathForAttachment(`Pasted image ${stamp}.${ext}`, sourcePath);
    const file = await vault.createBinary(path, await blob.arrayBuffer());
    return fileManager.generateMarkdownLink(file, sourcePath).replace(/^(?!!)/, '!');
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

  /**
   * Send one image and prompt to the configured API; resolves to { text, truncated }.
   * opts: see VP.buildRequest and VP.ask.
   */
  async askModel(image, prompt, opts) {
    const s = this.settings;
    const wait = (ms) => new Promise((resolve) => { window.setTimeout(resolve, ms); });
    const ask = (model, once) => this.askOne(model, image, prompt, { ...opts, once });
    const main = String(s.model).trim();
    const backup = String(s.backupModel || '').trim();
    if (!backup || backup === main) return ask(main, false);
    // Once the backup had to step in, it goes first for a while: the next request would likely wait as well.
    const order = Date.now() < this.backupFirstUntil ? [backup, main] : [main, backup];
    const answer = await VP.firstAnswer(...order.map((model) => async () => ({ model, ...(await ask(model, true)) })),
      wait, (opts && opts.slow) || VP.SLOW.text);
    // A failed comparison says nothing about quick requests.
    if (answer.model !== order[0] && !(opts && opts.think)) this.backupFirstUntil = answer.model === backup ? Date.now() + 5 * 60000 : 0;
    return answer;
  }

  /** Ask one model, main or backup. */
  async askOne(model, image, prompt, opts) {
    const s = Object.assign({}, this.settings, { model });
    const send = (request, seconds) => new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => reject(Object.assign(new Error('timeout'), { timeout: true })), seconds * 1000);
      requestUrl({ url: request.url, method: 'POST', headers: request.headers, body: request.body, throw: false }).then((res) => {
        let json = null;
        try { json = res.json; } catch (e) { json = null; }
        resolve({ status: res.status, json, text: res.text });
      }).catch(reject).finally(() => window.clearTimeout(timer));
    });
    const wait = (ms) => new Promise((resolve) => { window.setTimeout(resolve, ms); });
    // A switch the model rejected once is not offered again.
    const target = [s.format, s.baseUrl, model, opts.think, !!opts.brief].join('\n');
    const answer = await VP.ask(send, wait, s, image, prompt, { ...opts, ...this.accepted.get(target) });
    this.accepted.set(target, { how: answer.how, brief: answer.brief });
    return answer;
  }

  /** Send a small test picture to the model and the backup model: [{ model, ok, text }]. */
  async testConnection() {
    const s = this.settings;
    const models = [...new Set([s.model, s.backupModel].map((m) => String(m || '').trim()).filter(Boolean))];
    if (!VP.trimSlash(s.baseUrl)) throw new Error('Enter the base URL first.');
    if (!models.length) throw new Error('Enter a model first.');
    const number = 1000 + Math.floor(Math.random() * 9000);
    const image = await testImage(number);
    return Promise.all(models.map(async (model) => {
      const started = Date.now();
      try {
        const answer = await this.askOne(model, image, 'Which number is in the image? Answer with its digits only.', { think: false, once: true, seconds: 60 });
        const text = VP.testVerdict(answer.text, number, ((Date.now() - started) / 1000).toFixed(1));
        return { model, ok: text.startsWith('works'), text };
      } catch (err) {
        return { model, ok: false, text: err.message || String(err) };
      }
    }));
  }

  /** The leftover placeholder on the cursor's line, or null. */
  leftoverAtCursor(editor) {
    const { line } = editor.getCursor();
    if (!editor.getLine(line).includes(PLACEHOLDER_PREFIX)) return null;
    return VP.leftovers(editor.getValue(), this.waiting).find((l) => editor.offsetToPos(l.to).line === line) || null;
  }

  /** Read again the image a leftover placeholder was waiting for: the one above it, or the clipboard's. */
  async retryLeftover(editor, ctx) {
    const left = this.leftoverAtCursor(editor);
    if (!left) return;
    if (left.embed < 0 && !(await readClipboardImage().catch(() => null))) {
      new Notice(T('This placeholder stood for an image from the clipboard. Copy the image again, then retry.'), 6000);
      return;
    }
    const now = this.leftoverAtCursor(editor);
    if (!now) return;
    editor.replaceRange('', editor.offsetToPos(now.from), editor.offsetToPos(now.to));
    editor.setCursor(editor.offsetToPos(now.embed < 0 ? now.from : now.embed));
    await this.runImage(editor, ctx, 'auto', now.embed >= 0);
  }

  /** Take the leftover placeholders out of every note. */
  async cleanLeftovers() {
    let count = 0;
    let notes = 0;
    let failed = 0;
    for (const file of this.app.vault.getMarkdownFiles()) {
      try {
        if (!(await this.app.vault.cachedRead(file)).includes(PLACEHOLDER_PREFIX)) continue;
        let here = 0;
        await this.app.vault.process(file, (value) => {
          here = VP.leftovers(value, this.waiting).length;
          return here ? VP.removeLeftovers(value, this.waiting) : value;
        });
        count += here;
        if (here) notes += 1;
      } catch (err) {
        failed += 1;
        console.error('[vision-paste]', err);
      }
    }
    new Notice(T(count ? `Removed ${count} leftover placeholder${count > 1 ? 's' : ''} from ${notes} note${notes > 1 ? 's' : ''}.` : 'No leftover placeholders found.')
      + (failed ? T(` ${failed} note(s) could not be read or changed.`) : ''), 5000);
  }

  /** Ask which kind of image this is. */
  async detectKind(image) {
    const kinds = this.detectableKinds();
    return VP.parseKind((await this.askModel(image, VP.detectPrompt(kinds), { think: false, slow: VP.SLOW.detect })).text, kinds);
  }

  /** Figure Suite source for an image, sent back once with what Figure Suite finds wrong in it. */
  async figureSource(api, image, progress) {
    const instruction = this.settings.figurePrompt || VP.FIGURE_PROMPT;
    const reference = api.syntaxReference('en');
    let think = !!this.settings.figureThinking;
    const ask = async (prompt) => VP.normalizeFigureSource((await this.askModel(image, prompt,
      { think, seconds: think ? VP.TIMEOUT.think : VP.TIMEOUT.figure, slow: think ? VP.SLOW.think : VP.SLOW.figure })).text);
    const started = Date.now();
    let source = '';
    try {
      source = await ask(VP.figurePrompt(instruction, reference));
    } catch (err) {
      if (!think) throw err;
    }
    if (!source && think) {
      // Some models think until they run out of time or tokens; ask once more without thinking.
      progress.setMessage(T('Redrawing the figure (without thinking)…'));
      think = false;
      source = await ask(VP.figurePrompt(instruction, reference));
    }
    if (!source) throw new Error('The model did not return figure source.');
    let problems = await api.check(source);
    const better = async (text) => {
      const next = VP.applyHints(text, await api.check(text));
      return { next, left: await api.check(next) };
    };
    if (problems.length) ({ next: source, left: problems } = await better(source));
    // Send the complaints back. Errors are always worth it, warnings only while the model is quick.
    for (let round = 0; round < (think ? 1 : VP.FIX_ROUNDS) && problems.length; round++) {
      if (!problems.some((e) => !e.warn) && Date.now() - started > 30000) break;
      progress.setMessage(T('Fixing the figure source…'));
      try {
        const retry = await ask(VP.figureRetryPrompt(instruction, reference, source, problems));
        const { next, left } = retry ? await better(retry) : {};
        if (left && VP.problemScore(left) < VP.problemScore(problems)) { source = next; problems = left; }
      } catch (err) {
        console.warn('[vision-paste] keeping the figure source as it is:', err);
        break;
      }
    }
    return { source, errors: problems.filter((e) => !e.warn), problems, thought: think };
  }

  /**
   * Compare the figure with the image once more, with thinking: the quick first answer gets about one edge
   * in fifteen wrong. Resolves to the corrected source ('' if the answer is of no use) or rejects.
   */
  async compareFigure(api, image, source, problems, seconds) {
    const opts = { think: true, seconds, slow: seconds };
    const until = Date.now() + seconds * 1000;
    const edges = VP.checkKind(source) === 'edges';
    // The limit covers everything, also a second attempt after a server error and the backup model.
    const ask = (images, prompt, more) => Promise.race([
      this.askModel(images, prompt, Object.assign({}, opts, more)),
      new Promise((_, reject) => window.setTimeout(() => reject(new Error('The comparison took too long.')), until - Date.now())),
    ]);
    const picture = async (s) => {
      const png = await api.render(s, { maxSize: 1100 });
      return png && { base64: arrayBufferToBase64(png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength)), mime: 'image/png' };
    };
    let answer;
    // Dense graphs take too long to think through in full.
    if (edges) answer = await ask(image, VP.figureCheckPrompt(source), { brief: VP.figureParts(source).edges > 18 });
    else {
      const drawing = await picture(source);
      if (!drawing) return '';
      answer = await ask([image, drawing], VP.figureDrawingPrompt(source, problems, api.syntaxReference('en')), { brief: true });
    }
    let checked = answer.truncated ? '' : VP.normalizeFigureSource(answer.text);
    if (!checked) return '';
    checked = VP.applyHints(checked, await api.check(checked));
    if (edges && !VP.sameGraphs(source, checked)) return '';
    if (VP.problemScore(await api.check(checked)) > VP.problemScore(problems)) return '';
    if (edges || !VP.bigChange(source, checked)) return checked;
    // A rebuilt figure is taken only if it is chosen over the first one in both orders.
    const [before, after] = await Promise.all([picture(source), picture(checked)]);
    if (!before || !after) return '';
    const picks = await Promise.all([[before, after], [after, before]].map((pair) => ask([image, ...pair], VP.FIGURE_CHOICE_PROMPT, { brief: true }).then((a) => VP.choice(a.text))));
    return picks[0] === 'B' && picks[1] === 'A' ? checked : '';
  }

  /**
   * The comparison takes from 10 seconds to two minutes, so it runs while the panel is open and can be used.
   * The panel takes the result over unless the user has changed the source by then.
   * `panel` is the handle from Figure Suite's api.open.
   */
  async compareInPanel(api, panel, image, source, problems) {
    if (!VP.checkKind(source)) return;
    panel.status(T('Comparing with the image… You can already edit or insert the figure.'));
    let checked = '';
    try {
      checked = await this.compareFigure(api, image, source, problems, VP.CHECK_SECONDS);
    } catch (err) {
      console.warn('[vision-paste] keeping the unchecked figure:', err);
    }
    if (!checked) panel.status(T('The comparison with the image brought no result. Please check the figure yourself.'));
    else if (checked === source) panel.status(T('Compared with the image: nothing to correct.'));
    else if (!panel.propose(checked, T('Corrections from comparing with the image:')) && panel.state() === 'saved') {
      const notice = new Notice(T('Comparing with the image found corrections to the figure you inserted. Click to see the corrected version.'), 15000);
      (notice.messageEl || notice.noticeEl).addEventListener('click', () => api.open(checked), { once: true });
    }
  }

  /** For Figure Suite before 1.5.0, whose open panel cannot be updated: check graphs first, for a shorter time. */
  async compareFirst(api, image, source, problems, progress) {
    if (VP.checkKind(source) !== 'edges' || VP.figureParts(source).edges > 18) return source;
    progress.setMessage(T('Comparing the edges with the image… Click to skip.'));
    const skip = new Promise((resolve) => {
      (progress.messageEl || progress.noticeEl).addEventListener('click', () => resolve(''), { once: true });
    });
    const check = this.compareFigure(api, image, source, problems, VP.CHECK_FIRST_SECONDS)
      .catch((err) => { console.warn('[vision-paste] keeping the unchecked figure:', err); return ''; });
    return (await Promise.race([check, skip])) || source;
  }

  /** Whether `editor` still shows `file` (a tab is reused for the next note, or closed). */
  stillOpen(editor, ctx, file) {
    if (!file) return true; // nothing else to fall back to
    if (ctx.file !== file) return false;
    if (!ctx.containerEl || ctx.containerEl.isConnected) return true;
    let open = false;
    this.app.workspace.iterateAllLeaves((leaf) => { if (leaf.view === ctx) open = true; });
    return open;
  }

  /**
   * Turn an image into note content.
   * mode: 'auto' (ask the model what it shows), 'markdown', 'pseudocode' or 'figure'.
   * In auto mode a picture from the clipboard is saved and embedded as it is, also when redrawing it fails.
   * fromEmbed: use the image embed at the cursor instead of the clipboard. The result goes
   * below it, or replaces it when "embedAction" is "replace".
   * Text results go where a placeholder was put, so the user can keep writing meanwhile;
   * figures open in Figure Suite's panel, whose Insert puts them at the same place.
   */
  async runImage(editor, ctx, mode, fromEmbed) {
    const s = this.settings;
    if (!VP.trimSlash(s.baseUrl) || !String(s.model).trim()) {
      new Notice(T('Vision Paste: set the API base URL and model in the plugin settings first.'));
      return;
    }
    let api = null;
    if (mode === 'figure') {
      api = this.figureSuiteOrNotice();
      if (!api) return;
    }

    const file = (ctx && ctx.file) || null;
    const sourcePath = file ? file.path : '';
    let image;
    let blob = null;
    let at = null;
    try {
      if (fromEmbed) {
        at = embedAtCursor(editor);
        if (!at) {
          new Notice(T('Put the cursor on an image in the note, such as ![[screenshot.png]].'));
          return;
        }
        image = await this.loadEmbedImage(at.embed, sourcePath);
      } else {
        blob = await readClipboardImage();
        if (!blob) {
          new Notice(T('There is no image on the clipboard.'));
          return;
        }
        image = await prepareImage(blob, Number(s.maxSide) || 0);
      }
    } catch (err) {
      new Notice(T(`Vision Paste: ${err.message || err}`), 8000);
      return;
    }

    // Loading the image took a moment: the note may have changed, or another one may be open by now.
    if (!this.stillOpen(editor, ctx, file)) {
      new Notice(T('Vision Paste: the note was closed before the image was ready.'));
      return;
    }
    if (at) {
      const has = (n) => n >= 0 && n < editor.lineCount() && editor.getLine(n).includes(at.text);
      for (let d = 0; !has(at.line) && d < editor.lineCount(); d++) {
        const near = [at.line - d, at.line + d].find(has);
        if (near != null) at.line = near;
      }
      if (!has(at.line)) {
        new Notice(T('Vision Paste: the image is no longer in the note.'));
        return;
      }
    }

    // Mark where the result goes: at the cursor, or on its own paragraph below the embed.
    const replaceEmbed = !!at && s.embedAction === 'replace';
    const tag = `${PLACEHOLDER_PREFIX} (${Date.now().toString(36)})`;
    this.waiting.add(tag);
    if (at) {
      const end = { line: at.line, ch: editor.getLine(at.line).length };
      editor.replaceRange(`\n\n${tag}`, end, end);
    } else {
      editor.replaceSelection(tag);
    }
    // Put text in place of the placeholder, or remove it (null). The user may have edited the note
    // meanwhile, or gone on to another one: then the file is changed instead. Null when it is gone.
    const settle = async (text) => {
      const edit = (value) => VP.placeholderEdit(value, tag, { at, replaceEmbed }, text);
      if (this.stillOpen(editor, ctx, file)) {
        const e = edit(editor.getValue());
        if (e) editor.replaceRange(e.insert, editor.offsetToPos(e.from), editor.offsetToPos(e.to));
        return e;
      }
      let e = null;
      try {
        await this.app.vault.process(file, (value) => {
          e = edit(value);
          return e ? value.slice(0, e.from) + e.insert + value.slice(e.to) : value;
        });
      } catch (err) {
        console.error('[vision-paste]', err); // the note was deleted
        return null;
      }
      return e && { ...e, elsewhere: true };
    };
    const inNote = (e) => (e.elsewhere ? T(` (in ${file.basename})`) : '');

    // Keep a pasted picture as an image: saved like a normal paste, embedded at the placeholder.
    const putPicture = async () => {
      const link = await this.saveImage(blob, sourcePath);
      if (await settle(link)) return;
      await writeClipboardText(link);
      new Notice(T('The placeholder was removed, so the link to the saved image was copied to the clipboard.'));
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

      if (kind === 'picture') {
        if (at) {
          await settle(null);
          new Notice(T('This is a drawing or photo that text cannot replace; the image stays as it is.'), 5000);
        } else {
          await putPicture();
          new Notice(T('Kept as a picture: nothing in it to turn into text.'), 4000);
        }
        return;
      }

      if (kind === 'figure') {
        progress = new Notice(T(mode === 'auto' ? 'This looks like a figure; redrawing it…' : 'Redrawing the figure…'), 0);
        let result;
        try {
          result = await this.figureSource(api, image, progress);
        } catch (err) {
          // The user did not ask for a figure here, so a pasted image must not get lost over it.
          if (mode !== 'auto' || !blob) throw err;
          progress.hide();
          await putPicture();
          new Notice(T(`Redrawing it as a figure failed, so the image was pasted as it is. ${err.message || err}`), 8000);
          return;
        }
        const { errors, problems, thought } = result;
        let { source } = result;
        const compare = s.figureCheck && !thought;
        // Figure Suite 1.5.0 can take a correction while its panel is open; before that it has to come first.
        if (compare && !api.render && !(errors.length && mode === 'auto' && blob)) {
          source = await this.compareFirst(api, image, source, problems, progress);
        }
        progress.hide();
        if (errors.length && mode === 'auto' && blob) {
          // What Figure Suite cannot draw is better off as the picture it was.
          await putPicture();
          new Notice(T('Figure Suite cannot draw this one properly, so the image was pasted as it is. "Paste clipboard image as figure" still opens the attempt.'), 8000);
          return;
        }
        // Hand the spot over to Figure Suite: its Insert replaces the selection.
        const loc = await settle(null);
        if (loc && loc.elsewhere) {
          new Notice(T(`You moved on from ${file.basename}: Insert puts the figure into the note that is open now.`), 8000);
        } else if (loc) {
          if (replaceEmbed && loc.embed >= 0) {
            editor.setSelection(editor.offsetToPos(loc.embed), editor.offsetToPos(loc.embed + at.text.length));
          } else {
            // At the end of the embed's line (where the placeholder was appended), or where it was pasted.
            editor.setCursor(editor.offsetToPos(loc.start));
          }
        }
        const panel = await api.open(source);
        if (compare && api.render && panel) this.compareInPanel(api, panel, image, source, problems);
        new Notice(T(errors.length
          ? `Figure source ready in ${secs()} s; Figure Suite reports ${errors.length} problem(s) to fix in the panel.`
          : `Figure source ready in ${secs()} s. Compare the preview with the image, then press Insert.`), 6000);
        return;
      }

      const pseudo = kind === 'pseudocode';
      const answer = await this.askModel(image, pseudo ? (s.pseudoPrompt || VP.PSEUDOCODE_PROMPT) : s.prompt, { think: false });
      const markdown = pseudo ? VP.normalizePseudocode(answer.text) : VP.normalizeMarkdown(answer.text);
      if (!markdown) throw new Error(pseudo ? 'The model did not return pseudocode.' : 'The model returned no text.');
      if (answer.truncated) new Notice(T('The answer stopped at the model\'s length limit, so the end is missing. Try a smaller part of the image.'), 10000);
      const took = secs();
      let result = markdown;
      if (s.reviewResult) {
        const review = new ReviewModal(this.app, {
          image, text: markdown, title: T(pseudo ? 'Check the pseudocode' : 'Check the transcription'), sourcePath, canKeepImage: !!blob,
        });
        review.open();
        const choice = await review.result;
        if (choice.image) {
          await putPicture();
          return;
        }
        if (choice.text == null) {
          await settle(null);
          const notice = new Notice(T('Nothing was inserted. Click to copy the result instead.'), 8000);
          (notice.messageEl || notice.noticeEl).addEventListener('click', () => writeClipboardText(choice.dropped), { once: true });
          return;
        }
        result = choice.text;
      }
      const placed = await settle(result);
      if (!placed) {
        await writeClipboardText(result);
        new Notice(T('The placeholder was removed, so the result was copied to the clipboard.'));
        return;
      }
      const what = T(mode === 'auto' ? (pseudo ? 'Read as pseudocode' : 'Read as text') : (pseudo ? 'Pseudocode inserted' : 'Image transcribed'));
      if (pseudo && !this.pluginEnabled('pseudocode-suite')) {
        new Notice(T(`${what} in ${took} s${inNote(placed)}. Install and enable the Pseudocode Suite plugin to see it typeset; without it the block shows as plain code.`), 8000);
      } else {
        new Notice(T(`${what} in ${took} s${inNote(placed)}.`), mode === 'auto' ? 3000 : 2000);
      }
    } catch (err) {
      if (progress) progress.hide();
      await settle(null);
      new Notice(T(`Vision Paste: ${err.message || err}`), 8000);
      console.error('[vision-paste]', err);
    } finally {
      this.waiting.delete(tag);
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
      text: T('Copy a screenshot, then run one of the "Paste clipboard image …" commands (bind hotkeys in Settings → Hotkeys) '
        + 'or use the editor\'s right-click menu; for an image already in a note, put the cursor on it and run "Transcribe image at cursor …". '
        + 'The image is sent to the vision model set up below. '
        + 'Pseudocode needs the Pseudocode Suite plugin and figures need the Figure Suite plugin; "detect type" only picks them when they are enabled. '
        + 'It pastes photos and drawings it cannot turn into text as ordinary images.'),
      cls: 'setting-item-description',
    });

    new Setting(containerEl).setName(T('Pasting from AI chats')).setHeading();

    new Setting(containerEl)
      .setName(T('Keep formulas when pasting from web pages'))
      .setDesc(T('Select an answer in ChatGPT, DeepSeek, Claude, Gemini, Qwen, Doubao, Zhihu and the like, copy it and paste it as usual: '
        + 'formulas arrive as $…$ and $$…$$ LaTeX instead of garbled text. Works offline; pages that keep no formula source (such as Kimi) cannot be recovered.'))
      .addToggle((t) => t.setValue(s.pasteMath).onChange(async (v) => { s.pasteMath = v; await save(); }));

    new Setting(containerEl)
      .setName(T('Fix AI Markdown on every paste'))
      .setDesc(T('Also fix text copied with a chat\'s copy button when pasting as usual: \\( \\) and \\[ \\] math, citation markers, '
        + 'bold ending in punctuation. Off: use "Paste text from an AI chat" or "Fix AI chat formatting" instead.'))
      .addToggle((t) => t.setValue(s.fixOnPaste).onChange(async (v) => { s.fixOnPaste = v; await save(); }));

    new Setting(containerEl).setName(T('Vision model')).setHeading();

    const preset = VP.presetFor(s);
    new Setting(containerEl)
      .setName(T('Preset'))
      .setDesc(T('Fills in the API format and base URL for a common provider.'))
      .addDropdown((d) => {
        d.addOption('', T('Custom'));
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
      .setName(T('API format'))
      .setDesc(T('Most providers and local servers (Ollama, LM Studio, gateways) speak the OpenAI format.'))
      .addDropdown((d) => {
        for (const [id, name] of Object.entries(VP.FORMATS)) d.addOption(id, T(name));
        d.setValue(s.format);
        d.onChange(async (v) => { s.format = v; await save(); this.display(); });
      });

    const urlHint = {
      openai: 'e.g. https://api.openai.com/v1 — requests go to {base}/chat/completions',
      anthropic: 'e.g. https://api.anthropic.com/v1 — requests go to {base}/messages',
      gemini: 'e.g. https://generativelanguage.googleapis.com/v1beta — requests go to {base}/models/{model}:generateContent',
    }[s.format];
    new Setting(containerEl)
      .setName(T('Base URL'))
      .setDesc(T(urlHint))
      .addText((t) => t.setPlaceholder('https://…').setValue(s.baseUrl).onChange(async (v) => { s.baseUrl = v; await save(); }));

    new Setting(containerEl)
      .setName(T('API key'))
      .setDesc(T('Stored in this plugin\'s data.json in your vault. Leave empty for local servers that need none.'))
      .addText((t) => {
        t.inputEl.type = 'password';
        t.setValue(s.apiKey).onChange(async (v) => { s.apiKey = v; await save(); });
      });

    new Setting(containerEl)
      .setName(T('Model'))
      .setDesc(T('A model that accepts images, as the provider names it.'))
      .addText((t) => t.setValue(s.model).onChange(async (v) => { s.model = v; await save(); }));

    new Setting(containerEl)
      .setName(T('Backup model'))
      .setDesc(T('Optional, at the same base URL. Asked as well when the model above fails or is slow to answer (6 seconds for detecting the type, '
        + '12 for text, 20 for figures); whichever answers first is used. Slow answers are then paid for twice.'))
      .addText((t) => t.setValue(s.backupModel).onChange(async (v) => { s.backupModel = v; await save(); }));

    const test = new Setting(containerEl)
      .setName(T('Test connection'))
      .setDesc(T('Sends a small picture of a number to the model (and the backup model) and checks that it is read. Costs one short request each.'))
      .addButton((b) => b.setButtonText(T('Test')).onClick(async () => {
        b.setDisabled(true).setButtonText(T('Testing…'));
        results.empty();
        const line = (text, ok) => results.createDiv({ text, cls: ok ? 'vision-paste-ok' : 'vision-paste-failed' });
        try {
          for (const r of await this.plugin.testConnection()) line(`${r.model}: ${T(r.text)}`, r.ok);
        } catch (err) {
          line(T(err.message || String(err)), false);
        }
        b.setDisabled(false).setButtonText(T('Test'));
      }));
    const results = test.infoEl.createDiv({ cls: 'vision-paste-test', attr: { 'aria-live': 'polite' } });

    new Setting(containerEl)
      .setName(T('Maximum image size'))
      .setDesc(T('Longer side in pixels. Larger screenshots are scaled down before sending; 0 keeps their size. '
        + 'Files above 1.5 MB are sent as JPEG when that is clearly smaller. Images saved in the vault are never changed.'))
      .addText((t) => t.setValue(String(s.maxSide)).onChange(async (v) => {
        const n = parseInt(v, 10);
        s.maxSide = Number.isFinite(n) && n >= 0 ? n : VP.DEFAULT_SETTINGS.maxSide;
        await save();
      }));

    new Setting(containerEl)
      .setName(T('Prompt'))
      .setDesc(T('What the model is asked to do with the image. A drawing next to the text is left out and marked [figure].'))
      .addExtraButton((b) => b.setIcon('reset').setTooltip(T('Restore the default prompt')).onClick(async () => {
        s.prompt = VP.DEFAULT_PROMPT;
        await save();
        this.display();
      }));
    const area = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    area.rows = 9;
    area.value = s.prompt;
    area.addEventListener('change', async () => { s.prompt = area.value; await save(); });

    new Setting(containerEl)
      .setName(T('Images already in a note'))
      .setDesc(T('What "Transcribe image at cursor" does with the image: keep it and put the result below, or replace it with the result. '
        + 'For figures, "replace" means Figure Suite\'s Insert replaces the image.'))
      .addDropdown((d) => d
        .addOption('below', T('Keep the image, result below'))
        .addOption('replace', T('Replace the image'))
        .setValue(s.embedAction)
        .onChange(async (v) => { s.embedAction = v; await save(); }));

    new Setting(containerEl)
      .setName(T('Check the result before inserting'))
      .setDesc(T('Show the image and the result side by side first, where the result can be corrected. Useful for screenshots with many formulas. '
        + 'Figures always open in Figure Suite\'s panel first.'))
      .addToggle((t) => t.setValue(s.reviewResult).onChange(async (v) => { s.reviewResult = v; await save(); }));

    const requirement = (id, name, minVersion) => {
      const plugins = this.app.plugins;
      const loaded = plugins && typeof plugins.getPlugin === 'function' ? plugins.getPlugin(id) : null;
      if (!this.plugin.pluginEnabled(id)) return T(`${name} is not enabled: install it from Settings → Community plugins, then turn it on.`);
      if (minVersion && !(loaded && loaded.api && loaded.api.version >= 1)) {
        const current = loaded && loaded.manifest ? ` ${loaded.manifest.version}` : '';
        return T(`${name}${current} is enabled, but version ${minVersion} or later is needed: update it in Settings → Community plugins.`);
      }
      return T(`${name} is enabled.`);
    };

    new Setting(containerEl)
      .setName(T('Pseudocode (needs Pseudocode Suite)'))
      .setDesc(T(`"Paste clipboard image as pseudocode" inserts a pseudo code block in the format of the Pseudocode Suite plugin, `
        + `which renders it in textbook style; without that plugin the block shows as plain code. ${requirement('pseudocode-suite', 'Pseudocode Suite')}`))
      .setHeading();

    new Setting(containerEl)
      .setName(T('Pseudocode prompt'))
      .setDesc(T('What the model is asked to do for pseudocode.'))
      .addExtraButton((b) => b.setIcon('reset').setTooltip(T('Restore the default prompt')).onClick(async () => {
        s.pseudoPrompt = VP.PSEUDOCODE_PROMPT;
        await save();
        this.display();
      }));
    const pseudoArea = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    pseudoArea.rows = 12;
    pseudoArea.value = s.pseudoPrompt;
    pseudoArea.addEventListener('change', async () => { s.pseudoPrompt = pseudoArea.value; await save(); });

    new Setting(containerEl)
      .setName(T('Figures (needs Figure Suite 1.2.0 or later)'))
      .setDesc(T(`"Paste clipboard image as figure" redraws a screenshot of an array, tree, graph, table, automaton, plot… as Figure Suite source `
        + `and opens it in Figure Suite's panel; check the preview and press Insert. It does nothing without that plugin. `
        + `${requirement('figure-suite', 'Figure Suite', '1.2.0')}`))
      .setHeading();

    new Setting(containerEl)
      .setName(T('Figure prompt'))
      .setDesc(T('What the model is asked to do for figures. Figure Suite\'s syntax reference is added after it automatically.'))
      .addExtraButton((b) => b.setIcon('reset').setTooltip(T('Restore the default prompt')).onClick(async () => {
        s.figurePrompt = VP.FIGURE_PROMPT;
        await save();
        this.display();
      }));
    const figureArea = containerEl.createEl('textarea', { cls: 'vision-paste-prompt' });
    figureArea.rows = 9;
    figureArea.value = s.figurePrompt;
    figureArea.addEventListener('change', async () => { s.figurePrompt = figureArea.value; await save(); });

    new Setting(containerEl)
      .setName(T('Let the model think first'))
      .setDesc(T('Can help with dense graphs, but takes much longer, and some models think until they run out of time. '
        + 'If that happens, the figure is asked for once more without thinking. Sent as Anthropic "thinking" or Gemini "thinkingConfig"; OpenAI-compatible APIs decide this through the model you choose.'))
      .addToggle((t) => t.setValue(s.figureThinking).onChange(async (v) => { s.figureThinking = v; await save(); }));

    new Setting(containerEl)
      .setName(T('Compare figures with the image'))
      .setDesc(T('After the figure opens in the panel, the drawing is compared with the image once more, with thinking, and corrected in place. '
        + 'This goes on in the background for 10 seconds to 2½ minutes; you can edit or insert the figure meanwhile. It costs a second, longer request. Needs Figure Suite 1.5.0 or later.'))
      .addToggle((t) => t.setValue(s.figureCheck).onChange(async (v) => { s.figureCheck = v; await save(); }));
  }
}

module.exports = VisionPastePlugin;

