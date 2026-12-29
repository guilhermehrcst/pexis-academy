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

// Without a UTF-8 locale Chromium renames an accented download.
const browser = await chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8' } });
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
const pagesOf = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('paulex.notes.v1.')).map((k) => JSON.parse(localStorage.getItem(k))));
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('paulex.study.v1') ?? 'null'));

let passed = 0;
const failures = [];
const scenario = async (name, run) => {
  try { await run(); passed++; console.log(`ok   ${name}`); }
  catch (error) { failures.push(name); console.log(`FAIL ${name}\n     ${String(error.message).split('\n').slice(0, 8).join('\n     ')}`); }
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
    const context = await chromium.launchPersistentContext(profileDir, { locale: 'pt-BR', viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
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
    await page.goto(at('/notes/anotacoes/'));
    await page.getByRole('button', { name: 'Nova página' }).click();
    await page.keyboard.type('Persistente');
    await page.clock.runFor(1000);
    const before = await stored(page);
    await context.close();
    ({ context, page } = await open());
    await page.goto(at('/notes/'));
    assert.deepEqual(await stored(page), before);
    const text = await page.locator('main').textContent();
    for (const part of [/10 de \d+ min/, /Simulado: /, /Aula concluída/, /Sessão de 10 min/, /Persistente/]) assert.match(text, part);
    assert.doesNotMatch(text, /null|undefined|NaN/);
  });

  await scenario('delete everything, keeping the theme choice', async () => {
    await page.goto(at('/notes/dados/'));
    await page.locator('[data-theme-set=dark]').click();
    const erase = page.getByRole('button', { name: 'Apagar histórico e anotações' });
    assert.equal(await erase.isDisabled(), true);
    await page.locator('[data-records] input[type=checkbox]').check();
    await erase.click();
    assert.equal(await stored(page), null);
    assert.deepEqual(await pagesOf(page), []);
    assert.equal(await page.evaluate(() => localStorage.getItem('paulex.theme')), 'dark');
  });
  await context.close();
  rmSync(profileDir, { recursive: true, force: true });
}

