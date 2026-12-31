// The environments of the header, and what each of the six paths holds, derived from the published catalogue: practice is never a prova; a reference
// is a book only by an editorial classification of a published reference.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_CLASSIFICATIONS, bookKindOf, validateBooks } from '../src/lib/books.ts';
import { CONTENT_TYPES, contentTypeOf, countOf, courseViews, doorOf, headerDoors, NAV_PATHS, viewHref, viewId } from '../src/lib/global-nav.ts';
import { publishedResources, type PublishedLearningResource } from '../src/lib/learning-resources.ts';
import { readState } from '../src/lib/learn/state.ts';
import { canonicalPaths } from '../src/lib/routes.ts';
import { STAGED_RESOURCES } from '../src/lib/staging.ts';
import { GATEB_NEW_RESOURCES } from '../src/lib/staging-gateb.ts';
import { MILITARY_L003_CANDIDATES } from '../src/lib/staging-military.ts';
import { PATH_ORDER, PREPARING_PATHS } from '../src/lib/taxonomy.ts';

const fake = (id: string, format: PublishedLearningResource['format'], paths: PublishedLearningResource['paths']): PublishedLearningResource =>
  ({ ...publishedResources[0]!, id, format, paths });

test('the four environments, in the order the owner set, each a page that exists', () => {
  assert.deepEqual(headerDoors().map((d) => [d.id, d.label, d.href]), [['courses', 'Cursos', '/cursos/'], ['library', 'Biblioteca', '/biblioteca/'], ['museum', 'Museu', '/museu/'], ['code', 'PCode', '/code/']]);
  for (const door of headerDoors()) { assert.ok(canonicalPaths().includes(door.href), door.href); assert.ok(door.note.trim(), `${door.id} says what is there`); }
  assert.deepEqual([...NAV_PATHS].sort(), [...PATH_ORDER].sort());
});

test('every count is the catalogue; a path in preparation has nothing, and nothing published serves it', () => {
  for (const path of NAV_PATHS) for (const type of CONTENT_TYPES) assert.equal(countOf(type, path), PREPARING_PATHS.includes(path) ? 0 : publishedResources.filter((r) => r.paths.includes(path) && contentTypeOf(r) === type).length, `${path} ${type}`);
  for (const path of PREPARING_PATHS) assert.ok(!publishedResources.some((r) => r.paths.includes(path)), path);
});

test('the state of the catalogue today: no book yet, provas only where past exams are published', () => {
  const having = (type: (typeof CONTENT_TYPES)[number]) => NAV_PATHS.filter((path) => countOf(type, path) > 0);
  assert.deepEqual(having('livros'), [], 'no reading material has passed the editorial check');
  assert.deepEqual(having('provas'), ['pre-militar', 'vestibulares']);
  assert.deepEqual(having('cursos'), ['ensino-medio', 'vestibulares', 'ensino-superior', 'tecnologia']);
});

test('practice is never a prova, a reference is never a book by itself', () => {
  assert.equal(contentTypeOf(fake('x', 'practice', ['vestibulares'])), null);
  assert.equal(contentTypeOf(fake('x', 'reference', ['vestibulares'])), null);
  assert.equal(contentTypeOf(fake('x', 'past-exam', ['vestibulares'])), 'provas');
  assert.equal(contentTypeOf(fake('x', 'simulator', ['vestibulares'])), 'provas');
  for (const format of ['course', 'track', 'playlist', 'lessons', 'lesson'] as const) assert.equal(contentTypeOf(fake('x', format, ['tecnologia'])), 'cursos');
  // Published practice exists and counts nowhere.
  const practice = publishedResources.filter((r) => r.format === 'practice');
  assert.ok(practice.length > 0);
  for (const r of practice) assert.equal(contentTypeOf(r), null, r.id);
});

test('a classified reference is a book; the classification is checked against the published catalogue', () => {
  const ref = fake('atlas-x', 'reference', ['ensino-medio']);
  const books = [{ id: 'atlas-x', kind: 'livro' as const }];
  assert.equal(contentTypeOf(ref, books), 'livros');
  assert.equal(countOf('livros', 'ensino-medio', [ref], books), 1);
  assert.equal(countOf('livros', 'vestibulares', [ref], books), 0);
  assert.equal(bookKindOf('atlas-x', books), 'livro');
  validateBooks(books, [ref]); // throws on a wrong classification
  assert.throws(() => validateBooks(books, []), /not a published resource/);
  assert.throws(() => validateBooks([{ id: 'c', kind: 'livro' }], [fake('c', 'course', ['tecnologia'])]), /not a reference/);
  assert.throws(() => validateBooks([...books, ...books], [ref]), /twice/);
  assert.throws(() => validateBooks([{ id: 'atlas-x', kind: 'revista' as never }], [ref]), /unknown kind/);
});

test('the approved books are published references, and no candidate is one', () => {
  validateBooks(BOOK_CLASSIFICATIONS, publishedResources); // throws on a wrong classification
  const candidates = new Set([...STAGED_RESOURCES, ...GATEB_NEW_RESOURCES, ...MILITARY_L003_CANDIDATES].map((r) => r.id));
  const published = new Set(publishedResources.map((r) => r.id));
  for (const { id } of BOOK_CLASSIFICATIONS) assert.ok(published.has(id) || !candidates.has(id), id);
});

test('views: one address per path, which /cursos/ reads back', () => {
  assert.equal(viewHref('vestibulares'), '/cursos/?nivel=vestibular#cursos-vestibulares');
  for (const path of NAV_PATHS) {
    const [query, fragment] = viewHref(path).slice('/cursos/'.length).split('#');
    assert.equal(readState(query!).path, path);
    assert.equal(fragment, viewId(path));
  }
  assert.deepEqual(courseViews().map((v) => [v.id, v.count]), NAV_PATHS.map((path) => [`cursos-${path}`, countOf('cursos', path)]));
});

test('every page belongs to one environment, or to none', () => {
  for (const path of [...PATH_ORDER.map((p) => `/${p}/`), '/enem/', '/uerj/', '/cursos/', '/cursos/assistir/', '/materias/', '/materias/fisica/']) assert.equal(doorOf(path), 'courses', path);
  assert.equal(doorOf('/biblioteca/'), 'library');
  assert.equal(doorOf('/museu/'), 'museum');
  assert.equal(doorOf('/code/'), 'code');
  for (const page of ['/', '/buscar/', '/sobre/', '/ajuda/', '/pt/cursos/']) assert.equal(doorOf(page), null, page);
});
