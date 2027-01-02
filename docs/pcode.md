# PCode

An environment to write and run programs, at `/code/`. It runs in the browser: there is no compiler on a server, no paid service, no account. Projects stay in this browser and nothing is sent.

## What runs, and what is only edited

| Language | Runs with | Weight, once |
| --- | --- | --- |
| Python | Pyodide 314.0.8 (CPython compiled to WebAssembly) and its standard library | 12.9 MB |
| Lua | wasmoon 1.16.0 (PUC-Rio Lua 5.4 compiled to WebAssembly) | 0.41 MB |
| JavaScript | the browser's own engine, in a closed frame | 15 KB |
| TypeScript | TypeScript 6.0.3, then as JavaScript | 4.5 MB |
| SQL | sql.js 1.17.0 (SQLite compiled to WebAssembly), a database of the project | 0.73 MB |
| HTML, CSS, JavaScript | a preview in a closed frame | 15 KB |
| Rust, Go, C, C++, Julia | nothing: writing and colours only. There is no button to run them | – |

A language is in the first group when `tests/e2e/code.mjs` runs it in Chromium, Firefox and WebKit. `src/lib/code/languages.ts` is where that is said. A runtime comes at its first run, is checked against the SHA-256 in `src/lib/code/runtimes.json`, and stays for use without a connection.

**Not included.** NumPy and Matplotlib: for this Pyodide they are published inside a 337 MB archive, and alone they weigh tens of megabytes. The small `grafico` module (lines, bars, points) is ours. There is no pip, npm or LuaRocks, no terminal of a system, no debugger, no Git. A program does not wait for typing: it reads what is in the Entrada tab.

## Isolation

Everything that runs is taken as hostile. No single barrier is trusted; a worker and WebAssembly are not counted as one.

1. **Another origin.** Programs run in a worker made from a blob, inside an `iframe sandbox="allow-scripts"` without `allow-same-origin`. Its origin is opaque: storage, cookies and the notes of this site are not there to be read.
2. **A closed policy of its own.** The frame's Content-Security-Policy starts from `default-src 'none'`, with no address to connect to. The policy of the site is not opened for it: the page itself says `connect-src 'self'`.
3. **Trusted loading apart from untrusted running.** The page brings the runtime, checks its hash and hands the bytes over. The frame can ask for nothing.
4. **A narrow door.** Messages are read by a closed schema (`src/lib/code/protocol.ts`), only from that window, with a limit of size. Text is shown as text.
5. **Limits.** Time (10 s, which the student can change), output, size of files, and what a program draws: tables, charts and the faults of a page are weighed (`weight` in `protocol.ts`), the numbers of a chart have a size they cannot pass, and its axis is counted, never added up to an end that may not come (`axis.ts`). What passes them is ended with its worker, and the next run starts another one.
6. **Files.** Names are checked and ZIPs are read without trusting their sizes or paths: `..`, absolute paths, reserved names, bombs and passwords are refused.

`cage` in `tests/e2e/code.mjs` writes programs that try to get out: network by eight ways, storage, the page above, other windows, imports of data and other addresses.

7. **Nothing stays running.** Python's worker is kept between runs because it is slow to start; it is asked every 3 s whether it is there and thrown away when it does not answer. `asyncio` runs on a loop of its own (`src/sandbox/run.py`) that ends with the program.
8. **A page is read as it is written.** The preview takes out what would open a connection also when `document.write` brings it in pieces, and its filters do not use what the page can change.

**What remains.** The preview of a page shares the thread of its frame: loops are cut after 2 s, but one heavy operation that is not a loop can hold the tab until it ends. Isolation is as good as the sandbox of the browser. The tests of an exercise run on the student's machine: they help to study and prove nothing to anyone.

## Decisions

