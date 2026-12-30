// Notes+ without a connection. It serves the files of this site and nothing else: it reads no page of the student,
// sends nothing, and answers only to requests this same site makes to itself.
// PAGES, CORE and LATER are written by scripts/offline.mjs from what was built.
const VERSION = '__VERSION__';
const PAGES = __PAGES__;
const CORE = __CORE__;
const LATER = __LATER__;
const PREFIX = 'paulex-notes-';
const NAME = PREFIX + VERSION;
const at = (path) => new URL(path, self.registration.scope).href;
/** Files whose name changes with their content: what is kept is right for ever. */
const lasting = new Set([...CORE, ...LATER].map(at));
const later = new Set(LATER.map(at));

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
    // What reads a PDF is large: it is kept from the first PDF on.
    const reads = LATER.length > 0 && (await Promise.all(LATER.map((path) => caches.match(at(path))))).some(Boolean);
    await Promise.all([...PAGES.map((p) => keep(cache, p, false)), ...CORE.map((p) => keep(cache, p, true)), ...(reads ? LATER.map((p) => keep(cache, p, true)) : [])]);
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
  if (answer.ok && answer.status === 200 && lasting.has(address)) {
    const copy = answer.clone();
    event.waitUntil((async () => {
      const cache = await caches.open(NAME);
      await cache.put(address, copy);
      if (later.has(address)) await Promise.all(LATER.map((p) => keep(cache, p, true)));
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
  else if (lasting.has(address)) event.respondWith(first(event, address));
});
