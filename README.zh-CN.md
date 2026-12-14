# Vision Paste

把课件、课本或公式的截图粘贴成 Markdown：行内公式 `$…$`，独立公式 `$$…$$`，表格转成 Markdown 表格，直接插入到光标处。

算法截图（CLRS 风格伪代码、LaTeX `algorithmic`，或 Python、C、Java 等代码）还可以粘贴成 [Pseudocode Suite](https://community.obsidian.md/plugins/pseudocode-suite) 插件格式的 ` ```pseudo ` 代码块，由它排版成教材里的样子。

它还能**无损粘贴 AI 对话里的回答**：在 ChatGPT、DeepSeek、Claude、Gemini、通义千问、豆包、知乎里选中回答，复制、粘贴，公式就以 `$…$` / `$$…$$` 的 LaTeX 进来，不再是乱码。用复制按钮复制的文本，排版问题也能修好。这部分完全离线。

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

## 从 AI 对话粘贴

网页上渲染好的公式会把 LaTeX 源码藏在页面里（KaTeX 放在 MathML 注释里，MathJax 放在 MathML 里，Gemini 和知乎放在属性里），复制选区时这些源码会跟着进入剪贴板的 HTML。Vision Paste 读取它们，所以开着 **Keep formulas when pasting from web pages**（默认开）时，普通的 <kbd>Cmd/Ctrl</kbd>+<kbd>V</kbd> 得到的是

```markdown
- 当 $r<R$ 时，$E=\frac{\rho r}{3\varepsilon_0}$
- 当 $r\ge R$ 时：

    $$
    E=\frac{Q}{4\pi\varepsilon_0 r^2}
    $$
```

而不是 `当 r<Rr<R 时`。标题、列表、表格和代码块都会保留，复制按钮和代码块顶栏（“python 复制”）会去掉。只渲染不保留源码的页面（Kimi、文心一言）没法还原，请改用它们的复制按钮。

用**复制按钮**复制的内容本身就是 Markdown，但常有 Obsidian 渲染不了的写法。**Paste text from an AI chat**（或右键 → **Paste AI chat text**）粘贴时顺便修好；**Fix AI chat formatting in selection or note** 修已经在笔记里的文字；打开 **Fix AI Markdown on every paste** 则普通粘贴也会修。修的内容：

- `\(…\)` → `$…$`，`\[…\]` → `$$…$$`，列表项下的缩进保留；单行的 `$$…$$` 拆成独立几行；`$ x $` → `$x$`。
- 以标点结尾、后面紧跟文字的粗体（`**注意：**后文`，会显示星号）→ `**注意**：后文`。
- 去掉引用标记（`【4:0†source】`、`[citation:3]`）和不可见字符；`•` 开头的行变成列表项。
- 紧跟在文字下一行的 `---`（会把那行变成标题）前面补一个空行。

代码块、行内代码和 front matter 不会被改动；在代码块里粘贴时什么也不做。

## 设置

| 设置 | 说明 |
|---|---|
| Keep formulas when pasting from web pages | 默认开。普通粘贴渲染好的回答时，公式保留为 LaTeX。 |
| Fix AI Markdown on every paste | 默认关。普通粘贴时也修复复制按钮得到的 Markdown。 |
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

从 AI 对话粘贴、修复排版都在本机完成。插件**只在你执行图片命令时**发起网络请求，而且只发到你配置的 Base URL。请求里只有剪贴板图片（按上面的设置缩放）和提示词，不会发送库里的其他内容。图片之后如何处理取决于服务商；如果图片不能离开本机，请用本地服务（Ollama、LM Studio）。

API key 以明文保存在库里的 `.obsidian/plugins/vision-paste/data.json`。同步或公开库时请注意。

## 安装

在 Obsidian 里：**设置 → 第三方插件 → 浏览**，搜索“Vision Paste”。

手动安装：从 [最新 Release](https://github.com/Xiao-La/vision-paste/releases/latest) 下载 `main.js`、`manifest.json`、`styles.css`，放到库里的 `.obsidian/plugins/vision-paste/`，然后启用插件。

仅支持桌面端。

## 许可

[MIT](LICENSE)
