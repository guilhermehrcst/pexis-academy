// The Performance Gate: how long each environment takes to show, to hold still and to answer, in five sizes of screen, against the built dist/.
//   npm run build && npm run gate:performance                 all of it, 3 rounds
//   node tests/gate/performance.mjs --perfis=fhd,4k --rodadas=1 --ambientes=home,code
//   DIST=/another/dist node tests/gate/performance.mjs        another build, to compare
//   --saida=FILE                                              JSON there, and the same in Markdown beside it
// The network and the processor are simulated by Chromium (CDP). It is a laboratory on one machine: the numbers are for comparing builds and for
// finding what is slow, and say nothing of a physical device. Frames are drawn by software here, so 60 FPS stays "not known" whatever they say.
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { cpus } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { LIMITS, LOST, median, PROFILES, within } from './criteria.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const said = (name, other) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? other;
const DIST = process.env.DIST ? join(process.env.DIST, '/') : fileURLToPath(new URL('../../dist/', import.meta.url));
const BASE = '/pexis-academy';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
const SQUEEZED = new Set(['.html', '.js', '.mjs', '.css', '.svg', '.json', '.webmanifest', '.wasm']);

// As GitHub Pages serves it: text squeezed, ten minutes of cache.
const squeezed = new Map();
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.startsWith(`${BASE}/`) ? join(DIST, normalize(path.slice(BASE.length))) : '';
  if (file && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(DIST) || !existsSync(file)) { res.writeHead(404).end(); return; }
  const head = { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' };
  if (!SQUEEZED.has(extname(file))) { res.writeHead(200, { ...head, 'content-length': statSync(file).size }); createReadStream(file).pipe(res); return; }
  if (!squeezed.has(file)) squeezed.set(file, gzipSync(readFileSync(file)));
  const bytes = squeezed.get(file);
  res.writeHead(200, { ...head, 'content-encoding': 'gzip', 'content-length': bytes.length }).end(bytes);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;

/** The first of these that can be seen, used as a person would. */
const use = async (page, ...selectors) => {
  for (const s of selectors) { const one = page.locator(`${s} >> visible=true`).first(); if (await one.isVisible()) { await one.click(); return true; } }
  return false;
};
const type = async (page, text) => { for (const letter of text) { await page.keyboard.type(letter); await page.waitForTimeout(40); } };
const search = async (page, text) => { await use(page, '[data-search-open]', 'input[data-search-field]'); await type(page, text); };
/** Where, and what a student does there. */
const ENVIRONMENTS = {
  home: ['/', async (p) => { await use(p, '[data-burger]', 'summary[data-search-link]'); await type(p, 'luz'); await p.keyboard.press('Escape'); await use(p, '[data-demo-scene="3"]'); }],
  cursos: ['/cursos/', async (p) => { await search(p, 'fisica'); await p.keyboard.press('Escape'); await use(p, '[data-more-filters]'); }],
  assistir: ['/cursos/assistir/#v=ClFyG_x2-9k', async (p) => { await use(p, '[data-mark]', '[data-share]'); }],
  biblioteca: ['/biblioteca/', async (p) => { await use(p, '[data-view=list]'); await use(p, '[data-view=grid]'); await search(p, 'machado'); }],
  museu: ['/museu/', async (p) => { await use(p, '.mu-plan a'); }],
  volume: ['/museu/?volume=mentes&pagina=3', async (p) => { await use(p, 'a[data-leaf]:has-text("Contra o vento")', '[data-leaf]'); }],
  notes: ['/notes/', async (p) => { await use(p, '[data-side-toggle]'); await use(p, '[data-find-open]'); await type(p, 'vetor'); }],
  editor: ['/notes/anotacoes/', async (p) => { await use(p, '[data-new]', 'button:has-text("Nova página")'); await p.locator('.ed-doc').waitFor({ timeout: 8000 }); await p.locator('.ed-doc').click(); await type(p, 'A derivada mede a variação'); }],
  code: ['/code/', async (p) => { await use(p, '[data-start-new]'); }],
  ide: ['/code/#linguagem=python', async (p) => { await p.locator('[data-code-body][data-ready] .cm-content').first().click(); await type(p, 'print(1 + 1)'); }],
};

const watch = () => {
  const seen = { lcp: null, cls: 0, inputs: {}, long: 0, blocked: 0 };
  window.gate = seen;
  const on = (type, each, more = {}) => { try { new PerformanceObserver((l) => l.getEntries().forEach(each)).observe({ type, buffered: true, ...more }); } catch { /* this browser does not tell it */ } };
  on('largest-contentful-paint', (e) => { seen.lcp = e.startTime; });
  // Shifts in windows of at most 5 s with less than 1 s between them: the worst window is the score.
  let sum = 0, first = 0, last = 0;
  on('layout-shift', (e) => { if (e.hadRecentInput) return; if (e.startTime - last > 1000 || e.startTime - first > 5000) { sum = 0; first = e.startTime; } last = e.startTime; sum += e.value; seen.cls = Math.max(seen.cls, sum); });
  on('event', (e) => { if (e.interactionId) seen.inputs[e.interactionId] = Math.max(seen.inputs[e.interactionId] ?? 0, e.duration); }, { durationThreshold: 16 });
  on('longtask', (e) => { seen.long++; seen.blocked += Math.max(0, e.duration - 50); });
};
/** Down the page and back for a second and a half, counting what came between one frame and the next. */
const scroll = () => new Promise((done) => {
  const between = []; const start = performance.now(); let last = start;
  const reach = Math.min(2400, document.documentElement.scrollHeight - innerHeight);
  const step = (now) => {
    between.push(now - last); last = now;
    const t = (now - start) / 1500;
    if (t >= 1) { scrollTo(0, 0); done(between.slice(1)); return; }
    scrollTo({ top: reach * (1 - Math.abs(2 * t - 1)), behavior: 'instant' });
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});

const only = (name, all) => { const some = said(name); return some ? some.split(',').filter((s) => all.includes(s) || (() => { throw new Error(`--${name}: ${s}?`); })()) : all; };
const profiles = only('perfis', Object.keys(PROFILES));
const places = only('ambientes', Object.keys(ENVIRONMENTS));
const rounds = Number(said('rodadas', 3));
const browser = await chromium.launch();
const version = browser.version();

async function visit(name, profile) {
  const { width, height, dpr, mobile, net, cpu } = PROFILES[profile];
  const [path, act] = ENVIRONMENTS[name];
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile, locale: 'pt-BR', serviceWorkers: 'block' });
  // Covers of videos are another site's: outside what this measures, and outside this machine.
  await context.route((url) => url.origin !== origin && /^https?:$/.test(url.protocol), (route) => route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  let bytes = 0, requests = 0;
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; requests++; });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: net.rtt, downloadThroughput: net.down * 125_000, uploadThroughput: net.up * 125_000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.addInitScript(watch);
  const out = { faults: [] };
  try {
    await page.goto(`${origin}${BASE}${path}`, { waitUntil: 'load', timeout: 45_000 });
    // What is drawn late counts too: nothing is read before half a second without requests, and then some.
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(mobile ? 1200 : 600);
    Object.assign(out, { bytes, requests });
    // Read before anything scrolls: the metric ends when a person scrolls, and a script that does it would count what was far below.
    out.lcp = await page.evaluate(() => window.gate.lcp);
    const frames = await page.evaluate(scroll);
    out.frames = frames.length; out.lost = frames.filter((f) => f > LOST).length / frames.length;
    Object.assign(out, await page.evaluate(() => ({ css: `${innerWidth}×${innerHeight}`, dpr: devicePixelRatio, over: document.documentElement.scrollWidth - innerWidth })));
    await act(page);
    await page.waitForTimeout(350);
    Object.assign(out, await page.evaluate(() => { const g = window.gate; const all = Object.values(g.inputs); return { cls: g.cls, inp: all.length ? Math.max(...all) : null, long: g.long, blocked: g.blocked }; }));
    if (profile === '4k') { const shot = await page.screenshot(); out.drawn = `${shot.readUInt32BE(16)}×${shot.readUInt32BE(20)}`; }
  } catch (error) { out.faults.push(String(error.message).split('\n')[0]); }
  await context.close();
  return out;
}