- **CodeMirror 6, not Monaco.** It works with touch, the keyboard of a phone and screen readers, which Monaco does not support on phones; it is loaded by parts (a language weighs only when it is opened); and it needs no worker of its own, so the policy of the page stays closed. What is lost: the type-aware completion of VS Code. Completion here is of words, keywords and snippets.
- **Two service workers.** `/code/` and `/notes/` each keep only their own files (`scripts/offline.mjs`, one template). A runtime is kept when it is used.
- **The start screen is a page; the workspace is a script.** The address decides: no hash, the start; `#<project>`, `#linguagem=lua`, `#exemplo=…`, `#exercicio=…`, `#trilha=…`, the workspace. Its editor and its sheets come only then. `/notes/code/`, the address before, leads here.
- **Three rooms** by the width of the workspace: wide (from 880 px), tight (from 600: panels lie over the editor), phone (one part at a time, with a bar below).
- **Industrial terminal.** The interface is black, white and grey; green, amber, red and cyan only say something: what a word of the code is, what the console said, what went wrong, what is happening. Tokens are `--pcode-*` in `src/styles/pcode-colours.css`, and only `[data-pcode]` has them: no other page changes with them. In the code: reserved words green, functions and types cyan, numbers amber, texts a softer amber, names in the colour of the text, comments grey, what the grammar does not take red. Every language wears the same ones (`HighlightStyle` in `editor.ts`). `tests/code/colours.test.ts` measures them all and refuses a violet.
- **Two editors, and no more.** `src/lib/code/layout.ts` is the arrangement (what is open where, side by side or stacked, the share of each) as pure functions; `parts.ts` draws it. It is kept for each project on this device (`paulex-code-places`). One file open in both is one document, with one history of undoing. Where there is no room for two there is one, with the tabs of both.
- **The mode of focus** (`focus` in `main.ts`, Alt Shift F) leaves the code, Executar and the results. It is of the page, and not the full screen of the browser; what was open comes back, and is what the next visit finds. Escape leaves it, after it closed what is over the code. A phone has none: it already shows one thing at a time.
- **Orbit** is a drawing that answers events, and not an assistant: it says, suggests and reads nothing. `src/lib/code/orbit.ts` has the six approved faces and the one table of what changes them; `state()` in `main.ts` tells it in the same line that chooses the words, so the two never disagree. Joy is only the end of something that was running and went well; a failure is said whenever it comes. There is one in the workspace, in the notice or in the bar of the results, and one on the start screen. No movement of it repeats for ever. `src/assets/brand/orbit/` is made by `scripts/orbit.mjs`. It can be hidden in Configurações.
- **A number only when something was measured.** While a runtime comes, the share is of the bytes that arrived; before the first and while it starts there is none.
- **Icons.** `src/lib/code/icons.ts`: one grid of 24, strokes of 1.45, the colour of the text around. Most are the set of PCode given by the owner; the few it lacks are drawn on its grid. The workspace wears them over the ones of Notes+ (`wear` in `src/scripts/notes/dom.ts`), and the other pages do not. The letters of a language name a file; they do not say that it runs.
- **Marks beside the lines** compare with the last run, or with the last version kept: what is new, what changed, where something was taken out (`marksOf` in `history.ts`).
- **Explanations are rules, not guesses.** `src/lib/code/explain.ts` knows the sentences the runtimes write. The sentence stays as it is; under it comes what it usually means. What no rule knows has no explanation, and no answer to an exercise is ever given.
- **Charts.** `grafico.linha(x, y, título, eixo x, eixo y)`; `y` may be several named series (at most 6, and 5000 points for all). Each has its dash as well as its colour. Under it is said that the program calculated it; what the Laboratory shows is said to be a didactic illustration.
- **One address at a time.** Two addresses asked for in a row are followed in order, and the last one stays (`next` in `start.ts`).

## Where things are

| Path | What |
| --- | --- |
| `src/lib/code/` | the pure half: project, addresses, ZIP, checks, history, algorithms. `tests/code/` |
| `src/scripts/code/` | the start screen (`start.ts`) and the workspace (`main.ts`) |
| `src/lib/code/orbit.ts`, `src/styles/orbit.css` | Orbit: faces and events, movements |
| `src/sandbox/` | what runs inside the frames. After a change: `node scripts/runtimes.mjs --write` |
| `src/content/code/` | examples, exercises, the trail of Lua. Texts in `src/locales/*/tasks.json` |

Projects are in IndexedDB `paulex-code`; preferences in `paulex-code-prefs`; the last words of a page that closes in `paulex-code-journal:<id>`, one for each project, erased only after what it holds is in the database. **Taking them all.** "Seus projetos" gives one ZIP with `pcode-projetos.json`; brought back, it becomes the same projects, each on its own. Versions and solved exercises are not in it. A project in two tabs is never overwritten in silence: the later one becomes a copy.
