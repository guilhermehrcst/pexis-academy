# Paulex Edu design system (visual V0.1, from the Pexis Academy V0.3 system)

Direction: clear, organised and precise (after Apple, Notion, Stripe, Linear, Google and Figma, copying none).
White pages and black type; seven Brazilian colours that each mean something. The colours give the way, the type carries
the knowledge.

The stack is Astro with plain CSS:

- Colours live once, in `src/styles/tokens.css`, for the catalogue, the Home and Notes+; no hex code appears anywhere else (tested),
  but the seven pens Notes+ had before (`src/styles/notes.css`), frozen because they are in saved drawings.
- Component styles are scoped in their `.astro` files.
- There is no UI framework or animation library. JavaScript: the search on `/buscar/`, and on every page one
  small script that only places the header menus (`src/scripts/menu-placement.ts`).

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
- **Scale.** Fluid tokens, one continuous function of the width: `--fs-small`, `--fs-body`, `--fs-lead`,
  `--fs-h3`, `--fs-h2`, `--fs-h1` and `--fs-hero`.
- **Display weights.** 440–460, with negative tracking.
- **Labels.** Eyebrows and list captions are small uppercase at 0.08em, for one or two words only.

## Space and layout

- **Spacing.** Tokens `--space-1` to `--space-8`; the last two are fluid.
- **Container.** `.wrap`, with a max width of `--page` (72rem) plus gutters `--gutter` (16–40px).
- **Borders.** Never put a border on `.wrap` itself, because its padding is the gutter. Use an inner
  element (fixed twice in V0.3).
- **Breakpoints.**
  - 640px: two columns appear.
  - 900px: editorial rows go to one line.
  - 1024px: the hero becomes two columns; the header shows its line of four menus from 1000px.
  - 1180px: five-column modules.

## Components

| Component | What it is |
| --- | --- |
| `SiteHeader` | One bar, 68px, sticky, on the page ground (`--background`), up to 1600px wide. Three regions: the brand (one link home), four menus (Cursos, Disciplinas, Trilhas, Recursos), the search and "Abrir Notes+". The menus are native `<details>` fed by `headerMenus()` in `src/lib/global-nav.ts`; `src/scripts/header.ts` closes them (Escape, a click outside, another menu). Below 1000px the same list opens under the bar. The line under it is always there and gets its colour on scroll, so nothing moves. |
| `SiteFooter` | Six columns of real places on the page ground (six from 1000px, three, two on a phone), neutral: no colour of a discipline. Under them the symbol, the year and the motto, then `ThemePill` (system, light, dark) and `LangPicker` (docs/i18n.md). Pages that do not exist yet are not listed. |
| `BrandMark`, `NeuralMark` | The owner's symbol (three connected neurons, `src/assets/brand/paulex-edu.svg`) and "Paulex Edu" in type, in one colour. The symbol is never redrawn, mirrored, coloured by a discipline or moved, and does not replace an icon of the workspace. Notes+ keeps its own mark. |
| Library views (Global Navigation V1) | `/cursos/?caminho=X#cursos-X` and `/materiais/?caminho=X&tipo=provas#provas-X` (or `livros`): one static page per library, the view selected by the fragment and answered in CSS (`:target` with `:has`). The view titles itself and states an empty kind; the chips of /cursos/ are links to the same URLs. Provas are past exams and simulados, never practice; Livros are only references an editor classified in `src/lib/books.ts` (empty today). |
| `PageIntro` | Surface band with a breadcrumb (Início → section), a blue eyebrow, a serif H1 and a lead. |
| `PreparingNote` | The state of a path in preparation, said once ([data-preparing]). |
| `home/HeroTitle` | "Aprenda sem limites." as type that moves: three words take turns in one reserved cell, letter by letter in the pen colours, over an organic line (`src/lib/home/hero.ts`, 9 s a cycle). One sentence for screen readers and without script; still with reduced motion; it has a pause. |
| `home/Demo` | Notes+ drawn in its own parts, in eight scenes any of which can be opened (`src/lib/home/demo.ts`). Example data, said so. |
| `HomeCourseFeature`, `VideoCard` | A course of the library and a playlist the team chose, both a 16:9 cover over title, who made it and facts. The picture of a playlist is asked of YouTube's image server only when the card comes near, over a drawn cover that stays when it does not come. |
| `home/Disciplines` | The six areas in their own colour with an original drawing made of strokes (`src/lib/home/disciplines.ts`), and the six levels as a filter (a list of links without script). Counts come from the catalogue. |
| `home/Routes` | ENEM, UERJ and the first technology track as numbered stops on a line of the colours they go through. Each stop leads to its place; its details open in place. No progress is shown that nobody made. |
| The closing (`#comecar`) | Six lines, one of each colour, that come together and go on (`src/lib/home/weave.ts`). Kept by the owner. |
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

Only hover and focus transitions (180ms; on the Home V2 cards a 3–4px lift, a slight zoom of the illustration or photo, and the area cards straightening) and the hero's entrance. All of it is off under
`prefers-reduced-motion` (global rule, checked in dist). There is no scroll hijacking, parallax or
carousel.

## Barriers

`scripts/verify-dist.mjs` checks the built site: the header and footer on the page ground, the symbol with the points of its file, the menus (and that
every count and "Em preparação" in them agrees with what the libraries really hold), the
breadcrumbs, the six paths, the preparing pages, the recorded icons, the absence of the former name, the contrast-relevant
tokens, links and anchors.

The unit tests check the tokens, the taxonomy, the routes and the brand file hashes.
