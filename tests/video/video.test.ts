import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addressOf, clock, hashOf, moment, pageIdOf, readAddress, readHash, videoOfPage } from '../../src/lib/video/address.ts';
import { clean, finished, fresh, going, isEmpty, isItem, isItemKey, KEPT, keyOfItem, newCourse, newItem, newList, newVideo, partOf, played, resumeAt, said, shows, together, VIEWS } from '../../src/lib/video/items.ts';
import { markerLine, markersOf, momentOf } from '../../src/lib/video/markers.ts';
import { channelUrl, coverSet, coverUrl, goodId, officialUrl, TEAM, watchPath } from '../../src/lib/video/team.ts';
import { SUBJECTS } from '../../src/lib/taxonomy.ts';
import { isId } from '../../src/lib/notes/model.ts';
import { createLibrary, memoryBacking } from '../../src/lib/notes/db.ts';
import { backup, readBackup, restore, type Read } from '../../src/lib/notes/backup.ts';
import { checked, toHtml, toMarkdown } from '../../src/lib/notes/convert.ts';

const V = 'aB3_-xYz901';
const W = 'zzzzzzzzzzz';
const DRAWERS = { math: () => '', ink: () => '', image: () => '', graph: () => '' };
const L = 'PLabcdefghijklmnop0123456789_-ABCD';

test('the three forms of address the brief asks for, and the others YouTube gives', () => {
  const video = { video: V, list: null, at: 0 };
  for (const a of [`https://www.youtube.com/watch?v=${V}`, `https://youtu.be/${V}`, `http://youtube.com/watch?v=${V}&feature=share`, `youtu.be/${V}?si=abc`, `https://m.youtube.com/watch?app=desktop&v=${V}`, `https://www.youtube.com/shorts/${V}`, `https://www.youtube.com/live/${V}`, `https://www.youtube.com/embed/${V}`, `  https://youtu.be/${V}\n`]) assert.deepEqual(readAddress(a), video, a);
  assert.deepEqual(readAddress(`https://www.youtube.com/playlist?list=${L}`), { video: null, list: L, at: 0 });
  assert.deepEqual(readAddress(`https://www.youtube.com/watch?v=${V}&list=${L}&index=3&t=522s`), { video: V, list: L, at: 522 });
});

test('nothing but YouTube, and nothing but an id, comes through', () => {
  for (const a of ['', 'funções do 2º grau', 'javascript:alert(1)', `https://youtube.com.evil.example/watch?v=${V}`, `https://evil.example/watch?v=${V}`, `https://evil.example/?u=https://youtu.be/${V}`, `https://www.youtube.com@evil.example/watch?v=${V}`, `https://user:pw@www.youtube.com/watch?v=${V}`,
    `https://www.youtube.com:8443/watch?v=${V}`, `ftp://www.youtube.com/watch?v=${V}`, `data:text/html,https://youtu.be/${V}`, 'https://www.youtube.com/watch?v=curto', `https://www.youtube.com/watch?v=${V}x`, 'https://www.youtube.com/watch?v="><script>', 'https://www.youtube.com/', 'https://www.youtube.com/@canal', `https://www.youtube.com/redirect?q=https://evil.example&v=${V}`, 'https://www.youtube.com/playlist?list=WL', `https://www.youtube.com/playlist?list=RD${V}xx`, `https://youtu.be/${V}`.padEnd(2100, 'x')]) assert.equal(readAddress(a), null, a);
  // What is not sound beside a sound id is dropped, and the id stays.
  assert.deepEqual(readAddress(`https://www.youtube.com/watch?v=${V}&list=<x>&t=ontem`), { video: V, list: null, at: 0 });
});

test('moments and clocks', () => {
  assert.deepEqual(['522', '522s', '8m42s', '1h2m3s', '1h', '', 'x', '-5', null].map(moment), [522, 522, 522, 3723, 3600, 0, 0, 0, 0]);
  assert.deepEqual([0, 9.9, 522, 865, 3723, Number.NaN, -3].map(clock), ['00:00', '00:09', '08:42', '14:25', '1:02:03', '00:00', '00:00']);
});

