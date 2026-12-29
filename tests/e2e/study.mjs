// End to end, in a real browser, against the built dist/ served under the GitHub Pages base path.
// Run after `npm run build`: `npm run e2e`. Needs Playwright and Chromium on the machine (not a project
// dependency). Not part of `npm test`.
import assert from 'node:assert/strict';
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = fileURLToPath(new URL('../../dist/', import.meta.url));
const BASE = '/pexis-academy';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.xml': 'application/xml', '.json': 'application/json', '.ico': 'image/x-icon' };
const key = JSON.parse(readFileSync(new URL('../study/answer-key.json', import.meta.url), 'utf8'));

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!path.startsWith(`${BASE}/`)) { res.writeHead(404).end('outside the base path'); return; }
  let file = join(DIST, normalize(path.slice(BASE.length)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(DIST) || !existsSync(file)) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const at = (path) => `${origin}${BASE}${path}`;

const browser = await chromium.launch();
/** Every problem any page of any scenario reports. */
const problems = [];
const watch = (context) => context.on('page', (page) => {
  page.on('pageerror', (e) => problems.push(`${page.url()}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${page.url()}: ${m.text()}`); });
  page.on('request', (r) => { if (!r.url().startsWith(origin) && !r.url().startsWith('data:')) problems.push(`external request: ${r.url()}`); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
});
const fresh = async (options = {}) => {
  const context = await browser.newContext({ locale: 'pt-BR', ...options });
  watch(context);
  return context;
};
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('paulex.study.v1') ?? 'null'));

let passed = 0;
const failures = [];
const scenario = async (name, run) => {
  try { await run(); passed++; console.log(`ok   ${name}`); }
  catch (error) { failures.push(name); console.log(`FAIL ${name}\n     ${String(error.message).split('\n').slice(0, 8).join('\n     ')}`); }
};

/** Answers the question on screen, right or wrong, from the independent key. */
async function answer(page, form, id, right) {
  const value = key[id];
  if (await form.locator('input[type=text]').count()) {
    await form.locator('input[type=text]').fill(String(right ? value : value + 1).replace('.', ','));
  } else {
    const radios = form.locator('input[type=radio]');
    const correct = typeof value === 'boolean' ? (value ? 0 : 1) : value;
    await radios.nth(right ? correct : correct === 0 ? 1 : 0).check();
  }
}

// ---- The acceptance journey, in one browser profile that is closed and opened again.
const profileDir = mkdtempSync(join(tmpdir(), 'paulex-e2e-'));
const open = async () => {
  const context = await chromium.launchPersistentContext(profileDir, { locale: 'pt-BR', viewport: { width: 1280, height: 800 } });
  watch(context);
  const page = await context.newPage();
  await page.clock.install({ time: new Date(2027, 0, 4, 10, 0) }); // a Monday
  return { context, page };
};
let { context, page } = await open();

await scenario('1-2 choose an objective and get a week plan', async () => {
  await page.goto(at('/study/'));
  await page.getByRole('link', { name: 'Personalizar meus estudos' }).click();
  await page.locator('input[name=objective][value=enem]').check();
  await page.locator('input[name=level][value=intermediario]').check();
  const minutes = page.locator('input[name=minutes]');
  for (let i = 0; i < 7; i++) await minutes.nth(i).fill(i < 5 ? '60' : '0');
  await page.locator('[data-onboarding] [type=submit]').click();
  await page.waitForURL(`**${BASE}/study/plano/`);
  const data = await stored(page);
  assert.equal(data.profile.objective, 'enem');
  assert.equal(data.plan.tasks.length, 10);
  assert.equal(await page.locator('[data-plan] .st-list li').count(), 10);
});

await scenario('planner: mark done, move, reorder, add, remove and regenerate', async () => {
  const boxes = page.locator('[data-plan] .st-list input[type=checkbox]');
  await boxes.first().check();
  let data = await stored(page);
  assert.equal(data.plan.tasks.filter((t) => t.doneAt).length, 1);
  const second = data.plan.tasks[1].id;
  await page.locator(`[data-key="day-${second}"]`).selectOption('6');
  data = await stored(page);
  assert.equal(data.plan.tasks.find((t) => t.id === second).day, 6);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-key')), `day-${second}`, 'focus stays on the control');
  await page.getByRole('button', { name: /^Remover/ }).last().click();
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await page.getByRole('button', { name: 'Refazer o que falta' }).click();
  data = await stored(page);
  assert.equal(data.plan.tasks.filter((t) => t.doneAt).length, 1, 'what was done is kept');
  assert.equal(new Set(data.plan.tasks.map((t) => t.id)).size, data.plan.tasks.length);
});

