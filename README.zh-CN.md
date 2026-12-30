# Vision Paste

**给公式笔记用的图片识别：贴进截图，得到 Markdown 和 LaTeX。** 视觉模型由你选择；从 ChatGPT 等 AI 对话粘贴回答时，公式也能完整保留（这部分不需要 API）。

![把一页贝叶斯定理的幻灯片粘贴进 Obsidian 笔记，变成标题、行内公式、独立公式和表格](docs/demo.gif)

[English](README.md)

把课件、课本或公式的截图粘贴成 Markdown：行内公式 `$…$`，独立公式 `$$…$$`，表格转成 Markdown 表格，直接插入到光标处。

算法截图（CLRS 风格伪代码、LaTeX `algorithmic`，或 Python、C、Java 等代码）还可以粘贴成 [Pseudocode Suite](https://community.obsidian.md/plugins/pseudocode-suite) 插件的 ` ```pseudo ` 代码块；数组、树、图、自动机、表格的截图可以重画成 [Figure Suite](https://community.obsidian.md/plugins/figure-suite) 插件里可编辑的图。

**Paste image (detect type)** 会自动判断用哪一种；以前贴进笔记的截图也可以原地转写。

它还能**无损粘贴 AI 对话里的回答**：在 ChatGPT、DeepSeek、Claude、Gemini、通义千问、豆包、知乎里选中回答，复制、粘贴，公式就以 `$…$` / `$$…$$` 的 LaTeX 进来，不再是乱码。用复制按钮复制的文本，排版问题也能修好。这部分完全离线。

识别由你选择的视觉模型完成，支持常见的三种 API 格式：

- **OpenAI 兼容**（chat completions）：OpenAI、OpenRouter、DeepSeek、通义千问（阿里云百炼）、智谱 GLM、Kimi，以及 Ollama、LM Studio 等本地服务和各类 API 网关。
- **Anthropic**（messages）：Claude。
- **Google Gemini**（generateContent）。

界面语言跟随 Obsidian：中文界面下，命令、菜单和设置都显示中文。本文用英文名称指代它们。

## 依赖

| 功能 | 需要 |
|---|---|
| 图片粘贴为 Markdown | 视觉模型 API（见设置） |
| 图片粘贴为伪代码 | 视觉模型 API，**以及 [Pseudocode Suite](https://community.obsidian.md/plugins/pseudocode-suite) 插件**来渲染 ` ```pseudo ` 代码块（没装时显示为普通代码） |
| 图片粘贴为图 | 视觉模型 API，**以及 [Figure Suite](https://community.obsidian.md/plugins/figure-suite) 插件 1.2.0 或更高版本**（没装时这个命令不工作） |
| 自动判断类型、转写笔记里已有的图片 | 视觉模型 API；要判断成伪代码或图，同样需要上面对应的插件 |
| 从 AI 对话粘贴 | 不需要任何东西，完全离线 |

这两个套件是同一作者的独立插件，在 **设置 → 第三方插件 → 浏览** 里安装。设置页会显示它们是否已启用。

## 开始使用

1. 打开 **设置 → Vision Paste**，选一个**预设**（或者自己选 API 格式、填 Base URL），再填 **API key** 和一个支持图片输入的**模型**。
2. 在 **设置 → 快捷键** 里给 **Vision Paste: Paste clipboard image (detect type)** 绑快捷键；想自己选类型的话，给 **…as Markdown**、**…as pseudocode**、**…as figure** 分别绑（插件不自带快捷键）。
3. 截图到剪贴板（macOS：<kbd>Cmd</kbd>+<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>4</kbd>），在笔记里按快捷键，或者右键选 **Vision Paste** → **Paste image (detect type)**。

识别期间光标处会有一个占位符“⏳ Transcribing image…”，你可以继续编辑别处；结果返回后替换占位符。如果期间你删掉了占位符，结果会放到剪贴板里。如果没等到结果 Obsidian 就关了，占位符会留在笔记里：把光标放在上面，执行 **Retry leftover placeholder at cursor**（或右键 → **Retry this transcription**）重新识别；或者执行 **Remove leftover placeholders from all notes** 全部清掉。

## 自动判断类型

**Paste clipboard image (detect type)** 先用一个很短的请求（快模型约 1 秒）问模型：这张图主要是文字、伪代码算法、可以重画的图，还是图片，然后按对应的命令处理：

- **文字**：课件、课本页、公式、表格、程序代码，以及文字里夹着小图的页面 → Markdown；
- **伪代码** → ` ```pseudo ` 代码块，只在启用了 Pseudocode Suite 时才会选；
- **图**：整张截图就是一张图，比如树、图、数组、自动机 → Figure Suite 面板，只在启用了 Figure Suite 1.2.0 或更高版本时才会选；
- **图片**：照片、电路图、物理或几何插图、地图、数据图表等文字替代不了的内容 → 像普通粘贴一样存进附件文件夹并嵌入（笔记里已有的图片则保持不动）。

提示里会说判断成了什么；判断错了就改用指定类型的命令。重画失败时会把截图按图片粘贴，不会丢。

文字和插图混排的课件只转写文字，插图的位置用 *[figure]* 标出。

## 转写笔记里已有的图片

以前贴进笔记的截图可以原地转写。把光标放在图片上（`![[Pasted image ….png]]`、`![](img/slide.png)`，或网络图片 `![](https://…)`），执行 **Transcribe image at cursor (detect type)**，或右键 → **Transcribe this image (detect type)**。**…as Markdown**、**…as pseudocode**、**Redraw image at cursor as figure** 只做一种。这些命令只在光标位于图片上时出现在命令面板里。

默认保留图片，结果作为单独一段放在图片下面。把 **Images already in a note** 设成 **Replace the image** 就会用结果替换图片；对于图，是在 Figure Suite 里点 **Insert** 时替换（关掉面板则图片不动）。支持 PNG、JPEG、WebP、GIF、BMP、AVIF。

## 粘贴为伪代码

> 依赖 [Pseudocode Suite](https://community.obsidian.md/plugins/pseudocode-suite) 插件。

执行 **Vision Paste: Paste clipboard image as pseudocode**（或右键 → **Vision Paste** → **Paste image as pseudocode**）。模型按 LaTeX `algorithmicx` 写法输出算法（去掉行号），插件把它作为独立的代码块插入：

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

## 粘贴为图

> 依赖 [Figure Suite](https://community.obsidian.md/plugins/figure-suite) 插件 1.2.0 或更高版本。

复制一张图的截图（带指针的数组、红黑树、带权图、DFA、DP 表、链表、韦恩图……），执行 **Vision Paste: Paste clipboard image as figure (needs Figure Suite)**，或右键 → **Vision Paste** → **Paste image as figure (Figure Suite)**。模型参照 Figure Suite 自带的语法手册，把图写成 Figure Suite 的文本格式，然后打开 Figure Suite 的编辑面板：

```
tree
  26 black
    17 red
      14 black
      21 black
    41 black
      30 red
      _
```

对照截图看预览，有不对的地方改一下，点 **Insert**：图存成 PNG 或 SVG 并插入光标处，以后可以像其他 Figure Suite 图一样重新编辑。模型常犯的写法错误会自动改正；如果 Figure Suite 仍然报告问题，会带着这些信息让模型再改，最多三次。

把结果当草稿看：简单的树、数组、表格和图通常是对的；分图多、边很密或版式特殊的图要逐处核对，差得太远就保留原图。第一次的结果几秒内就在面板里打开；装着 Figure Suite 1.5.0 或更高版本时，接着会在后台把画出来的图和原图带思考地对比一遍，期间可以照常编辑或插入，预览下方有一行字提示进度，一般 10–90 秒，最多 2 分半。有更正就直接更新到面板里，可以点 **Undo** 撤回；如果这期间你已经改过内容，就只提示，不会覆盖。如果对比不是小修而是把图整个重画了，会把两版图按两种顺序各给模型看一次，两次都选新版才采用。Figure Suite 更旧时，只核对 7–18 条边的图，在打开面板前最多等 45 秒，点一下通知可跳过。**Compare figures with the image** 可以关掉对比。**Let the model think first**（默认关）让模型先推理再作答，对这类图可能有帮助，但慢得多，有些模型会一直想到超时；这时会不思考再问一次。它以 Anthropic 的 `thinking` 或 Gemini 的 `thinkingConfig` 发送，OpenAI 兼容接口则由你选的模型决定。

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

用**复制按钮**复制的内容本身就是 Markdown，但常有 Obsidian 渲染不了的写法。**Paste text from an AI chat**（或右键 → **Vision Paste** → **Paste AI chat text**）粘贴时顺便修好；**Fix AI chat formatting in selection or note** 修已经在笔记里的文字；打开 **Fix AI Markdown on every paste** 则普通粘贴也会修。修的内容：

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
| Backup model | 可选，和主模型用同一个 Base URL。主模型出错，或迟迟不答（判断类型 6 秒、文字 12 秒、图 20 秒）时，同时问这个模型，谁先答用谁，之后 5 分钟内先问它；这种情况会多花一次调用。 |
| Test connection | 把一张写着数字的小图发给主模型和备用模型，显示它们能不能回答、能不能看图，或者具体的错误。 |
| Maximum image size | 截图长边超过这个像素数就先等比缩小再发送（默认 2000，0 表示不缩放）。超过 1.5 MB 的文件，转成 JPEG 明显更小时就用 JPEG 发送；存进库里的图片不变。 |
| Prompt | 发给模型的要求。默认要求按原文语言忠实转写，公式用 `$`/`$$`，表格用 Markdown。可以一键恢复默认。 |
| Pseudocode prompt | “粘贴为伪代码”用的要求：可用哪些 `algorithmicx` 命令，过程名、调用、常量怎么写。 |
| Figure prompt | “粘贴为图”的要求。Figure Suite 的语法手册会自动附在后面。 |
| Let the model think first | 用于图，默认关。 |
| Images already in a note | 用于“转写光标处图片”：保留图片、结果放在下面（默认），或替换图片。 |
| Check the result before inserting | 默认关。用于文字和伪代码：先并排显示原图和结果，可以修改源码后插入、放弃，或（粘贴截图时）改为粘贴图片。适合公式多的截图。 |

插入前会整理模型输出：`\( \)`、`\[ \]` 换成 `$`、`$$`；`$ x $` 改成 `$x$`（Obsidian 不渲染带空格的写法）；去掉包住整个回答的代码块和 `<think>` 推理内容；表格公式里的 `|` 换成不会拆开单元格的写法；去掉排版用的 HTML 标签。

除了开着思考的图，请求都会要求模型不先推理直接作答（`thinking: disabled`，Gemini 为思考预算 0）；服务器不认这个参数时自动去掉再问；关不掉思考的 Claude 模型改用低 effort。服务器繁忙、出错或回答为空时重试一次；90 秒（图 180 秒，开思考 240 秒）没有回答就放弃。

## 隐私与网络

从 AI 对话粘贴、修复排版都在本机完成。插件**只在你执行图片命令时**发起网络请求，而且只发到你配置的 Base URL。请求里只有剪贴板图片（按上面的设置缩放）和提示词，不会发送库里的其他内容。图片之后如何处理取决于服务商；如果图片不能离开本机，请用本地服务（Ollama、LM Studio）。

API key 以明文保存在库里的 `.obsidian/plugins/vision-paste/data.json`。同步或公开库时请注意。

## 安装

在 Obsidian 里：**设置 → 第三方插件 → 浏览**，搜索“Vision Paste”。

手动安装：从 [最新 Release](https://github.com/Xiao-La/vision-paste/releases/latest) 下载 `main.js`、`manifest.json`、`styles.css`，放到库里的 `.obsidian/plugins/vision-paste/`，然后启用插件。

仅支持桌面端。

## 许可

[MIT](LICENSE)