test('the address of the page is read back as it was written, and only it', () => {
  for (const p of [{ video: V, list: null, at: 0 }, { video: V, list: L, at: 522 }, { video: null, list: L, at: 0 }]) { assert.deepEqual(readHash(hashOf(p)), p); assert.deepEqual(readAddress(addressOf(p)), p); }
  for (const h of ['', '#', '#v=curto', '#v=%3Cscript%3E', '#lista=WL', '#funcoes']) assert.equal(readHash(h), null, h);
});

test('the page of notes of a video says which video it is, capitals included', () => {
  assert.ok(isId(pageIdOf(V)));
  assert.equal(videoOfPage(pageIdOf(V)), V);
  assert.notEqual(pageIdOf(V), pageIdOf(V.toLowerCase()));
  for (const id of ['aula-funcoes', 'video-', 'video-00', `${pageIdOf(V)}ff`, `video-${'00'.repeat(11)}`]) assert.equal(videoOfPage(id), null, id);
});

test('a marker is an ordinary link: it is saved, exported, and found again by its line', () => {
  const doc = { type: 'doc', content: [
    { type: 'paragraph', content: [...markerLine(V, 865).content!.slice(0, 1), { type: 'text', text: ' — Vértice' }] },
    { type: 'bullet_list', content: [{ type: 'list_item', content: [{ type: 'paragraph', content: [...markerLine(V, 522).content!, { type: 'text', text: 'Função quadrática' }] }] }] },
    markerLine(W, 3), markerLine(V, 0),
    { type: 'paragraph', content: [{ type: 'text', text: 'o vídeo', marks: [{ type: 'link', attrs: { href: addressOf({ video: V }) } }] }] },
  ] };
  const kept = checked(doc);
  assert.ok(kept, 'the notebook accepts it as it is');
  const found = markersOf(kept!.toJSON(), V);
  assert.deepEqual(found.map((m) => [m.at, m.label]), [[0, ''], [522, 'Função quadrática'], [865, 'Vértice']]);
  assert.match(toMarkdown(kept!), /\[14:25\]\(https:\/\/www\.youtube\.com\/watch\?v=aB3_-xYz901&t=865s\) — Vértice/);
  assert.match(toHtml(kept!, 'Página', DRAWERS), /href="https:\/\/www\.youtube\.com\/watch\?v=aB3_-xYz901&amp;t=865s"/);
  assert.equal(momentOf(`https://evil.example/watch?v=${V}&t=5s`), null);
});

test('time playing is counted, the place is kept, and the end starts again', () => {
  let v = newVideo(V, 1);
  v = played(v, 5, 5, 600);
  v = played(v, 10, 25, 600); // at double speed the place runs ahead of the clock
  assert.deepEqual([v.played, v.position, v.duration], [15, 25, 600]);
  v = played(v, -4, 900, 600);
  assert.deepEqual([v.played, v.position], [15, 600]);
  assert.equal(resumeAt(v), 0);
  assert.equal(resumeAt({ ...v, position: 300 }), 300);
  assert.equal(partOf({ ...v, position: 150 }), 0.25);
  assert.equal(v.doneAt, null, 'reaching a place is not finishing');
});

test('what was said by YouTube is forgotten after thirty days; what the student wrote is not', () => {
  const v = newVideo(V, 0, { name: 'Minha aula', said: said(' Título\n\u202eoculto ', 'Canal', 1000) });
  assert.deepEqual(v.said, { title: 'Título oculto', author: 'Canal', at: 1000 });
  assert.equal(fresh(v, 1000 + KEPT).said?.title, 'Título oculto');
  const later = fresh(v, 1001 + KEPT);
  assert.deepEqual([later.said, later.name], [null, 'Minha aula']);
  assert.equal(said('', 'Canal', 1), null);
  assert.equal(clean({}), '');
});

