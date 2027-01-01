// What the museum says it shows: every object has where it came from and under which terms, every text a source, every relation a real place.
import assert from 'node:assert/strict';
import { statSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DEPARTMENTS, EXHIBITIONS, OBJECTS, objectOf, PASSING, SOURCES, sourcesOf } from '../../src/lib/museum/exhibitions.ts';
import { EXHIBITIONS as IDS, queryOf, readState } from '../../src/lib/museum/state.ts';
import { LIBRARY, readFor } from '../../src/lib/museum/volumes.ts';
import { WORKS } from '../../src/lib/library/works.ts';
import { publishedResources } from '../../src/lib/learning-resources.ts';

test('the rooms are the ones the address knows, each in a department, with neighbours that exist', () => {
  assert.deepEqual(EXHIBITIONS.map((e) => e.id).sort(), [...IDS].sort());
  for (const e of EXHIBITIONS) {
    assert.ok(DEPARTMENTS.includes(e.department), e.id);
    assert.ok(e.near.length > 0 && e.near.every((n) => n !== e.id && IDS.includes(n)), e.id);
    assert.ok(e.sections.length > 0 && e.moments.length > 0 && e.limits.length > 40, `${e.id} says what its model leaves out`);
  }
  for (const p of PASSING) assert.ok(IDS.includes(p.exhibition) && DEPARTMENTS.includes(p.department));
});
test('every part of a text names its sources, and no source is left without a use', () => {
  // A source is read by a room, or is the page a picture came from.
  const pictures = new Set(OBJECTS.map((o) => o.source));
  const used = new Set<string>(Object.entries(SOURCES).filter(([, s]) => pictures.has(s.url)).map(([id]) => id));
  for (const e of EXHIBITIONS) {
    for (const s of e.sections) assert.ok(s.from.length > 0, `${e.id}: ${s.title}`);
    for (const id of sourcesOf(e)) { assert.ok(Object.hasOwn(SOURCES, id), `${e.id} → ${id}`); used.add(id); }
  }
  for (const p of LIBRARY.flatMap((v) => v.pages)) for (const id of readFor(p)) { assert.ok(Object.hasOwn(SOURCES, id), `${p.title} → ${id}`); used.add(id); }
  assert.deepEqual(Object.keys(SOURCES).filter((id) => !used.has(id)), []);
  for (const s of Object.values(SOURCES)) assert.equal(new URL(s.url).protocol, 'https:');
});
test('every object has its label whole, and its picture is a file of the size it says', () => {
  assert.equal(new Set(OBJECTS.map((o) => o.id)).size, OBJECTS.length);
  for (const o of OBJECTS) {
    for (const k of ['title', 'author', 'date', 'institution', 'credit', 'alt', 'text'] as const) assert.ok(o[k].trim(), `${o.id}: ${k}`);
    assert.ok(o.licence === 'nasa' || o.licence === 'pd', o.id);
    assert.equal(o.licence === 'nasa', /(^|\.)nasa\.gov$/.test(new URL(o.source).hostname), `${o.id}: the terms are the source's`);
    assert.ok(new Date(o.checked).getTime() > 0, o.id);
    const file = `public${o.image.src}`;
    assert.ok(statSync(file).size > 2000, file);
    assert.equal(String.fromCharCode(...readFileSync(file).subarray(8, 12)), 'WEBP');
    assert.ok(EXHIBITIONS.some((e) => e.objects.includes(o.id)), `${o.id} is in a room`);
  }
  for (const e of EXHIBITIONS) for (const id of e.objects) assert.ok(objectOf(id), id);
});
test('a room leads to works of the library and to courses that exist', () => {
  for (const e of EXHIBITIONS) {
    for (const id of e.works) assert.ok(WORKS.some((w) => w.id === id), `${e.id} → ${id}`);
    for (const id of e.courses) assert.ok(publishedResources.some((r) => r.id === id), `${e.id} → ${id}`);
  }
});
test('the address: only known rooms, an object only inside a room, and the fragment of a page without script', () => {
  assert.deepEqual(readState('?exposicao=sistema-solar&objeto=saturno'), { exhibition: 'sistema-solar', object: 'saturno' });
  assert.deepEqual(readState('?exposicao=nao-existe&objeto=saturno'), { exhibition: null, object: null });
  assert.deepEqual(readState('?objeto=saturno'), { exhibition: null, object: null });
  assert.equal(readState('', '#atomo').exhibition, 'atomo');
  assert.equal(readState('?exposicao=dinossauros', '#atomo').exhibition, 'dinossauros');
  for (const id of IDS) assert.equal(readState(queryOf({ exhibition: id })).exhibition, id);
  assert.equal(queryOf({}), '');
});