const results = [];
for (const profile of profiles) for (const place of places) {
  const all = [];
  for (let i = 0; i < rounds; i++) all.push(await visit(place, profile));
  const of = (key) => median(all.map((r) => r[key]));
  const row = { profile, place, lcp: of('lcp'), cls: of('cls'), inp: of('inp'), long: of('long'), blocked: of('blocked'), kb: of('bytes') === null ? null : of('bytes') / 1024, requests: of('requests'), lost: of('lost'), frames: of('frames'), over: of('over'), css: all[0].css ?? null, dpr: all[0].dpr ?? null, drawn: all[0].drawn ?? null, faults: [...new Set(all.flatMap((r) => r.faults))] };
  row.ok = Object.fromEntries(Object.entries(LIMITS).map(([k, limit]) => [k, row.faults.length ? null : within(row[k], limit)]));
  results.push(row);
  console.log(`${profile.padEnd(8)} ${place.padEnd(11)} LCP ${row.lcp?.toFixed(0) ?? '?'} ms  CLS ${row.cls?.toFixed(3) ?? '?'}  INP ${row.inp ?? '?'} ms  ${row.kb?.toFixed(0) ?? '?'} KB  lost ${row.lost === null ? '?' : (row.lost * 100).toFixed(0)}%${row.faults.length ? `  FAULT ${row.faults.join('; ')}` : ''}`);
}
await browser.close(); server.close();

