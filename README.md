# Vision Paste

Paste a screenshot of lecture slides, a textbook page or a formula, and get Markdown with LaTeX math at the cursor: `$…$` inline, `$$…$$` for display equations, tables as Markdown tables.

A screenshot of an algorithm (CLRS-style pseudocode, LaTeX `algorithmic`, or code in Python, C, Java…) can also be pasted as a ` ```pseudo ` block in the format of the [Pseudocode Suite](https://community.obsidian.md/plugins/pseudocode-suite) plugin, which renders it like a textbook.

The image is transcribed by a vision model of your choice, through any of the common API formats:

- **OpenAI compatible** (chat completions): OpenAI, OpenRouter, DeepSeek, Qwen (Alibaba Cloud Model Studio), Zhipu GLM, Moonshot Kimi, local servers such as Ollama and LM Studio, and API gateways.
- **Anthropic** (messages): Claude.
- **Google Gemini** (generateContent).

[中文说明](README.zh-CN.md)

## Getting started

1. Open **Settings → Vision Paste**. Pick a **Preset** (or choose the API format and type the base URL yourself), then fill in the **API key** and a **Model** that accepts images.
2. Bind a hotkey to **Vision Paste: Paste clipboard image as Markdown** (and one to **…as pseudocode** if you want it) in **Settings → Hotkeys** (the plugin sets none).
3. Copy a screenshot to the clipboard (on macOS, <kbd>Cmd</kbd>+<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>4</kbd>), put the cursor in a note and press your hotkey, or right-click and choose **Paste image as Markdown**.

A placeholder (“⏳ Transcribing image…”) marks the spot while the model works; you can keep editing elsewhere. When the answer arrives it replaces the placeholder. If you deleted the placeholder in the meantime, the result goes to the clipboard instead.

For example, a screenshot of a physics slide becomes

```markdown
由高斯定理，穿过闭合曲面的电通量为

$$
\oint_S \vec{E}\cdot d\vec{A}=\frac{Q_{\mathrm{enc}}}{\varepsilon_0}
$$

对于均匀带电球体，当 $r<R$ 时有 $E=\frac{\rho r}{3\varepsilon_0}$，其中 …
```

## Pasting pseudocode

Run **Vision Paste: Paste clipboard image as pseudocode** (or right-click → **Paste image as pseudocode**). The model writes the algorithm in the LaTeX `algorithmicx` dialect, without line numbers, and the plugin inserts it as a block on lines of its own:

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

## Settings

| Setting | |
|---|---|
| Preset | Fills in the API format and base URL for OpenAI, Anthropic, Gemini, OpenRouter, DeepSeek, Qwen, GLM, Kimi, Ollama or LM Studio. |
| API format | OpenAI compatible, Anthropic or Gemini. Requests go to `{base}/chat/completions`, `{base}/messages` or `{base}/models/{model}:generateContent`. |
| Base URL | For example `https://api.openai.com/v1`, `https://api.anthropic.com/v1`, `https://generativelanguage.googleapis.com/v1beta`, `http://localhost:11434/v1`. |
| API key | Sent as `Authorization: Bearer`, `x-api-key` or `x-goog-api-key`, depending on the format. Leave it empty for local servers that need none. |
| Model | The provider's name for a model that **accepts images**. A text-only model either fails or, behind some gateways, gets a lossy description of the image. |
| Maximum image size | Screenshots whose longer side is larger are scaled down before sending (default 2000 px; 0 turns this off). |
| Prompt | What the model is asked to do. The default asks for a faithful transcription in the original language, with `$`/`$$` math and Markdown tables. **Restore** brings it back. |
| Pseudocode prompt | The same for **Paste clipboard image as pseudocode**: which `algorithmicx` commands to use and how to write names, calls and constants. |

The answer is cleaned up before it is inserted: `\( \)` and `\[ \]` become `$` and `$$`, `$ x $` becomes `$x$` (Obsidian does not render the padded form), a code fence around the whole answer and `<think>` blocks are removed.

## Privacy and network use

The plugin makes a network request **only when you run the command**, and only to the base URL you configured. The request contains the clipboard image (scaled down as set above) and the prompt; nothing else from your vault is sent. What happens to the image afterwards is up to that provider; use a local server (Ollama, LM Studio) if it must not leave your computer.

The API key is stored in plain text in `.obsidian/plugins/vision-paste/data.json` inside your vault. Keep that in mind if you sync or publish your vault.

## Installation

From Obsidian: **Settings → Community plugins → Browse**, search for “Vision Paste”.

Manually: download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/Xiao-La/vision-paste/releases/latest) into `.obsidian/plugins/vision-paste/` in your vault, then enable the plugin.

Vision Paste is desktop only.

## License

[MIT](LICENSE)
