# Notes+: design

## Intent
A free personal workspace for learning, inside Paulex Edu: read, move, solve, write and plan in one place, without an account. It takes the place of the Study pages, which were never published; the study rules, data and content stay.

## Identity
**The Traço.** Every subject is one continuous line, computed (`src/lib/notes/traco.ts`), with the same number of points. So any drawing can become any other, also halfway through. It is the only illustration device, and it is the transition between course and lesson. It is drawn alone, in `currentColor`: no ground, fill or shape behind it.

**Colour.** White and graphite are the interface, greys its surfaces. Terracotta (`--brand-accent`) belongs to what moves in the laboratory's models and to the + of the name; a test keeps it out of everything else. The tokens at the top of `src/styles/notes.css` are the only place a colour is written; what the shared base calls `--paper` or `--ink` is an alias of them. Two values differ from the owner's palette because it also asks for WCAG 2.2 AA: `--text-muted` is #666666 in the light theme (#737373 is 4.43:1 on the sidebar) and `--interactive-border` #7A7A7A in the dark one (#787878 is 2.99:1 on the elevated surface).

**Type.** Geist operates: navigation, controls, page titles and the student's own pages. Source Serif 4 teaches: lesson titles, text, statements and formulas. JetBrains Mono is code, and is only downloaded by a page that shows some. STIX Two Math (a 17 KB subset) draws radicals and brackets: many phones have no font with a MATH table and the radical disappears. The name Notes+ keeps its drawing, Young Serif cut to six characters. OpenAI Sans, the owner's reference, is not used: permission to use it in an independent product could not be confirmed, and the brief names Geist for that case.

**The frame.** The window never scrolls. `.nt-shell` is as tall as the browser shows (`100dvh`); the page scrolls in `.nt-main`, the sidebar's places in `.nt-side-scroll` when they do not fit, and the name, the search and the themes stay. On a phone the tabs are the last row of that frame. A frame loses what a browser does only for a window, so `src/scripts/notes/shell.ts` keeps the place in the page with its history entry (Safari resets it when a page returns from memory) and lets the keys scroll without a click, and the stylesheet undoes the frame on paper.

**Icons.** The sidebar's fourteen are the owner's set, path data untouched (a test holds their digest), on a 64 grid; the same function has the same icon in the phone tabs and buttons. Each use draws its own path from one table (`src/lib/notes/icons.ts`), so no sprite is in the page. The folded sidebar mirrors its icon with CSS. The small signs of the editor stay on a 24 grid, with the same line weight.

Catalogue pages keep the institutional identity. The brand icon is still to be defined; until then the name is set in type.

## Motion
Three durations and two curves, as CSS tokens: a control answers in 150 ms, content arrives in 220, a panel in 280. What a finger can hold (drawer, sheet, laboratory handles) and the Traço move with springs instead (`src/lib/notes/spring.ts`); a drawer let go takes as long as any other panel, and a test compares both.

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
