// The volumes: as many pages as the address knows, each with what its kind needs, and no date, name or place that is not checked elsewhere in the museum.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EXHIBITIONS, objectOf, SOURCES, sourcesOf } from '../../src/lib/museum/exhibitions.ts';
import { placeOf, readPlace, VOLUMES } from '../../src/lib/museum/state.ts';
import { LIBRARY, PEOPLE, readFor } from '../../src/lib/museum/volumes.ts';
import { COURSE, needed, REPORTED, trip } from '../../src/lib/museum/wind.ts';

test('the address knows each volume and its pages; what does not exist leads to the cover, or nowhere', () => {
  assert.deepEqual(Object.fromEntries(LIBRARY.map((v) => [v.id, v.pages.length])), VOLUMES);
  for (const v of LIBRARY) for (let page = 1; page <= v.pages.length; page++) assert.deepEqual(readPlace(placeOf({ volume: v.id, page })), { volume: v.id, page });
  for (const p of ['0', '6', '-1', '1e1', 'x', '']) assert.equal(readPlace(`?volume=mentes&pagina=${p}`)!.page, 1, p);
  for (const q of ['', '?volume=outro', '?volume=__proto__', '?volume=constructor', '?exposicao=atomo']) assert.equal(readPlace(q), null, q);
  assert.deepEqual(readPlace('', '#mentes-4'), { volume: 'mentes', page: 4 });
  assert.equal(readPlace('', '#mentes-4-fonte-airships'), null);
});
test('a volume opens with its cover and its index; a portrait says which object it was engraved from, and its file is lines and nothing else', () => {
  for (const v of LIBRARY) {
    assert.deepEqual(v.pages.slice(0, 2).map((p) => p.kind), ['cover', 'index']);
    for (const p of v.pages) if ('portrait' in p) {
      assert.match(objectOf(p.portrait.of).credit, /publicada em /i); assert.ok(p.portrait.alt.length > 30);
      assert.doesNotMatch(readFileSync(`public${p.portrait.src}`, 'utf8'), /<(?!\/?(?:svg|path|g)\b)|\bon\w+=|href|style/);
    }
  }
});
test('every date of the time is one the room has, and every part names its sources', () => {
  for (const p of LIBRARY.flatMap((v) => v.pages)) {
    for (const s of 'sections' in p ? p.sections : []) assert.ok(s.from.length, s.title);
    for (const id of readFor(p)) assert.ok(Object.hasOwn(SOURCES, id));
    if (p.kind !== 'timeline') continue;
    assert.deepEqual(p.people.map((x) => x.year), p.people.map((x) => x.year).sort((a, b) => a - b));
    for (const x of p.people) {
      const room = EXHIBITIONS.find((e) => e.id === x.room)!;
      assert.ok(x.year > p.from && x.year < p.to);
      assert.ok(room.moments.some((m) => m.when.includes(String(x.year))) || room.objects.some((o) => objectOf(o).date.includes(String(x.year))), `${x.name}, ${x.year}: not in ${x.room}`);
      assert.ok(sourcesOf(room).includes(x.from) || room.objects.some((o) => objectOf(o).source === SOURCES[x.from].url), `${x.name}: ${x.from} is not of ${x.room}`);
    }
  }
});
test('each person is found once, and by name', () => {
  assert.equal(new Set(PEOPLE.map((p) => p.name)).size, PEOPLE.length);
  for (const name of ['Ada Lovelace', 'César Lattes', 'Katherine Johnson', 'Niels Bohr', 'Roberto Ierusalimschy']) assert.ok(PEOPLE.some((p) => p.name === name && 'room' in p.at), name);
  assert.deepEqual(PEOPLE.find((p) => p.name === 'Alberto Santos-Dumont')!.at, { volume: 'mentes', page: 3 });
});
test('the wind: calm asks for 22, a wind always for more, and a wind as fast as the ship does not let it back', () => {
  assert.equal(needed(0), 22);
  for (let w = 1; w <= 60; w++) { assert.ok(needed(w) > needed(w - 1) && needed(w) > w); const t = trip(needed(w), w); assert.ok(Math.abs(t.total - COURSE.limit) < 1e-9 && t.inTime && t.back > t.out); }
  assert.equal(trip(20, 20).back, Infinity); assert.equal(trip(20, 30).inTime, false); assert.equal(trip(21.9, 0).inTime, false);
  assert.ok(Math.abs(REPORTED - 21.6) < 1e-9);
});
