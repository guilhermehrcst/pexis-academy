# Paulex Edu design system (visual V0.1, from the Pexis Academy V0.3 system)

Direction: clear, organised and precise (after Apple, Notion, Stripe, Linear, Google and Figma, copying none).
White pages and black type; seven Brazilian colours that each mean something. The colours give the way, the type carries
the knowledge.

The stack is Astro with plain CSS:

- Colours live once, in `src/styles/tokens.css`, for the catalogue, the Home and Notes+; no hex code appears anywhere else (tested),
  but the seven pens Notes+ had before (`src/styles/notes.css`), frozen because they are in saved drawings.
- Component styles are scoped in their `.astro` files.
- There is no UI framework or animation library: CSS, SVG and the Web Animations API.

## Colour

| Colour | Token | Area of knowledge | Over it |
| --- | --- | --- | --- |
| Royal blue `#2455d6` | `--brand-blue` | Matemática; also the institution and the primary button | white |
| Emerald `#15965d` | `--brand-green` | Ciências da Natureza | black (white is 3.8:1) |
| Solar yellow `#f4c430` | `--brand-yellow` | Ciências Humanas; also the second button | black |
| Carmine `#c92d4b` | `--brand-red` | Linguagens | white |
| Violet `#7855c9` | `--brand-purple` | Tecnologia | white |
| Tropical orange `#f07836` | `--brand-orange` | Idiomas | black |
| Celeste `#55b9e9` | `--brand-sky` | none: experiments, in the laboratory | black |

An element says its area with `data-hue="<AreaId>"` and everything inside reads four names: `--hue` (covers, bands, thick lines),
`--hue-on` (what stands over it), `--hue-ink` (thin lines and text on the page) and `--hue-wash` (the ground of a label). Outside any
area they are neutral. The name of the area is always beside the colour. In Notes+ the area of a page comes from what it is tied to or
from a label with the name of a subject (`src/lib/notes/hue.ts`), never guessed.

Each colour also has `--pen-*`, `--mark-*` and `--wash-*`, darkened or lightened until they pass WCAG 2.2 AA in each theme. The
sidebar, the bars and the navigation never take a colour (tested). Neutrals, buttons and states (`--success`, `--warning`, `--error`,
`--information`) are in the same file. Measured in `tests/palette.test.ts`, `tests/contrast.test.ts` and `tests/notes/design.test.ts`.

## Type

- **Faces.** Newsreader for display (H1, H2, names) and Google Sans Flex for text. Both are SIL OFL 1.1,
  self-hosted and preloaded.
- **Editorial titles.** `.editorial-heading` (`src/styles/editorial.css`) is the voice of the museum and the library: Newsreader 500, -0.025em,
  1.08, its optical size left to the size of the text. Titles, names of rooms, objects and people, chapters, dates of a timeline and collections
  have it; menus, buttons, filters, labels, descriptions and the lists of sources do not. Only those two pages import it. Its file is cut for them (`scripts/newsreader-titles.py`, 65 KB). Until it comes, Georgia
  stands in with its proportions. Nothing in Notes+, PCode, the courses or the header takes it (`tests/e2e/look.mjs`).
- **Scale.** Fluid tokens, one continuous function of the width: `--fs-small`, `--fs-body`, `--fs-lead`,
  `--fs-h3`, `--fs-h2`, `--fs-h1` and `--fs-hero`.
- **Display weights.** 440–460, with negative tracking.

## Space and layout

- **Spacing.** Tokens `--space-1` to `--space-8`; the last two are fluid.
- **Container.** `.wrap`, with a max width of `--page` (72rem) plus gutters `--gutter` (16–40px).
- **Corners.** One scale in `tokens.css`: `--radius-xs` 4, `-sm` 6, `-md` 8, `-control` 10, `-card` 12, `-panel` 14. `--radius` and `--radius-lg` are
  the control and the panel of each environment, and point at it. A corner of the scale written as a number fails `tests/palette.test.ts`.
- **Borders.** Never put a border on `.wrap` itself, because its padding is the gutter. Use an inner
  element (fixed twice in V0.3).
- **Thumbnails.** Every picture of a course, a playlist or a lesson is a `.video-thumbnail` (`src/styles/global.css`): 16:9, corners of
  `--thumb-radius` (8px), no border, no shadow, and what grows stays inside it. The covers of the library and the pictures of the museum are not.
- **Breakpoints.**
  - 640px: two columns appear.
  - 900px: editorial rows go to one line.
  - 1024px: the hero becomes two columns; the header shows its line of four menus from 1000px.
  - 1180px: five-column modules.

## Components

