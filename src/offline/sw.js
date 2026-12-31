// Notes+, or PCode, without a connection: each has this worker over its own addresses, with its own cache. It serves the files of this site and nothing else: it reads no page of the student,
// sends nothing, and answers only to requests this same site makes to itself.
// PREFIX, PAGES, CORE, LATER, RUNTIMES and WORDS are written by scripts/offline.mjs from what was built.
const VERSION = '__VERSION__';
const PAGES = __PAGES__;
const CORE = __CORE__;
const LATER = __LATER__;
/** What runs each language of PCode, kept once that language has run. */
const RUNTIMES = __RUNTIMES__;
/** The texts of each language: kept, all of one, from the first page read in it. */
const WORDS = __WORDS__;
const PREFIX = '__PREFIX__';
const NAME = PREFIX + VERSION;
const at = (path) => new URL(path, self.registration.scope).href;
/** Kept by name, and new with each version: the pages, and what picks the theme and the language before the first paint. */
const named = new Set(PAGES.map(at));
/** Files whose name changes with their content: what is kept is right for ever. */
const lasting = new Set([...CORE, ...LATER, ...RUNTIMES.flat(), ...Object.values(WORDS).flat()].map(at));
/** What comes together: once one of these is asked for, all are kept. */
const together = [LATER, ...RUNTIMES, ...Object.values(WORDS)];
const groupOf = new Map(together.flatMap((group) => group.map((path) => [at(path), group])));
/** The faces of other scripts are in dozens of parts: each is kept as a page uses it. */
const isFace = (address) => /\/_astro\/noto-sans-[^/]+\.woff2$/.test(address);

/** Puts a file in this version's cache, from an older version's when it has it. */
async function keep(cache, path, fixed) {
  const url = at(path);
  if (await cache.match(url)) return;
  const old = fixed ? await caches.match(url) : null;
  const answer = old ?? await fetch(url, { cache: fixed ? 'default' : 'reload' });
  if (!answer.ok || answer.redirected) throw new Error(path);
  await cache.put(url, answer);
}
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(NAME);
    // Of what is kept only on use (what reads a PDF, a language), a new version keeps what the one before had: by name without the hash.
    const had = (await Promise.all((await caches.keys()).filter((name) => name.startsWith(PREFIX)).map(async (name) => (await (await caches.open(name)).keys()).map((r) => r.url)))).flat();
    const stem = (address) => address.replace(/\.[^./]+\.(\w+)$/, '.$1');
    const used = new Set(had.map(stem));
    const again = together.filter((group) => group.some((path) => used.has(stem(at(path))))).flat();
    await Promise.all([...PAGES.map((p) => keep(cache, p, false)), ...[...CORE, ...again].map((p) => keep(cache, p, true)), ...had.filter(isFace).map((url) => keep(cache, url, true))]);
    // Safe to take over at once: the version before stays, so a page that is open still finds its own files.
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const mine = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== NAME);
    await Promise.all(mine.slice(0, -1).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});
/** The network, unless it takes too long and there is a page to show meanwhile. */
async function newest(event, address) {
  const kept = await (await caches.open(NAME)).match(address);
  const asked = fetch(event.request);
  if (!kept) return asked;
  const late = new Promise((done) => setTimeout(() => done(kept.clone()), 4000));
  return Promise.race([asked.then((r) => (r.status >= 500 ? kept.clone() : r), () => kept.clone()), late]);
}
async function first(event, address) {
  const kept = await caches.match(address);
  if (kept) return kept;
  const answer = await fetch(event.request);
  if (answer.ok && answer.status === 200 && (lasting.has(address) || isFace(address))) {
    const copy = answer.clone();
    event.waitUntil((async () => {
      const cache = await caches.open(NAME);
      await cache.put(address, copy);
      await Promise.all((groupOf.get(address) ?? []).map((p) => keep(cache, p, true)));
    })().catch(() => { /* asked again next time */ }));
  }
  return answer;
}
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const address = url.origin + url.pathname;
  if (request.mode === 'navigate') { if (address.startsWith(self.registration.scope)) event.respondWith(newest(event, address)); }
  else if (named.has(address)) event.respondWith(newest(event, address));
  else if (lasting.has(address) || isFace(address)) event.respondWith(first(event, address));
});
