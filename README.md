# Paulex Edu

A Portuguese-first educational discovery and curation platform, free to browse, for Ensino Fundamental, Ensino Médio, vestibulares (including ENEM and UERJ), Pré-Militar, Ensino Superior and technology. Paulex Edu (formerly Pexis Academy; the repository and its public path keep the former name for now) does not produce lessons, enrol students or sell courses. It organises third-party courses, tracks, materials and exams. Learning at the provider may be free, paid, subscription-based or conditional; access terms must be verified and shown. An optional paid certificate does not make otherwise free study a paid course.

**Release status (reviewed 2026-12-13):** 44 resources in the production manifest, L001 and L002 applied, Ensino Fundamental in preparation. The nine L003 recommendations remain outside production pending human approval and release authorization.

Static output, built with [Astro](https://astro.build), TypeScript and hand-written CSS. No backend, no accounts, no analytics, no cookies, no third-party requests at runtime (fonts are self-hosted). Search and navigation use progressive enhancement; the search directory remains complete without JavaScript.

Design and plan: `docs/superpowers/specs/2026-10-11-pexis-academy-v01-design.md`, `docs/superpowers/plans/2026-10-11-pexis-academy-v01.md`.

## Routes

| Route | Page |
| --- | --- |
| `/` | Home: choose an objective, or explore by area |
| `/enem/`, `/uerj/`, `/ensino-medio/`, `/vestibulares/`, `/pre-militar/`, `/ensino-superior/` | Active objectives |
| `/ensino-fundamental/` | In preparation (noindex) |
| `/cursos/`, `/materiais/` | Course and study-material libraries |
| `/cursos/{id}/` | Course pages with editorial presentations |
| `/tecnologia/` | Technology: objective, area and its tracks |
| `/materias/` | All areas and subjects ("Explorar") |
| `/materias/{matematica,portugues,redacao,fisica,quimica,biologia,historia,geografia,filosofia,sociologia,ingles,espanhol}/` | Subjects |
| `/buscar/` | Search: a full directory, filtered in the browser by text and by six facets (path, subject, institution, language, format, learning access); a resource result opens its page at the resource (`#recurso-<id>`) |
| `/sobre/` | Curation rules, verification, independence |

`/pt/` and the former `/courses/*`, `/pt/cursos/*` routes redirect (a page that refreshes to its destination, `noindex`: GitHub Pages cannot send HTTP redirects). `/resume/` and `/pt/curriculo/` are gone and answer with the 404.

Every URL comes from `src/lib/routes.ts`, derived from `src/lib/taxonomy.ts`. Pages never write an internal path by hand.

## Develop

Requires Node 22.12+.

```sh
npm ci
npm run dev       # http://localhost:4321
npm test          # unit tests (tests/**/*.test.{ts,mjs}, Node's test runner)
npx astro check   # types
npm run build     # astro build + original verifier + Pages base rewrite + independent final verifier
```

CI (`.github/workflows/deploy.yml`) runs the same three steps; a push to `main` deploys `dist/` to GitHub Pages.

### GitHub Pages project URL (repository `pexis-academy`)

The live public URL is **https://guilhermehrcst.github.io/pexis-academy/**. The repository is a **project site**, not the account's root site. Local Astro routes intentionally remain `/`, `/buscar/`, etc. The existing strict `verify-dist.mjs` checks their original semantics and all **44 published** resources **before** deployment-path adaptation. Build then rebases the generated `dist/` HTML, CSS font/assets, canonical/Open Graph, sitemap, robots and legacy refresh redirects to `/pexis-academy/`. Finally, the **independent** `verify-project-base.mjs` fails the build on any unprefixed internal link, missing asset, broken SEO URL or missing sitemap page. The unit tests cover URL safety and idempotence.

Do not remove either verifier, add a second Pages base prefix or rename the repo to fix the old `guilhermehrcst.github.io` URL. GitHub Pages' old account-root URL is **not** this project's current publication address. No resources are published by this fix; the L003 editorial approval gates remain unchanged.

## Content model

All content is typed TypeScript, validated at build time.

- `src/lib/taxonomy.ts`: objectives, areas, subjects and their topics. A subject belongs to exactly one area; the area is never stored anywhere else.
- `src/lib/learning-resources.ts`: typed resource model, candidate pool and published projection; `src/lib/catalogue-records.ts` holds legacy records.
- `src/lib/exam-guides.ts`: the ENEM and UERJ guides. Resource sections are derived from the catalogue by goal and format; editorial sections cite official sources.
- `src/lib/official-sources.ts`: official INEP and UERJ pages, with their verification.
- `src/lib/tech-tracks.ts`: the technology tracks, as ordered lists of catalogue ids.
- `src/lib/featured.ts`: the editorial highlights, ten per path, in staging until every one is homologated (V0.4).
- `src/lib/search-index.ts`: the search index, derived from all of the above.
- `src/lib/search-filter.ts` and `src/lib/search-facets.ts`: the search facets (pure, shared with the browser) and their options (build time).
- `src/i18n/pt.ts`: interface copy (V0.1 is Portuguese only; the typed shape is kept for a future `/en/`).

### Add a resource

Follow the [incremental publication procedure](docs/academy/operacao-publicacao-incremental.md) and [catalogue access policy](docs/academy/2026-10-24-catalogo-cursos-gratuitos-pagos.md). Never edit the frozen legacy baseline or bypass release authorization.

1. Open the official provider page and verify title, scope, format, language, learning access, registration and certificate conditions. Do not invent price, billing period, duration, grade or access claims. Unknown details remain unconfirmed; unconfirmed learning access cannot be published.
2. Add the typed candidate to the staging pool with the original title, provider, subject (or `null` for multidisciplinary material), actual format, supported paths and exams, URL and individual dated evidence. Paid, subscription and conditional records require clear access terms and pricing/access evidence. Only the 37 legacy records retain their historical collective verification.
3. Confirm a real page and anchor and track when appropriate. Record the evidence; staging and simulation are not approval.
4. Obtain human decisions on each exact ID, URL, evidence and digest and separate authorization of the exact lot. Apply the lot via the release engine; never silently alter an approved record.
5. Keep independent distribution checks and host allowlists synchronized, and run unit tests, type checks, full build and browser QA before authorized merge/deploy.

Search and public pages derive from the released projection, not staging. The access filter offers only modes represented in published resources. Prices, certificates and availability may change.

### Add a technology track

Add it to `src/lib/tech-tracks.ts` with ids of published technology resources. A track without a verified resource is `planned` and never shown.

### Add topics to a subject (learning map)

Each topic needs a source (`TopicSourceId`), and is published only after it was checked against that source. The Mathematics map is prepared but unpublished: see "Pexis Academy: re-verification" in the source audit.

## Build invariants

`scripts/verify-dist.mjs` checks `dist/` after every build and fails the deploy on any violation, among them:

- the independently checked canonical pages, preparing paths, legacy redirects and the 404, with no unintended routes;
- per page: `lang="pt-BR"`, title and description patterns, canonical, Open Graph, one `h1`, unique ids, landmarks, the header navigation;
- every internal link resolves; every external link is HTTPS, to an allowed host, in a new tab with `rel="noopener noreferrer"`;
- every resource is an item of a resource list, with one outbound link that says it opens in a new tab;
- page-specific structure (the Home's sections, the ENEM and UERJ sections, subject pages, technology tracks, the search directory);
- no third-party requests at runtime, no secrets, and no trace of the former personal site.

Its lists (routes, redirects, hosts) are written by hand on purpose: they are an independent barrier against a mistake in `src/lib/routes.ts`, and tests keep the copies equal where they mirror data.

## Visual system

"Acadêmica acolhedora": warm paper, graphite ink, hairlines and space instead of shadows and cards.

**Colours.** White pages (`--paper`), the Paulex navy `#102a56` (`--brand`) for the identity and for text on the coloured path cards, and one primary blue `#175cd3` (`--action`) for every link, call to action and highlight on white and light surfaces. The six path tones of the Home are kept. The former wine is retired, and `tests/contrast.test.ts` fails if it returns.

**Tokens.** Tokens live once, in `:root` of `src/styles/global.css`; no hex code appears elsewhere.

**Fonts.** Two typefaces are self-hosted, both under the SIL OFL 1.1: Newsreader (`@fontsource-variable/newsreader`) for headings and Google Sans Flex (`@fontsource-variable/google-sans-flex`) for text. Their licences are published at `/licenses/`.

**Identity.** The brand is the Paulex Edu wordmark, set in Google Sans Flex (`src/components/BrandMark.astro`). The official Paulex mascot is the owner's file as supplied (`src/assets/brand/paulex-mascot.png`); it is never redrawn, only scaled. The header shows the mascot alone, as a link named "Paulex Edu, página inicial"; the footer shows it beside the wordmark. The icons are derived from it; every brand file is recorded with its hash in `src/assets/brand/manifest.json` and checked by `tests/brand.test.ts`. The former Pexis Academy artwork and its rules (`docs/superpowers/brand/2026-10-11-pexis-academy-identity.md`) are history.

**Motion.** Motion is limited to small hover and focus transitions and is off under `prefers-reduced-motion`.

## Kept, unused

`src/lib/resource-images.ts` and `src/assets/courses` hold the curated images of six technology courses. V0.1 does not show images in resource lists; they stay until a visual decision (spec §2.2).
