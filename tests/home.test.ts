// The Home (Home V1, V2): it answers what to learn, where the content is and how to start, from the published
// catalogue only. The featured courses are an editorial list of ids, never a second catalogue; the search is
// the site's own (/buscar/?q=); nothing promises what the catalogue does not keep.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FEATURED_COURSE_IDS, featuredCourses, homeCourseProblems } from '../src/lib/home-featured.ts';
import { publishedResources } from '../src/lib/learning-resources.ts';
import { libraryOf } from '../src/lib/libraries.ts';
import { GATEB_NEW_RESOURCES } from '../src/lib/staging-gateb.ts';
import { COMMITMENT_DRAWINGS, PATH_DRAWINGS } from '../src/lib/home/drawings.ts';
import { pt } from '../src/i18n/pt.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the Home courses are published courses of the library, three or four, each once', () => {
  assert.ok(FEATURED_COURSE_IDS.length >= 3 && FEATURED_COURSE_IDS.length <= 4);
  for (const r of featuredCourses()) assert.equal(libraryOf(r.format), 'cursos', r.id);
  // The records themselves, not copies.
  for (const r of featuredCourses()) assert.equal(r, publishedResources.find((p) => p.id === r.id));
  assert.equal(new Set(FEATURED_COURSE_IDS).size, FEATURED_COURSE_IDS.length);
});

test('the featured cards cover with a photograph or the colour and line of their area, and invent no metric', async () => {
  const feature = read('src/components/HomeCourseFeature.astro');
  assert.match(feature, /r\.curated\?\.image\?\.kind === 'photo'/, 'a graphic with its own lettering is never covered');
  assert.match(feature, /target="_blank" rel="noopener noreferrer"/);
  assert.match(feature, /<div class="media" data-hue=\{area\} aria-hidden="true">/, 'the picture is decorative: the title is the name, and is never set over it');
  assert.doesNotMatch(feature.replace(/^\/\/.*$/gm, ''), /listeners|ouvintes|progress|rating/i, 'no metric outside the comments');
  const { AREA_ORDER } = await import('../src/lib/taxonomy.ts');
  const { TRACO_IDS } = await import('../src/lib/notes/traco.ts');
  for (const area of AREA_ORDER) assert.ok(TRACO_IDS.includes(area), area);
});

