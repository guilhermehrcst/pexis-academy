// The search of YouTube, which the published site does not have: the function that answers it is not public yet (docs/videos.md). The
// site is built apart, in a temporary folder, with an address that is nobody's, and each answer is written here. What it proves is how
// this site asks and what it does with an answer; not that the function or YouTube answer so.
//   node tests/e2e/search.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { covers } from './video.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const API = 'https://busca.invalid';
const dist = mkdtempSync(join(tmpdir(), 'paulex-search-'));
const built = spawnSync('npx', ['astro', 'build', '--outDir', dist], { env: { ...process.env, PUBLIC_VIDEO_API: API }, encoding: 'utf8' });
assert.equal(built.status, 0, built.stdout + built.stderr);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  let file = join(dist, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(dist) || !existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const problems = [];
let [passed, failed] = [0, 0];

const V = ['aB3_-xYz901', 'zzzzzzzzzz2', 'yyyyyyyyyy3'];
const item = (id, title) => ({ id: { kind: 'youtube#video', videoId: id }, snippet: { title, channelTitle: 'Canal de teste' } });
/** `answers` one after the other, the last one again: [status, body, headers], 'cut' or a number of milliseconds to wait first. */
async function scenario(name, answers, run) {
  const context = await browser.newContext({ locale: 'pt-BR', viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  context.setDefaultTimeout(8000);
  await covers(context);
  const asked = [];
  await context.route(`${API}/**`, async (route) => {
    asked.push(new URL(route.request().url()));
    const headers = route.request().headers();
    if (headers.cookie || headers.authorization) problems.push(`${name}: something of the student goes with the request`);
    const [status, body, more = {}, wait = 0] = answers[Math.min(asked.length, answers.length) - 1];
    if (wait) await new Promise((done) => setTimeout(done, wait));
    if (status === 0) { await route.abort('internetdisconnected').catch(() => {}); return; }
    await route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'retry-after', ...more }, body: JSON.stringify(body) }).catch(() => {});
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
  page.on('request', (r) => { if (![origin, API, 'https://i.ytimg.com'].some((o) => r.url().startsWith(o)) && !/^(data|blob):/.test(r.url())) problems.push(`${name}: external request: ${r.url()}`); });
  const search = async (words, kind) => { const form = page.locator('[data-remote-form]'); if (kind) await form.locator('select').selectOption(kind); await form.locator('input').fill(words); await form.locator('button').click(); };
  try {
    await page.goto(`${origin}/cursos/?ver=videoaulas`);
    await page.locator('[data-course-library][data-live]').waitFor();
    await run({ page, asked, search, cards: page.locator('.lr-found [data-copy-of]'), says: page.locator('.lr-found [role=status]') });
    passed++; console.log(`ok   ${name}`);
  } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message.split('\n').slice(0, 6).join('\n     ')}`); }
  await context.close();
}

try {
  await scenario('the pages may ask this origin and no other, and only when it is asked for', [[200, { items: [item(V[0], 'Aula')] }]], async ({ page, asked, search, cards }) => {
    const policy = await page.locator('meta[http-equiv=Content-Security-Policy]').getAttribute('content');
    assert.ok(policy.startsWith(`connect-src ${API};`), policy);
    const refused = await page.evaluate(() => fetch('https://outro.invalid/').then(() => false, () => true));
    assert.ok(refused);
    await page.locator('[data-remote-form] input').fill('uma palavra');
    await page.waitForTimeout(400);
    assert.equal(asked.length, 0, 'typing is not asking');
    await search(' a ', 'video');
    await page.waitForTimeout(200);
    assert.equal(asked.length, 0, 'the function refuses one letter, so it is not asked');
    await search('uma palavra', 'video');
    await cards.first().waitFor();
    assert.equal(asked.length, 1);
  }).then(() => { problems.splice(0, problems.length, ...problems.filter((p) => !/outro\.invalid/.test(p))); });

  await scenario('a search: what was typed is a value, titles are text, results open here and are not the team\'s', [[200, { nextPageToken: 'CAUQAA', items: [item(V[0], 'Função <img src=x onerror=alert(1)>'), item('"><script>', 'mau')] }], [200, { items: [item(V[1], 'Segunda')] }]], async ({ page, asked, search, cards, says }) => {
    await search('  cálculo & limites ', 'video');
    await cards.first().waitFor();
    assert.deepEqual(Object.fromEntries(asked[0].searchParams), { mode: 'search', q: 'cálculo & limites', type: 'video', language: 'pt' });
    assert.equal(await cards.count(), 1, 'what has no sound id is left out');
    assert.equal(await cards.first().locator('.title').innerText(), 'Função <img src=x onerror=alert(1)>');
    assert.equal(await page.locator('.lr-found img[src=x]').count(), 0);
    assert.match(await says.innerText(), /sem a curadoria da Paulex Edu/);
    await page.locator('.lr-found > button').click();
    await cards.nth(1).waitFor();
    assert.equal(asked[1].searchParams.get('pageToken'), 'CAUQAA');
    assert.equal(await page.locator('.lr-found > button').isVisible(), false);
    // The same question again is answered from memory.
    await search('cálculo & limites', 'video');
    await page.waitForTimeout(200);
    assert.equal(asked.length, 2);
    await cards.first().locator('.title a').click();
    await page.waitForURL(`**/cursos/assistir/#v=${V[0]}`);
  });

  await scenario('a new search takes the place of the one under way', [[200, { items: [item(V[0], 'Antiga')] }, {}, 1200], [200, { items: [item(V[1], 'Nova')] }]], async ({ page, search, cards }) => {
    await search('aa', 'video');
    await page.waitForTimeout(150);
    await search('bb', 'video');
    await cards.first().waitFor();
    await page.waitForTimeout(1400);
    assert.deepEqual(await cards.locator('.title').allInnerTexts(), ['Nova']);
  });

  for (const [name, answer, text] of [
    ['the day\'s share is spent', [403, { error: { errors: [{ reason: 'quotaExceeded' }] } }], /cota diária/],
    ['too many requests, for as long as it was asked', [429, { error: 'rate' }, { 'retry-after': '30' }], /\b30 segundos/],
    ['without a connection', [0], /Sem conexão com a pesquisa/],
    ['an answer that is not one', [200, { ok: true }], /não dá para usar/],
    ['nothing found', [200, { items: [] }], /não encontrou nada/],
  ]) await scenario(`${name}: it is said, and the catalogue stays`, [answer], async ({ page, search, says, cards }) => {
    await search('xx', 'playlist');
    await page.waitForFunction(() => !/^Pesquisando/.test(document.querySelector('.lr-found [role=status]').textContent));
    assert.match(await says.innerText(), text);
    assert.equal(await cards.count(), 0, 'nothing is made up');
    assert.ok(await page.locator('[data-shelf=videoaulas] [data-item]:visible').count() > 8);
  });
} finally {
  await browser.close();
  server.close();
  rmSync(dist, { recursive: true, force: true });
}
for (const p of new Set(problems)) console.log(`browser: ${p}`);
console.log(`${passed} scenarios passed, ${failed} failed, ${problems.length} browser problems`);
process.exitCode = failed || problems.length ? 1 : 0;