// ---- Pages of notes.
async function writing() {
  await scenario('editor: marks, lists, tasks, a formula, moving blocks, saved and reloaded', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await page.goto(at('/notes/anotacoes/'));
    await page.getByRole('button', { name: 'Nova página' }).click();
    await page.keyboard.type('Bhaskara');
    await page.keyboard.press('Enter');
    await page.keyboard.type('# Passos');
    await page.keyboard.press('Enter');
    await page.keyboard.type('1. dividir');
    await page.keyboard.press('Enter');
    await page.keyboard.type('somar');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter'); // an empty item ends the list
    await page.keyboard.type('[] refazer');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('$$ x = 1/2');
    assert.equal(await page.locator('.ed-math mfrac').count(), 1);
    await page.keyboard.press('Alt+ArrowUp');
    await page.locator('.ed-block[data-t=todo] input[type=checkbox]').check();
    await page.getByText('Salvo neste navegador').waitFor();
    const [note] = await pagesOf(page);
    assert.deepEqual([note.title, ...note.blocks.map((b) => `${b.t}:${b.text}`)], ['Bhaskara', 'h2:Passos', 'ol:dividir', 'ol:somar', 'math:x = 1/2', 'todo:refazer']);
    assert.equal(note.blocks[4].done, true);
    await page.reload();
    assert.equal(await page.locator('.ed-block').count(), 5);
    assert.equal(await page.locator('.ed-title').inputValue(), 'Bhaskara');
    await context.close();
  });

  await scenario('editor: the / menu by keyboard; backspace joins; paste makes blocks; undo a delete', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await page.goto(at('/notes/anotacoes/'));
    await page.getByRole('button', { name: 'Nova página' }).click();
    await page.keyboard.press('Enter');
    await page.keyboard.type('/');
    assert.equal(await page.getByRole('menu').count(), 1);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.closest('.ed-block').dataset.t), 'h2');
    await page.keyboard.type('ab');
    await page.keyboard.press('Enter');
    await page.keyboard.type('cd');
    await page.keyboard.press('Home');
    await page.keyboard.press('Backspace');
    assert.deepEqual(await page.locator('.ed-block textarea').evaluateAll((a) => a.map((x) => x.value)), ['abcd']);
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.evaluate(() => { const d = new DataTransfer(); d.setData('text/plain', '- um\n- dois\nfim'); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
    assert.deepEqual(await page.locator('.ed-block').evaluateAll((a) => a.map((x) => x.dataset.t)), ['h2', 'ul', 'ul', 'p']);
    await page.locator('.ed-block').nth(1).getByRole('button').click();
    await page.getByRole('menuitem', { name: 'Apagar bloco' }).click();
    assert.equal(await page.locator('.ed-block').count(), 3);
    await page.getByRole('button', { name: 'Desfazer' }).click();
    assert.equal(await page.locator('.ed-block textarea').nth(1).inputValue(), 'um');
    await context.close();
  });

  await scenario('delete a page and take it back; export it as Markdown', async () => {
    const context = await fresh({ acceptDownloads: true });
    const page = await context.newPage();
    await page.goto(at('/notes/anotacoes/'));
    await page.getByRole('button', { name: 'Nova página' }).click();
    await page.keyboard.type('Minha página');
    await page.getByText('Salvo neste navegador').waitFor();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar em Markdown' }).click()]);
    assert.equal(download.suggestedFilename(), 'Minha página.md');
    assert.match(readFileSync(await download.path(), 'utf8'), /^# Minha página/);
    await page.getByRole('button', { name: 'Apagar página' }).click();
    assert.deepEqual(await pagesOf(page), []);
    await page.getByRole('button', { name: 'Desfazer' }).click();
    assert.equal((await pagesOf(page))[0].title, 'Minha página');
    await context.close();
  });

  await scenario('two tabs on one page: the later writer keeps a copy, nothing is lost', async () => {
    const context = await fresh();
    const seed = await context.newPage();
    await seed.goto(at('/notes/anotacoes/'));
    await seed.evaluate(() => localStorage.setItem('paulex.notes.v1.dupla', JSON.stringify({ version: 1, id: 'dupla', title: 'Dupla', lesson: null, createdAt: 1, updatedAt: 1, blocks: [{ id: 'b', t: 'p', text: 'base' }] })));
    await seed.close();
    const [a, b] = [await context.newPage(), await context.newPage()];
    for (const p of [a, b]) await p.goto(at('/notes/anotacoes/#dupla'));
    // Both type before either has saved.
    await Promise.all([a.locator('.ed-block textarea').fill('de a'), b.locator('.ed-block textarea').fill('de b')]);
    await a.waitForFunction(() => Object.keys(localStorage).filter((k) => k.startsWith('paulex.notes.v1.')).length === 2);
    const texts = (await pagesOf(a)).map((n) => n.blocks[0].text).sort();
    assert.deepEqual(texts, ['de a', 'de b']);
    await context.close();
  });

  await scenario('hostile text stays text; a damaged page is kept, said, and does not hide the others', async () => {
    const context = await fresh();
    const page = await context.newPage();
    page.on('dialog', () => problems.push('a dialog opened'));
    await page.goto(at('/notes/anotacoes/'));
    const evil = '<img src=x onerror=alert(1)>';
    await page.evaluate((evil) => {
      localStorage.setItem('paulex.notes.v1.mal', JSON.stringify({ version: 1, id: 'mal', title: evil, lesson: null, createdAt: 1, updatedAt: 1, blocks: [{ id: 'a', t: 'p', text: evil }, { id: 'b', t: 'math', text: `${evil} = 1` }] }));
      localStorage.setItem('paulex.notes.v1.torta', '{"version":');
      localStorage.setItem('paulex.study.v1', JSON.stringify({ version: 1, favorites: { lessons: [evil], resources: ['"><script>'] }, attempts: [{ q: evil, at: 1, correct: true, source: 'practice' }] }));
    }, evil);
    for (const path of ['/notes/anotacoes/#mal', '/notes/', '/notes/dados/', '/notes/revisao/']) {
      await page.goto(at('/sobre/'));
      await page.goto(at(path));
      assert.equal(await page.locator('.nt img, .nt main script').count(), 0, path);
    }
    await page.goto(at('/notes/anotacoes/'));
    assert.match(await page.locator('[data-unreadable]').textContent(), /1 página guardada não pôde ser lida/);
    assert.equal(await page.evaluate(() => localStorage.getItem('paulex.notes.v1.torta')), '{"version":');
    await context.close();
  });

  await scenario('a full storage is said, and the text stays on screen', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await page.goto(at('/notes/anotacoes/'));
    await page.getByRole('button', { name: 'Nova página' }).click();
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
    await page.keyboard.type('não cabe');
    await page.getByText(/Não foi possível salvar/).waitFor();
    assert.equal(await page.locator('.ed-title').inputValue(), 'não cabe');
    await context.close();
  });
}

