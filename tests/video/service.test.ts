// The client of the search (src/lib/video/api.ts) and the function that answers it (services/youtube-api), joined: what one asks
// the other takes, and what it answers is read. Only YouTube is played by a stand-in, so this says nothing of the real key, of its
// quota, or of the function where it is hosted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../../src/lib/video/api.ts';
import { makeHandler } from '../../services/youtube-api/lib/youtube.mjs';
import '../../services/youtube-api/test/youtube.test.mjs';

const SITE = 'https://guilhermehrcst.github.io';
const V = 'aB3_-xYz901';
const L = 'PLabcdefghijklmnop0123456789';
const C = `UC${'a'.repeat(22)}`;
type Google = (url: URL) => [number, unknown];
function joined(google: Google, env: Record<string, string> = { YOUTUBE_API_KEY: 'not-a-key', VERCEL_ENV: 'preview' }) {
  const seen: URL[] = [];
  const time = { now: 1_800_000_000_000 };
  const handler = makeHandler({ env, now: () => time.now, fetcher: async (asked) => { const url = asked as URL; seen.push(url); const [status, body] = google(url); return new Response(JSON.stringify(body), { status }); } });
  const api = createApi('https://service.example', (url) => handler(new Request(url, { headers: { origin: SITE } })), () => time.now);
  return { api, seen, time };
}

test('a search of each kind goes to YouTube as it was asked, and its results are read', async () => {
  const ids = { video: { videoId: V }, playlist: { playlistId: L }, channel: { channelId: C } };
  for (const kind of ['video', 'playlist', 'channel'] as const) {
    const { api, seen } = joined(() => [200, { items: [{ id: { kind: `youtube#${kind}`, ...ids[kind] }, snippet: { title: 'Newton&#39;s &lt;b&gt; &amp;amp; ação', channelTitle: 'Física &amp; Cia' } }] }]);
    const answer = await api.search({ words: '  cálculo & limites ', kind, language: 'pt' });
    assert.ok(answer.ok);
    assert.deepEqual(answer.items, [{ kind, id: Object.values(ids[kind])[0], title: "Newton's <b> &amp; ação", author: kind === 'channel' ? '' : 'Física & Cia', duration: 0, count: 0 }], 'escaped once by YouTube, read once');
    assert.equal(seen[0]!.searchParams.get('q'), 'cálculo & limites');
    assert.equal(seen[0]!.searchParams.get('relevanceLanguage'), 'pt');
    assert.equal(seen[0]!.searchParams.has('key'), false);
  }
});

test('every language of the interface is one the function takes, and so is every length the client sends', async () => {
  const { LANGUAGES } = await import('../../src/i18n/languages.ts');
  for (const { code } of LANGUAGES) assert.ok((await joined(() => [200, { items: [] }]).api.search({ words: 'xy', kind: 'video', language: code.slice(0, 2) })).ok, code);
  assert.ok((await joined(() => [200, { items: [] }]).api.search({ words: 'ação '.repeat(80), kind: 'video', language: 'pt' })).ok);
});

test('the next page, however long its mark, is asked for with the mark that came', async () => {
  const mark = `CAUQAA${'x'.repeat(400)}=`;
  const { api, seen } = joined((url) => [200, { items: [], ...(!url.searchParams.has('pageToken') && { nextPageToken: mark }) }]);
  const first = await api.search({ words: 'funções', kind: 'video', language: 'pt' });
  assert.ok(first.ok && first.next === mark);
  const second = await api.search({ words: 'funções', kind: 'video', language: 'pt', page: first.next });
  assert.ok(second.ok && second.next === null);
  assert.equal(seen[1]!.searchParams.get('pageToken'), mark);
});

test('one video, the entries of a playlist, one channel; titles of these are not escaped, and are left as they are', async () => {
  const snippet = { title: 'AT&amp;T', channelTitle: 'Canal' };
  const video = await joined(() => [200, { items: [{ id: V, snippet, contentDetails: { duration: 'PT8M42S' }, status: { privacyStatus: 'public', embeddable: true } }] }]).api.look('video', V);
  assert.ok(video.ok);
  assert.deepEqual(video.items, [{ kind: 'video', id: V, title: 'AT&amp;T', author: 'Canal', duration: 522, count: 0 }]);
  const list = await joined(() => [200, { items: [V, 'privado0001'].map((videoId, i) => ({ snippet: { ...snippet, position: i }, contentDetails: { videoId }, status: { privacyStatus: i ? 'private' : 'public' } })) }]).api.look('playlist', L);
  assert.ok(list.ok);
  assert.deepEqual(list.items.map((i) => [i.kind, i.id]), [['video', V]]);
  const channel = await joined(() => [200, { items: [{ id: C, snippet }] }]).api.look('channel', C);
  assert.ok(channel.ok && channel.items[0]!.kind === 'channel');
});

test('what goes wrong is told apart: the quota, too many requests, not there, not answering, closed in production', async () => {
  const why = async (google: Google, env?: Record<string, string>) => { const a = await joined(google, env).api.look('playlist', L); return a.ok ? 'ok' : a.why; };
  assert.equal(await why(() => [403, { error: { errors: [{ reason: 'quotaExceeded' }] } }]), 'quota');
  assert.equal(await why(() => [404, {}]), 'gone');
  assert.equal(await why(() => [500, {}]), 'broken');
  assert.equal(await why(() => [200, {}], { VERCEL_ENV: 'production', YOUTUBE_API_KEY: 'not-a-key' }), 'broken');
  assert.equal(await why(() => [200, {}], { VERCEL_ENV: 'preview' }), 'broken', 'without a key');
  const { api, seen } = joined(() => [200, { items: [] }]);
  const answers = [];
  for (let i = 0; i < 12; i++) answers.push(await api.search({ words: `busca ${i}`, kind: 'video', language: 'pt' }));
  assert.deepEqual(answers.map((a) => (a.ok ? 'ok' : a.why)), [...Array(10).fill('ok'), 'busy', 'busy']);
  assert.equal(seen.length, 10, 'ten a minute reach YouTube, and no more');
});
