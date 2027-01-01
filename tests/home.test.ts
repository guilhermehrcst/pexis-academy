// The Home (Home V1, V2): it answers what to learn, where the content is and how to start, from the published
// catalogue only. The featured courses are an editorial list of ids, never a second catalogue; the search is
// the site's own (/buscar/?q=); nothing promises what the catalogue does not keep.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FEATURED_COURSE_IDS, FEATURED_VIDEO_IDS, featuredCourses, featuredVideos, homeCourseProblems } from '../src/lib/home-featured.ts';
import { publishedResources } from '../src/lib/learning-resources.ts';
import { libraryOf } from '../src/lib/libraries.ts';
import { GATEB_NEW_RESOURCES } from '../src/lib/staging-gateb.ts';
import { COMMITMENT_DRAWINGS } from '../src/lib/home/drawings.ts';
import { areaHref } from '../src/lib/home/levels.ts';
import { BRIEF, PASS, WORDS } from '../src/lib/home/hero.ts';
import { TEAM } from '../src/lib/video/team.ts';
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

test('the playlists beside them are the ones the team chose, each once, with the picture their author gave them', () => {
  assert.equal(new Set(FEATURED_VIDEO_IDS).size, FEATURED_VIDEO_IDS.length);
  // The records themselves, not copies.
  for (const pick of featuredVideos()) assert.equal(pick, TEAM.find((p) => p.id === pick.id));
  const card = read('src/components/VideoCard.astro');
  const markup = card.slice(card.indexOf('---', 3), card.indexOf('<style>'));
  assert.doesNotMatch(markup, /views|visualiza|inscritos|duration|\d+ (?:aulas|vídeos)/i, 'nothing is said that the catalogue does not know');
  const cover = read('src/components/VideoCover.astro');
  assert.match(cover, /loading="lazy"/);
  assert.match(cover, /referrerpolicy="no-referrer"/);
  assert.doesNotMatch(card + cover, /<iframe|autoplay/, 'a card plays nothing');
});

