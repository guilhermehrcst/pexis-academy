# Paulex Edu

A Portuguese-first place to study with direction. Paulex Edu (formerly Pexis Academy; the repository and its public path keep the former name for now) has two parts. The catalogue organises courses and materials from universities, public institutions and educational platforms. **Notes+** (`/notes/`) is the personal workspace: a pilot of our own Mathematics (9 lessons with models to move, 72 challenges with hints), a page editor, a weekly plan, review, mock exams and a focus timer.

Static output, built with [Astro](https://astro.build), TypeScript and hand-written CSS. No backend, no accounts, no analytics, no cookies of ours. Fonts, programs and the runtimes of PCode are served from here. **What does come from another company is YouTube's**: the covers of the videos (`i.ytimg.com`, when a card comes near the screen, on the Home, in the courses and where videos are listed) and the player (`youtube-nocookie.com`, only after the student presses Assistir). The search of YouTube is not connected in this build. Each page's Content-Security-Policy allows only what that page needs. Every page reads without JavaScript, except what only a script can do (writing, running, playing).

**What a student writes and answers** stays in their browser: the study record in `localStorage` (`paulex.study.v1`), the notes in IndexedDB (`paulex-notes`: pages, strokes, marks on PDFs, files), both versioned and validated on read. No sync; clearing site data erases it, so `/notes/dados/` makes and restores a complete copy. Notes+ opens without a connection after the first visit (`src/offline/sw.js`, the only shipped file allowed to use the network, and only to its own origin). The editor, handwriting and storage: `docs/notes-editor.md`; what only a real iPad can prove: `docs/notes-ipad.md`. Design system, motion and architecture: `docs/superpowers/specs/2026-12-29-notes-plus-design.md`; the study rules underneath: `docs/superpowers/specs/2026-12-29-paulex-edu-study-design.md`.

**The pilot content, its hints included, was written and checked by AI** (an independent blind solve of every question, `tests/study/answer-key.json`). No teacher has reviewed it yet.

Design and plan: `docs/superpowers/specs/2026-10-11-pexis-academy-v01-design.md`, `docs/superpowers/plans/2026-10-11-pexis-academy-v01.md`.

## Routes

| Route | Page |
| --- | --- |
| `/` | Home: Notes+ at work, courses and lessons, disciplines and levels, ready routes |
| `/enem/`, `/uerj/`, `/ensino-medio/`, `/vestibulares/` | Objectives |
| `/tecnologia/` | Technology: objective, area and its tracks |
| `/materias/` | All areas and subjects ("Explorar") |
| `/materias/{matematica,portugues,redacao,fisica,quimica,biologia,historia,geografia,filosofia,sociologia,ingles,espanhol}/` | Subjects |
| `/cursos/`, `/cursos/assistir/` | Courses and videos: the catalogue with the student's library, and the player of YouTube with the notebook beside it ([docs/videos.md](docs/videos.md)) |
| `/biblioteca/` | Library: 96 works checked at the source, each with who made it and its terms; three can be read and annotated here |
| `/museu/` | Museum: six exhibitions with models to move, 24 objects and their sources |
| `/buscar/` | Search: a full directory, filtered in the browser by text and by five facets (path, subject, institution, language, format); a resource result opens its page at the resource (`#recurso-<id>`) |
| `/sobre/` | Commitments, curation rules, verification, independence |
| `/ajuda/` | Frequently asked questions |
| `/code/` | PCode: write and run programs in the browser ([docs/pcode.md](docs/pcode.md)) |
| `/notes/` | Notes+: the workspace |
| `/notes/cursos/`, `/notes/cursos/matematica/`, `/notes/aulas/<assunto>/` | Courses, the Mathematics path and its nine lessons |
| `/notes/desafios/`, `/notes/simulado/`, `/notes/revisao/`, `/notes/foco/` | Challenges, mock exam (not official, no TRI score), review, focus session |
| `/notes/anotacoes/` | Pages of notes (`#<id>` is the open one) |
| `/notes/planejamento/`, `/notes/comecar/` | The week; objective and hours |
| `/notes/laboratorio/`, `/notes/biblioteca/` | Nine models to move; what the student kept, formula sheets and lists |
| `/notes/flashcards/`, `/notes/progresso/` | Cards the student writes, with spaced review; progress, counted from what was done here |
| `/notes/dados/`, `/notes/sistema/` | Stored data; the design system, live |

`/pt/` and the former `/courses/*`, `/pt/cursos/*` routes redirect (a page that refreshes to its destination, `noindex`: GitHub Pages cannot send HTTP redirects). `/resume/` and `/pt/curriculo/` are gone and answer with the 404.

How the environments fit together, and where each old address went: [docs/architecture.md](docs/architecture.md).

Every URL comes from `src/lib/routes.ts`, derived from `src/lib/taxonomy.ts`. Pages never write an internal path by hand.

## Develop

Requires Node 22.12+.

```sh
npm ci
npm run dev       # http://localhost:4321
npm test          # unit tests (tests/**/*.test.{ts,mjs}, Node's test runner)
npx astro check   # types
npm run build     # runtimes + astro build + offline workers + original verifier + Pages base rewrite + independent final verifier
npm run e2e       # after a build: browser journey, fault injection, layout sweep (needs Playwright + Chromium installed on the machine; not run by CI)
```

CI (`.github/workflows/deploy.yml`) runs the same three steps; a push to `main` deploys `dist/` to GitHub Pages.

### GitHub Pages project URL (repository `pexis-academy`)

The live public URL is **https://guilhermehrcst.github.io/pexis-academy/**. The repository is a **project site**, not the account's root site. Local Astro routes intentionally remain `/`, `/buscar/`, etc. The existing strict `verify-dist.mjs` checks their original semantics and all **44 published** resources **before** deployment-path adaptation. Build then rebases the generated `dist/` HTML, CSS font/assets, canonical/Open Graph, sitemap, robots and legacy refresh redirects to `/pexis-academy/`. Finally, the **independent** `verify-project-base.mjs` fails the build on any unprefixed internal link, missing asset, broken SEO URL or missing sitemap page. The unit tests cover URL safety and idempotence.

Do not remove either verifier, add a second Pages base prefix or rename the repo to fix the old `guilhermehrcst.github.io` URL. GitHub Pages' old account-root URL is **not** this project's current publication address. No resources are published by this fix; the L003 editorial approval gates remain unchanged.

## Texts

Brazilian Portuguese, and where each text is written: [docs/texts.md](docs/texts.md).

## Content model

All content is typed TypeScript, validated at build time.

- `src/lib/taxonomy.ts`: objectives, areas, subjects and their topics. A subject belongs to exactly one area; the area is never stored anywhere else.
- `src/lib/learning-resources.ts`: the catalogue, the single definition of every resource.
- `src/lib/exam-guides.ts`: the ENEM and UERJ guides. Resource sections are derived from the catalogue by goal and format; editorial sections cite official sources.
- `src/lib/official-sources.ts`: official INEP and UERJ pages, with their verification.
- `src/lib/tech-tracks.ts`: the technology tracks, as ordered lists of catalogue ids.
- `src/lib/featured.ts`: the editorial highlights, ten per path, in staging until every one is homologated (V0.4).
- `src/lib/search-index.ts`: the search index, derived from all of the above.
- `src/lib/search-filter.ts` and `src/lib/search-facets.ts`: the search facets (pure, shared with the browser) and their options (build time).
- `src/content/study/`: the lessons and questions, one file per topic, data only; ids are stored in students' history, so append and never reorder. A new question also needs its entry in `tests/study/answer-key.json`.
- `src/lib/study/`: grading, review, planner, exam, timer, statistics, validation and storage. Pure, tested in `tests/study/`.
- `src/lib/notes/`: the pure half of Notes+: springs, the Traço, formulas, page model and storage, simulations, search. Tested in `tests/notes/`.
- `src/scripts/notes/`, `src/scripts/study/`: the pages' behaviour; it renders text as text, never as HTML.
- `src/i18n/pt.ts`: what the pages of the catalogue say.

### Add a resource

1. Open the resource on the provider's own page and confirm that the learning content is entirely free (no trial, no paywall, no teaser, no affiliate link; a free account is fine; a paid optional certificate is fine when the lessons are free).
2. Add it to `catalogue` in `src/lib/learning-resources.ts` with its official title (never translated), provider, subject (`null` for a multidisciplinary resource such as a complete past exam, never a false subject), its real format (a past exam, a lesson or an atlas is not a course), the `paths` it serves, the `exams` it prepares for (only with evidence), language, level and `url`, and `verified: { on, by, freeAccess: true, evidence }`: the real date it was opened and individual evidence from its own official host (`url`, what was `checked`: free, scope, language, format, path, and registration, certificate and grade when stated; a `note`). Registration and certificate are always stated; when the source does not say, use `'unconfirmed'`, which is never shown. School years (`schoolYears`, 1–9) only on Ensino Fundamental and only when the source states them. Duration only when the provider's page states it. Only the 37 resources of the 2026-10-11 baseline (`LEGACY_VERIFIED`, by id, URL and date) keep the collective verification; nothing stamps a date on a new resource. Technology resources declare `tecnologia`, never Ensino Médio.
3. A resource that cannot be confirmed stays with `url: null` and a `review` note: it is not shown.
4. A new provider host must also be added to `COURSE_HOSTS` in `scripts/verify-dist.mjs` (a test keeps that list equal to the catalogue).
5. Record the evidence in `docs/superpowers/research/2026-10-11-learning-library-sources.md`.

Subject pages, objective pages, the search index and the footer's verification date update from the data.

### Add a technology track

Add it to `src/lib/tech-tracks.ts` with ids of published technology resources. A track without a verified resource is `planned` and never shown.

### Add topics to a subject (learning map)

Each topic needs a source (`TopicSourceId`), and is published only after it was checked against that source. The Mathematics map is prepared but unpublished: see "Pexis Academy: re-verification" in the source audit.

## Build invariants

`scripts/verify-dist.mjs` checks `dist/` after every build and fails the deploy on any violation, among them:

- exactly the canonical pages, the 9 redirects and the 404, nothing else;
- per page: `lang="pt-BR"`, title and description patterns, canonical, Open Graph, one `h1`, unique ids, landmarks, the header navigation;
- every internal link resolves; every external link is HTTPS, to an allowed host, in a new tab with `rel="noopener noreferrer"`;
- every resource is an item of a resource list, with one outbound link that says it opens in a new tab;
- page-specific structure (the Home's sections, the ENEM and UERJ sections, subject pages, technology tracks, the search directory);
- JavaScript only where listed above, no network APIs or cookies in any shipped script but the ones listed there by name, no address of a third party but YouTube's for covers and player, no secrets, and no trace of the former personal site;
- the theme control on every page, and nothing left of other languages.

Its lists (routes, redirects, hosts) are written by hand on purpose: they are an independent barrier against a mistake in `src/lib/routes.ts`, and tests keep the copies equal where they mirror data.

## Visual system

Light, dark or automatic (the system's), chosen in the Home's footer and, on every other page, in the header's menu; hairlines and space instead of heavy shadows.

**Colours.** One file, `src/styles/tokens.css`, for every page: white, black type, and seven colours of which six name an area of knowledge (`data-hue`). See `docs/superpowers/design-system.md`.

**Tokens.** Tokens live once, in `src/styles/global.css` (the light set and the dark override); no hex code appears elsewhere. `.light-island` keeps a light ground inside the dark theme.

**Fonts.** All typefaces are self-hosted under the SIL OFL 1.1. The catalogue has two: Newsreader (`@fontsource-variable/newsreader`) for headings and Google Sans Flex (`@fontsource-variable/google-sans-flex`) for text. The titles of the museum and of the library are in Newsreader too (`src/styles/editorial.css`), and of the pages of the workspace only the library asks for its file. The Home and Notes+ have the same Google Sans Flex (`src/styles/ui-font.css`, cut to the weights in use by `scripts/interface-font.py`), and Notes+ adds Source Serif 4 for lessons, JetBrains Mono for code, and small subsets of STIX Two Math (formulas) and Young Serif (its name). Their licences are published at `/licenses/`.

**Identity.** The brand is the owner's symbol (three connected neurons, `src/assets/brand/paulex-edu.svg`) and the name "Paulex Edu" in type (`src/components/BrandMark.astro`). The symbol is drawn from that file's own points (`src/components/NeuralMark.astro`), in one colour, never mirrored; the icons are made from it (`scripts/brand-icons.mjs`) and every brand file is recorded with its hash in `src/assets/brand/manifest.json` and checked by `tests/brand.test.ts`. Notes+ keeps its own mark. The former mascot and the Pexis Academy artwork (`docs/superpowers/brand/2026-10-11-pexis-academy-identity.md`) are history.

**Motion.** Motion is limited to small hover and focus transitions and is off under `prefers-reduced-motion`.

## Kept, unused

`src/lib/resource-images.ts` and `src/assets/courses` hold the curated images of six technology courses. V0.1 does not show images in resource lists; they stay until a visual decision (spec §2.2).
