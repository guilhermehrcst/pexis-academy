import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalPaths, LEGACY_REDIRECTS, MOVED, preparingPaths, routes } from '../src/lib/routes.ts';

// Written out by hand on purpose: an independent barrier against an accidental change to routes.ts
// (spec R10). scripts/verify-dist.mjs carries its own copy.
const CANONICAL = [
  '/', '/ensino-medio/', '/vestibulares/', '/enem/', '/uerj/', '/pre-militar/', '/ensino-superior/', '/tecnologia/', '/materias/',
  '/materias/matematica/', '/materias/portugues/', '/materias/redacao/',
  '/materias/fisica/', '/materias/quimica/', '/materias/biologia/',
  '/materias/historia/', '/materias/geografia/', '/materias/filosofia/', '/materias/sociologia/',
  '/materias/ingles/', '/materias/espanhol/',
  '/cursos/', '/cursos/assistir/', '/biblioteca/', '/museu/',
  // PCode, then Notes+.
  '/code/',
  '/notes/', '/notes/comecar/', '/notes/cursos/', '/notes/cursos/matematica/',
  '/notes/aulas/aritmetica/', '/notes/aulas/fracoes/', '/notes/aulas/razao-proporcao/', '/notes/aulas/porcentagem/', '/notes/aulas/equacoes/',
  '/notes/aulas/funcoes/', '/notes/aulas/geometria/', '/notes/aulas/probabilidade/', '/notes/aulas/estatistica/',
  '/notes/desafios/', '/notes/anotacoes/', '/notes/planejamento/', '/notes/biblioteca/', '/notes/laboratorio/', '/notes/revisao/',
  '/notes/flashcards/', '/notes/foco/', '/notes/simulado/', '/notes/progresso/', '/notes/dados/', '/notes/sistema/',
  '/buscar/', '/sobre/', '/ajuda/',
];

test('the 54 canonical routes, exactly and in a stable order', () => {
  assert.deepEqual(canonicalPaths(), CANONICAL);
  assert.deepEqual(canonicalPaths(), canonicalPaths());
});

test('the paths in preparation have pages but are not canonical (noindex, out of the sitemap)', () => {
  assert.deepEqual(preparingPaths(), ['/ensino-fundamental/']);
  for (const path of preparingPaths()) assert.ok(!canonicalPaths().includes(path), path);
  assert.equal(routes.objective('pre-militar'), '/pre-militar/');
  assert.equal(routes.objective('ensino-superior'), '/ensino-superior/');
});

test('every route is lowercase, unaccented, slash-terminated and unique', () => {
  for (const path of canonicalPaths()) assert.ok(/^\/([a-z]+(-[a-z]+)*\/)*$/.test(path), path);
  assert.equal(new Set(canonicalPaths()).size, canonicalPaths().length);
});

test('technology lives at /tecnologia/ only', () => {
  assert.equal(routes.subject('tecnologia'), '/tecnologia/');
  assert.equal(routes.objective('tecnologia'), '/tecnologia/');
  assert.ok(!canonicalPaths().includes('/materias/tecnologia/'));
  assert.equal(routes.subject('quimica'), '/materias/quimica/');
});

test('an unpublished topic has no route', () => {
  let threw = false;
  try { routes.topic('matematica', 'funcoes'); } catch { threw = true; }
  assert.ok(threw);
});

test('legacy routes redirect to existing canonical pages; the résumé is gone', () => {
  assert.deepEqual(LEGACY_REDIRECTS, {
    '/pt/': '/',
    '/courses/': '/materias/',
    '/pt/cursos/': '/materias/',
    '/courses/enem/': '/enem/',
    '/pt/cursos/enem/': '/enem/',
    '/courses/uerj/': '/uerj/',
    '/pt/cursos/uerj/': '/uerj/',
    '/notes/code/': '/code/',
  });
  for (const to of Object.values(LEGACY_REDIRECTS)) assert.ok(canonicalPaths().includes(to), to);
  assert.ok(!('/resume/' in LEGACY_REDIRECTS));
  assert.ok(!('/pt/curriculo/' in LEGACY_REDIRECTS));
});

test('a page that moved leads to where it went, and is a page no more', () => {
  assert.deepEqual(MOVED, { '/materiais/': '/biblioteca/' });
  for (const [from, to] of Object.entries(MOVED)) assert.ok(!canonicalPaths().includes(from) && canonicalPaths().includes(to), from);
});
