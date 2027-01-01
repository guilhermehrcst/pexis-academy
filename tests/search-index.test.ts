import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSearchIndex } from '../src/lib/search-index.ts';
import { filterEntries, inPortuguese, matches, normalize } from '../src/lib/search-normalize.ts';
import { canonicalPaths, preparingPaths } from '../src/lib/routes.ts';
import { publishedResources } from '../src/lib/learning-resources.ts';
import { readState as workAt } from '../src/lib/library/state.ts';
import { WORKS } from '../src/lib/library/works.ts';
import { EXHIBITIONS, OBJECTS } from '../src/lib/museum/exhibitions.ts';
import { readPlace, readState as roomAt } from '../src/lib/museum/state.ts';
import { LIBRARY, PEOPLE } from '../src/lib/museum/volumes.ts';
import { TEAM } from '../src/lib/video/team.ts';

test('normalize: lowercase, no accents, single spaces', () => {
  assert.equal(normalize('Matemática'), 'matematica');
  assert.equal(normalize('MATEMATICA'), 'matematica');
  assert.equal(normalize('  matemática  '), 'matematica');
  assert.equal(normalize('Ciências'), 'ciencias');
  assert.equal(normalize('Inglês   e  Espanhol'), 'ingles e espanhol');
  assert.equal(normalize('Redação'), 'redacao');
});

test('matches: every word of the query, in any order; an empty query matches everything', () => {
  assert.ok(matches('matematica para enem kultivi', 'matemática'));
  assert.ok(matches('matematica para enem kultivi', 'enem mat'));
  assert.ok(!matches('matematica para enem kultivi', 'matematica uerj'));
  assert.ok(matches('qualquer coisa', '   '));
});

test('a title in English is found by the Portuguese name of what it teaches', () => {
  assert.equal(inPortuguese('MIT 18.01 Single Variable Calculus, Fall 2006'), 'calculo');
  assert.equal(inPortuguese('Cálculo I'), '');
  assert.equal(inPortuguese('Prehistory'), '', 'whole words only');
  const index = buildSearchIndex();
  const found = (query: string) => filterEntries(index, query).visible;
  for (const [query, title] of [['cálculo', /calculus/i], ['álgebra linear', /linear algebra/i], ['química orgânica', /organic chemistry/i], ['redes neurais', /neural networks/i]] as const) {
    const titles = found(query).map((id) => index.find((e) => e.id === id)!.title);
    assert.ok(titles.some((t) => title.test(t)), `${query}: ${titles.join('; ')}`);
  }
  assert.ok(found('calculo').length >= 3, String(found('calculo').length));
});

test('filterEntries returns the visible ids and their count', () => {
  const entries = [{ id: 'a', terms: 'fisica para enem' }, { id: 'b', terms: 'quimica para enem' }];
  assert.deepEqual(filterEntries(entries, 'física'), { visible: ['a'], count: 1 });
  assert.deepEqual(filterEntries(entries, ''), { visible: ['a', 'b'], count: 2 });
  assert.deepEqual(filterEntries(entries, 'biologia'), { visible: [], count: 0 });
});

const index = buildSearchIndex();
const count = (kind: string) => index.filter((e) => e.kind === kind).length;

test('one entry per environment, objective, area, subject, track, resource, video, work, exhibition and object', () => {
  assert.deepEqual(index.filter((e) => e.kind === 'ambiente').map((e) => e.url), ['/cursos/', '/cursos/?tipo=videoaula', '/biblioteca/', '/museu/', '/code/']);
  // Six paths and the two exams inside Vestibular.
  assert.equal(count('objetivo'), 8);
  assert.equal(count('area'), 6);
  assert.equal(count('materia'), 13);
  assert.equal(count('trilha'), 8);
  assert.equal(count('recurso'), publishedResources.length);
  assert.equal(count('video'), TEAM.length);
  assert.equal(count('obra'), WORKS.filter((w) => w.key.startsWith('work:')).length);
  // The volumes are read in the museum too.
  assert.equal(count('exposicao'), EXHIBITIONS.length + LIBRARY.length);
  assert.equal(count('pessoa'), PEOPLE.length);
  assert.equal(count('objeto'), OBJECTS.length);
  // Notes+: every one of its pages, once.
  const notesPages = canonicalPaths().filter((p) => p.startsWith('/notes/'));
  assert.deepEqual(index.filter((e) => e.kind === 'notes').map((e) => e.url).sort(), [...notesPages].sort());
  assert.equal(index.length, 5 + 8 + 6 + 13 + 8 + notesPages.length + publishedResources.length + TEAM.length + count('obra') + EXHIBITIONS.length + LIBRARY.length + PEOPLE.length + OBJECTS.length);
});

test('every entry leads to a page of the site, never outside, and that page knows the address', () => {
  for (const entry of index) {
    const [path, place] = entry.url.split('#')[0]!.split('?');
    if (path === '/museu/' && /^volume=/.test(place ?? '')) assert.ok(readPlace(`?${place}`), entry.url);
    else if (path === '/museu/' && place) { const at = roomAt(`?${place}`); assert.ok(at.exhibition && (entry.kind !== 'objeto') === (at.object === null), entry.url); }
    else if (path === '/biblioteca/' && place) assert.equal(workAt(`?${place}`).work, entry.id.slice('obra:'.length));
    else if (place !== undefined) assert.equal(entry.url, '/cursos/?tipo=videoaula');
    // A page of the site: canonical, or a path in preparation (built and linked, but noindex).
    assert.ok([...canonicalPaths(), ...preparingPaths()].includes(path!), `${entry.id}: ${entry.url}`);
  }
});

test('a name is never offered for translation: who made it is told apart from what it is', () => {
  for (const e of index) assert.equal(!!e.by, ['video', 'obra', 'objeto'].includes(e.kind), e.id);
});

test('no duplicate entry; the index is deterministic', () => {
  assert.equal(new Set(index.map((e) => e.id)).size, index.length);
  assert.deepEqual(buildSearchIndex(), index);
});

test('terms are normalized and find what a student types', () => {
  for (const entry of index) assert.equal(entry.terms, normalize(entry.terms));
  const find = (q: string) => index.filter((e) => matches(e.terms, q)).map((e) => e.id);
  assert.ok(find('matematica').includes('materia:matematica'));
  assert.ok(find('harvard').includes('recurso:cs50x'));
  assert.ok(find('python').includes('trilha:python'));
  assert.ok(find('sistema solar').includes('exposicao:sistema-solar'));
  assert.ok(find('ada lovelace').includes('pessoa:ada-lovelace'));
  assert.ok(find('dumont').includes('pessoa:alberto-santos-dumont'));
  assert.ok(find('santos dumont').some((id) => id.startsWith('objeto:')) && find('santos-dumont').some((id) => id.startsWith('obra:')));
  assert.ok(find('machado').some((id) => id.startsWith('obra:')));
});
