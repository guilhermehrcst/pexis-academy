// The courses area: the address that says what is shown, what the cards say of themselves, the pages of the notebook that belong to a
// thing, the way to the search of videos, and what the player says when it fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { attributesOf, facetsOf, facetsOfPick, facetsOfTrack, materials, sources, themesOf, trails, turns } from '../../src/lib/learn/catalogue.ts';
import { firstLines, pageFor } from '../../src/lib/learn/pages.ts';
import { isMine, isStart, matches, MINE, PATHS, PLACES, queryOf, readState, related, slugOf, START, THEMES, toggled, type State } from '../../src/lib/learn/state.ts';
import { publishedResources } from '../../src/lib/learning-resources.ts';
import { checked } from '../../src/lib/notes/convert.ts';
import { isId } from '../../src/lib/notes/model.ts';
import { AREA_ORDER, PATH_ORDER } from '../../src/lib/taxonomy.ts';
import { publishedTracks } from '../../src/lib/tech-tracks.ts';
import { videoOfPage } from '../../src/lib/video/address.ts';
import { videoOrigin } from '../../src/lib/video/origin.ts';
import { TEAM } from '../../src/lib/video/team.ts';
import { troubleOf } from '../../src/scripts/learn/tube.ts';

const root = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const state = (s: Partial<State>): State => ({ ...START, ...s });

test('the address is read back as it was written, and what it does not know is not there', () => {
  for (const s of [START, state({ place: 'videoaulas' }), state({ path: 'vestibulares', exam: 'enem', theme: 'matematica', words: 'função & gráfico' }), state({ source: 'harvard-university' })]) assert.deepEqual(readState(queryOf(s)), s);
  assert.equal(queryOf(START), '');
  assert.ok(isStart(readState('')));
  assert.deepEqual(readState('?ver=tudo&caminho=../x&exame=ita&tema=toString&fonte=%3Cimg%3E&q=++a+++b+'), state({ words: 'a b' }));
  assert.equal(readState(`?q=${'x'.repeat(500)}`).words.length, 100);
});

test('the lists written in the state are the ones of the site', () => {
  assert.deepEqual([...PATHS].sort(), [...PATH_ORDER].sort());
  assert.deepEqual([...AREA_ORDER].filter((a) => !(THEMES as readonly string[]).includes(a)), []);
  assert.ok(MINE.every((p) => PLACES.includes(p) && isMine(p)) && !isMine('cursos') && !isMine(null));
});

test('a filter chosen again is let go, and the others stay', () => {
  const s = state({ path: 'vestibulares', theme: 'matematica' });
  assert.deepEqual(toggled(s, 'theme', 'matematica'), state({ path: 'vestibulares' }));
  assert.deepEqual(toggled(s, 'theme', 'natureza'), state({ path: 'vestibulares', theme: 'natureza' }));
});

test('filters combine, and words are found at the start of words, without accents', () => {
  const ferretto = facetsOfPick(TEAM.find((p) => p.title.startsWith('Matemática Básica'))!);
  assert.ok(matches(ferretto, state({ exam: 'enem', theme: 'matematica', path: 'vestibulares', words: 'matem FERRETTO' })));
  for (const s of [{ exam: 'enem', theme: 'natureza' }, { place: 'cursos' }, { source: 'mit-opencourseware' }, { words: 'atematica' }, { words: 'matematica quimica' }] as Partial<State>[]) assert.ok(!matches(ferretto, state(s)), JSON.stringify(s));
  // A place of the student's own is filled from the records, not from the kind of card.
  assert.ok(matches(ferretto, state({ place: 'favoritos' })));
});

test('what each card says of itself comes from its record', () => {
  for (const r of publishedResources) assert.deepEqual([facetsOf(r).paths, facetsOf(r).exams], [r.paths, r.exams ?? []], r.id);
  assert.deepEqual(themesOf('tecnologia', 'ai'), ['tecnologia', 'ia']);
  assert.deepEqual(themesOf('tecnologia', 'python'), ['tecnologia', 'programacao']);
  assert.deepEqual(themesOf(null), []);
  assert.deepEqual(Object.keys(attributesOf(facetsOfPick(TEAM[0]!))), ['data-kind', 'data-paths', 'data-exams', 'data-themes', 'data-sources', 'data-languages', 'data-words']);
  assert.deepEqual(trails().map((t) => t.id), publishedTracks().map((t) => t.id));
  assert.ok(trails().every((t) => facetsOfTrack(t).sources.length > 0));
  assert.ok(materials().every((r) => facetsOf(r).kind === 'materiais'));
});

