// The library: what is kept of each work, on what terms it is shown, and the address that says what the page shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { LICENCE_URL } from '../../src/lib/library/licences.ts';
import { CATEGORIES, FORMATS, isStart, matches, queryOf, readState, START, type Facets, type State } from '../../src/lib/library/state.ts';
import { SOURCES, WORKS } from '../../src/lib/library/works.ts';
import texts from '../../src/locales/pt-BR/library.json' with { type: 'json' };

const said = texts as Readonly<Record<string, string>>;

test('each work is there once, with who made it, where it was read, on what terms and when someone looked', () => {
  assert.equal(new Set(WORKS.map((w) => w.id)).size, WORKS.length);
  assert.equal(new Set(WORKS.map((w) => w.url)).size, WORKS.length);
  for (const w of WORKS) {
    for (const text of [w.title, w.by, w.note]) assert.ok(text.trim(), w.id);
    assert.match(w.id, /^[a-z0-9][a-z0-9-]{0,63}$/, 'an id fits in the address');
    assert.equal(new URL(w.url).protocol, 'https:', w.id);
    assert.ok(w.licence in LICENCE_URL && said[`licence.${w.licence}`], `${w.id}: ${w.licence}`);
    assert.ok(SOURCES[w.source] && w.categories.length > 0 && w.categories.every((c) => (CATEGORIES as readonly string[]).includes(c)) && FORMATS.includes(w.format), w.id);
    assert.match(w.checked, /^20\d\d-\d\d-\d\d$/, w.id);
    assert.ok(w.year === null || (w.year > 1400 && w.year <= 2026), `${w.id}: ${w.year}`);
  }
});

test('a file is kept here only where the licence lets anyone share it, whole and as the source has it', () => {
  const kept = WORKS.filter((w) => w.file);
  assert.ok(kept.length > 0);
  for (const w of kept) {
    assert.equal(w.licence, 'by-4', `${w.id}: only CC BY 4.0, read on the work itself`);
    assert.equal(statSync(`public${w.file!.path}`).size, w.file!.bytes, w.id);
    assert.equal(String.fromCharCode(...readFileSync(`public${w.file!.path}`).subarray(0, 5)), '%PDF-');
  }
  assert.deepEqual(readdirSync('public/library').sort(), kept.map((w) => w.file!.path.replace('/library/', '')).sort(), 'and nothing else is there');
});

test('the address says the whole state, and what it does not know is left out', () => {
  const full: State = { ...START, format: 'artigo', category: 'fisica', language: 'pt', source: 'doaj', path: 'ensino-superior', kept: 'favoritos', words: 'ondas à luz', work: 'dom-casmurro' };
  assert.deepEqual(readState(queryOf(full)), full);
  assert.equal(queryOf(START), '');
  for (const f of FORMATS) assert.equal(readState(`?tipo=${f}`).format, f);
  // The addresses of /materiais/ still say something.
  assert.equal(readState('?caminho=vestibulares&tipo=provas').format, 'prova');
  assert.equal(readState('?caminho=vestibulares&tipo=provas').path, 'vestibulares');
  for (const bad of ['?tipo=constructor', '?tipo=__proto__', '?disciplina=%3Cb%3E', '?obra=../x', '?obra=A%20B', '?fonte=%22onload', '?ver=toString', '?nivel=valueOf', `?obra=${'a'.repeat(65)}`]) assert.ok(isStart(readState(bad)), bad);
  assert.equal(readState(`?q=${'a'.repeat(500)}`).words.length, 100);
});

test('filters combine; words are found by their start, whatever the accents', () => {
  const card: Facets = { format: 'livro', categories: ['fisica', 'computacao'], language: 'en', source: 'openstax', paths: ['ensino-superior'], words: 'fisica universitaria openstax' };
  for (const s of [{}, { format: 'livro', category: 'computacao' }, { words: 'Física univ' }, { path: 'ensino-superior', language: 'en' }] as Partial<State>[]) assert.ok(matches(card, { ...START, ...s }), JSON.stringify(s));
  for (const s of [{ format: 'artigo' }, { category: 'historia' }, { language: 'pt' }, { source: 'arxiv' }, { path: 'vestibulares' }, { words: 'isica' }, { words: 'fisica quimica' }] as Partial<State>[]) assert.ok(!matches(card, { ...START, ...s }), JSON.stringify(s));
});
