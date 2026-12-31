# The Notes+ notebook: how it is built

Four kinds of page share one store: document (blocks), notebook (sheets), board (no edges), and the note beside a lesson, which is a document linked to it.

| Part | Where | Notes |
| --- | --- | --- |
| Blocks and rules | `src/lib/notes/schema.ts`, `convert.ts` | ProseMirror schema; everything read from outside goes through it |
| Editor | `src/scripts/notes/editor/` | One `Timeline` holds undo for text, strokes and marks together |
| Handwriting | `src/lib/notes/ink/`, `src/scripts/notes/ink/` | Strokes are points (`Float32Array`, 6 numbers each), never pictures. Two canvases: what is drawn, and the line under the hand, painted once a frame. Off screen, a canvas gives its memory back |
| PDFs | `editor/pdf.ts`, `editor/pdfjs.ts` | The file is never changed; marks and strokes are kept per page, in PDF points |
| Store | `src/lib/notes/db.ts`, `idb.ts` | IndexedDB `paulex-notes`; a journal in `localStorage` covers a closed tab; two tabs that disagree make a copy, never an overwrite. The former `localStorage` pages are migrated and their originals left alone |
| Backup | `src/lib/notes/backup.ts` | Restoring merges: a page that differs comes beside, marked as from the copy; doing it twice changes nothing |
| Offline | `src/offline/sw.js`, `scripts/offline.mjs` | Pages from the network first, hashed files from the cache first; the build locks its code by hash (`checkOffline`) |
| Beside a video | `src/scripts/notes/beside.ts`, `src/scripts/learn/watch.ts` | The same editor and the same store at `/cursos/assistir/`: each video has one page, `video-<id in hex>`. See `videos.md` |
| Later tools | `src/lib/notes/extensions.ts` | Types only. Nothing is implemented |

## Dependencies
- **ProseMirror** (MIT): selection, input methods and undo in rich text. Used directly; Tiptap would add a layer without adding what is needed here.
- **KaTeX** (MIT): LaTeX, loaded when a page has a formula.
- **PDF.js** (Apache-2.0): loaded with the first PDF. `scripts/vite-quiet.mjs` removes its network code at build, so the rule that no script may connect still holds.

## Known limits
- Data lives in one browser. There is no sync, and the browser may erase it: the copy in `/notes/dados/` is the backup.
- Search reads titles and typed text, not handwriting nor the inside of PDFs.
- Printing a page that has a PDF gives its name and comments, not its annotated pages.
- The journal for a sudden close covers text and strokes; a highlight or comment made in the last instant can be lost.
- PDFs that rely on fonts they do not embed (some in Chinese, Japanese or Korean) may show wrong letters. Forms and scripts inside PDFs do not run.
- Apple Pencil on a real iPad has not been tested: `notes-ipad.md`.