test('the path and commitment drawings are original lines: one path each, on one grid, no colour and nothing loaded', () => {
  assert.deepEqual(Object.keys(PATH_DRAWINGS).sort(), ['ensino-fundamental', 'ensino-medio', 'ensino-superior', 'pre-militar', 'tecnologia', 'vestibulares']);
  assert.deepEqual(Object.keys(COMMITMENT_DRAWINGS), ['acesso', 'fonte', 'independencia']);
  for (const [id, d] of [...Object.entries(PATH_DRAWINGS), ...Object.entries(COMMITMENT_DRAWINGS)]) {
    assert.match(d, /^M[-\d.,\sA-Za-z]+$/, `${id} is path data`);
    assert.ok(d.length < 2500, `${id} is light`);
  }
  for (const file of ['src/components/HomePaths.astro', 'src/pages/index.astro']) {
    const src = read(file);
    assert.match(src, /<svg class="drawing" viewBox="0 0 200 200" aria-hidden="true" focusable="false">/, file);
    assert.doesNotMatch(src, /<image\b|xlink|url\(|linearGradient/, file);
  }
});

test('the six path cards read in the order of the header, from a list of their own (V2.2)', async () => {
  const { HOME_PATH_ORDER } = await import('../src/lib/home-featured.ts');
  const { NAV_PATHS } = await import('../src/lib/global-nav.ts');
  const { PATH_ORDER } = await import('../src/lib/taxonomy.ts');
  assert.deepEqual([...HOME_PATH_ORDER], ['ensino-fundamental', 'ensino-medio', 'pre-militar', 'vestibulares', 'ensino-superior', 'tecnologia']);
  assert.deepEqual([...HOME_PATH_ORDER], [...NAV_PATHS], 'the page and the header read alike');
  assert.deepEqual([...HOME_PATH_ORDER].sort(), [...PATH_ORDER].sort(), 'every path once');
  // The taxonomy's own order orders other pages (filters, footer, sitemap): the Home does not change it.
  assert.deepEqual([...PATH_ORDER], ['ensino-fundamental', 'ensino-medio', 'vestibulares', 'pre-militar', 'ensino-superior', 'tecnologia']);
  const paths = read('src/components/HomePaths.astro');
  assert.match(paths, /\{HOME_PATH_ORDER\.map\(\(id\) => \{/);
  assert.doesNotMatch(paths, /(?<!HOME_)PATH_ORDER\.map/);
});

test('every path card has one structure, in one reading order, and one link (V2.2)', () => {
  const paths = read('src/components/HomePaths.astro');
  const markup = paths.slice(paths.indexOf('<ul class="paths"'), paths.indexOf('</ul>'));
  // The same four parts, in order, for every card: the drawing, the name, the line, what is published.
  const parts = [...markup.matchAll(/<(?:span|svg) class="(drawing|name|what|fact)"/g)].map((m) => m[1]);
  assert.deepEqual(parts, ['drawing', 'name', 'what', 'fact']);
  assert.equal((markup.match(/<a\b/g) ?? []).length, 1, 'one link per card, nothing inside it that is a link or a button');
  assert.doesNotMatch(markup, /<button\b/);
  // No card turns over, and nothing cuts the art with a polygon.
  assert.doesNotMatch(paths, /flip|clip-path|rotate\(/);
  // One neutral ground for all six pictures: the colours of a path are its areas, in the band (AreaStrip); a card neither lifts nor loops.
  const ground = [...paths.matchAll(/background: ([^;]+);/g)].map((m) => m[1]);
  assert.deepEqual(ground, ['var(--surface-alternative)']);
  assert.doesNotMatch(paths, /@keyframes|animation:|box-shadow|--path-|--sage|--peach|--sky|--blush/);
  assert.match(paths, /\.card:focus-visible \{ outline: 3px solid var\(--focus-ring\); outline-offset: 3px;/);
  // The rows are shared by a row of cards, so names, lines and labels line up; and a column on a phone.
  assert.match(paths, /grid-template-rows: subgrid/);
  assert.match(paths, /@media \(min-width: 1024px\) \{ \.paths \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); \} \}/);
  assert.match(paths, /@media \(min-width: 600px\) \{ \.paths \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  // Colours and type come from the tokens only.
  assert.doesNotMatch(paths.slice(paths.indexOf('<style>')), /#[0-9a-f]{3,8}\b|font-family: (?!var\()/i);
});

test('an id that is not a published course is refused', () => {
  const unpublished = GATEB_NEW_RESOURCES.find((r) => !publishedResources.some((p) => p.id === r.id))!.id;
  assert.match(homeCourseProblems(['nao-existe']).join(), /not a published resource/);
  assert.match(homeCourseProblems([unpublished]).join(), /not a published resource/);
  assert.match(homeCourseProblems(['uerj-math-practice']).join(), /not a course/);
  assert.match(homeCourseProblems(['cs50x', 'cs50x']).join(), /twice/);
  assert.deepEqual(homeCourseProblems([...FEATURED_COURSE_IDS]), []);
});

test('the Home search is the site search: a native GET form to /buscar/ with q, labelled', () => {
  const hero = read('src/pages/index.astro');
  assert.match(hero, /<form class="search" action=\{routes\.search\} method="get" role="search" data-home-search>/);
  assert.match(hero, /<label class="sr-only" for="home-q">/);
  assert.match(hero, /<input id="home-q" name="q" type="search" placeholder=\{h\.searchPlaceholder\}/);
  assert.equal(pt.home.hero.searchPlaceholder, 'O que você quer aprender?');
  assert.match(read('src/scripts/search.ts'), /input\.value = params\.get\('q'\) \?\? ''/, 'the search page reads q');
});

test('the Home keeps its promise: the lema, and no claim the catalogue does not keep', () => {
  assert.equal(pt.pages.home.heading, 'Aprenda com direção. Conhecimento sem limites.');
  // The hero sets it in two lines: the two parts are the heading, word for word.
  assert.equal(`${pt.home.hero.headingLead} ${pt.home.hero.headingStrong}`, pt.pages.home.heading);
  assert.match(read('src/pages/index.astro'), /<h1><span>\{h\.headingLead\}<\/span>\{' '\}<span>\{h\.headingStrong\}<\/span><\/h1>/);
  const copy = JSON.stringify(pt.home);
  assert.doesNotMatch(copy, /Em português · Fontes oficiais/i, 'not every course is in Portuguese nor every source official');
  assert.doesNotMatch(copy, /patroc[ií]n|parceir[oa]s? oficia|endoss/i);
  assert.ok(pt.home.curation.commitments.some((c) => /Independência/.test(c.title)));
});

test('the paths on the Home are counted from the catalogue, never typed', () => {
  const paths = read('src/components/HomePaths.astro');
  assert.match(paths, /const facts = objectiveFacts\(id\)/);
  assert.match(paths, /data-path-count=\{preparing \? undefined : facts\.resources\}/);
  assert.match(paths, /const superior = superiorCopyFor\(\)/);
  assert.doesNotMatch(paths, /\b\d+ recursos\b/);
});

test('the long learning demo is gone; the sections keep their order (V2 restores #fontes)', () => {
  for (const file of ['HeroDemo', 'LearningPath', 'ProductWindow']) assert.ok(!existsSync(new URL(`../src/components/${file}.astro`, import.meta.url)), file);
  const page = read('src/pages/index.astro');
  const order = [...page.matchAll(/<section class="[^"]*\bblock\b[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ['notes', 'objetivo', 'cursos', 'trilhas', 'areas', 'fontes', 'curadoria', 'perguntas']);
  assert.match(page, /<section class="wrap closing" id="comecar"/, 'and the closing after them');
  assert.match(page, /featuredCourses\(\)/);
});
