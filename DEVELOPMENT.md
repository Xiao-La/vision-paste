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
│   ├── core.js        ← 预设、三种 API 的请求构造与响应解析、Markdown 整理（不依赖 Obsidian）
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
- `VP.fixInlineMathSpaces` 在一行内从左到右配对单个 `$`，只修以空格开头的配对，所以 `$5 和 $6` 这类价格不会被误改，相邻两个公式中间的文字也不会被吞。
