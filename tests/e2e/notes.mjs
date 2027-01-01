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
import { header } from './header.mjs';
import { newPage, old, pagesOf, saved, groups as notebook } from './editor.mjs';
import { groups as handwriting } from './ink.mjs';
import { groups as outside } from './keeping.mjs';
import { covers, groups as videos, isCover } from './video.mjs';
import { groups as pcode } from './code.mjs';
import { groups as habits } from './habits.mjs';
import { groups as works } from './library.mjs';
import { groups as rooms } from './museum.mjs';
import { groups as looks } from './look.mjs';
import { losses } from './loss.mjs';

// BROWSER=firefox or webkit runs the same scenarios there.
const ENGINE = process.env.BROWSER ?? 'chromium';
const engine = createRequire(import.meta.url)('playwright')[ENGINE];
const DIST = fileURLToPath(new URL('../../dist/', import.meta.url));
const BASE = '/pexis-academy';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.xml': 'application/xml', '.json': 'application/json', '.ico': 'image/x-icon' };
const key = JSON.parse(readFileSync(new URL('../study/answer-key.json', import.meta.url), 'utf8'));

/** `up: false` is a site that cannot be reached: each request is cut. */
const connection = { up: true };
const server = createServer((req, res) => {
  if (!connection.up) { req.socket.destroy(); return; }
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

// Without a UTF-8 locale Chromium renames an accented download.
const browser = await engine.launch({ env: { ...process.env, LANG: 'C.UTF-8' } });
/** Every problem any page of any scenario reports. */
const problems = [];
/** Where YouTube is part of the page (video.mjs). Everywhere else a request to another site is a problem, except the pictures of the covers. */
const withPlayer = new Set();
/** WebKit does not count as used a module that import() takes. And what Firefox says of the double of the player, of two of the permissions it is given (the ones YouTube asks for), of the test tool itself and of a measure that only Chromium has. */
const notOurs = (m, context) => (ENGINE === 'webkit' && /was preloaded using link preload but not used/.test(m.text())) || ENGINE === 'firefox' && (/scroll-linked positioning effect|Feature Policy: Skipping unsupported feature name|downloadable font: download failed .* status=2152398850/.test(m.text()) || /file: "(chrome:\/\/juggler|debugger eval code)/.test(m.text()) || (withPlayer.has(context) && /https:\/\/www\.youtube(-nocookie)?\.com\//.test(m.text())));
// What Firefox and WebKit say of the closed frame a program runs in: it has no sheet of style to wait for; Pyodide tries whether it may import a
// data: address, and the policy of the frame says no; the runtimes are compiled with the older of two ways to tell errors.
const inTheFrame = /Service Worker is disabled because the context is sandboxed|^Refused to load data:text\/javascript, because|Layout was forced before[\s\S]*about:srcdoc|blocked a script \(script-src-elem\) at data:text\/javascript, from[\s\S]*about:srcdoc|WebAssembly exception handling 'try' instruction is deprecated|unreachable code after return statement"? \{file: "blob:null/;
/** What a scenario serves by itself, on this machine. */
const sites = new Set();
// What is said of the computer of the tests, and not of the page: it draws by software, a picture of the page is read back from it, and its Firefox has no WebGL.
const ofTheMachine = /GPU stall due to ReadPixels|Failed to create WebGL context/;
const watch = (context) => context.on('page', (page) => {
  // Without a connection WebKit tells each file that could not come as an error of the page.
  // With service workers blocked, Playwright itself reads navigator.serviceWorker in every frame, the closed ones of PCode too.
  page.on('pageerror', (e) => { if (connection.up || ENGINE !== 'webkit' || !/Load failed|\.woff2/.test(e.message)) if (!/'serviceWorker' property[\s\S]*sandboxed|^Service Worker is disabled because the context is sandboxed/.test(e.message)) problems.push(`${page.url()}: ${e.message}`); });
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && connection.up && !/registration blocked by Playwright/.test(m.text()) &&
    !inTheFrame.test(m.text()) && !notOurs(m, context) && !ofTheMachine.test(m.text()) && !(withPlayer.has(context) && /net::ERR_FAILED/.test(m.text()))) problems.push(`${page.url()}: ${m.text()}`); });
  page.on('request', (r) => { if (!r.url().replace(/^blob:/, '').startsWith(origin) && ![...sites].some((s) => r.url().replace(/^blob:/, '').startsWith(s)) && !r.url().startsWith('data:') && !r.url().startsWith('blob:null/') && !isCover(r) && !(withPlayer.has(context) && /^https:\/\/www\.youtube(-nocookie)?\.com\//.test(r.url()))) problems.push(`external request: ${r.url()}`); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
});
const fresh = async (options = {}) => {
  const context = await browser.newContext({ locale: 'pt-BR', serviceWorkers: 'block', ...options });
  // What does not come in this time will not come: a failure is known soon.
  context.setDefaultTimeout(8000);
  watch(context);
  await covers(context);
  return context;
};
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('paulex.study.v1') ?? 'null'));

let passed = 0;
const failures = [];
const scenario = async (name, run) => {
  try { await run(); passed++; console.log(`ok   ${name}`); }
  catch (error) { failures.push(name); console.log(`FAIL ${name}\n     ${String(error.message).split('\n').slice(0, 8).join('\n     ')}\n     ${/tests\/e2e\/[\w.]+:\d+/.exec(String(error.stack))?.[0] ?? ''}`); }
};

/** Answers the question on screen, right or wrong, from the independent key. */
async function answer(form, id, right) {
  const value = key[id];
  if (await form.locator('input[type=text]').count()) {
    await form.locator('input[type=text]').fill(String(right ? value : value + 1).replace('.', ','));
  } else {
    const correct = typeof value === 'boolean' ? (value ? 0 : 1) : value;
    await form.locator('input[type=radio]').nth(right ? correct : correct === 0 ? 1 : 0).check();
  }
}
const activeKey = (page) => page.evaluate(() => document.activeElement?.getAttribute('data-key'));
const tabTo = async (page, selector) => {
  for (let i = 0; i < 90; i++) {
    if (await page.evaluate((s) => document.activeElement?.matches(s), selector)) return;
    await page.keyboard.press('Tab');
  }
  assert.fail(`Tab never reaches ${selector}`);
};

// ---- The study journey, in one browser profile that is closed and opened again.
async function journey() {
  const profileDir = mkdtempSync(join(tmpdir(), 'paulex-e2e-'));
  const open = async () => {
    const context = await engine.launchPersistentContext(profileDir, { locale: 'pt-BR', viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    watch(context);
    const page = await context.newPage();
    await page.clock.install({ time: new Date(2027, 0, 4, 10, 0) }); // a Monday
    return { context, page };
  };
  let { context, page } = await open();

  await scenario('choose an objective and get a week plan', async () => {
    await page.goto(at('/notes/'));
    await page.locator('[data-say]').getByRole('link', { name: 'Montar minha semana' }).click();
    await page.locator('input[name=objective][value=enem]').check();
    await page.locator('input[name=level][value=intermediario]').check();
    const minutes = page.locator('input[name=minutes]');
    for (let i = 0; i < 7; i++) await minutes.nth(i).fill(i < 5 ? '60' : '0');
    await page.locator('[data-onboarding] [type=submit]').click();
    await page.waitForURL(`**${BASE}/notes/planejamento/`);
    const data = await stored(page);
    assert.equal(data.profile.objective, 'enem');
    assert.equal(data.plan.tasks.length, 10);
    assert.equal(await page.locator('[data-plan] .st-list li').count(), 10);
  });

  await scenario('planner: mark done, move, reorder, add, remove and regenerate', async () => {
    await page.locator('[data-plan] .st-list input[type=checkbox]').first().check();
    let data = await stored(page);
    assert.equal(data.plan.tasks.filter((t) => t.doneAt).length, 1);
    const second = data.plan.tasks[1].id;
    await page.locator(`[data-key="day-${second}"]`).selectOption('6');
    data = await stored(page);
    assert.equal(data.plan.tasks.find((t) => t.id === second).day, 6);
    assert.equal(await activeKey(page), `day-${second}`, 'focus stays on the control');
    await page.getByRole('button', { name: /^Remover/ }).last().click();
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
    await page.getByRole('button', { name: 'Refazer o que falta' }).click();
    data = await stored(page);
    assert.equal(data.plan.tasks.filter((t) => t.doneAt).length, 1, 'what was done is kept');
    assert.equal(new Set(data.plan.tasks.map((t) => t.id)).size, data.plan.tasks.length);
  });

  await scenario('a lesson: hints, a second try, the solution, and only the first answer recorded', async () => {
    await page.goto(at('/notes/cursos/matematica/'));
    await page.locator('main a[href$="/notes/aulas/aritmetica/"]').first().click();
    await page.waitForURL('**/notes/aulas/aritmetica/');
    const form = page.locator('[data-challenges] form');
    // Question 1: a hint, a wrong answer, then the right one.
    assert.equal(await form.getByRole('button', { name: 'Responder' }).isDisabled(), true);
    await form.getByRole('button', { name: 'Uma dica' }).click();
    assert.equal(await form.locator('.pl-hints li').count(), 1);
    await answer(form, 'aritmetica-1', false);
    await form.getByRole('button', { name: 'Responder' }).click();
    assert.match(await form.locator('.pl-verdict').textContent(), /Ainda não/);
    await form.getByRole('button', { name: 'Tentar de novo' }).click();
    await answer(form, 'aritmetica-1', true);
    await form.getByRole('button', { name: 'Responder' }).click();
    assert.match(await form.locator('.pl-verdict').textContent(), /você chegou lá/);
    assert.deepEqual((await stored(page)).attempts.map((a) => [a.q, a.correct]), [['aritmetica-1', false]]);
    await form.getByRole('button', { name: 'Próximo' }).click();
    for (let n = 2; n <= 8; n++) {
      await answer(form, `aritmetica-${n}`, n > 2);
      await form.getByRole('button', { name: 'Responder' }).click();
      if (n === 2 && await form.getByRole('button', { name: 'Ver resolução' }).isVisible()) {
        await form.getByRole('button', { name: 'Ver resolução' }).click();
        assert.match(await form.locator('.pl-verdict').textContent(), /Resposta:/);
      }
      if (n > 2) assert.match(await form.locator('.pl-verdict').textContent(), /^Certo/, `aritmetica-${n}`);
      await form.getByRole('button', { name: /Próximo|Ver como fui/ }).click();
    }
    assert.match(await page.locator('[data-challenges]').textContent(), /6 de 8 certas/);
    await page.getByRole('button', { name: 'Concluir aula' }).click();
    await page.getByRole('button', { name: 'Favoritar', exact: true }).click();
    const data = await stored(page);
    assert.equal(data.attempts.length, 8);
    assert.ok(data.lessons.aritmetica.completedAt);
    assert.deepEqual(data.favorites.lessons, ['aritmetica']);
  });

  await scenario('worked examples appear one step at a time', async () => {
    const example = page.locator('[data-example]').first();
    const steps = await example.locator('li').count();
    assert.equal(await example.locator('li:visible').count(), 0);
    for (let i = 0; i <= steps; i++) await example.getByRole('button').click();
    assert.ok(await example.locator('[data-result]').isVisible());
    assert.equal(await example.getByRole('button').count(), 0);
  });

  await scenario('challenges: filter by subject and level; an unreadable number is asked again, never marked wrong', async () => {
    await page.goto(at('/notes/desafios/?assunto=funcoes'));
    assert.match(await page.locator('.pl-meta').textContent(), /Funções/);
    const before = (await stored(page)).attempts.length;
    await page.locator('.pl input[type=text]').fill('abc');
    await page.getByRole('button', { name: 'Responder' }).click();
    assert.match(await page.locator('.pl').textContent(), /Digite um número/);
    assert.equal((await stored(page)).attempts.length, before);
    await page.locator('[data-filter] input[name=erradas]').check();
    assert.match(await page.locator('[data-challenges]').textContent(), /Você não tem erros pendentes/);
    await page.locator('[data-topics] button').first().click();
    assert.match(await page.locator('.pl-meta').textContent(), /Aritmética/);
  });

  await scenario('mock exam: navigate, mark, survive a reload, hand in, read results', async () => {
    await page.goto(at('/notes/simulado/'));
    await page.locator('[data-exam] select[name=count]').selectOption('5');
    await page.locator('[data-exam] select[name=time]').selectOption('2');
    await page.getByRole('button', { name: 'Começar' }).click();
    let data = await stored(page);
    const ids = data.activeExam.items.map((i) => i.q);
    assert.equal(new Set(ids).size, 5);
    const panel = page.locator('[data-exam]');
    await answer(panel, ids[0], true);
    await panel.locator('input[type=text], input[type=radio]:checked').first().dispatchEvent('change');
    await page.getByRole('button', { name: /Marcar para revisão/ }).click();
    await page.getByRole('button', { name: 'Próxima' }).click();
    await answer(panel, ids[1], false);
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
    await page.goto(at(`/notes/simulado/?r=${data.exams[0].id}`));
    assert.match(await page.locator('[data-exam] h2').first().textContent(), /Resultado: 1 de 5/);
  });

  await scenario('a timed exam hands itself in when the time ends', async () => {
    await page.goto(at('/notes/simulado/'));
    await page.locator('[data-exam] select[name=count]').selectOption('5');
    await page.locator('[data-exam] select[name=time]').selectOption('2');
    await page.getByRole('button', { name: 'Começar' }).click();
    await page.clock.fastForward('11:00');
    await page.getByText(/ao fim do tempo/).waitFor({ timeout: 3000 });
    const data = await stored(page);
    assert.equal(data.exams.length, 2);
    assert.equal(data.exams[1].timedOut, true);
  });

  await scenario('review wrong questions', async () => {
    await page.goto(at('/notes/revisao/'));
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

  await scenario('a focus session: pause does not count, a closed tab does not count', async () => {
    await page.goto(at('/notes/foco/'));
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

  await scenario('close the browser and open it again: study and pages are still there', async () => {
    await newPage(page, at, 'Persistente');
    await page.clock.runFor(1000);
    await saved(page);
    const before = await stored(page);
    await context.close();
    ({ context, page } = await open());
    await page.goto(at('/notes/'));
    assert.deepEqual(await stored(page), before);
    await page.locator('.ws-notes a', { hasText: 'Persistente' }).waitFor();
    const text = await page.locator('main').textContent();
    for (const part of [/10 de \d+ min/, /Simulado: /, /Aula concluída/, /Sessão de 10 min/, /Persistente/]) assert.match(text, part);
    assert.doesNotMatch(text, /null|undefined|NaN/);
  });

  await scenario('delete everything, keeping the theme choice', async () => {
    await page.goto(at('/notes/dados/'));
    await page.locator('[data-theme-set=dark]').click();
    const erase = page.getByRole('button', { name: 'Apagar histórico e anotações' });
    assert.equal(await erase.isDisabled(), true);
    await page.getByRole('checkbox', { name: /^Entendo que isso/ }).check();
    await erase.click();
    await page.getByText('apagados deste navegador').waitFor();
    assert.equal(await stored(page), null);
    assert.deepEqual(await pagesOf(page), []);
    // Not the pages alone: no stroke, file, index or mark of them stays behind.
    assert.deepEqual(await page.evaluate(async () => {
      const db = await new Promise((done, no) => { const q = indexedDB.open('paulex-notes'); q.onsuccess = () => done(q.result); q.onerror = () => no(q.error); });
      const left = [];
      for (const name of db.objectStoreNames) { const n = await new Promise((done) => { const q = db.transaction(name).objectStore(name).count(); q.onsuccess = () => done(q.result); }); if (n && name !== 'meta') left.push(`${name}: ${n}`); }
      db.close();
      return left;
    }), []);
    assert.equal(await page.evaluate(() => localStorage.getItem('paulex.theme')), 'dark');
  });
  await context.close();
  rmSync(profileDir, { recursive: true, force: true });
}

// ---- The workspace around them.
async function shell() {
  await scenario('lesson notes: beside the text, about a part, kept, resized by keyboard, and found in Anotações', async () => {
    const context = await fresh({ viewport: { width: 1180, height: 820 } });
    const page = await context.newPage();
    await page.goto(at('/notes/aulas/funcoes/'));
    await page.getByRole('button', { name: /^Anotar sobre/ }).first().click();
    await page.locator('.ls-panel .ed-doc h2').waitFor();
    await page.keyboard.type('o vértice');
    await page.locator('[data-notes-status]').getByText('Salvo neste').waitFor();
    const [text, panel] = await Promise.all([page.locator('.ls-text').boundingBox(), page.locator('[data-notes-panel]').boundingBox()]);
    assert.ok(text.x + text.width <= panel.x + 1, 'beside, not over');
    const before = panel.width;
    await page.locator('[data-split]').focus();
    await page.keyboard.press('ArrowLeft');
    assert.equal(Math.round((await page.locator('[data-notes-panel]').boundingBox()).width - before), 32);
    const [note] = await pagesOf(page);
    assert.equal(note.id, 'aula-funcoes');
    assert.match(note.blocks[0], /^h2:/);
    assert.equal(note.blocks.at(-1), 'paragraph:o vértice');
    await page.goto(at('/notes/anotacoes/'));
    await page.locator('[data-list] a').first().click();
    assert.ok(await page.getByRole('link', { name: /^Aula: Funções/ }).waitFor().then(() => true));
    await context.close();
  });

  await scenario('phone: the notes are a sheet that closes when pulled; the menu is a drawer that keeps the keyboard', async () => {
    const context = await fresh({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await context.newPage();
    await page.goto(at('/notes/aulas/funcoes/'));
    await page.getByRole('button', { name: 'Anotar', exact: true }).click();
    await page.waitForTimeout(700);
    const grip = await page.locator('[data-grip]').boundingBox();
    const [x, y] = [grip.x + grip.width / 2, grip.y + grip.height / 2];
    await page.mouse.move(x, y); await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(x, y + i * 60);
    await page.mouse.up();
    await page.waitForFunction(() => !document.querySelector('[data-lesson]').dataset.notes);
    const more = page.getByRole('button', { name: 'Mais: abrir menu' });
    await more.click();
    assert.equal(await page.evaluate(() => document.querySelector('.nt-main').inert), true);
    for (let i = 0; i < 40; i++) await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest('[data-sidebar]'))), true);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('[data-sidebar]').hasAttribute('data-over'));
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Mais: abrir menu');
    await context.close();
  });

  await scenario('only the page scrolls: the sidebar, its name and its themes stay, on desktop, iPad and phone', async () => {
    for (const [width, height, side] of [[1440, 900, 'open'], [1280, 560, 'open'], [1280, 560, 'rail'], [1180, 820, 'open'], [1024, 768, 'rail'], [820, 1180, 'rail'], [390, 844, 'none']]) {
      const context = await fresh({ viewport: { width, height }, hasTouch: width < 1200 });
      const page = await context.newPage();
      const name = `${width}x${height} ${side}`;
      await page.addInitScript((s) => localStorage.setItem('paulex.side', s), side);
      await page.goto(at('/notes/aulas/funcoes/'));
      const parts = () => page.evaluate(() => ['[data-sidebar]', '.nt-mark', '.nt-side-top [data-side-toggle]', '.nt-side [data-find-open]', '.nt-themes', '.nt-tabs'].map((s) => { const b = document.querySelector(s).getBoundingClientRect(); return [s, b.left, b.top, b.right, b.bottom].join(' '); }));
      const before = await parts();
      await page.mouse.move(width / 2, height / 2);
      await page.mouse.wheel(0, 900);
      await page.waitForFunction(() => document.querySelector('.nt-main').scrollTop > 500);
      assert.deepEqual(await parts(), before, name);
      const seen = await page.evaluate(() => {
        const inside = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.width > 20 && b.top >= 0 && b.left >= 0 && b.bottom <= innerHeight + 1; };
        const list = document.querySelector('.nt-side-scroll');
        const root = document.scrollingElement;
        window.scrollTo(0, 500);
        return { still: scrollY === 0 && root.scrollHeight <= innerHeight && document.body.scrollTop === 0, mark: inside('.nt-mark'), themes: inside('.nt-themes'), tabs: inside('.nt-tabs'), overflows: list.scrollHeight > list.clientHeight + 1 };
      });
      assert.equal(seen.still, true, `${name}: the window scrolls`);
      if (side === 'none') assert.equal(seen.tabs, true, name);
      else assert.deepEqual([seen.mark, seen.themes], [true, true], name);
      if (height === 560) {
        assert.equal(seen.overflows, true, name);
        // At rest: a browser may take a while to scroll what the wheel asked for.
        const at = await page.evaluate(async () => { const main = document.querySelector('.nt-main'); for (let last = -1; last !== main.scrollTop;) { last = main.scrollTop; await new Promise((done) => setTimeout(done, 200)); } return main.scrollTop; });
        await page.locator('.nt-side-scroll').hover();
        // Firefox gives one screen at most to each turn of the wheel.
        for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 500); await page.waitForTimeout(100); }
        await page.waitForFunction(() => { const l = document.querySelector('.nt-side-scroll'); return l.scrollTop + l.clientHeight >= l.scrollHeight - 2; });
        assert.equal(await page.evaluate(() => document.querySelector('.nt-main').scrollTop), at, name);
        assert.deepEqual(await parts(), before, name);
      }
      if (width === 820) {
        // The menu opens over the page, which stays where it was, as wide as it was.
        const box = () => page.evaluate(() => { const b = document.querySelector('.nt-main').getBoundingClientRect(); return [b.right, b.top, b.bottom, document.querySelector('.nt-main').clientWidth > 700].join(' '); });
        const page0 = await box();
        await page.getByRole('button', { name: 'Abrir barra lateral' }).click();
        await page.waitForTimeout(500);
        assert.equal(await box(), page0, 'the page behind the menu');
        assert.ok(await page.evaluate(() => document.querySelector('.nt-main').scrollTop) > 500);
      }
      await context.close();
    }
  });

  await scenario('back, forward and reload return to the same place; keys scroll without a click; paper gets the whole lesson', async () => {
    const context = await fresh({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const top = () => page.evaluate(() => Math.round(document.querySelector('.nt-main').scrollTop));
    const near = (y) => page.waitForFunction((v) => Math.abs(document.querySelector('.nt-main').scrollTop - v) < 3, y);
    await page.goto(at('/notes/aulas/funcoes/'));
    await page.keyboard.press('PageDown');
    await page.waitForFunction(() => document.querySelector('.nt-main').scrollTop > 400);
    await page.keyboard.press('Home');
    await near(0);
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    const y = await top();
    assert.ok(y > 400);
    await page.waitForTimeout(300);
    await page.reload();
    await near(y);
    await page.locator('.nt-side a[title="Aulas"]').click();
    await page.waitForURL('**/notes/cursos/');
    assert.equal(await top(), 0);
    await page.goBack();
    await page.waitForURL('**/funcoes/');
    await near(y);
    // Inside the page: a chapter, then back.
    await page.locator('.ls-chapters a').last().click();
    await page.waitForFunction((v) => document.querySelector('.nt-main').scrollTop > v + 200, y);
    await page.locator('.ls-chapters li:last-child a[aria-current=location], .ls-chapters a[aria-current=location]:last-child').waitFor();
    await page.goBack();
    await near(y);
    if (ENGINE === 'chromium') {
      const pages = (await page.pdf({ format: 'A4' })).toString('latin1').match(/\/Type\s*\/Page\b/g).length;
      assert.ok(pages >= 3, `${pages} printed`);
    } else {
      // Only Chromium prints to a file. What the paper gets is the page unrolled: nothing of the lesson stays inside a box that scrolls.
      await page.emulateMedia({ media: 'print' });
      const [inside, seen] = await page.locator('.nt-main').evaluate((el) => [el.scrollHeight, el.clientHeight]);
      assert.ok(seen > 3000 && inside - seen < 4, `${seen} of ${inside} on paper`);
      await page.emulateMedia({ media: null });
    }
    await page.goto(at('/notes/aulas/geometria/#experimente'));
    await page.waitForFunction(() => Math.abs(document.getElementById('experimente').getBoundingClientRect().top) < 60);
    await context.close();
  });

  await scenario('the drawings are lines alone, in the ink of their area or of the text, in both themes', async () => {
    for (const colorScheme of ['light', 'dark']) {
      const context = await fresh({ colorScheme });
      const page = await context.newPage();
      for (const path of ['/notes/', '/notes/cursos/', '/notes/aulas/funcoes/', '/notes/biblioteca/', '/notes/anotacoes/', '/notes/laboratorio/', '/notes/sistema/']) {
        await page.goto(at(path));
        const odd = await page.evaluate(() => [...document.querySelectorAll('.traco')].filter((svg) => {
          const line = getComputedStyle(svg.firstElementChild);
          // On the page, the ink of what is around it; on a cover of the design system, what the cover asks for.
          const probe = svg.parentElement.appendChild(document.createElement('i'));
          probe.style.color = svg.closest('.sy-areas') ? 'var(--hue-on)' : 'var(--hue-ink)';
          const ink = getComputedStyle(probe).color;
          probe.remove();
          return svg.children.length !== 1 || line.fill !== 'none' || line.stroke !== ink || getComputedStyle(svg).backgroundColor !== 'rgba(0, 0, 0, 0)';
        }).length);
        assert.equal(odd, 0, `${path} ${colorScheme}`);
        assert.ok(await page.locator('.traco').count() > 0, path);
      }
      await context.close();
    }
  });

  await scenario('search by keyboard finds a lesson without accents, a page of mine, and leads to the catalogue', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await page.goto(at('/sobre/'));
    await page.evaluate((note) => localStorage.setItem('paulex.notes.v1.x', JSON.stringify(note)), old('x', 'Zebra', 'listras'));
    await page.goto(at('/notes/'));
    await page.keyboard.press('Control+k');
    await page.keyboard.type('listras');
    await page.getByRole('option').first().getByText('Zebra').waitFor();
    await page.getByRole('combobox').fill('estatistica');
    await page.keyboard.press('Enter');
    await page.waitForURL('**/notes/aulas/estatistica/');
    await page.keyboard.press('Control+k');
    await page.keyboard.type('harvard');
    await page.keyboard.press('Enter');
    await page.waitForURL('**/buscar/?q=harvard');
    assert.ok(await page.locator('main li:visible').count() > 0);
    await context.close();
  });

  await scenario('sidebar folds and stays folded; focus mode hides the rest and Escape brings it back', async () => {
    const context = await fresh({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(at('/notes/'));
    const width = () => page.locator('[data-sidebar]').evaluate((el) => el.offsetWidth);
    const full = await width();
    await page.getByRole('button', { name: 'Recolher barra lateral' }).click();
    const rail = await width();
    assert.ok(rail < full / 2);
    await page.reload();
    assert.equal(await width(), rail);
    await page.goto(at('/notes/aulas/geometria/'));
    await page.getByRole('button', { name: 'Foco' }).click();
    assert.equal(await page.locator('[data-sidebar]').isVisible(), false);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('[data-sidebar]').isVisible(), true);
    await context.close();
  });

  await scenario('laboratory: every model moves by keyboard and says what changed; a goal is met', async () => {
    const context = await fresh({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    for (const model of ['aritmetica', 'fracoes', 'razao-proporcao', 'porcentagem', 'equacoes', 'funcoes', 'geometria', 'probabilidade', 'estatistica']) {
      await page.goto(at('/notes/laboratorio/'));
      await page.locator(`[data-model=${model}]`).click();
      assert.equal(new URL(page.url()).hash, `#${model}`);
      const read = page.locator('.lab-read');
      const before = await read.textContent();
      const slider = page.locator('.lab [role=slider], .lab input[type=range]').first();
      if (await slider.count()) { await slider.focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); } else await page.locator('.lab-tools button').first().click();
      await page.waitForFunction((b) => document.querySelector('.lab-read').textContent !== b, before, { timeout: 2000 });
      assert.doesNotMatch(await page.locator('.lab').textContent(), /NaN|undefined|Infinity/, model);
    }
    // The parabola: raise the vertex to the axis and the two roots become one.
    await page.goto(at('/notes/laboratorio/#funcoes'));
    await page.locator('.lab [role=slider]').first().focus();
    for (let i = 0; i < 12 && !(await page.locator('.lab-goal[data-done]').count()); i++) await page.keyboard.press('ArrowUp');
    assert.match(await page.locator('.lab-goal[data-done]').textContent(), /um único ponto/);
    await page.goBack();
    await context.close();
  });

  await scenario('a handle follows the finger and stops when it stops', async () => {
    const context = await fresh({ viewport: { width: 1180, height: 820 } });
    const page = await context.newPage();
    await page.goto(at('/notes/laboratorio/#funcoes'));
    const handle = page.locator('.lab-handle').first();
    await handle.scrollIntoViewIfNeeded();
    const dot = handle.locator('.dot');
    const from = await dot.boundingBox();
    const [x, y] = [from.x + from.width / 2, from.y + from.height / 2];
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x + 90, y - 60, { steps: 6 });
    await page.waitForTimeout(500);
    const to = await dot.boundingBox();
    await page.mouse.up();
    assert.ok(Math.hypot(to.x - from.x - 90, to.y - from.y + 60) < 30, `${to.x - from.x}, ${to.y - from.y}`);
    await context.close();
  });
}

// ---- Faults, theme, keyboard, no JavaScript.
async function faults() {
  await scenario('corrupt storage: warned, kept aside, and the page still works', async () => {
    const context = await fresh();
    await context.addInitScript(() => { if (location.protocol === 'http:' && !sessionStorage.getItem('seeded')) { localStorage.setItem('paulex.study.v1', '{broken'); sessionStorage.setItem('seeded', '1'); } });
    const page = await context.newPage();
    await page.goto(at('/notes/'));
    assert.match(await page.locator('[data-st-banner]').textContent(), /corrompida/);
    assert.equal(await page.evaluate(() => localStorage.getItem('paulex.study.backup')), '{broken');
    assert.ok(await page.locator('[data-say]').getByRole('link', { name: 'Montar minha semana' }).isVisible());
    await context.close();
  });

  await scenario('a record from a newer version is shown a warning and never overwritten', async () => {
    const context = await fresh();
    await context.addInitScript(() => { if (location.protocol === 'http:') localStorage.setItem('paulex.study.v1', '{"version":9}'); });
    const page = await context.newPage();
    await page.goto(at('/notes/aulas/fracoes/'));
    assert.match(await page.locator('[data-st-banner]').textContent(), /versão mais nova/);
    assert.equal(await page.evaluate(() => localStorage.getItem('paulex.study.v1')), '{"version":9}');
    await context.close();
  });

  await scenario('blocked storage: every page that records says so and none breaks', async () => {
    const context = await fresh();
    await context.addInitScript(() => {
      for (const name of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(window, name, { get() { throw new DOMException('blocked', 'SecurityError'); } });
    });
    const page = await context.newPage();
    for (const path of ['/notes/', '/notes/planejamento/', '/notes/revisao/', '/notes/foco/', '/notes/dados/', '/notes/aulas/fracoes/', '/notes/desafios/', '/notes/simulado/']) {
      await page.goto(at(path));
      assert.match(await page.locator('[data-st-banner]').textContent(), /não está permitindo salvar/, path);
    }
    await page.getByRole('button', { name: 'Começar' }).click();
    await page.getByRole('button', { name: 'Entregar prova' }).click();
    await page.getByRole('button', { name: 'Sim, entregar' }).click();
    await page.goto(at('/notes/anotacoes/'));
    await newPage(page, at, 'x');
    await page.getByText(/Este navegador não guarda dados/).waitFor();
    // It lasts while the page is open.
    await page.locator('[data-list] a', { hasText: 'x' }).waitFor();
    await context.close();
  });

  await scenario('two tabs: the workspace sees what the lesson records', async () => {
    const context = await fresh();
    const [a, b] = [await context.newPage(), await context.newPage()];
    await a.goto(at('/notes/'));
    await b.goto(at('/notes/aulas/fracoes/'));
    await b.getByRole('button', { name: 'Concluir aula' }).click();
    await a.getByText('Aula concluída: Frações').waitFor({ timeout: 3000 });
    await context.close();
  });

  await scenario('theme: follows the system, obeys the choice, survives a reload, shared with the catalogue', async () => {
    const context = await fresh({ colorScheme: 'dark' });
    const page = await context.newPage();
    const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
    await page.goto(at('/'));
    assert.equal(await theme(), 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
    await page.goto(at('/notes/'));
    await page.locator('[data-theme-set=dark]').click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    assert.equal(await page.locator('[data-theme-set=dark]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('meta[name=theme-color]').getAttribute('content'), '#212121');
    // The page itself, not only the sidebar: one ground for the frame and for the page.
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(33, 33, 33)');
    // One palette and one choice for the Home, the catalogue and the notebook.
    for (const [path, ground] of [['/', '#212121'], ['/cursos/', '#212121']]) {
      await page.goto(at(path));
      assert.equal(await theme(), 'dark');
      assert.equal(await page.locator('meta[name=theme-color]').getAttribute('content'), ground, path);
    }
    await context.close();
  });

  await scenario('the typefaces of Notes+ load, each in its place', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await page.goto(at('/notes/aulas/funcoes/'));
    const loaded = await page.evaluate(async () => { await document.fonts.ready; return [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', '')))]; });
    for (const family of ['Google Sans Flex Variable', 'Source Serif 4 Variable', 'Notes Mark', 'Notes Math']) assert.ok(loaded.includes(family), `${family} in ${loaded}`);
    const first = (selector) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily.split(',')[0].replaceAll('"', ''));
    assert.equal(await first('.nt-item'), 'Google Sans Flex Variable');
    assert.equal(await first('h1'), 'Source Serif 4 Variable');
    assert.equal(await first('.ls-head .nt-lead'), 'Source Serif 4 Variable');
    assert.equal(await first('.ls-read p'), 'Source Serif 4 Variable');
    await page.getByRole('button', { name: 'Anotar', exact: true }).click();
    assert.equal(await first('.ed-doc p'), 'Google Sans Flex Variable');
    await context.close();
  });
  await scenario('keyboard alone: skip link, the onboarding, a challenge; what has focus is seen', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await page.goto(at('/notes/comecar/'));
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.className), 'skip');
    await tabTo(page, 'input[name=objective]');
    await page.keyboard.press('Space');
    await tabTo(page, '[data-onboarding] [type=submit]');
    await page.keyboard.press('Enter');
    await page.waitForURL('**/notes/planejamento/');
    await page.goto(at('/notes/desafios/?assunto=aritmetica'));
    await tabTo(page, '.pl input');
    await page.keyboard.type('17');
    await page.keyboard.press('Enter');
    await page.getByText('Certo.').waitFor({ timeout: 2000 });
    assert.match(await page.evaluate(() => document.activeElement.textContent), /Próximo desafio/);
    await context.close();
  });

  await scenario('reduced motion: nothing keeps moving after an action', async () => {
    const context = await fresh({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    for (const [path, name] of [['/notes/aulas/funcoes/', 'Anotar'], ['/notes/sistema/', 'Empurrar as três']]) {
      await page.goto(at(path));
      await page.getByRole('button', { name, exact: true }).click();
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 1).length);
      assert.equal(running, 0, path);
    }
    await context.close();
  });

  await scenario('without JavaScript every lesson is readable and every page has its links', async () => {
    const context = await fresh({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(at('/notes/aulas/geometria/'));
    assert.ok((await page.locator('main').innerText()).length > 1500);
    assert.ok(await page.locator('[data-result]').first().isVisible());
    await page.goto(at('/notes/laboratorio/'));
    await page.locator('[data-model=funcoes]').click();
    await page.waitForURL('**/notes/aulas/funcoes/#experimente');
    await context.close();
  });
}

// ---- The Home: it presents the product and leads to it, and keeps nothing.
async function home() {
  await scenario('Home: the demonstration plays its first scene by itself, in less than five seconds; another is played when it is asked for, and rests', async () => {
    const context = await fresh({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.goto(at('/'));
    assert.equal(await page.getByRole('button', { name: /pausar|reproduzir/i }).count(), 0, 'nothing decorative has a control of media');
    const demo = page.locator('[data-demo]');
    const where = () => page.evaluate(() => Math.max(0, ...document.getAnimations().filter((a) => a.effect.getComputedTiming().duration > 40000).map((a) => Number(a.currentTime))));
    const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.target?.closest('[data-demo]')).length);
    const rested = () => page.waitForFunction(() => !document.querySelector('[data-demo]').hasAttribute('data-playing'), null, { timeout: 12000 });
    const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await demo.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('[data-demo]').hasAttribute('data-playing'));
    await rested();
    await frames();
    const end = await where();
    assert.ok(end > 0 && end < 5000, `it told its scene and stopped: ${end}`);
    assert.equal(await running(), 0, 'at rest nothing runs');
    assert.equal(await page.locator('.demo-view[data-on]').getAttribute('data-view'), 'planejamento', 'and the next scene waits to be asked for');
    // Asked for: it plays from its beginning, waits out of sight where it was, goes on, and rests at its end.
    await page.locator('[data-demo-scene="4"]').click();
    await page.waitForFunction(() => document.querySelector('[data-demo]').hasAttribute('data-playing'));
    assert.match(await page.locator('.demo-says').innerText(), /desafio/i);
    assert.equal(await page.locator('.demo-view[data-on]').getAttribute('data-view'), 'desafios');
    await page.locator('#comecar').scrollIntoViewIfNeeded();
    await rested();
    await frames();
    const stopped = await where();
    await page.waitForTimeout(250);
    assert.equal(await where(), stopped, 'out of sight, nothing runs');
    await demo.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('[data-demo]').hasAttribute('data-playing'));
    await rested();
    assert.ok(await where() > stopped);
    assert.equal(await page.locator('[data-demo-paint] i').count(), 1, 'one sheet of colour is left');
    // Every scene comes to its end. One did not: a clock that stopped a hair before its time was ended again and again.
    for (const i of [1, 2, 3, 5, 6, 7]) {
      await page.locator(`[data-demo-scene="${i}"]`).click();
      await rested();
      assert.equal(await running(), 0, `scene ${i} rests`);
    }
    // Pressed one after the other, quickly: the last one is what is shown, whole.
    for (const i of [1, 6, 3, 7]) await page.locator(`[data-demo-scene="${i}"]`).click();
    assert.deepEqual(await page.locator('.demo-view[data-on]').evaluateAll((l) => l.map((v) => v.dataset.view)), ['progresso']);
    assert.equal(await page.locator('[data-demo-says]:visible').count(), 1);
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]), [0, 0, '']);
    await context.close();
  });

  await scenario('Home: reduced motion plays nothing by itself and still tells every scene', async () => {
    const context = await fresh({ viewport: { width: 820, height: 1180 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(at('/'));
    await page.locator('[data-demo-scene]').first().waitFor();
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length), 0);
    const seen = new Set();
    for (let i = 0; i < 8; i++) {
      await page.locator('[data-demo-scene]').nth(i).click();
      seen.add(await page.evaluate(() => [...document.querySelectorAll('.demo-view')].filter((v) => getComputedStyle(v).opacity === '1').length > 0 && [...document.querySelectorAll('[data-demo-says]')].filter((s) => !s.hidden).map((s) => s.textContent).join()));
    }
    assert.equal(seen.size, 8);
    assert.ok(!seen.has(false));
    await context.close();
  });

  await scenario('Home: less motion asked for with the page open stills it at once and hides nothing; taken back, it moves again, without a reload', async () => {
    const context = await fresh({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const moving = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    const waiting = () => page.evaluate(() => [...document.querySelectorAll('main [style*="visibility"]')].filter((el) => el.style.visibility === 'hidden' ).length);
    const title = () => page.evaluate(() => [...document.querySelectorAll('.promise *')].some((el) => el.getAnimations().some((a) => a.playState === 'running')));
    await page.goto(at('/'));
    await page.locator('[data-demo-scene][aria-current]').waitFor();
    await page.waitForTimeout(1200);
    assert.deepEqual([await moving(), await waiting()], [0, 0]);
    assert.equal(await page.locator('.demo-says > span:visible').first().innerText(), await page.locator('[data-demo-says]').first().innerText());
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(() => [...document.querySelectorAll('.promise *')].some((el) => el.getAnimations().some((a) => a.playState === 'running')));
    assert.ok(await waiting() > 0, 'the drawings below wait to be seen');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
    assert.deepEqual([await title(), await waiting()], [false, 0], 'nothing that was waiting to be drawn stays hidden');
    await page.locator('[data-demo]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    assert.equal(await moving(), 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(() => document.querySelector('[data-demo]').hasAttribute('data-playing'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => !document.querySelector('[data-demo]').hasAttribute('data-playing') && document.getAnimations().every((a) => a.playState !== 'running'));
    await context.close();
  });

  await scenario('Home: a word is always there beside "sem limites.", at every moment of the title, and where it is cut short', async () => {
    const context = await fresh({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.goto(at('/'));
    await page.waitForFunction(() => document.querySelectorAll('.promise-word').length === 3 && [...document.querySelectorAll('.promise-word')].every((w) => w.getAnimations().length === 1));
    // The whole pass, one frame after the other, with the clock in our hand. Two words that change places are seen as one over the other.
    const seen = await page.evaluate(() => {
      const title = document.querySelector('.promise');
      const moving = title.getAnimations({ subtree: true });
      for (const a of moving) a.pause();
      const words = [...document.querySelectorAll('.promise-word')];
      const fixed = title.querySelector('.promise-line').lastElementChild;
      const place = () => JSON.stringify([fixed, title, document.querySelector('.hero-lead')].map((el) => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
      const first = place();
      const long = moving[0].effect.getComputedTiming().duration;
      const out = { long, least: 1, moved: 0, full: new Set() };
      for (let t = 0; t < long; t += 1000 / 60) {
        for (const a of moving) a.currentTime = t;
        const each = words.map((w) => Number(getComputedStyle(w).opacity));
        out.least = Math.min(out.least, 1 - each.reduce((left, o) => left * (1 - o), 1));
        each.forEach((o, i) => { if (o === 1) out.full.add(words[i].dataset.word); });
        if (place() !== first) out.moved++;
      }
      // Cut short between two words, as when less motion is asked for: what is left is the sentence.
      for (const a of moving) a.currentTime = 1150 + 130;
      for (const a of moving) a.cancel();
      return { ...out, full: [...out.full], rest: words.map((w) => getComputedStyle(w).opacity).join() };
    });
    assert.ok(seen.long <= 5000, 'brief');
    assert.ok(seen.least > 0.7, `never an empty place: ${seen.least}`);
    assert.deepEqual([seen.full, seen.moved, seen.rest], [['aprenda', 'explore', 'descubra'], 0, '1,0,0']);
    await context.close();
    // Scripts that do not come, or none at all: the title as it was built, with its line.
    for (const options of [{ javaScriptEnabled: false }, {}]) {
      const still = await fresh({ viewport: { width: 1280, height: 800 }, ...options });
      if (!('javaScriptEnabled' in options)) await still.route('**/*.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
      const quiet = await still.newPage();
      await quiet.goto(at('/'));
      assert.deepEqual(await quiet.locator('.promise-word').evaluateAll((all) => all.map((w) => [w.dataset.word, getComputedStyle(w).opacity])), [['aprenda', '1'], ['explore', '0'], ['descubra', '0']]);
      await still.close();
    }
  });

  await scenario('Home: the pinned video asks nothing of YouTube but its picture until it is pressed, and then plays in its own place', async () => {
    const context = await fresh({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    withPlayer.add(context);
    const asked = [];
    await context.route(/^https:\/\/(www\.)?(youtube|youtube-nocookie)\.com\//, (route) => { asked.push([route.request().url(), route.request().headers().referer]); return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>player</title>' }); });
    const page = await context.newPage();
    await page.goto(at('/'));
    const play = page.getByRole('button', { name: /^Assistir ao vídeo: Can You Hear The Music\?$/ });
    await play.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    assert.deepEqual([asked, await page.locator('iframe').count()], [[], 0]);
    const box = await page.locator('[data-pinned]').boundingBox();
    assert.ok(Math.abs(box.width / box.height - 16 / 9) < 0.01, '16:9');
    const below = await page.locator('#notas').boundingBox();
    await play.focus();
    await page.keyboard.press('Space');
    const frame = page.locator('[data-pinned] iframe');
    await frame.waitFor();
    assert.match(await frame.getAttribute('src'), /^https:\/\/www\.youtube-nocookie\.com\/embed\/ClFyG_x2-9k\?autoplay=1&playsinline=1/);
    assert.equal(await frame.getAttribute('title'), 'Can You Hear The Music?');
    assert.ok(await frame.evaluate((el) => document.activeElement === el), 'the keyboard goes on inside the player');
    assert.deepEqual([await frame.boundingBox(), await page.locator('#notas').boundingBox()], [box, below], 'nothing moves');
    for (let i = 0; i < 40 && !asked.length; i++) await page.waitForTimeout(50);
    assert.equal(asked.length, 1, 'the player, once');
    assert.equal(asked[0][1], `${new URL(at('/')).origin}/`, 'it is told which site shows it, and not which page');
    assert.ok(!asked.some(([url]) => /googleapis/.test(url)));
    await context.close();
    // Without script it is a link to where the video is.
    const plain = await fresh({ javaScriptEnabled: false });
    const page2 = await plain.newPage();
    await page2.goto(at('/'));
    assert.equal(await page2.locator('[data-pinned-play]').getAttribute('href'), 'https://youtu.be/ClFyG_x2-9k');
    await plain.close();
  });

  // The network of the end. Counted from outside: every drawing it asks of the device.
  const count = (page) => page.addInitScript(() => {
    window.__drawn = 0; window.__shift = 0;
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__shift += e.value; }).observe({ type: 'layout-shift', buffered: true });
    const gl = window.WebGL2RenderingContext?.prototype;
    if (gl) { const draws = gl.drawArraysInstanced; gl.drawArraysInstanced = function (...a) { window.__drawn++; return draws.apply(this, a); }; }
  });
  const network = (page) => page.evaluate(() => { const box = document.querySelector('[data-neural]'), seen = (el) => Boolean(el) && getComputedStyle(el).visibility === 'visible'; return { live: box.hasAttribute('data-live'), still: seen(box.querySelector('svg')), canvas: seen(box.querySelector('canvas')) }; });
  const LIVE = { live: true, still: false, canvas: true }, STILL = { live: false, still: true, canvas: false };
  const drawn = (page) => page.evaluate(() => window.__drawn);
  const calm = async (page) => { for (let was = -1, now = await drawn(page); was !== now; now = await drawn(page)) { was = now; await page.waitForTimeout(400); } };
  const probe = await (await fresh()).newPage();
  const draws = await probe.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')));
  await probe.context().close();

  if (draws) await scenario('Home: the network of the end is asked for when it is near, plays once in under five seconds, waits out of sight, and rests', async () => {
    for (const size of [{ width: 393, height: 852 }, { width: 1440, height: 900 }]) {
      const context = await fresh({ viewport: size }); const page = await context.newPage();
      const asked = []; page.on('request', (r) => { if (/_astro\/neural\./.test(r.url())) asked.push(r.url()); });
      await count(page); await page.goto(at('/')); await page.waitForLoadState('networkidle');
      assert.deepEqual(asked, [], 'nothing of it comes with the page');
      // The symbol of the brand is another drawing of neurons, and stays as it was.
      const mark = await page.locator('header svg').first().evaluate((svg) => ({ w: svg.getBoundingClientRect().width, place: getComputedStyle(svg).position }));
      assert.ok(mark.w > 10 && mark.w < 60 && mark.place !== 'relative', JSON.stringify(mark));
      const box = page.locator('[data-neural]');
      await box.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('[data-neural]').hasAttribute('data-live'));
      const began = Date.now();
      assert.deepEqual(await network(page), LIVE);
      // Going straight to the end of the page moves what is above as it is drawn; that is not of the network. From here on it would be.
      await page.evaluate(() => { window.__shift = 0; });
      await page.waitForTimeout(1200);
      assert.equal(await page.evaluate(() => window.__shift), 0, 'it moves nothing of the page');
      // Out of sight it stops where it was, and goes on when it is seen again.
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(300);
      const away = await drawn(page); await page.waitForTimeout(500);
      assert.equal(await drawn(page), away, 'out of sight nothing is drawn');
      await box.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
      assert.ok(await drawn(page) > away, 'it goes on');
      await calm(page);
      assert.ok(Date.now() - began < 9000, 'it is over');
      const rests = await drawn(page);
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(200); await box.scrollIntoViewIfNeeded(); await page.waitForTimeout(600);
      assert.equal(await drawn(page), rests, 'it does not play again');
      assert.deepEqual(await network(page), LIVE);
      assert.equal(asked.length, 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      // It says nothing and takes no focus.
      assert.equal(await box.evaluate((el) => el.getAttribute('aria-hidden') === 'true' && !el.querySelector('a, button, [tabindex]')), true);
      await context.close();
    }
  });

  if (draws) await scenario('Home: the network is whole at once for who asks for less motion, takes the new theme, and gives its place to the still when the device drops it', async () => {
    const context = await fresh({ viewport: { width: 1180, height: 820 }, reducedMotion: 'reduce' }); const page = await context.newPage();
    await count(page); await page.goto(at('/'));
    const box = page.locator('[data-neural]');
    assert.deepEqual(await network(page), STILL, 'the still is there from the start');
    await box.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('[data-neural]').hasAttribute('data-live'));
    const once = await box.screenshot(); await page.waitForTimeout(700);
    assert.ok(once.equals(await box.screenshot()), 'nothing moves');
    // Going under the header it is still whole. Of a canvas that says it is opaque, Chromium leaves empty as much of the foot as is covered at
    // the top: seen only in a picture of the whole window, and read there.
    const bare = async (top) => {
      await page.evaluate((y) => scrollTo({ top: scrollY + document.querySelector('[data-neural]').getBoundingClientRect().top - y, behavior: 'instant' }), top); await page.waitForTimeout(300);
      const { y, height } = await box.boundingBox();
      return page.evaluate(async ([shot, row]) => {
        const picture = new Image(); picture.src = `data:image/png;base64,${shot}`; await picture.decode();
        const c = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height }).getContext('2d'); c.drawImage(picture, 0, 0);
        return [...c.getImageData(50, row, 1, 1).data].join();
      }, [(await page.screenshot()).toString('base64'), Math.floor(y + height) - 8]);
    };
    assert.equal(await bare(120), '255,255,255,255');
    assert.equal(await bare(10), '255,255,255,255', 'its foot is the page, and not a hole');
    const ground = () => page.evaluate(() => getComputedStyle(document.querySelector('[data-neural]')).backgroundColor);
    const light = await ground();
    assert.deepEqual(await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; return new Promise((done) => queueMicrotask(() => done(document.querySelector('[data-neural]').hasAttribute('data-live')))); }), false, 'the still has the new colours at once');
    await page.waitForFunction(() => document.querySelector('[data-neural]').hasAttribute('data-live'));
    assert.notEqual(await ground(), light);
    assert.equal(await bare(120), `${(await ground()).match(/\d+/g).slice(0, 3)},255`, 'what is seen is in the new theme too');
    await page.evaluate(() => { window.__lose = document.querySelector('[data-neural] canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__lose.loseContext(); });
    await page.waitForFunction(() => !document.querySelector('[data-neural]').hasAttribute('data-live'));
    assert.deepEqual(await network(page), STILL);
    await page.evaluate(() => window.__lose.restoreContext());
    await page.waitForFunction(() => document.querySelector('[data-neural]').hasAttribute('data-live'));
    // Taken out of sight by the page it has no size: that is no fault, and it is there when it comes back.
    await box.evaluate((el) => { el.style.display = 'none'; }); await page.waitForTimeout(400); await box.evaluate((el) => { el.style.display = ''; }); await page.waitForTimeout(300);
    assert.deepEqual(await network(page), LIVE);
    // Another width is another drawing, not the same one stretched.
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.waitForFunction(() => { const c = document.querySelector('[data-neural] canvas'); return Math.abs(c.width / c.clientWidth - Math.min(2, devicePixelRatio)) < 0.01; });
    await context.close();
  });

  await scenario('Home: where the network cannot be drawn, or does not come, its still has its place', async () => {
    for (const without of ['webgl', 'file', 'script']) {
      const context = await fresh({ viewport: { width: 393, height: 852 }, javaScriptEnabled: without !== 'script' }); const page = await context.newPage();
      if (without === 'webgl') await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
      if (without === 'file') await context.route('**/_astro/neural.*.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
      await page.goto(at('/'));
      await page.locator('[data-neural]').scrollIntoViewIfNeeded();
      if (without !== 'script') await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-neural] svg')).visibility === 'visible');
      await page.waitForTimeout(300);
      if (without === 'script') assert.ok(await page.locator('[data-neural] svg').isVisible()); else assert.deepEqual(await network(page), STILL, without);
      assert.ok(await page.locator('#comecar a').isVisible());
      await context.close();
    }
  });

  await scenario('Home: what its script brings has its place kept, so nothing goes down when it comes', async () => {
    const tall = [];
    for (const scripts of [false, true]) {
      const context = await fresh({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
      if (!scripts) await context.route('**/_astro/*.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
      const page = await context.newPage();
      await page.goto(at('/')); await page.evaluate(() => document.fonts.ready);
      if (scripts) await page.locator('.save:not([hidden])').first().waitFor();
      tall.push(await page.locator('.courses, .courses .title').evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().height))));
      await context.close();
    }
    assert.deepEqual(tall[0], tall[1]);
    // What is far below has the height it is said to have until it is drawn. Said wrong, the page moves under who is pressing something.
    // Chromium and Firefox hold what is being read where it is (scroll anchoring); Safari does not, so the heights are said for it: a line
    // more or less in each of four cards is 96 pixels, and at 393 the engines do not break the same titles.
    const most = ENGINE === 'webkit' ? 40 : 100;
    for (const width of [393, 1024, 1280, 1440, 1920]) {
      const context = await fresh({ viewport: { width, height: 800 }, reducedMotion: 'reduce' }); const page = await context.newPage();
      await page.goto(at('/')); await page.evaluate(() => document.fonts.ready);
      const off = await page.evaluate(() => ['biblioteca', 'museu', 'pcode', 'areas', 'trilhas'].map((id) => { const el = document.getElementById(id); const said = el.getBoundingClientRect().height; el.style.contentVisibility = 'visible'; return [id, Math.round(el.getBoundingClientRect().height - said)]; }));
      for (const [id, by] of off) assert.ok(Math.abs(by) <= most, `${width}: ${id} is ${by} px off`);
      await context.close();
    }
  });

  await scenario('Home: PCode shows one of its own examples, and what it says there is what PCode answers; no runtime comes before', async () => {
    const context = await fresh({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const asked = [];
    page.on('request', (r) => asked.push(r.url()));
    await page.goto(at('/'));
    const shown = page.locator('[data-pcode-panel]');
    await shown.scrollIntoViewIfNeeded();
    const code = (await shown.locator('pre .line').allTextContents()).join('').trimEnd();
    const answer = (await shown.locator('.out p').evaluateAll((all) => all.slice(1).map((p) => [p.firstElementChild.textContent, p.lastChild.textContent].join('\t'))));
    assert.deepEqual(asked.filter((url) => /\/code\/|wasm|pyodide|editor/i.test(url)), [], 'the Home asks for nothing of PCode');
    await shown.getByRole('link', { name: 'Abrir PCode' }).click();
    await page.waitForURL('**/code/');
    await page.waitForLoadState('networkidle');
    await page.goto('about:blank');
    await page.goto(at('/code/#exemplo=lua.conditions'));
    await page.locator('.cm-content').first().waitFor({ timeout: 20000 });
    assert.equal((await page.locator('.cm-line').allTextContents()).join('\n').trimEnd(), code);
    await page.locator('.cl-run').click();
    await page.locator('.cl-state[data-state=done]').waitFor({ timeout: 40000 });
    await page.waitForFunction(() => /vale rever/.test(document.querySelector('.cl-log').textContent));
    const said = await page.locator('.cl-log > .cl-log-body').first().evaluate((el) => el.textContent);
    for (const line of answer) assert.ok(said.replace(/\s+/g, ' ').includes(line.replace(/\s+/g, ' ')), `${line} in ${said}`);
    assert.equal(answer.length, 4);
    await context.close();
  });

  await scenario('Home: the title takes its turns once, without moving the page, and rests; pointed at, it plays again', async () => {
    const context = await fresh({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.addInitScript(() => { window.__shift = 0; new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__shift += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
    await page.goto(at('/'));
    assert.equal((await page.locator('h1 .sr-only').textContent()).trim(), 'Aprenda sem limites.');
    const top = await page.locator('.hero-lead').boundingBox();
    const shown = () => page.evaluate(() => [...document.querySelectorAll('.promise-word')].filter((w) => Number(getComputedStyle(w).opacity) > 0.9).map((w) => w.dataset.word).join());
    const running = () => page.evaluate(() => [...document.querySelectorAll('.promise *, .promise')].flatMap((el) => el.getAnimations()).filter((a) => a.playState === 'running').length);
    const turns = async () => {
      const words = [];
      for (const end = Date.now() + 9000; Date.now() < end;) { const word = await shown(); if (word && words.at(-1) !== word) words.push(word); if (words.length > 3 && !(await running())) break; await page.waitForTimeout(80); }
      return words;
    };
    assert.deepEqual(await turns(), ['aprenda', 'explore', 'descubra', 'aprenda'], 'one word at a time, and back to the first');
    assert.equal(await running(), 0);
    await page.waitForTimeout(1500);
    assert.equal(await running(), 0, 'it does not begin again by itself');
    assert.deepEqual(await page.locator('.hero-lead').boundingBox(), top, 'what is under the title stays where it is');
    assert.ok(await page.evaluate(() => window.__shift) < 0.02);
    await page.mouse.move(640, 700);
    await page.locator('.promise-line').hover();
    await page.waitForFunction(() => [...document.querySelectorAll('.promise *, .promise')].some((el) => el.getAnimations().some((a) => a.playState === 'running')));
    await page.locator('#comecar').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => ![...document.querySelectorAll('.promise *, .promise')].some((el) => el.getAnimations().some((a) => a.playState === 'running')));
    await context.close();
  });

  await scenario('Home: a course is kept in one press, a route says what was opened, and who only visits leaves nothing', async () => {
    const context = await fresh({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(at('/'));
    const keep = page.locator('.courses [data-save]').first();
    await keep.waitFor();
    const stores = () => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
    assert.deepEqual(await stores(), []);
    assert.equal(await page.locator('[data-stop] [data-when]:visible').count(), 0);
    const id = (await keep.getAttribute('data-save'));
    await keep.click();
    await page.getByText('Salvo. Fica em Salvos').waitFor();
    await page.locator('.courses [data-save][aria-pressed=true]').first().waitFor();
    // The course opens on its own site, which no test may depend on.
    const stop = page.locator('[data-stop] a.name').first();
    await context.route(await stop.getAttribute('href'), (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>course</title>' }));
    const [away] = await Promise.all([context.waitForEvent('page'), stop.click()]);
    await away.close();
    await page.locator('[data-stop] [data-when=opened]:visible').first().waitFor();
    await page.reload();
    await page.locator('.courses [data-save][aria-pressed=true]').waitFor();
    assert.equal(await page.locator('.courses [data-save][aria-pressed=true]').getAttribute('data-save'), id);
    await page.locator('[data-stop] [data-when=opened]:visible').first().waitFor();
    // Opened is not finished.
    assert.equal(await page.locator('[data-stop] [data-when=done]:visible').count(), 0);
    await page.goto(at('/cursos/?ver=biblioteca'));
    await page.locator('[data-fill=mine] .title').first().waitFor();
    assert.equal(await page.locator('[data-fill=mine] .title').count(), 1);
    await page.goto(at('/'));
    await page.locator('.courses [data-save][aria-pressed=true]').click();
    await page.waitForFunction(() => !document.querySelector('.courses [data-save][aria-pressed=true]'));
    await context.close();
  });

  await scenario('Home: the courses are whole rows, and each discipline leads to the catalogue with itself chosen', async () => {
    const context = await fresh({ viewport: { width: 1180, height: 820 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(at('/'));
    const shown = () => page.evaluate(() => {
      const boxes = [...document.querySelectorAll('.courses > li')].map((li) => li.getBoundingClientRect()).filter((b) => b.width);
      return { cards: boxes.length, columns: new Set(boxes.map((b) => Math.round(b.left))).size, widths: new Set(boxes.map((b) => Math.round(b.width))).size, cut: boxes.filter((b) => b.left < 0 || b.right > innerWidth + 0.5).length, over: document.documentElement.scrollWidth - innerWidth };
    });
    for (const [width, height, columns] of [[1920, 1080, 4], [1440, 900, 4], [1280, 720, 3], [1180, 820, 3], [1024, 768, 3], [820, 1180, 2], [768, 1024, 2]]) {
      await page.setViewportSize({ width, height });
      assert.deepEqual(await shown(), { cards: columns * 2, columns, widths: 1, cut: 0, over: 0 }, `${width}x${height}`);
    }
    // On a phone it is a row for the finger, which stops card by card, and the page itself does not move sideways.
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal((await shown()).over, 0);
    assert.match(await page.locator('.courses').evaluate((el) => getComputedStyle(el).scrollSnapType), /^x/);
    await page.locator('.courses').evaluate((el) => el.scrollBy({ left: 250, behavior: 'instant' }));
    await page.waitForFunction(() => { const el = document.querySelector('.courses'); const edge = document.querySelector('#cursos h2').getBoundingClientRect().left; return el.scrollLeft > 100 && [...el.children].some((li) => Math.abs(li.getBoundingClientRect().left - edge) < 2); });
    // A playlist opens in the player of this site; a course, at its source.
    assert.match(await page.locator('.courses [data-kind=playlists] a').first().getAttribute('href'), /\/cursos\/assistir\/#lista=/);
    await page.setViewportSize({ width: 1180, height: 820 });
    for (const area of ['matematica', 'linguagens', 'natureza', 'humanas', 'tecnologia', 'idiomas']) {
      // The whole card answers, not only its name.
      const card = page.locator(`.discipline[data-area=${area}]`);
      const name = (await card.locator('h3').textContent()).trim();
      await card.click({ position: { x: 12, y: 12 } });
      await page.waitForURL(`**/pexis-academy/cursos/?disciplina=${area}`);
      await page.waitForFunction((text) => document.querySelector('[data-answer-title]').textContent === text, name);
      assert.ok(await page.locator('[data-shelf] li[data-themes]:visible').count() > 0, area);
      assert.equal(await page.locator(`li[data-themes]:visible:not([data-themes~=${area}])`).count(), 0, `only ${area}`);
      assert.equal(await page.locator('[data-parts]:visible').count(), area === 'matematica' ? 0 : 1);
      await page.goBack();
      await page.locator('.discipline').first().waitFor();
    }
    // What an area is made of is chosen there, and let go there.
    await page.locator('.discipline[data-area=humanas] a').focus();
    await page.keyboard.press('Enter');
    await page.waitForURL('**/cursos/?disciplina=humanas');
    await page.locator('[data-part=historia]').click();
    await page.waitForURL('**/cursos/?disciplina=historia');
    assert.equal(await page.locator('[data-part=historia]').getAttribute('aria-current'), 'true');
    await page.locator('[data-part=historia]').click();
    await page.waitForURL('**/cursos/?disciplina=humanas');
    await context.close();
  });

  await scenario('Home: what comes in and what is drawn does it once, whole at the end, and a route opens', async () => {
    const context = await fresh({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.goto(at('/'));
    const busy = (selector) => page.evaluate((s) => document.querySelector(s).getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length, selector);
    for (const selector of ['.courses', '.disciplines']) {
      await page.locator(selector).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForFunction((s) => document.querySelector(s).getAnimations({ subtree: true }).some((a) => a.playState === 'running'), selector);
      await page.waitForFunction((s) => document.querySelector(s).getAnimations({ subtree: true }).every((a) => a.playState !== 'running'), selector, { timeout: 5000 });
      assert.equal(await page.evaluate((s) => [...document.querySelectorAll(`${s} > li, ${s} path`)].filter((el) => { const c = getComputedStyle(el); return c.visibility === 'hidden' || c.opacity !== '1' || (c.transform !== 'none'); }).length, selector), 0, `${selector} is whole`);
    }
    // Pointed at, a drawing answers with one gesture; it does not take itself away to begin again.
    await page.locator('.discipline[data-area=matematica]').hover();
    await page.waitForFunction(() => document.querySelector('.discipline[data-area=matematica]').getAnimations({ subtree: true }).some((a) => a.effect.target.matches('[data-stroke="3"]')));
    assert.equal(await page.locator('.discipline[data-area=matematica] [data-stroke="2"]').evaluate((el) => el.getAnimations().length), 0);
    // Who asks for less motion with the page open gets it at once.
    await page.locator('.discipline[data-area=idiomas]').hover();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => document.querySelector('.disciplines').getAnimations({ subtree: true }).every((a) => a.playState !== 'running'));
    await page.locator('.discipline[data-area=natureza]').hover();
    await page.waitForTimeout(100);
    assert.equal(await busy('.disciplines'), 0);
    const more = page.locator('[data-route-more]').first();
    assert.equal(await more.getAttribute('aria-expanded'), 'false');
    await more.focus();
    await page.keyboard.press('Enter');
    assert.equal(await more.getAttribute('aria-expanded'), 'true');
    await page.waitForFunction(() => document.querySelector('.route .note p').getBoundingClientRect().height > 10 && getComputedStyle(document.querySelector('.route .note')).visibility !== 'hidden');
    await context.close();
  });

  await scenario('Home: without JavaScript everything is there, still, and the search and the menu work', async () => {
    const context = await fresh({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto(at('/'));
    assert.ok(!(await page.locator('[data-demo-controls]').isVisible()));
    assert.ok(await page.locator('.demo-view[data-view=planejamento] .demo-h1').isVisible());
    // No button that does nothing, and what the buttons would show is here: what each step holds.
    for (const control of ['[data-save]', '[data-route-more]']) assert.equal(await page.locator(control).locator('visible=true').count(), 0, control);
    assert.equal(await page.locator('.courses > li:visible').count(), 12);
    assert.equal(await page.locator('.discipline:visible').count(), 6);
    assert.equal(await page.locator('.route .note:visible').count(), await page.locator('.route li').count());
    // The navigation is part of the page.
    assert.equal(await page.locator('.edu-header .door:visible').count(), 4);
    await page.locator('.edu-header input[name=q]').first().fill('python');
    await page.keyboard.press('Enter');
    await page.waitForURL('**/buscar/?q=python');
    await context.close();
  });
}

// ---- Every page, on phones, an iPad both ways, split view and desktop, in both themes.
const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
const paths = [...sitemap.matchAll(/<loc>[^<]*?\/pexis-academy(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
async function sizes() {
  await scenario(`all ${paths.length} pages fit phone, iPad and desktop, light and dark`, async () => {
    assert.equal(paths.length, 54);
    const wide = [];
    const runs = [[320, 640], [360, 780], [390, 844], [507, 1024], [768, 1024], [820, 1180], [1024, 768], [1180, 820], [1280, 720], [1440, 900]].flatMap(([width, height]) => (width === 390 || width === 1440 ? ['light', 'dark'] : ['light']).map((colorScheme) => ({ width, height, colorScheme })));
    const visit = async ({ width, height, colorScheme }) => {
      const context = await fresh({ viewport: { width, height }, colorScheme, hasTouch: width < 1200, reducedMotion: 'reduce' });
      const page = await context.newPage();
      for (const path of paths) {
        await page.goto(at(path));
        const over = await page.evaluate(() => {
          // Notes+ scrolls inside its frame, which hides what is too wide: it is measured there.
          const frame = document.querySelector('[data-notes] .nt-main');
          return Math.max(document.documentElement.scrollWidth - window.innerWidth, frame ? frame.scrollWidth - frame.clientWidth : 0);
        });
        if (over > 0) wide.push(`${width} ${path} +${over}px`);
        // A title wider than its column would run under the drawing beside it without widening the page.
        const spill = await page.evaluate(() => [...document.querySelectorAll('[data-notes] h1:not(.sr-only, .sr-only *)')].filter((h) => h.scrollWidth > h.clientWidth + 1).length);
        if (spill) wide.push(`${width} ${path} title out of its column`);
        if (path.startsWith('/notes/') && !(await page.locator('.nt-foot').isVisible())) wide.push(`${width} ${path} no footer`);
      }
      await context.close();
    };
    while (runs.length) await Promise.all(runs.splice(0, 3).map(visit));
    assert.deepEqual(wide, []);
  });
}

// Each group has its own browser contexts, so they do not see each other.
// `npm run e2e -- home faults` runs only those; with no name, all.
const groups = { ...habits({ scenario, fresh, at }), ...works({ scenario, fresh, at }), ...rooms({ scenario, fresh, at }), ...looks({ scenario, fresh, at, problems }), ...pcode({ scenario, fresh, at, problems }), journey, ...notebook({ scenario, fresh, at, problems }), ...handwriting({ scenario, fresh, at }), ...outside({ scenario, fresh, at, connection }), ...losses({ scenario, fresh, at, sites }), ...header({ scenario, fresh, at }), ...videos({ scenario, fresh, at, outside: withPlayer }), shell, faults, home, sizes };
const chosen = process.argv.slice(2);
for (const name of chosen) assert.ok(name in groups, `no group ${name}: ${Object.keys(groups).join(', ')}`);
const runs = (name) => !chosen.length || chosen.includes(name);
const together = Object.keys(groups).filter((name) => !['sizes', 'offline'].includes(name) && runs(name));
// Playwright's Firefox has one mouse for all its pages: the click of one group would land in the drag of another.
if (ENGINE === 'firefox') for (const name of together) await groups[name]();
else await Promise.all(together.map((name) => groups[name]()));
if (runs('sizes')) await sizes();
// Alone: it takes the site down for everyone.
if (runs('offline')) await groups.offline();

await browser.close();
server.close();
for (const p of [...new Set(problems)].slice(0, 20)) console.log(`problem: ${p}`);
console.log(`\n${passed} scenarios passed, ${failures.length} failed, ${problems.length} browser problems`);
process.exit(failures.length || problems.length ? 1 : 0);