await scenario('3-4 open a lesson and solve its exercises with corrections', async () => {
  await page.goto(at('/study/aulas/'));
  await page.locator('main a[href$="/study/aulas/aritmetica/"]').first().click();
  await page.waitForURL('**/study/aulas/aritmetica/');
  const root = page.locator('[data-quiz]');
  for (let n = 1; n <= 8; n++) {
    const form = root.locator('form');
    await answer(page, form, `aritmetica-${n}`, n > 2);
    await form.getByRole('button', { name: 'Responder' }).click();
    const verdict = await form.locator('.verdict').textContent();
    assert.match(verdict, n > 2 ? /Correto/ : /Ainda não/, `aritmetica-${n}`);
    if (n <= 2) assert.match(await form.locator('.st-feedback').textContent(), /Resposta certa/);
    await form.getByRole('button', { name: /Próxima questão|Ver resultado/ }).click();
  }
  assert.match(await root.textContent(), /6 de 8 certas/);
  await page.getByRole('button', { name: 'Marcar aula como concluída' }).click();
  await page.getByRole('button', { name: /Favoritar aula/ }).click();
  const data = await stored(page);
  assert.equal(data.attempts.length, 8);
  assert.ok(data.lessons.aritmetica.completedAt);
  assert.deepEqual(data.favorites.lessons, ['aritmetica']);
});

await scenario('an unreadable number is asked again, never marked wrong', async () => {
  await page.goto(at('/provas/exercicios/'));
  await page.locator('[data-practice] select[name=topic]').selectOption('fracoes');
  const before = (await stored(page)).attempts.length;
  for (let i = 0; i < 8; i++) {
    const form = page.locator('[data-quiz] form');
    if (await form.locator('input[type=text]').count()) {
      await form.locator('input[type=text]').fill('abc');
      await form.getByRole('button', { name: 'Responder' }).click();
      assert.match(await form.textContent(), /Digite um número/);
      assert.equal((await stored(page)).attempts.length, before + i);
      return;
    }
    await form.locator('input[type=radio]').first().check();
    await form.getByRole('button', { name: 'Responder' }).click();
    await form.getByRole('button', { name: /Próxima questão/ }).click();
  }
  assert.fail('no numeric question found');
});

await scenario('5-6 mock exam: navigate, mark, survive a reload, hand in, read results', async () => {
  await page.goto(at('/provas/simulado/'));
  await page.locator('[data-exam] select[name=count]').selectOption('5');
  await page.locator('[data-exam] select[name=time]').selectOption('2');
  await page.getByRole('button', { name: 'Começar' }).click();
  let data = await stored(page);
  const ids = data.activeExam.items.map((i) => i.q);
  assert.equal(new Set(ids).size, 5);
  const panel = page.locator('[data-exam]');
  await answer(page, panel, ids[0], true);
  await panel.locator('input[type=text], input[type=radio]:checked').first().dispatchEvent('change');
  await page.getByRole('button', { name: /Marcar para revisão/ }).click();
  await page.getByRole('button', { name: 'Próxima' }).click();
  await answer(page, panel, ids[1], false);
  await panel.locator('input[type=text], input[type=radio]:checked').first().dispatchEvent('input');
  await panel.locator('input[type=text], input[type=radio]:checked').first().dispatchEvent('change');
  await page.reload();
  data = await stored(page);
  assert.equal(data.activeExam.items[0].marked, true);
  assert.equal(data.activeExam.items.filter((i) => i.answer !== null).length, 2);
  assert.equal(data.activeExam.current, 1);
  await page.getByRole('button', { name: 'Entregar prova' }).click();
  await page.getByRole('button', { name: 'Sim, entregar' }).click();
  assert.match(await panel.locator('h2').first().textContent(), /Resultado: 1 de 5 certas/);
  assert.match(await panel.textContent(), /Desempenho por assunto[\s\S]*Correção comentada/);
  data = await stored(page);
  assert.equal(data.exams.length, 1);
  assert.equal(data.activeExam, null);
  assert.equal(data.attempts.filter((a) => a.source === 'exam').length, 2);
  await page.goto(at(`/provas/simulado/?r=${data.exams[0].id}`));
  assert.match(await page.locator('[data-exam] h2').first().textContent(), /Resultado: 1 de 5/);
});

await scenario('a timed exam hands itself in when the time ends', async () => {
  await page.goto(at('/provas/simulado/'));
  await page.locator('[data-exam] select[name=count]').selectOption('5');
  await page.locator('[data-exam] select[name=time]').selectOption('2');
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.clock.fastForward('11:00');
  await page.getByText(/ao fim do tempo/).waitFor({ timeout: 3000 });
  const data = await stored(page);
  assert.equal(data.exams.length, 2);
  assert.equal(data.exams[1].timedOut, true);
});

