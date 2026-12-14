# 开发说明

## 目录

```
vision-paste/
├── main.js            ← 构建产物（发布用）
├── styles.css         ← 构建产物（发布用）
├── manifest.json      ← 发布用
├── versions.json      ← 插件版本 → 最低 Obsidian 版本
├── build.py           ← 拼接 src/ → main.js，复制 styles.css
├── src/
│   ├── core.js        ← 预设、三种 API 的请求构造与响应解析、Markdown / 伪代码 / AI 文本整理（不依赖 Obsidian）
│   ├── clip.js        ← 剪贴板 HTML：取出公式源码、去掉复制按钮（需要 DOM）
│   ├── main.js        ← 插件入口（命令、右键菜单、剪贴板、设置页）
│   └── styles.css
└── tests/
    ├── test-core.js   ← 离线测试，CI 也跑
    └── live.js        ← 用真实 API 识别一张图（不进 CI）
```

## 构建与测试

```bash
python3 build.py
node tests/test-core.js
```

真实 API 测试（和插件用同一套请求代码）：

```bash
VP_FORMAT=openai VP_BASE_URL=http://127.0.0.1:3425/v1 VP_MODEL=deepseek/deepseek-flash node tests/live.js some.png
```

`VP_FORMAT` 可取 `openai`、`anthropic`、`gemini`；需要时加 `VP_API_KEY`；加 `VP_MODE=pseudocode` 测伪代码模式。

经 magpie 用 DeepSeek Flash 时，Anthropic 格式约 1 秒出结果，OpenAI 格式会开启思考，伪代码要 30–100 秒，所以本机 `data.json` 用的是 Anthropic 格式。

`tests/test-core.js` 在 `../pseudocode-suite` 存在时，会用它的解析器检查伪代码输出没有无法识别的行（CI 里没有这个目录，自动跳过）。

本地开发：仓库在 `~/Code/Obsidian/vision-paste`，库里的 `.obsidian/plugins/vision-paste` 是指向它的符号链接；改完 `python3 build.py`，在 Obsidian 里重载插件即可。`data.json`（设置，含 API key）不进仓库。

## 发布

1. 改 `manifest.json` 的 `version`；如果提高了最低 Obsidian 版本，在 `versions.json` 加一行。
2. `python3 build.py`，跑测试，提交并推送（`main.js`、`styles.css` 也要提交，工作流会检查它们和源码一致）。
3. 推送与版本号完全相同的 tag（不加 `v`）：`git tag 1.0.1 && git push origin 1.0.1`。`.github/workflows/release.yml` 会构建、测试，并建 Release 上传三个文件。

首次上架（只做一次）：在 https://community.obsidian.md 用 Obsidian 账号登录、关联 GitHub 账号，然后 “Add a plugin or theme”，填仓库 `Xiao-La/vision-paste`。目录会读取默认分支上的 `manifest.json` 并自动审核；有问题就修复后发一个版本号更高的 Release。之后发新版只需要发 Release。

## 上架规范自查

- 不用正则后行断言；不用 `innerHTML`；不往页面插 `<style>`、不写内联样式，样式全在 `styles.css`。
- 剪贴板优先用 `navigator.clipboard`；它在窗口未聚焦时会拒绝（“Document is not focused”），此时退回 Electron 的 `clipboard`（插件仅限桌面端），缩放用 `createImageBitmap` + canvas，编码用 Obsidian 的 `arrayBufferToBase64`，网络用 `requestUrl`（没有 CORS 限制）。
- 没有默认快捷键；命令 id / 名称不含插件名；UI 文字用 sentence case。
- README 写明网络使用：只在执行命令时、只向用户配置的地址发送剪贴板图片和提示词；API key 明文存于 `data.json`。

## 实现要点

