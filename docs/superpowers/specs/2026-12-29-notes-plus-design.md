# Notes+: design

## Intent
A free personal workspace for learning, inside Paulex Edu: read, move, solve, write and plan in one place, without an account. It takes the place of the Study pages, which were never published; the study rules, data and content stay.

## Identity
**The Traço.** Every subject is one continuous line, computed (`src/lib/notes/traco.ts`), with the same number of points. So any drawing can become any other, also halfway through. It is the only illustration device, and it is the transition between course and lesson.

**Colour has a job.** Graphite is the interface; terracotta is what the student moves or did; olive is reference. The brief's five colours are the base. Terracotta as text (`--clay-ink`) is darker than #C87960, which does not reach 4.5:1 on paper. Every pair is measured in `tests/notes/design.test.ts`.

**Type has a job.** Young Serif names, Newsreader is read, Google Sans Flex operates, STIX Two Math (a 17 KB subset) draws radicals and brackets: many phones have no font with a MATH table and the radical disappears.

**Icons.** The sidebar's fourteen are the owner's set (delivered 2026-12-29), path data untouched, on a 64 grid; the same place has the same icon in the phone tabs and buttons. The folded sidebar uses that drawing with its arrow turned. The small signs of the editor stay on the 24 grid, with the same line weight.

Catalogue pages keep the institutional identity. The brand icon is still to be defined; until then the name is set in type.

## Motion
Three springs, one per role (`src/lib/notes/spring.ts`): stroke, panel, handle. CSS uses the same physics as `linear()` easings generated from them; a test compares both.

- A spring starts from the current position and speed, so every movement can be interrupted, reversed or thrown.
- Only transform, opacity and SVG path data are animated. A panel's layout changes once and the page slides from where it was.
- Between pages: cross-document View Transitions. The opt-in is inline in the head, because from the stylesheet it arrived too late in one navigation out of three. A transition towards the catalogue is skipped in `pageswap`.
- `prefers-reduced-motion`: springs jump to the end, no view transitions.
- No animation library: the engine is about 100 lines, and none of the libraries would remove that need.

## Decisions
| Decision | Why | Cost accepted |
| --- | --- | --- |
| Blocks are plain textareas | Caret, spelling, dictation and Pencil handwriting stay the browser's; stored data is text, never HTML | No bold or links inside a line |
| One storage key per page | A damaged or conflicting page never touches the others | Listing reads all of them |
| Save compares the version seen | Two tabs: the second writer keeps a copy, nothing is overwritten | A copy may need merging by hand |
| Hints then retry, only the first answer recorded | Trying again is for learning, the record stays honest | None |
| Pages made of local records are painted once drawn | Layout shift went from as much as 0.52 to under 0.02 | They wait for script; `DOMContentLoaded` shows them even if a script fails |
| No points, streaks or reminders | The brief: no artificial retention | None |

## Invariants
- No network API in any script; `connect-src 'none'`; one or two first-party modules per page (`verify-dist.mjs`).
- Every lesson is complete without script.
- Student text is only ever text.
- An unreadable page is kept and announced, never rewritten.
- A failure to save is said, and the text stays on screen.
- Nothing on screen claims learning that this browser did not record.

## Not in this version
Formatting inside a line, images and free drawing in notes, sync, offline mode, courses other than Mathematics, books of our own.