test('views: what is under way, done, kept and added', () => {
  const a = newVideo(V, 1, { played: 3, openedAt: 5, from: 'address' });
  const b = newVideo(W, 1, { played: 3, doneAt: 9, openedAt: 6, favorite: true });
  const l = newList(L, 1, { videos: [V, W], openedAt: 4, from: 'address' });
  const done = finished([a, b, l]);
  const see = (view: Parameters<typeof shows>[1]) => [a, b, l].filter((i) => shows(i, view, done)).map((i) => i.id);
  assert.deepEqual([see('all'), see('doing'), see('done'), see('favorite'), see('added')], [[V, W, L], [V, L], [W], [W], [V, L]]);
  assert.ok(shows(l, 'done', new Set([V, W])));
  assert.deepEqual(going([a, b, l]).map((i) => i.id), [V, L]);
  assert.deepEqual(going([{ ...a, list: L }, b, l]).map((i) => i.id), [L], 'the playlist speaks for its video');
});

test('a course is kept by its id: opened, done, saved, for later and favorite are five different things', () => {
  const c = newCourse('mit-1806', 5);
  const none = new Set<string>();
  const views = (i: Parameters<typeof shows>[0]) => VIEWS.filter((v) => shows(i, v, none));
  assert.ok(isItem(c) && isItemKey(keyOfItem(c)) && isEmpty(c));
  assert.deepEqual(views(c), ['all']);
  assert.deepEqual(views({ ...c, saved: true }), ['all', 'saved'], 'kept is not opened: it is not in the history');
  assert.deepEqual(views({ ...c, openedAt: 9 }), ['all', 'doing', 'history']);
  assert.deepEqual(views({ ...c, openedAt: 9, doneAt: 10, later: true }), ['all', 'done', 'later', 'history']);
  assert.deepEqual(newItem('course', 'mit-1806', 5), c);
  for (const id of ['', 'MIT', '../x', 'a'.repeat(65)]) assert.ok(!isItem({ ...c, id }), id);
  const both = together({ ...c, openedAt: 9, saved: true }, { ...c, doneAt: 10, later: true });
  assert.deepEqual([both.saved, both.later, both.favorite, both.openedAt, both.doneAt], [true, true, false, 9, 10]);
});

test('a record that is not sound is refused', () => {
  const v = newVideo(V, 1);
  assert.ok(isItem(v) && isItem(newList(L, 1)));
  for (const bad of [null, [], {}, { ...v, id: 'x' }, { ...v, position: -1 }, { ...v, position: Number.POSITIVE_INFINITY }, { ...v, played: '3' }, { ...v, subject: 'alquimia' }, { ...v, subject: 'toString' }, { ...v, from: 'ad' }, { ...v, name: 'x'.repeat(201) }, { ...v, list: 'WL' }, { ...v, kind: 'playlist' }, { ...newList(L, 1), videos: ['x'] }, { ...newList(L, 1), videos: Array(201).fill(V) }]) assert.equal(isItem(bad), false, JSON.stringify(bad)?.slice(0, 80));
});

const library = () => createLibrary(memoryBacking());
test('the notebook keeps videos beside the other preferences, and erases them with everything', async () => {
  const lib = library();
  await lib.setPref('order', 'name');
  await lib.setPref('video:estranho', { x: 1 });
  await lib.changeItem(`video:${V}`, (there) => { assert.equal(there, null); return newVideo(V, 1); });
  // Two tabs at once: neither undoes the other.
  await Promise.all([lib.changeItem(`video:${V}`, (i) => ({ ...i!, favorite: true })), lib.changeItem(`video:${V}`, (i) => played(i as ReturnType<typeof newVideo>, 5, 5, 60))]);
  const [v] = await lib.items();
  assert.equal((await lib.items()).length, 1);
  assert.ok(v?.kind === 'video' && v.favorite && v.position === 5);
  await assert.rejects(lib.changeItem(`video:${V}`, () => newVideo(W, 1)));
  await assert.rejects(lib.changeItem(`video:${V}`, (i) => ({ ...i!, addedAt: -1 })));
  assert.equal(await lib.pref('order'), 'name');
  await lib.changeItem(`video:${V}`, () => null);
  assert.deepEqual(await lib.items(), []);
  await lib.changeItem(`video:${V}`, () => newVideo(V, 1));
  await lib.eraseAll();
  assert.deepEqual(await lib.items(), []);
});