test('an institution is there once, with what it really offers; a partnership is found under both names', () => {
  const all = sources();
  assert.equal(new Set(all.map((s) => s.id)).size, all.length);
  for (const s of all) {
    assert.equal(s.id, slugOf(s.name));
    assert.equal(s.count, publishedResources.filter((r) => r.provider.split(' + ').map(slugOf).includes(s.id)).length, s.name);
    assert.deepEqual(readState(queryOf({ source: s.id })).source, s.id);
  }
});

test('the videos take turns by area, and none is lost or repeated', () => {
  const all = turns();
  assert.deepEqual(all.map((p) => p.id).sort(), TEAM.map((p) => p.id).sort());
  assert.ok(new Set(all.slice(0, 5).map((p) => p.subject)).size >= 4);
});

test('related: same subject first, then same area; never what was seen; nothing without a reason', () => {
  const all = [{ key: 'a', subject: 'fisica', themes: ['natureza'] }, { key: 'b', subject: 'quimica', themes: ['natureza'] }, { key: 'c', subject: 'historia', themes: ['humanas'] }, { key: 'd', subject: 'quimica', themes: ['natureza'] }];
  const signals = { subjects: ['quimica'], themes: ['natureza'], seen: new Set(['d']) };
  assert.deepEqual(related(all, signals), ['b', 'a']);
  assert.deepEqual(related(all, signals), related(all, signals));
  assert.deepEqual(related(all, { subjects: [], themes: [], seen: new Set() }), []);
});

test('each thing has its own page in the notebook, always the same one', () => {
  const keys = [...publishedResources.map((r) => `course:${r.id}`), ...TEAM.map((p) => `playlist:${p.id}`), ...trails().map((t) => `trail:${t.id}`), 'video:aB3_-xYz901', 'video:ab3_-xyz901'];
  const pages = keys.map(pageFor);
  assert.ok(pages.every(isId), pages.find((p) => !isId(p)));
  assert.equal(new Set(pages).size, keys.length);
  assert.deepEqual(pages, keys.map(pageFor));
  assert.equal(videoOfPage(pageFor('video:aB3_-xYz901')), 'aB3_-xYz901');
  assert.ok(checked(firstLines('Um curso', 'https://cs50.harvard.edu/x/')), 'the notebook accepts what it starts with');
});

test('the search of videos has the address of an https origin and nothing else, or there is none', () => {
  assert.deepEqual([undefined, '', '  '].map(videoOrigin), ['', '', '']);
  assert.equal(videoOrigin('https://api.example'), 'https://api.example');
  assert.equal(videoOrigin('http://127.0.0.1:4400'), 'http://127.0.0.1:4400');
  for (const bad of ['http://api.example', 'https://a:b@api.example', 'https://api.example/x', 'https://api.example/?key=1', 'https://api.example; script-src *', 'api.example', 'javascript:alert(1)']) assert.throws(() => videoOrigin(bad), /PUBLIC_VIDEO_API/, bad);
});

test('every failure of the player has its own sentence', () => {
  assert.deepEqual([2, 5, 100, 101, 150, 153, 999].map(troubleOf), ['address', 'html5', 'gone', 'blocked', 'blocked', 'identity', 'html5']);
  const words = JSON.parse(read('src/locales/pt-BR/learn.json')) as Record<string, string>;
  for (const why of ['address', 'html5', 'gone', 'blocked', 'identity', 'late']) assert.ok(words[`error.${why}`], why);
});

test('no key, no address of a service and no client of the search in what is written or built by default', () => {
  assert.equal(process.env['PUBLIC_VIDEO_API'] ?? '', '', 'the tests speak of the default build');
  const walk = (dir: URL): string[] => readdirSync(dir).flatMap((name) => (/\.(ts|astro|json|css|js|html|mjs)$/.test(name) ? [readFileSync(new URL(name, dir), 'utf8')] : name.includes('.') ? [] : walk(new URL(`${name}/`, dir))));
  const src = walk(new URL('src/', root)).join('\n');
  assert.doesNotMatch(src, /AIza[\w-]{20,}|YOUTUBE_API_KEY|googleapis\.com\/youtube|[?&]key=/);
  const dist = new URL('dist/', root);
  if (existsSync(dist)) assert.doesNotMatch(walk(dist).join('\n'), /\/api\/youtube|AIza[\w-]{20,}|vercel\.app/);
});
