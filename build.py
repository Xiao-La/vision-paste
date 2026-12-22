#!/usr/bin/env python3
"""Build the single-file Obsidian plugin from src/.

src/ holds plain scripts that share one module scope, concatenated in ORDER:
  core.js — presets, request building, response parsing, Markdown cleanup (no Obsidian dependency)
  clip.js — clipboard HTML: formulas from KaTeX / MathJax / MathML, copy-button clutter (DOM only)
  main.js — plugin entry (command, editor menu, clipboard, settings tab)

Run from this directory:  python3 build.py
"""

import os
import shutil
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "src")

HEADER = """/*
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

"""

ORDER = ["i18n.js", "zh.js", "core.js", "clip.js", "review.js", "main.js"]


def main():
    parts = [HEADER]
    for name in ORDER:
        with open(os.path.join(SRC, name), encoding="utf-8") as handle:
            parts.append(handle.read().rstrip() + "\n\n")
    with open(os.path.join(HERE, "main.js"), "w", encoding="utf-8") as handle:
        handle.write("".join(parts))

    shutil.copyfile(os.path.join(SRC, "styles.css"), os.path.join(HERE, "styles.css"))

    # Catch syntax errors before Obsidian does.
    node = shutil.which("node")
    if node:
        subprocess.run([node, "--check", os.path.join(HERE, "main.js")], check=True)

    print("built main.js and styles.css")


if __name__ == "__main__":
    main()