- 三种格式只在 `VP.buildRequest` / `VP.parseResponse` 里分支：OpenAI 是 `image_url` 的 data URL，Anthropic 是 `source.base64`（必须带 `max_tokens` 和 `anthropic-version`），Gemini 是 `inline_data`，key 放 `x-goog-api-key` 头而不是 URL。
- OpenAI 兼容请求不带 `temperature` / `max_tokens`：一些推理模型会拒绝这些参数。
- 解析时跳过 Anthropic 的 `thinking` 块和 Gemini 的 `thought` 部分。
- 占位符带时间戳，结果返回时按文本查找替换，期间用户继续编辑不受影响；找不到就写入剪贴板。
- 伪代码模式只换提示词和清理函数：`VP.normalizePseudocode` 取出代码块内的内容、按 `\begin{algorithm}` 拆成多个块（没有环境就自动包上），`VP.indentAlgorithmic` 按开/中/闭命令重新缩进（`\Case`/`\Default` 会先关掉上一个 case）。输出格式就是 Pseudocode Suite 保存的格式。
- 粘贴为图：通过 `app.plugins.getPlugin('figure-suite').api`（Figure Suite 1.2.0 起提供，`version: 1`）拿到 `syntaxReference(lang)`、`check(source)`、`open(source)`。提示词 = 设置里的指令 + Figure Suite 的语法手册（约 17 KB），所以手册更新后这里自动跟上。`check` 报错误（不算警告）时带着错误再问一次，取错误更少的那个；开着“先思考”但回答里没有源码时（DeepSeek 会想到 token 用完），不思考再问一次。最后用 `open` 打开 Figure Suite 面板，由用户核对后 Insert。
- 实测（magpie → DeepSeek Flash，Anthropic 格式）：不思考约 1 秒，树和数组准确，自动机布局、图的边方向常错；思考时树、数组、自动机全对（7–30 秒），带权有向图仍可能读错弯曲的长边，偶尔 40–130 秒。
- 依赖检查：伪代码插入后若 `pseudocode-suite` 没启用，提示安装；图在没有 Figure Suite 或版本过旧时直接提示、不调用模型。设置页标题和命令名都写明依赖。
- 图片来源统一走 `runImage(editor, ctx, mode, fromEmbed)`：剪贴板或光标处的图片嵌入（`VP.findImageEmbeds` 解析 `![[…]]` 和 `![](…)`，先用 `metadataCache.getFirstLinkpathDest`，再按笔记所在文件夹拼相对路径；网络图片用 `requestUrl` 下载）。`prepareImage` 统一缩放，BMP/AVIF 转 PNG。占位符：剪贴板时放光标处；嵌入时追加在图片那一行后面（`\n\n` + 占位符），结果用 `VP.fitAsBlock` 保持前后空行；替换模式下再删掉同一行上的图片。图在交给 Figure Suite 前先删占位符，替换模式选中图片，让它的 Insert（`replaceSelection`）替换掉。
- 自动判断类型：`VP.detectPrompt(kinds)` 只列出可用的类型（对应插件已启用），模型回答一个词，`VP.parseKind` 取最先出现的类型词，否则当文字。只剩文字一种时不发判断请求。实测 17 张图（文字页、图文混排页、Python 代码、CLRS/中文伪代码、树/图/数组/DFA 及其重画结果）两轮全对，每次 0.4–1.9 秒。
- AI 对话粘贴（`src/clip.js`，需要 DOM）：解析剪贴板 HTML，先把每个公式换成纯字母占位符（`VP.mathToken`，HTML 转 Markdown 时不会被转义），再调 Obsidian 的 `htmlToMarkdown`，最后 `VP.restoreMath` 换回 `$…$` / `$$…$$`（独立公式保留所在行缩进）。公式来源按顺序：KaTeX 的 `annotation`、MathJax 3 的辅助 MathML、MathJax 2 的 `script[type=math/tex]`、`data-math`/`data-tex` 等属性、裸 MathML；没有 TeX 注释的 MathML 用 `VPClip.mathmlToTex` 转换。代码块顶栏（语言名 + 复制按钮）去掉，语言名放到 code 的 class 上。
- 普通粘贴走 `editor-paste`：只有剪贴板 HTML 里确实取出了公式，或打开了“每次粘贴都修复”且修复后文本有变化时才接管，否则交给 Obsidian；光标在代码块里时不接管。
- `VP.fixAiMarkdown` 只改代码之外的部分（`VP.outsideCode` 跳过围栏代码块、遮住行内代码），front matter 不动。`\[…\]` 只有内容像公式（含 `\ ^ _ = + { } < >` 或单个字母）才转换，避免误改转义的方括号；来自 HTML 的文本不转换 `\[`（那是 turndown 转义的方括号）。
- HTML 路径在浏览器里测过：katex.org 页面上用 CDN 加载 KaTeX、MathJax 3、turndown（Obsidian 的 `htmlToMarkdown` 也基于 turndown），对 ChatGPT/DeepSeek 风格 KaTeX、MathJax 2/3、Gemini、知乎、表格、代码块顶栏逐一核对。
- `VP.fixInlineMathSpaces` 在一行内从左到右配对单个 `$`，只修以空格开头的配对，所以 `$5 和 $6` 这类价格不会被误改，相邻两个公式中间的文字也不会被吞。