await scenario('7 review wrong questions', async () => {
  await page.goto(at('/study/revisao/'));
  const button = page.getByRole('button', { name: 'Refazer erradas' });
  assert.equal(await button.isEnabled(), true);
  const before = (await stored(page)).attempts.length;
  await button.click();
  const form = page.locator('[data-review] form');
  await form.locator('input[type=text], input[type=radio]').first().waitFor();
  if (await form.locator('input[type=text]').count()) await form.locator('input[type=text]').fill('1');
  else await form.locator('input[type=radio]').first().check();
  await form.getByRole('button', { name: 'Responder' }).click();
  const data = await stored(page);
  assert.equal(data.attempts.length, before + 1);
  assert.equal(data.attempts.at(-1).source, 'review');
});

await scenario('8 record a focus session: pause does not count, a closed tab does not count', async () => {
  await page.goto(at('/study/foco/'));
  await page.locator('[data-focus] input[type=number]').fill('25');
  await page.getByRole('button', { name: 'Começar sessão' }).click();
  await page.clock.runFor('05:00');
  await page.getByRole('button', { name: 'Pausar' }).click();
  await page.clock.fastForward('30:00');
  assert.equal(await page.locator('[data-time]').textContent(), '20:00');
  await page.getByRole('button', { name: 'Retomar' }).click();
  await page.clock.runFor('05:00');
  await page.getByRole('button', { name: 'Encerrar e registrar' }).click();
  const data = await stored(page);
  assert.equal(data.sessions.length, 1);
  assert.ok(Math.abs(data.sessions[0].ms - 600_000) < 2_000, String(data.sessions[0].ms));
  await page.getByRole('button', { name: 'Começar sessão' }).click();
  await page.clock.fastForward('20:00');
  await page.getByText(/não foi contado/).waitFor({ timeout: 3000 });
  await page.getByRole('button', { name: 'Encerrar e registrar' }).click();
  assert.equal((await stored(page)).sessions.length, 1, 'the silent time did not become study');
});

await scenario('9 close the browser and open it again: everything is still there', async () => {
  const before = await stored(page);
  await context.close();
  ({ context, page } = await open());
  await page.goto(at('/study/'));
  assert.deepEqual(await stored(page), before);
  const text = await page.locator('[data-dashboard]').textContent();
  for (const part of [/10 de \d+ min/, /Simulado de/, /Aula concluída/, /Sessão de 10 min/]) assert.match(text, part);
});

await scenario('delete the history, keeping the theme choice', async () => {
  await page.goto(at('/study/dados/'));
  await page.locator('[data-theme-select]').selectOption('dark');
  const erase = page.getByRole('button', { name: 'Apagar todo o histórico' });
  assert.equal(await erase.isDisabled(), true);
  await page.locator('[data-records] input[type=checkbox]').check();
  await erase.click();
  assert.equal(await stored(page), null);
  assert.equal(await page.evaluate(() => localStorage.getItem('paulex.theme')), 'dark');
});
await context.close();
rmSync(profileDir, { recursive: true, force: true });

// ---- Faults.
await scenario('corrupt storage: warned, kept aside, and the page still works', async () => {
  const context = await fresh();
  await context.addInitScript(() => { if (location.protocol === 'http:' && !sessionStorage.getItem('seeded')) { localStorage.setItem('paulex.study.v1', '{broken'); sessionStorage.setItem('seeded', '1'); } });
  const page = await context.newPage();
  await page.goto(at('/study/'));
  assert.match(await page.locator('[data-st-banner]').textContent(), /corrompida/);
  assert.equal(await page.evaluate(() => localStorage.getItem('paulex.study.backup')), '{broken');
  assert.ok(await page.getByRole('link', { name: 'Personalizar meus estudos' }).isVisible());
  await context.close();
});

await scenario('a record from a newer version is shown a warning and never overwritten', async () => {
  const context = await fresh();
  await context.addInitScript(() => { if (location.protocol === 'http:') localStorage.setItem('paulex.study.v1', '{"version":9}'); });
  const page = await context.newPage();
  await page.goto(at('/study/aulas/fracoes/'));
  assert.match(await page.locator('[data-st-banner]').textContent(), /versão mais nova/);
  assert.equal(await page.evaluate(() => localStorage.getItem('paulex.study.v1')), '{"version":9}');
  await context.close();
});

await scenario('blocked storage: every Study page says so and none breaks', async () => {
  const context = await fresh();
  await context.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
  });
  const page = await context.newPage();
  for (const path of ['/study/', '/study/plano/', '/study/revisao/', '/study/foco/', '/study/dados/', '/study/aulas/fracoes/', '/provas/exercicios/', '/provas/simulado/']) {
    await page.goto(at(path));
    assert.match(await page.locator('[data-st-banner]').textContent(), /não está permitindo salvar/, path);
  }
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByRole('button', { name: 'Entregar prova' }).click();
  await page.getByRole('button', { name: 'Sim, entregar' }).click();
  await context.close();
});