test('a backup takes the videos, brings them back without undoing what is here, and one made before them is whole', async () => {
  const from = library();
  await from.changeItem(`video:${V}`, () => newVideo(V, 1, { position: 40, duration: 100, played: 50, openedAt: 10, doneAt: 8 }));
  await from.changeItem(`playlist:${L}`, () => newList(L, 1, { videos: [V, W], now: W }));
  const file = [...backup(await from.everything())].join('');
  const read = readBackup(file) as Read;
  assert.equal(read.damaged, 0);
  const empty = library();
  assert.equal((await restore(empty, read)).videos, 2);
  assert.deepEqual(await empty.items(), await from.items());
  assert.equal((await restore(empty, read)).videos, 0, 'twice changes nothing');
  const used = library();
  await used.changeItem(`video:${V}`, () => newVideo(V, 5, { position: 70, duration: 100, played: 20, openedAt: 30, name: 'Minha' }));
  await restore(used, read);
  const v = (await used.items()).find((i) => i.kind === 'video')!;
  assert.ok(v.kind === 'video');
  assert.deepEqual([v.position, v.played, v.doneAt, v.name, v.addedAt], [70, 50, 8, 'Minha', 1]);
  const { videos: _none, ...before } = JSON.parse(file) as Record<string, unknown>;
  assert.equal((readBackup(JSON.stringify(before)) as Read).damaged, 0);
  assert.equal((readBackup(JSON.stringify({ ...before, videos: [{ kind: 'video', id: 'x' }] })) as Read).damaged, 1);
  assert.equal((readBackup(JSON.stringify({ ...before, videos: 'x' })) as Read).damaged, 1);
});
test('two records of one thing lose nothing', () => {
  const a = newVideo(V, 1, { openedAt: 5, position: 5, favorite: true });
  const b = newVideo(V, 1, { openedAt: 9, position: 90, subject: 'fisica' });
  assert.deepEqual(together(a, b), together(b, a));
  assert.deepEqual([together(a, b).favorite, together(a, b).subject, (together(a, b) as typeof a).position], [true, 'fisica', 90]);
});

test('what the team chose: every field, an official address, a day that has passed, nothing twice', () => {
  assert.ok(TEAM.length >= 30);
  for (const p of TEAM) {
    assert.ok(goodId(p), p.id);
    for (const text of [p.title, p.channel, p.author]) assert.equal(clean(text), text, `${p.id}: ${text}`);
    assert.ok(p.title && p.channel && p.author);
    assert.match(officialUrl(p), /^https:\/\/www\.youtube\.com\/(watch\?v=|playlist\?list=)[\w-]+$/);
    assert.match(channelUrl(p), /^https:\/\/www\.youtube\.com\/@[\w.-]+$/);
    assert.match(watchPath(p), /^\/cursos\/assistir\/#(v|lista)=[\w-]+$/);
    assert.match(coverUrl(p.cover), /^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/mqdefault\.jpg$/);
    // A browser can choose: no card has to ask for the picture of 1280 because the only other one is too small.
    assert.deepEqual([...coverSet(p.cover, p.wide).matchAll(/(\w+)\.jpg (\d+)w/g)].map((m) => m.slice(1).join(' ')), ['mqdefault 320', 'hqdefault 480', ...(p.wide ? ['sddefault 640', 'hq720 1280'] : [])]);
    assert.ok(p.subject === null || p.subject in SUBJECTS);
    assert.match(p.verified, /^\d{4}-\d\d-\d\d$/);
    assert.ok(Date.parse(p.verified) <= Date.now() + 86_400_000, p.verified);
  }
  assert.equal(new Set(TEAM.map((p) => p.id)).size, TEAM.length);
});
