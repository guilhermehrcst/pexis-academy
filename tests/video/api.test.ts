// The client of the search, against answers written here. No test reaches YouTube or the function on Vercel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi, lasting, readAnswer, type Ask } from '../../src/lib/video/api.ts';

const V = 'aB3_-xYz901';
const L = 'PLabcdefghijklmnop0123456789';
const C = `UC${'a'.repeat(22)}`;
const reply = (status: number, body: unknown, headers: Record<string, string> = {}) => ({ ok: status < 400, status, headers: new Headers(headers), json: async () => { if (body === undefined) throw new SyntaxError('not json'); return body; } });
const one = { items: [{ id: V, title: 'Aula', channelTitle: 'Canal' }] };
function world(answers: (ReturnType<typeof reply> | Error | 'never')[]) {
  const asked: string[] = [];
  const time = { now: 1_000_000 };
  const ask: Ask = (url, { signal }) => new Promise((ok, no) => {
    asked.push(url);
    const a = answers[Math.min(asked.length, answers.length) - 1]!;
    signal.addEventListener('abort', () => no(new DOMException('aborted', 'AbortError')));
    if (a === 'never') return;
    setTimeout(() => (a instanceof Error ? no(a) : ok(a)), 1);
  });
  return { asked, time, api: createApi('https://api.example', ask, () => time.now) };
}

test('the addresses are the ones of the contract, with what was typed kept as a value', async () => {
  const { api, asked } = world([reply(200, one)]);
  await api.search({ words: 'cálculo & limites', kind: 'playlist', language: 'pt' });
  await api.search({ words: 'x', kind: 'video', language: '', page: 'CAUQAA' });
  await api.look('video', V);
  await api.look('playlist', L);
  await api.look('channel', C);
  assert.deepEqual(asked, ['https://api.example/api/youtube?mode=search&q=c%C3%A1lculo+%26+limites&type=playlist&language=pt', 'https://api.example/api/youtube?mode=search&q=x&type=video&pageToken=CAUQAA',
    `https://api.example/api/youtube?mode=video&id=${V}`, `https://api.example/api/youtube?mode=playlist&id=${L}`, `https://api.example/api/youtube?mode=channel&id=${C}`]);
});

test('an answer is read field by field: ids by shape, text as text, the rest left out', () => {
  const raw = readAnswer({ nextPageToken: 'CAUQAA', items: [
    { id: { kind: 'youtube#video', videoId: V }, snippet: { title: 'Função\u0000 <b>x</b>', channelTitle: 'Canal' } }, { id: { kind: 'youtube#video', videoId: '"><img' }, snippet: { title: 'mau' } },
    { id: { videoId: V }, snippet: { title: 'repetido' } }, null, 'x', { id: V }] }, 'video')!;
  assert.deepEqual(raw, { next: 'CAUQAA', items: [{ kind: 'video', id: V, title: 'Função <b>x</b>', author: 'Canal', duration: 0, count: 0 }] });
  assert.deepEqual(readAnswer({ data: [{ playlistId: L, title: 'Lista', channelTitle: 'Canal', itemCount: 12 }] }, 'playlist')!.items, [{ kind: 'playlist', id: L, title: 'Lista', author: 'Canal', duration: 0, count: 12 }]);
  assert.deepEqual(readAnswer({ items: [{ snippet: { title: 'Parte 1', resourceId: { kind: 'youtube#video', videoId: V } } }] }, 'video')!.items[0]!.id, V, 'an entry of a playlist');
  assert.equal(readAnswer({ item: { id: V, title: 'Uma', duration: 'PT8M42S' } }, 'video')!.items[0]!.duration, 522);
  for (const bad of [null, 'x', [], {}, { items: 'x' }]) assert.equal(readAnswer(bad, 'video'), null);
  assert.equal(readAnswer({ items: [], nextPageToken: '<x>' }, 'video')!.next, null);
  assert.deepEqual(['PT1H2M3S', 'P1DT1S', 90, 'x', -1, null].map(lasting), [3723, 86401, 90, 0, 0, 0]);
});

test('the same question is asked once: while it is under way, and for five minutes after', async () => {
  const { api, asked, time } = world([reply(200, one)]);
  const q = { words: 'a', kind: 'video', language: 'pt' } as const;
  const [a, b] = await Promise.all([api.search(q), api.search(q)]);
  assert.ok(a.ok && b.ok);
  await api.search(q);
  assert.equal(asked.length, 1);
  time.now += 5 * 60_000;
  await api.search(q);
  assert.equal(asked.length, 2);
});

test('a new search drops the one before it', async () => {
  const { api } = world(['never', reply(200, one)]);
  const first = api.search({ words: 'a', kind: 'video', language: '' });
  const second = api.search({ words: 'ab', kind: 'video', language: '' });
  assert.deepEqual(await first, { ok: false, why: 'dropped' });
  assert.equal((await second).ok, true);
});

test('429 closes the door for as long as it was asked, for every question; then it opens', async () => {
  const { api, asked, time } = world([reply(429, {}, { 'retry-after': '30' }), reply(200, one)]);
  assert.deepEqual(await api.look('video', V), { ok: false, why: 'busy', wait: 30 });
  time.now += 10_000;
  assert.deepEqual(await api.search({ words: 'x', kind: 'video', language: '' }), { ok: false, why: 'busy', wait: 20 });
  assert.equal(asked.length, 1);
  time.now += 20_000;
  assert.equal((await api.look('video', V)).ok, true);
});

test('each failure is told from the others, and none is kept', async () => {
  for (const [answer, why] of [[reply(403, { error: { code: 'quotaExceeded' } }), 'quota'], [reply(429, { error: 'QUOTA_EXCEEDED' }), 'quota'], [reply(403, { error: 'forbidden' }), 'broken'], [reply(404, {}), 'gone'], [reply(500, {}), 'broken'], [reply(200, undefined), 'broken'], [reply(200, { items: 3 }), 'broken'], [new TypeError('net'), 'offline']] as const) {
    const { api, asked } = world([answer]);
    const r = await api.look('video', V);
    assert.equal(!r.ok && r.why, why);
    await api.look('video', V);
    assert.equal(asked.length, why === 'quota' ? 1 : 2);
  }
});
