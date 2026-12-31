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

`AreaStrip` draws what a path is made of: one stretch per area, as long as its share of the published resources.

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
| `HomeHero` (V2, McGill) | Editorial split: "Aprenda" in the serif and "com direção." in the sans bold (one h1), one line, the site search (`/buscar/?q=`, native GET), the library as a navy button and the paths as a large underlined blue link, then three facts (free to study, no account on Paulex Edu, six paths). Beside it one photograph with softened corners (a real course, named in the caption); no seal over it. Below 380px the search button shows only the glass, still named "Buscar". |
| `HomePaths` + `PathArt` (V2.2) | Six path cards in one reading order, the header's (`HOME_PATH_ORDER` in `src/lib/home-featured.ts`, a typed order of the Home's own; `PATH_ORDER` is untouched). Each card is one link and reads the same top to bottom: an original editorial scene (`PathArt`, viewBox 400×220, `slice`, tokens only, no photographs) in a rounded panel of the path's deep tone, the serif name, one line, then an outlined label with the real count (`objectiveFacts`) or "Em preparação". The way in is a paper disc at the lower right, the same place in all six. Rows are a subgrid, so names, lines and labels align across a row. Columns: 1 below 640px (a phone card is a row: art left, words right; below 360px a column again), 2 from 640px, 3 from 1080px. Hover only lifts, leans the art and turns the disc blue, and only without `prefers-reduced-motion`; no keyframes. |
| `HomeCourseFeature` (V2, ART Course) | An immersive portrait card: the course photo under a dark veil, or the area's soft ground with its signs; a navy kicker, the title in the serif, the institution, the facts; the stated duration as a chip. One aligned row on a wide screen. No invented metric. |
| `HomeAreas` (V2.3.1, Prolingo) | Tall cards over the picture the owner chose for each area, shown in its own colours (the files untouched, with no filter, blend, fade or layer over them: `src/assets/areas/manifest.json`, `tests/home-areas.test.ts`), and a near-white, almost opaque panel with the name and the subjects as links, turned slightly until hovered or focused. The pictures are decorative (empty alt, hidden from assistive tech). |
| `OfficialSources` (V2.5, after the Cursor row of logos) | The body of `#fontes`, under a centred head: the marks of six technology companies (Anthropic, Google, OpenAI, NVIDIA, Apple, Meta; `src/lib/home-brands.ts`, marks in `src/assets/providers/brands.json`) straight on the page's white and nothing around them: no card, border, shadow, rounded box or panel, and nothing on a mark (own colours, no filter, fade or layer). One row from 1024px, evenly spread; below, the same marks wrap (three a row, then two), never scrolled and never shrunk. A company with a published course (read from the catalogue, never typed) is a link to it with the real count under the mark; one without is its mark alone: no link, no count. While none has a published course the heading and line say the courses are being checked (the owner's heading, "Conheça as fontes dos nossos cursos", comes back by itself with the first published one). Nothing is written under the row: the section is its heading, its line and the marks (whose names and marks they are is said in the footer, and the independence of the curation in the commitments just below). The institutions that publish today keep their courses and pages; they are not in this row. The commitments under it (`#curadoria`) are three open promises: a check badge (drawn in CSS), the title in the serif, one line; then the verification date and the rules. |
| `AreaList` | Editorial grid of areas, with subjects as 44px rows. |
| `SectionNav` (V0.4) | In-page navigation of a long path page: ruled rows (label, one muted line), two columns from 768px, each leading to a section id. verify-dist checks it lists every section of the page, in order. |
| `FeaturedResources` (V0.4) | A path's ten editorial highlights (`#destaques`, `[data-featured]`). Renders nothing until the path's selection is complete and valid; never on a path in preparation. |
| `ResourceGroups` (V0.4) | Resources by what the student does: Para estudar, Para praticar (practice, past exams, simulators), Para consultar (reference). Empty groups are omitted. |

**Cards** are used only where a unit is self-contained: an exam on Vestibular, a featured path, a mark, and (Home V2) a path, a featured course and an area of the Home.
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