const report = { when: new Date().toISOString(), browser: `Chromium ${version}`, machine: `${cpus().length} × ${cpus()[0].model}`, rounds, limits: LIMITS, profiles: Object.fromEntries(profiles.map((p) => [p, PROFILES[p]])), results,
  // What no run on this machine can tell.
  unknown: { fps60: 'quadros desenhados por software: inconclusivo', hz120: 'nenhuma tela de 120 Hz: inconclusivo', physical4k: '3840×2160 pixels desenhados sem tela: o tamanho foi medido, a placa e o monitor não' } };
const word = (v) => (v === true ? 'sim' : v === false ? '**não**' : 'não medido');
const table = ['| Perfil | Ambiente | LCP (ms) | CLS | INP (ms) | KB | Pedidos | Bloqueio (ms) | Quadros longos¹ | No limite |', '|---|---|--:|--:|--:|--:|--:|--:|--:|---|',
  ...results.map((r) => `| ${r.profile} | ${r.place} | ${r.lcp?.toFixed(0) ?? '?'} | ${r.cls?.toFixed(3) ?? '?'} | ${r.inp ?? '?'} | ${r.kb?.toFixed(0) ?? '?'} | ${r.requests ?? '?'} | ${r.blocked?.toFixed(0) ?? '?'} | ${r.lost === null ? '?' : `${(r.lost * 100).toFixed(0)}%`} | ${Object.values(r.ok).every((v) => v === true) ? 'sim' : Object.entries(r.ok).filter(([, v]) => v !== true).map(([k, v]) => `${k.toUpperCase()}: ${word(v)}`).join(', ')} |`)].join('\n');
const file = said('saida');
if (file) {
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(file.replace(/\.json$/, '') + '.md', `# Performance Gate\n\n${report.when}. ${report.browser}, ${report.machine}. Mediana de ${rounds} rodada(s). Rede e processador simulados.\n\n${table}\n\n¹ Animação é medida à parte das Web Vitals e sem placa de vídeo: serve para comparar duas versões. 60 FPS e 120 Hz: inconclusivos.\n`);
}
const bad = results.filter((r) => Object.values(r.ok).some((v) => v !== true));
console.log(bad.length ? `${bad.length} of ${results.length} outside the limits, or not measured` : `all ${results.length} within LCP ${LIMITS.lcp} ms, CLS ${LIMITS.cls}, INP ${LIMITS.inp} ms`);
process.exitCode = bad.length ? 1 : 0;
