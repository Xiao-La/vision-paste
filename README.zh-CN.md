# Vision Paste

把课件、课本或公式的截图粘贴成 Markdown：行内公式 `$…$`，独立公式 `$$…$$`，表格转成 Markdown 表格，直接插入到光标处。

算法截图（CLRS 风格伪代码、LaTeX `algorithmic`，或 Python、C、Java 等代码）还可以粘贴成 [Pseudocode Suite](https://community.obsidian.md/plugins/pseudocode-suite) 插件格式的 ` ```pseudo ` 代码块，由它排版成教材里的样子。

识别由你选择的视觉模型完成，支持常见的三种 API 格式：

- **OpenAI 兼容**（chat completions）：OpenAI、OpenRouter、DeepSeek、通义千问（阿里云百炼）、智谱 GLM、Kimi，以及 Ollama、LM Studio 等本地服务和各类 API 网关。
- **Anthropic**（messages）：Claude。
- **Google Gemini**（generateContent）。

[English](README.md)

## 开始使用

1. 打开 **设置 → Vision Paste**，选一个**预设**（或者自己选 API 格式、填 Base URL），再填 **API key** 和一个支持图片输入的**模型**。
2. 在 **设置 → 快捷键** 里给 **Vision Paste: Paste clipboard image as Markdown**（需要的话再给 **…as pseudocode**）绑快捷键（插件不自带快捷键）。
3. 截图到剪贴板（macOS：<kbd>Cmd</kbd>+<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>4</kbd>），在笔记里按快捷键，或者右键选 **Paste image as Markdown**。

识别期间光标处会有一个占位符“⏳ Transcribing image…”，你可以继续编辑别处；结果返回后替换占位符。如果期间你删掉了占位符，结果会放到剪贴板里。

## 粘贴为伪代码

执行 **Vision Paste: Paste clipboard image as pseudocode**（或右键 → **Paste image as pseudocode**）。模型按 LaTeX `algorithmicx` 写法输出算法（去掉行号），插件把它作为独立的代码块插入：

````markdown
```pseudo
\begin{algorithm}
\caption{二分查找}
\begin{algorithmic}
  \Function{Binary-Search}{$A, n, x$}
    \While{$lo \le hi$}
      \State $mid \gets \lfloor (lo + hi)/2 \rfloor$ \Comment{取中点}
      …
    \EndWhile
    \State \Return $-1$
  \EndFunction
\end{algorithmic}
\end{algorithm}
```
````

装了 Pseudocode Suite 才会排版显示，也能用它的可视化编辑器继续改；没装时显示为普通代码。一张图里有几个算法就生成几个代码块。插入前插件会去掉 LaTeX 前后的多余文字，按每层两个空格重新缩进，并去掉 `\ForAll` 里开头多余的 “each”（Pseudocode Suite 会自己写 “for each”）。

## 设置

| 设置 | 说明 |
|---|---|
| Preset | 一键填入 OpenAI、Anthropic、Gemini、OpenRouter、DeepSeek、通义千问、GLM、Kimi、Ollama、LM Studio 的 API 格式和地址。 |
| API format | OpenAI 兼容、Anthropic 或 Gemini。请求分别发到 `{base}/chat/completions`、`{base}/messages`、`{base}/models/{model}:generateContent`。 |
| Base URL | 例如 `https://api.openai.com/v1`、`https://api.anthropic.com/v1`、`https://generativelanguage.googleapis.com/v1beta`、`http://localhost:11434/v1`。 |
| API key | 按格式放在 `Authorization: Bearer`、`x-api-key` 或 `x-goog-api-key` 里。本地服务不需要可以留空。 |
| Model | 服务商给的模型名，必须**支持图片输入**。纯文本模型要么报错，要么（经过某些网关时）只拿到图片的文字描述，结果会丢失公式结构。 |
| Maximum image size | 截图长边超过这个像素数就先等比缩小再发送（默认 2000，0 表示不缩放）。 |
| Prompt | 发给模型的要求。默认要求按原文语言忠实转写，公式用 `$`/`$$`，表格用 Markdown。可以一键恢复默认。 |
| Pseudocode prompt | “粘贴为伪代码”用的要求：可用哪些 `algorithmicx` 命令，过程名、调用、常量怎么写。 |

插入前会整理模型输出：`\( \)`、`\[ \]` 换成 `$`、`$$`；`$ x $` 改成 `$x$`（Obsidian 不渲染带空格的写法）；去掉包住整个回答的代码块和 `<think>` 推理内容。

## 隐私与网络

插件**只在你执行命令时**发起网络请求，而且只发到你配置的 Base URL。请求里只有剪贴板图片（按上面的设置缩放）和提示词，不会发送库里的其他内容。图片之后如何处理取决于服务商；如果图片不能离开本机，请用本地服务（Ollama、LM Studio）。

API key 以明文保存在库里的 `.obsidian/plugins/vision-paste/data.json`。同步或公开库时请注意。

## 安装

在 Obsidian 里：**设置 → 第三方插件 → 浏览**，搜索“Vision Paste”。

手动安装：从 [最新 Release](https://github.com/Xiao-La/vision-paste/releases/latest) 下载 `main.js`、`manifest.json`、`styles.css`，放到库里的 `.obsidian/plugins/vision-paste/`，然后启用插件。

仅支持桌面端。

## 许可

[MIT](LICENSE)