// ---- The workspace around them.
async function shell() {
  await scenario('lesson notes: beside the text, about a part, kept, resized by keyboard, and found in Anotações', async () => {
    const context = await fresh({ viewport: { width: 1180, height: 820 } });
    const page = await context.newPage();
    await page.goto(at('/notes/aulas/funcoes/'));
    await page.getByRole('button', { name: /^Anotar sobre/ }).first().click();
    await page.keyboard.type('o vértice');
    await page.locator('[data-notes-status]').getByText('Salvo').waitFor();
    const [text, panel] = await Promise.all([page.locator('.ls-text').boundingBox(), page.locator('[data-notes-panel]').boundingBox()]);
    assert.ok(text.x + text.width <= panel.x + 1, 'beside, not over');
    const before = panel.width;
    await page.locator('[data-split]').focus();
    await page.keyboard.press('ArrowLeft');
    assert.equal(Math.round((await page.locator('[data-notes-panel]').boundingBox()).width - before), 32);
    const [note] = await pagesOf(page);
    assert.equal(note.id, 'aula-funcoes');
    assert.equal(note.blocks[0].t, 'h3');
    await page.goto(at('/notes/anotacoes/'));
    await page.locator('[data-list] a').first().click();
    assert.ok(await page.getByRole('link', { name: 'Abrir a aula' }).isVisible());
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
        const at = await page.evaluate(() => document.querySelector('.nt-main').scrollTop);
        await page.locator('.nt-side-scroll').hover();
        await page.mouse.wheel(0, 2000);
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
    await page.locator('.nt-side a[title="Cursos"]').click();
    await page.waitForURL('**/notes/cursos/');
    assert.equal(await top(), 0);
    await page.goBack();
    await page.waitForURL('**/funcoes/');
    await near(y);
    // Inside the page: a chapter, then back.
    await page.locator('.ls-chapters a').last().click();
    await page.waitForFunction((v) => document.querySelector('.nt-main').scrollTop > v + 200, y);
    assert.equal(await page.locator('.ls-chapters a').last().getAttribute('aria-current'), 'location');
    await page.goBack();
    await near(y);
    const pages = (await page.pdf({ format: 'A4' })).toString('latin1').match(/\/Type\s*\/Page\b/g).length;
    assert.ok(pages >= 3, `${pages} printed`);
    await page.goto(at('/notes/aulas/geometria/#experimente'));
    await page.waitForFunction(() => Math.abs(document.getElementById('experimente').getBoundingClientRect().top) < 60);
    await context.close();
  });

  await scenario('the drawings are lines alone, in the colour of the text, in both themes', async () => {
    for (const colorScheme of ['light', 'dark']) {
      const context = await fresh({ colorScheme });
      const page = await context.newPage();
      for (const path of ['/notes/', '/notes/cursos/', '/notes/aulas/funcoes/', '/notes/biblioteca/', '/notes/anotacoes/', '/notes/laboratorio/', '/notes/sistema/']) {
        await page.goto(at(path));
        const odd = await page.evaluate(() => [...document.querySelectorAll('.traco')].filter((svg) => {
          const line = getComputedStyle(svg.firstElementChild);
          return svg.children.length !== 1 || line.fill !== 'none' || line.stroke !== getComputedStyle(document.body).color || getComputedStyle(svg).backgroundColor !== 'rgba(0, 0, 0, 0)';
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
    await page.goto(at('/notes/'));
    await page.evaluate(() => localStorage.setItem('paulex.notes.v1.x', JSON.stringify({ version: 1, id: 'x', title: 'Zebra', lesson: null, createdAt: 1, updatedAt: 1, blocks: [{ id: 'b', t: 'p', text: 'listras' }] })));
    await page.keyboard.press('Control+k');
    await page.keyboard.type('listras');
    assert.match(await page.getByRole('option').first().textContent(), /Zebra/);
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
      for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { get() { throw new DOMException('blocked', 'SecurityError'); } });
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
    await page.getByRole('button', { name: 'Nova página' }).click();
    await page.keyboard.type('x');
    await page.getByText(/Não foi possível salvar/).waitFor();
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
    // The page itself, not only the sidebar: the catalogue's dark blue must not show through.
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(33, 33, 33)');
    // The Home wears the product's palette; the catalogue keeps its own. The choice is one for all three.
    for (const [path, ground] of [['/', '#212121'], ['/cursos/', '#0f1420']]) {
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
    for (const family of ['Geist Variable', 'Source Serif 4 Variable', 'Notes Mark', 'Notes Math']) assert.ok(loaded.includes(family), `${family} in ${loaded}`);
    const first = (selector) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily.split(',')[0].replaceAll('"', ''));
    assert.equal(await first('.nt-item'), 'Geist Variable');
    assert.equal(await first('h1'), 'Source Serif 4 Variable');
    assert.equal(await first('.ls-head .nt-lead'), 'Source Serif 4 Variable');
    assert.equal(await first('.ls-read p'), 'Source Serif 4 Variable');
    await page.getByRole('button', { name: 'Anotar', exact: true }).click();
    assert.equal(await first('.ed-block textarea'), 'Geist Variable');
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
  await scenario('Home: the demonstration plays only in sight, pauses, opens a scene, and keeps nothing', async () => {
    const context = await fresh({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.goto(at('/'));
    const at0 = () => page.evaluate(() => Math.max(0, ...document.getAnimations().filter((a) => a.effect.getComputedTiming().duration === 30000).map((a) => Number(a.currentTime))));
    await page.locator('[data-demo]').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('[data-demo]').hasAttribute('data-playing'));
    const first = await at0();
    await page.waitForFunction((t) => document.getAnimations().some((a) => a.effect.getComputedTiming().duration === 30000 && Number(a.currentTime) > t + 200), first);
    await page.locator('#perguntas').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => !document.querySelector('[data-demo]').hasAttribute('data-playing'));
    const stopped = await at0();
    await page.waitForTimeout(250);
    assert.equal(await at0(), stopped, 'out of sight, nothing runs');
    await page.locator('[data-demo-scene]').nth(6).click();
    assert.match(await page.locator('[data-demo-says]').innerText(), /desafio|questão|resposta/i);
    await page.locator('[data-demo-play]').click();
    assert.equal(await page.locator('[data-demo-play]').getAttribute('aria-label'), 'Reproduzir a demonstração');
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]), [0, 0, '']);
    await context.close();
  });

  await scenario('Home: reduced motion plays nothing by itself and still tells every scene', async () => {
    const context = await fresh({ viewport: { width: 820, height: 1180 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(at('/'));
    await page.locator('[data-demo-play]').waitFor();
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length), 0);
    const seen = new Set();
    for (let i = 0; i < 8; i++) {
      await page.locator('[data-demo-scene]').nth(i).click();
      seen.add(await page.evaluate(() => [...document.querySelectorAll('.demo-view')].filter((v) => getComputedStyle(v).opacity === '1').length > 0 && document.querySelector('[data-demo-says]').textContent));
    }
    assert.equal(seen.size, 8);
    assert.ok(!seen.has(false));
    await context.close();
  });

  await scenario('Home: the ring follows who points, the row scrolls by its buttons, the menu closes by Escape', async () => {
    const context = await fresh({ viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(at('/'));
    await page.locator('[data-eco-tool] a').nth(5).focus();
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('[data-eco-tool]')].findIndex((t) => t.hasAttribute('data-now'))), 5);
    const [back, next] = [page.locator('[data-row-to="-1"]'), page.locator('[data-row-to="1"]')];
    assert.equal(await back.getAttribute('aria-disabled'), 'true');
    await next.click();
    await page.waitForFunction(() => document.querySelector('[data-row]').scrollLeft > 50);
    await page.waitForFunction(() => document.querySelector('[data-row-to="-1"]').getAttribute('aria-disabled') === 'false');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('[data-home-menu] summary').click();
    await page.locator('[data-home-menu] a').first().waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.querySelector('[data-home-menu]').open), false);
    assert.ok(await page.evaluate(() => document.activeElement.matches('[data-home-menu] summary')));
    await context.close();
  });

  await scenario('Home: without JavaScript everything is there, still, and the search and the menu work', async () => {
    const context = await fresh({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto(at('/'));
    assert.ok(!(await page.locator('[data-demo-controls]').isVisible()));
    assert.ok(await page.locator('.demo-view[data-view=inicio] .demo-h1').isVisible());
    assert.equal(await page.locator('#notes [data-eco-tool] p').count(), 9);
    await page.locator('[data-home-menu] summary').click();
    assert.ok(await page.locator('[data-home-menu] a[href$="/materias/"]').isVisible());
    await page.locator('[data-home-menu] summary').click();
    await page.locator('#home-q').fill('python');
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
    assert.equal(paths.length, 48);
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
        const spill = await page.evaluate(() => [...document.querySelectorAll('[data-notes] h1')].filter((h) => h.scrollWidth > h.clientWidth + 1).length);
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
const groups = { journey, writing, shell, faults, home, sizes };
const chosen = process.argv.slice(2);
for (const name of chosen) assert.ok(name in groups, `no group ${name}: ${Object.keys(groups).join(', ')}`);
const runs = (name) => !chosen.length || chosen.includes(name);
await Promise.all(Object.keys(groups).filter((name) => name !== 'sizes' && runs(name)).map((name) => groups[name]()));
if (runs('sizes')) await sizes();

await browser.close();
server.close();
for (const p of [...new Set(problems)].slice(0, 20)) console.log(`problem: ${p}`);
console.log(`\n${passed} scenarios passed, ${failures.length} failed, ${problems.length} browser problems`);
process.exit(failures.length || problems.length ? 1 : 0);