test('the commitment drawings are original lines: one path each, on one grid, no colour and nothing loaded', () => {
  assert.deepEqual(Object.keys(COMMITMENT_DRAWINGS), ['acesso', 'fonte', 'independencia']);
  for (const [id, d] of Object.entries(COMMITMENT_DRAWINGS)) {
    assert.match(d, /^M[-\d.,\sA-Za-z]+$/, `${id} is path data`);
    assert.ok(d.length < 2500, `${id} is light`);
  }
  const about = read('src/pages/sobre/index.astro');
  assert.match(about, /<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false"><path d=\{COMMITMENT_DRAWINGS/);
  assert.doesNotMatch(about, /<image\b|xlink|url\(|linearGradient/);
});

test('the six levels read in the order of the header, from a list of their own (V2.2)', async () => {
  const { HOME_PATH_ORDER } = await import('../src/lib/home-featured.ts');
  const { NAV_PATHS } = await import('../src/lib/global-nav.ts');
  const { PATH_ORDER } = await import('../src/lib/taxonomy.ts');
  assert.deepEqual([...HOME_PATH_ORDER], ['ensino-fundamental', 'ensino-medio', 'pre-militar', 'vestibulares', 'ensino-superior', 'tecnologia']);
  assert.deepEqual([...HOME_PATH_ORDER], [...NAV_PATHS], 'the page and the header read alike');
  assert.deepEqual([...HOME_PATH_ORDER].sort(), [...PATH_ORDER].sort(), 'every path once');
  // The taxonomy's own order orders other pages (filters, footer, sitemap): the Home does not change it.
  assert.deepEqual([...PATH_ORDER], ['ensino-fundamental', 'ensino-medio', 'vestibulares', 'pre-militar', 'ensino-superior', 'tecnologia']);
  const levels = read('src/components/home/Disciplines.astro');
  assert.equal((levels.match(/HOME_PATH_ORDER\.map\(/g) ?? []).length, 3, 'the choices, the counts of each discipline and the list');
  assert.doesNotMatch(levels, /(?<!HOME_)PATH_ORDER\.map/);
});

test('a level is a filter with script and a list of links without it, and says what is published for it', () => {
  const src = read('src/components/home/Disciplines.astro');
  assert.match(src, /<div class="chips" role="group" aria-label=\{l\.group\} data-levels hidden>/, 'a filter that needs script is not offered without it');
  assert.match(src, /<li data-level-of=\{id\}>\s*<h3><a href=\{routes\.objective\(id\)\}/);
  // Counted from the catalogue, never typed; a path in preparation has no number.
  assert.match(src, /const facts = objectiveFacts\(id\)/);
  assert.match(src, /data-path-count=\{preparing \? undefined : facts\.resources\}/);
  assert.match(src, /const superior = superiorCopyFor\(\)/);
  assert.doesNotMatch(src, /\b\d+ recursos\b/);
  // A card with nothing for a level has no count, and the script takes it away: it never shows a zero.
  assert.match(src, /\.filter\(\(\{ n \}\) => n > 0\)/);
  assert.equal(areaHref('ensino-superior', 'tecnologia'), '/ensino-superior/#computacao');
  assert.equal(areaHref('tecnologia', 'tecnologia'), '/tecnologia/', 'a level that is not divided by area leads to its page');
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
  const page = read('src/pages/index.astro');
  assert.match(page, /<form class="search" action=\{routes\.search\} method="get" role="search" data-home-search>/);
  assert.match(page, /<label class="sr-only" for="home-q">/);
  assert.match(page, /<input id="home-q" name="q" type="search" placeholder=\{h\.searchPlaceholder\}/);
  assert.equal(pt.home.hero.searchPlaceholder, 'O que você quer aprender?');
  assert.match(read('src/scripts/search.ts'), /input\.value = params\.get\('q'\) \?\? ''/, 'the search page reads q');
});

test('the Home keeps its promise: one title, read whole whatever moves, and no claim the catalogue does not keep', () => {
  assert.equal(pt.pages.home.title, 'Paulex Edu: aprenda sem limites');
  assert.equal(pt.home.hero.lead, 'Conhecimento para cada etapa da sua jornada.');
  // The words change for sight only: the heading itself is one sentence, there without script and the only thing a screen reader has.
  const title = read('src/components/home/HeroTitle.astro');
  assert.match(title, /<span class="sr-only">/);
  assert.match(title, /aria-hidden="true"/);
  assert.equal((title.match(/<h1\b/g) ?? []).length, 1);
  assert.deepEqual(WORDS.map((w) => w.text), ['Aprenda', 'Explore', 'Descubra']);
  assert.ok(BRIEF <= 5000 && PASS <= BRIEF, 'the words take their turns in less than five seconds, and then stand still');
  const copy = JSON.stringify(pt.home);
  assert.doesNotMatch(copy, /Em português · Fontes oficiais/i, 'not every course is in Portuguese nor every source official');
  assert.doesNotMatch(copy, /patroc[ií]n|parceir[oa]s? oficia|endoss/i);
  assert.ok(pt.home.curation.commitments.some((c) => /Independência/.test(c.title)));
});

test('the Home is nine things in one order, and what left it has a place of its own', () => {
  for (const file of ['HeroDemo', 'LearningPath', 'ProductWindow', 'HomePaths', 'HomeAreas', 'OfficialSources', 'home/Ecosystem']) assert.ok(!existsSync(new URL(`../src/components/${file}.astro`, import.meta.url)), file);
  const page = read('src/pages/index.astro');
  const order = [...page.matchAll(/<section class="[^"]*\bblock\b[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ['notas', 'cursos', 'biblioteca', 'museu', 'pcode', 'areas', 'trilhas']);
  assert.match(page, /<section class="wrap screening" id="video"[\s\S]*id="notas"/, 'the pinned video comes under the title, before Notes+');
  assert.match(page, /<section class="wrap closing" id="comecar"/, 'and the closing after them, kept by the owner');
  // The questions are in the help area and the commitments in the institutional one, both reached from every footer.
  assert.match(read('src/pages/ajuda/index.astro'), /t\.home\.faq\.items\.map/);
  assert.match(read('src/pages/sobre/index.astro'), /id="compromissos"/);
  const footer = read('src/components/SiteFooter.astro');
  assert.match(footer, /routes\.help/);
  assert.match(footer, /routes\.about/);
  assert.match(page, /featuredCourses\(\)/);
});