| Component | What it is |
| --- | --- |
| `SiteHeader` | One bar, 68px, sticky, on the page ground (`--background`), up to 1600px wide. Three regions: the brand (one link home), the four environments (Cursos, Biblioteca, Museu, PCode, each a link with its line of colour), the search and "Abrir Notes+". `src/scripts/header.ts` runs the panel of a narrow screen. Cursos and Biblioteca have the same doors in their own bar (`src/layouts/Learn.astro`). |
| `SiteFooter` | On the Home only. Six columns of real places on the page ground (six from 1000px, three, two on a phone), neutral: no colour of a discipline. Under them the symbol, the year and the motto, then `ThemePill` (system, light, dark). Pages that do not exist yet are not listed. |
| `BrandMark`, `NeuralMark` | The owner's symbol (three connected neurons, `src/assets/brand/paulex-edu.svg`) and "Paulex Edu" in type, in one colour. The symbol is never redrawn, mirrored, coloured by a discipline or moved, and does not replace an icon of the workspace. Notes+ keeps its own mark. |
| Shelves and rooms | `/biblioteca/` and `/museu/` are whole pages without script (every work and every room in the HTML); with it, the address chooses what is seen (docs/architecture.md). A cover is drawn from the title and the author (`src/styles/covers.css`), never copied from a publisher. |
| `PageIntro` | Surface band with a breadcrumb (Início → section), a serif H1 and a lead. |
| `PreparingNote` | The state of a path in preparation, said once ([data-preparing]). |
| `home/HeroTitle` | "Aprenda sem limites." as type that moves: three words take turns in one reserved cell, letter by letter in the pen colours, over an organic line (`src/lib/home/hero.ts`). Once when first seen, in less than 5 s, and again when pointed at or come back to; then still, so it needs no pause (WCAG 2.2.2). One sentence for screen readers and without script; still with reduced motion. |
| `home/Demo` | Notes+ drawn in its own parts, in eight scenes (`src/lib/home/demo.ts`). The first plays by itself, in less than 5 s; the others when they are opened; each rests at its end. No controls of media. Example data, said so. |
| `HomeCourseFeature`, `VideoCard` | A course of the library and a playlist the team chose, both a 16:9 cover over title, who made it and facts. On the Home: whole rows of four, three or two, and a row for the finger on a phone; search and filters are of `/cursos/`. The picture of a playlist is asked of YouTube's image server only when the card comes near, over a drawn cover that stays when it does not come. |
| `home/Disciplines` | The six areas in their own colour with an original drawing made of strokes (`src/lib/home/disciplines.ts`). The whole card leads to `/cursos/` with that area chosen, where its subjects are offered. A drawing is made once, when it is first seen, and answers with one gesture of its own when pointed at. |
| `home/Routes` | ENEM, UERJ and the first technology track as numbered stops on a line of the colours they go through. Each stop leads to its place; its details open in place. No progress is shown that nobody made. |
| `home/NeuralFlow` (`#comecar`) | "Neural Flow": a network of columns of neurons through which the six colours pass, over the closing sentence (`src/lib/home/neural.ts`). It plays once, in less than 5 s, then is still. Drawn with WebGL 2 when its place is near; its still, in SVG, comes with the page and stays where that cannot be. docs/neural-flow.md. |
| `AreaList` | Editorial grid of areas, with subjects as 44px rows. |
| `SectionNav` (V0.4) | In-page navigation of a long path page: ruled rows (label, one muted line), two columns from 768px, each leading to a section id. verify-dist checks it lists every section of the page, in order. |
| `FeaturedResources` (V0.4) | A path's ten editorial highlights (`#destaques`, `[data-featured]`). Renders nothing until the path's selection is complete and valid; never on a path in preparation. |
| `ResourceGroups` (V0.4) | Resources by what the student does: Para estudar, Para praticar (practice, past exams, simulators), Para consultar (reference). Empty groups are omitted. |

**Cards** are used only where a unit is self-contained: an exam on Vestibular, a featured path, a mark, a featured course and an area of the Home.
Lists are ruled rows.

**Buttons and links.**

- The primary button is the royal blue with white text; the second, at most once in a view, solar yellow with black text; any other is neutral.
- Secondary actions are text links with an arrow, at least 44px tall.
- Inline links are underlined.

## Motion

| Token | Time | For |
| --- | --- | --- |
| `--motion-feedback` | 120ms | the answer to a press |
| `--motion-micro` | 180ms | colour, a small change, hover and focus |
| `--motion-part` | 300ms | a part that opens, the turn of a page of a volume |
| `--motion-section` | 500ms | a section seen for the first time |

What arrives slows down (`--ease-out`). Notes+ (`src/styles/notes.css`) and PCode (`src/styles/pcode.css`) have their own times for panels, tabs and menus.
Sequences that play by themselves last less than 5 s and then rest, so they need no pause button. Movement that follows the hand uses springs
(`src/lib/notes/spring.ts`) and can be taken back half way. `prefers-reduced-motion` turns everything off (`global.css`, checked in dist). No scroll
hijacking, parallax or carousel. A name of a token that is read and not declared does nothing in silence: look for it in `tokens.css` first.

## Barriers

`scripts/verify-dist.mjs` checks the built site: the header and footer on the page ground, the symbol with the points of its file, the menus (and that
every count and "Em preparação" in them agrees with what the libraries really hold), the
breadcrumbs, the six paths, the preparing pages, the recorded icons, the absence of the former name, the contrast-relevant
tokens, links and anchors.

The unit tests check the tokens, the taxonomy, the routes and the brand file hashes.
