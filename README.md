# Vision Paste

**Image OCR for math notes: screenshot in, Markdown and LaTeX out.** Works with the vision model you choose, and also keeps formulas intact when you paste answers from ChatGPT and other AI chats (no API needed for that part).

![A slide on Bayes' theorem is pasted into an Obsidian note and becomes a heading, inline math, a display equation and a table](docs/demo.gif)

[中文说明](README.zh-CN.md)

Paste a screenshot of lecture slides, a textbook page or a formula, and get Markdown with LaTeX math at the cursor: `$…$` inline, `$$…$$` for display equations, tables as Markdown tables.

A screenshot of an algorithm (CLRS-style pseudocode, LaTeX `algorithmic`, or code in Python, C, Java…) can also be pasted as a ` ```pseudo ` block for the [Pseudocode Suite](https://community.obsidian.md/plugins/pseudocode-suite) plugin, and a screenshot of an array, tree, graph, automaton or table can be redrawn as an editable figure in the [Figure Suite](https://community.obsidian.md/plugins/figure-suite) plugin.

**Paste image (detect type)** picks one of these for you, and images already pasted into your notes can be transcribed in place.

It also **pastes answers from AI chats** without losing formulas: select an answer in ChatGPT, DeepSeek, Claude, Gemini, Qwen, Doubao or Zhihu, copy, paste, and the formulas arrive as `$…$` / `$$…$$` LaTeX instead of garbled text. Text copied with a chat's copy button gets its formatting fixed too. This part works offline.

The image is transcribed by a vision model of your choice, through any of the common API formats:

- **OpenAI compatible** (chat completions): OpenAI, OpenRouter, DeepSeek, Qwen (Alibaba Cloud Model Studio), Zhipu GLM, Moonshot Kimi, local servers such as Ollama and LM Studio, and API gateways.
- **Anthropic** (messages): Claude.
- **Google Gemini** (generateContent).

The interface follows Obsidian's language: English, or Chinese when Obsidian runs in Chinese.

## Requirements

| Feature | Needs |
|---|---|
| Paste image as Markdown | a vision model API (see Settings) |
| Paste image as pseudocode | a vision model API, **and the [Pseudocode Suite](https://community.obsidian.md/plugins/pseudocode-suite) plugin** to render the ` ```pseudo ` blocks (without it they show as plain code) |
| Paste image as figure | a vision model API, **and the [Figure Suite](https://community.obsidian.md/plugins/figure-suite) plugin, version 1.2.0 or later** (the command does nothing without it) |
| Detect type, and transcribing images already in a note | a vision model API; choosing pseudocode or figures needs the plugin for each, as above |
| Pasting from AI chats | nothing: it works offline |

Both suites are separate plugins by the same author; install them from **Settings → Community plugins → Browse**. The settings tab shows whether each one is enabled.

## Getting started

1. Open **Settings → Vision Paste**. Pick a **Preset** (or choose the API format and type the base URL yourself), then fill in the **API key** and a **Model** that accepts images.
2. Bind a hotkey to **Vision Paste: Paste clipboard image (detect type)**, or to **…as Markdown**, **…as pseudocode** and **…as figure** if you'd rather choose yourself, in **Settings → Hotkeys** (the plugin sets none).
3. Copy a screenshot to the clipboard (on macOS, <kbd>Cmd</kbd>+<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>4</kbd>), put the cursor in a note and press your hotkey, or right-click and choose **Vision Paste** → **Paste image (detect type)**.

A placeholder (“⏳ Transcribing image…”) marks the spot while the model works; you can keep editing elsewhere. When the answer arrives it replaces the placeholder. If you deleted the placeholder in the meantime, the result goes to the clipboard instead. If Obsidian was closed before the answer arrived, the placeholder stays behind: put the cursor on it and run **Retry leftover placeholder at cursor** (or right-click → **Retry this transcription**), or run **Remove leftover placeholders from all notes**.

For example, a screenshot of a physics slide becomes

```markdown
由高斯定理，穿过闭合曲面的电通量为

$$
\oint_S \vec{E}\cdot d\vec{A}=\frac{Q_{\mathrm{enc}}}{\varepsilon_0}
$$

对于均匀带电球体，当 $r<R$ 时有 $E=\frac{\rho r}{3\varepsilon_0}$，其中 …
```

## Detect type

**Paste clipboard image (detect type)** first asks the model, in one short request (about a second with a fast model), whether the image is mostly text, an algorithm in pseudocode, a figure or a picture, and then does what the matching command would do:

- **text**: slides, book pages, formulas, tables, program code, and pages that mix text with small pictures → Markdown;
- **pseudocode** → a ` ```pseudo ` block, offered only when Pseudocode Suite is enabled;
- **figure**: a diagram that is the whole image, such as a tree, graph, array or automaton → Figure Suite's panel, offered only when Figure Suite 1.2.0 or later is enabled;
- **picture**: a photo, circuit, physics or geometry drawing, map or data chart, which text cannot replace → pasted as an ordinary image into your attachment folder (an image already in a note stays as it is).

The notice says what it decided; if it guessed wrong, run the specific command instead. If redrawing a figure fails, or Figure Suite reports errors in the result, the screenshot is pasted as an image, so it is not lost.

When a slide mixes text with a drawing, the text is transcribed and the drawing's place is marked *[figure]*.

## Images already in a note

Screenshots you pasted into notes earlier can be transcribed in place. Put the cursor on an image embed (`![[Pasted image ….png]]`, `![](img/slide.png)`, or a web image `![](https://…)`) and run **Transcribe image at cursor (detect type)**, or right-click → **Transcribe this image (detect type)**. **…as Markdown**, **…as pseudocode** and **Redraw image at cursor as figure** do one kind only. These commands appear in the command palette only while the cursor is on an image.

By default the image stays and the result goes below it as a paragraph of its own. Set **Images already in a note** to **Replace the image** to swap the image for the result; for figures, Figure Suite's **Insert** then replaces the image (closing its panel leaves the image alone). PNG, JPEG, WebP, GIF, BMP and AVIF are supported.

## Pasting pseudocode

> Requires the [Pseudocode Suite](https://community.obsidian.md/plugins/pseudocode-suite) plugin.

Run **Vision Paste: Paste clipboard image as pseudocode (needs Pseudocode Suite)** (or right-click → **Vision Paste** → **Paste image as pseudocode**). The model writes the algorithm in the LaTeX `algorithmicx` dialect, without line numbers, and the plugin inserts it as a block on lines of its own:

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

Install Pseudocode Suite to see it typeset and to edit it in its visual builder; without it the block shows as plain code. Several algorithms in one screenshot become several blocks. Before inserting, the plugin drops any text around the LaTeX, re-indents it two spaces per level and removes a leading “each” from `\ForAll` (Pseudocode Suite writes “for each” itself).

## Pasting figures

> Requires the [Figure Suite](https://community.obsidian.md/plugins/figure-suite) plugin, version 1.2.0 or later.

Copy a screenshot of a figure (an array with pointers, a red-black tree, a weighted graph, a DFA, a DP table, a linked list, a Venn diagram…) and run **Vision Paste: Paste clipboard image as figure (needs Figure Suite)** or right-click → **Vision Paste** → **Paste image as figure (Figure Suite)**. The model writes the figure in Figure Suite's text format, using Figure Suite's own syntax reference, and Figure Suite's panel opens with it:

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

Compare the preview with your screenshot, fix anything that is off, and press **Insert**: the figure is saved as a PNG or SVG and embedded at the cursor, and you can reopen it later like any Figure Suite figure. Common slips in the model's source are corrected automatically, and if Figure Suite still reports problems, the model is asked again with the messages, up to three times.

Treat the result as a draft. Simple trees, arrays, tables and graphs usually come out right; in figures with many panels, dense graphs and unusual layouts check every part, and keep the picture when the redraw is far off. The first answer takes a few seconds and opens in the panel. With Figure Suite 1.5.0 or later, the drawing is then compared with the image once more, with thinking, while you can already edit or insert the figure: a line below the preview tells when that is done, usually after 10 to 90 seconds and at most 2½ minutes. Corrections go straight into the panel, with an **Undo** button; if you have changed the source meanwhile, they are only offered. When the comparison redraws the figure rather than correcting it, the model is shown both drawings, in either order, and the new one is kept only if it is chosen both times. With an older Figure Suite, only graphs with 7 to 18 edges are compared, for at most 45 seconds before the panel opens; click the notice to skip it. **Compare figures with the image** turns it off. Highlighted edges, cuts and paths drawn as curves, wavy paths and linked-list sets need Figure Suite 1.4.0 or later; with an older version they are drawn as plain edges and lists. **Let the model think first** (off by default) can help there, but takes much longer, and some models think until they run out of time; the figure is then asked for once more without thinking. It is sent as Anthropic `thinking` or Gemini `thinkingConfig`, while OpenAI-compatible APIs decide through the model you pick.

## Pasting from AI chats

Rendered answers hide each formula's LaTeX source in the page (KaTeX keeps it in a MathML annotation, MathJax in MathML, Gemini and Zhihu in attributes). When you copy a selection, that source comes along in the clipboard's HTML. Vision Paste reads it, so with **Keep formulas when pasting from web pages** on (the default) a normal <kbd>Cmd/Ctrl</kbd>+<kbd>V</kbd> gives

```markdown
- 当 $r<R$ 时，$E=\frac{\rho r}{3\varepsilon_0}$
- 当 $r\ge R$ 时：

    $$
    E=\frac{Q}{4\pi\varepsilon_0 r^2}
    $$
```

instead of `当 r<Rr<R 时`. Headings, lists, tables and code blocks are kept; copy buttons and code-block banners (“python Copy”) are dropped. Pages that render formulas without keeping their source (Kimi, ERNIE Bot) cannot be recovered; use their copy button instead.

Text copied with a chat's **copy button** is already Markdown, but often in a form Obsidian does not render. **Paste text from an AI chat** (or right-click → **Vision Paste** → **Paste AI chat text**) pastes it fixed, and **Fix AI chat formatting in selection or note** fixes text that is already in a note. Turn on **Fix AI Markdown on every paste** to have normal pastes fixed as well. The fixes:

- `\(…\)` → `$…$` and `\[…\]` → `$$…$$`, keeping the indent under list items; one-line `$$…$$` split onto lines of its own; `$ x $` → `$x$`.
- Bold that ends in punctuation and runs into text (`**注意：**后文`, shown with its asterisks) → `**注意**：后文`.
- Citation markers (`【4:0†source】`, `[citation:3]`) and invisible characters removed; `•` bullets turned into list items.
- A `---` line right under text (which would turn the text into a heading) gets a blank line before it.

Code blocks, inline code and front matter are never changed, and nothing happens when you paste inside a code block.

## Settings

| Setting | |
|---|---|
| Keep formulas when pasting from web pages | On by default. A normal paste of a rendered answer keeps its formulas as LaTeX. |
| Fix AI Markdown on every paste | Off by default. Also fix copy-button Markdown on a normal paste. |
| Preset | Fills in the API format and base URL for OpenAI, Anthropic, Gemini, OpenRouter, DeepSeek, Qwen, GLM, Kimi, Ollama or LM Studio. |
| API format | OpenAI compatible, Anthropic or Gemini. Requests go to `{base}/chat/completions`, `{base}/messages` or `{base}/models/{model}:generateContent`. |
| Base URL | For example `https://api.openai.com/v1`, `https://api.anthropic.com/v1`, `https://generativelanguage.googleapis.com/v1beta`, `http://localhost:11434/v1`. |
| API key | Sent as `Authorization: Bearer`, `x-api-key` or `x-goog-api-key`, depending on the format. Leave it empty for local servers that need none. |
| Model | The provider's name for a model that **accepts images**. A text-only model either fails or, behind some gateways, gets a lossy description of the image. |
| Backup model | Optional, at the same base URL. It is asked as well when the main model fails or is slow (6 s for detecting the type, 12 s for text, 20 s for figures), and the first answer is used; after that it goes first for five minutes. Slow answers are then paid for twice. |
| Test connection | Sends a small picture of a number to the model and the backup model, and shows whether each one answers and reads it, or the error. |
| Maximum image size | Screenshots whose longer side is larger are scaled down before sending (default 2000 px; 0 turns this off). Files above 1.5 MB are sent as JPEG when that is clearly smaller; images saved in the vault are not changed. |
| Prompt | What the model is asked to do. The default asks for a faithful transcription in the original language, with `$`/`$$` math and Markdown tables. **Restore** brings it back. |
| Pseudocode prompt | The same for **Paste clipboard image as pseudocode**: which `algorithmicx` commands to use and how to write names, calls and constants. |
| Figure prompt | The instruction for **Paste clipboard image as figure**. Figure Suite's syntax reference is appended automatically. |
| Let the model think first | For figures; off by default. |
| Compare figures with the image | On by default: after the figure has opened in the panel, it is compared with the image once more, with thinking, for at most 2½ minutes, and corrected. Needs Figure Suite 1.5.0 or later; with an older one only graphs with 7 to 18 edges are compared, before the panel opens. |
| Images already in a note | For **Transcribe image at cursor**: keep the image and put the result below it (default), or replace the image. |
| Check the result before inserting | Off by default. For text and pseudocode: show the image and the result side by side first, where you can correct the source, insert it, discard it, or (for a pasted screenshot) keep the image instead. |

The answer is cleaned up before it is inserted: `\( \)` and `\[ \]` become `$` and `$$`, `$ x $` becomes `$x$` (Obsidian does not render the padded form), a code fence around the whole answer and `<think>` blocks are removed, `|` inside table formulas is written so that it does not split the cell, and page layout tags are dropped.

For everything but figures with thinking on, the model is asked to answer without reasoning first (`thinking: disabled`, or a zero budget for Gemini); servers that reject the switch are asked again without it, and Claude models that always think are asked for low effort instead. Busy or failing servers and empty answers are retried once, and a request that gets no answer is given up after 90 seconds (180 for figures, 240 with thinking).

## Privacy and network use

Pasting and fixing text from AI chats happens entirely on your computer. The plugin makes a network request **only when you run an image command**, and only to the base URL you configured. The request contains the clipboard image (scaled down as set above) and the prompt; nothing else from your vault is sent. What happens to the image afterwards is up to that provider; use a local server (Ollama, LM Studio) if it must not leave your computer.

The API key is stored in plain text in `.obsidian/plugins/vision-paste/data.json` inside your vault. Keep that in mind if you sync or publish your vault.

## Installation

From Obsidian: **Settings → Community plugins → Browse**, search for “Vision Paste”.

Manually: download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/Xiao-La/vision-paste/releases/latest) into `.obsidian/plugins/vision-paste/` in your vault, then enable the plugin.

Vision Paste is desktop only.

## License

[MIT](LICENSE)