await scenario('hostile stored text is never rendered as markup', async () => {
  const context = await fresh();
  await context.addInitScript(() => { if (location.protocol === 'http:') localStorage.setItem('paulex.study.v1', JSON.stringify({ version: 1, favorites: { lessons: ['<img src=x onerror=alert(1)>'], resources: ['"><script>'] }, attempts: [{ q: '<svg onload=alert(1)>', at: 1, correct: true, source: 'practice' }] })); });
  const page = await context.newPage();
  page.on('dialog', () => problems.push('a dialog opened'));
  await page.goto(at('/study/'));
  assert.equal(await page.locator('[data-dashboard] img, [data-dashboard] svg, [data-dashboard] script').count(), 0);
  await context.close();
});

await scenario('two tabs: the second sees what the first records', async () => {
  const context = await fresh();
  const a = await context.newPage();
  const b = await context.newPage();
  await a.goto(at('/study/'));
  await b.goto(at('/study/aulas/fracoes/'));
  await b.getByRole('button', { name: 'Marcar aula como concluída' }).click();
  await a.getByText('Aula concluída: Frações').waitFor({ timeout: 3000 });
  await context.close();
});

// ---- Theme, keyboard, no JavaScript.
await scenario('theme: follows the system, obeys the choice, survives a reload', async () => {
  const context = await fresh({ colorScheme: 'dark' });
  const page = await context.newPage();
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  await page.goto(at('/'));
  assert.equal(await theme(), 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  await page.locator('[data-theme-select]').selectOption('dark');
  await page.reload();
  assert.equal(await theme(), 'dark');
  assert.equal(await page.locator('meta[name=theme-color]').getAttribute('content'), '#0f1420');
  await context.close();
});

await scenario('keyboard alone: skip link, the onboarding, an exercise', async () => {
  const context = await fresh();
  const page = await context.newPage();
  await page.goto(at('/study/comecar/'));
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.className), 'skip');
  const tabTo = async (selector) => {
    for (let i = 0; i < 80; i++) {
      if (await page.evaluate((s) => document.activeElement?.matches(s), selector)) return;
      await page.keyboard.press('Tab');
    }
    assert.fail(`Tab never reaches ${selector}`);
  };
  await tabTo('input[name=objective]');
  await page.keyboard.press('Space');
  await tabTo('[data-onboarding] [type=submit]');
  await page.keyboard.press('Enter');
  await page.waitForURL('**/study/plano/');
  await page.goto(at('/study/aulas/aritmetica/'));
  await tabTo('[data-quiz] input');
  await page.keyboard.type('17');
  await page.keyboard.press('Enter');
  await page.getByText('✓ Correto').waitFor({ timeout: 2000 });
  assert.match(await page.evaluate(() => document.activeElement.textContent), /Próxima questão/);
  await context.close();
});

await scenario('without JavaScript a lesson is still readable', async () => {
  const context = await fresh({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(at('/study/aulas/geometria/'));
  assert.ok((await page.locator('main').innerText()).length > 1500);
  await context.close();
});

// ---- Every page, on a phone, an iPad both ways and a desktop, in both themes.
const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
const paths = [...sitemap.matchAll(/<loc>[^<]*?\/pexis-academy(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
await scenario(`10 all ${paths.length} pages fit phone, iPad and desktop, light and dark`, async () => {
  assert.ok(paths.length >= 44);
  const wide = [];
  for (const [width, height] of [[360, 780], [390, 844], [768, 1024], [820, 1180], [1180, 820], [1440, 900]]) {
    for (const colorScheme of width === 390 || width === 1440 ? ['light', 'dark'] : ['light']) {
      const context = await fresh({ viewport: { width, height }, colorScheme, hasTouch: width < 1200, reducedMotion: 'reduce' });
      const page = await context.newPage();
      for (const path of paths) {
        await page.goto(at(path));
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (over > 0) wide.push(`${width} ${path} +${over}px`);
        // A section link scrolled out of sight is a section nobody finds.
        const hidden = await page.locator('.st-sub a').evaluateAll((links) => links.filter((a) => a.getBoundingClientRect().right > window.innerWidth).length);
        if (hidden) wide.push(`${width} ${path}: ${hidden} section link(s) off screen`);
      }
      await context.close();
    }
  }
  assert.deepEqual(wide, []);
});

await browser.close();
server.close();
for (const p of [...new Set(problems)].slice(0, 20)) console.log(`problem: ${p}`);
console.log(`\n${passed} scenarios passed, ${failures.length} failed, ${problems.length} browser problems`);
process.exit(failures.length || problems.length ? 1 : 0);
