// The PCode, in a real browser: programs that really run, exercises solved with their answers, projects that stay, and programs
// written to get out of the frame they run in.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as listen } from 'node:net';
import { createSocket } from 'node:dgram';
import { TASKS } from '../../src/content/code/tasks.ts';
import { writeZip, readZip } from '../../src/lib/code/zip.ts';

const ready = (page) => page.locator('[data-code-body][data-ready] .cm-content').first().waitFor({ state: 'attached' });
/** Everything in the editor replaced, as pasting does. */
const write = async (page, text) => {
  await page.locator('.cm-content').first().click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.locator('.cm-content').first().evaluate((el, text) => {
    const data = new DataTransfer();
    data.setData('text/plain', text);
    const e = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
    // Firefox keeps nothing of what a clipboard made by a page is given.
    if (e.clipboardData?.getData('text/plain') !== text) Object.defineProperty(e, 'clipboardData', { value: data });
    el.dispatchEvent(e);
  }, text);
};
/** What this run said: the ones before it are folded above. Lines are put on the page once a frame. */
const log = async (page) => { await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))); return page.locator('.cl-log > .cl-log-body').first().innerText(); };
const state = (page, ...names) => page.locator(names.map((n) => `.cl-state[data-state=${n}]`).join(',')).waitFor({ timeout: 40_000 });
/** Runs what is there and gives what the console says, when it ended as `end`. */
const run = async (page, end = 'done') => { await page.locator('.cl-run').click(); await state(page, end); return log(page); };
const kept = (page) => page.locator('.cl-saved[data-state=saved]').waitFor();
const pick = (page, id) => page.locator('.cl-speaks').selectOption(id);

export const groups = ({ scenario, fresh, at, problems }) => {
  const desk = { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' };
  const lab = async (path = '#linguagem=python', options = {}) => { const context = await fresh({ ...desk, ...options }); const page = await context.newPage(); await page.goto(at(`/code/${path}`)); await ready(page); return { context, page }; };

  async function code() {
    const { context, page } = await lab();
    const says = async (language, text, wants, end = 'done') => {
      await pick(page, language); await write(page, text);
      const out = await run(page, end);
      for (const want of [wants].flat()) assert.ok(typeof want === 'string' ? out.includes(want) : want.test(out), `${language}: ${want} in ${out.slice(0, 600)}`);
      return out;
    };
    await scenario('Python runs here: the standard library, what it reads, a mistake with its line', async () => {
      await says('python', 'import math, json, collections\nprint(math.isqrt(144), json.dumps({"á": 1}, ensure_ascii=False), collections.Counter("aab").most_common(1))\nimport sys; print(sys.version.split()[0])', ['12 {"á": 1} [(\'a\', 2)]', '3.14']);
      await says('python', 'def f():\n    return [1][3]\nf()', [/IndexError/, 'principal.py'], 'error');
      await page.locator('.cl-results [data-tab=problems]').click();
      assert.match(await page.locator('.cl-results').innerText(), /linha 2/i);
      await page.locator('.cl-results [data-tab=console]').click();
      await says('python', 'print("a"\n', /SyntaxError/, 'error');
    });
    await scenario('Lua runs here: metatables, coroutines, a mistake with its line', async () => {
      await says('lua', 'local v = setmetatable({}, { __index = function(_, k) return k .. "!" end })\nlocal c = coroutine.wrap(function() for i = 1, 3 do coroutine.yield(i) end end)\nprint(v.oi, c() + c() + c(), _VERSION, 7 // 2)', ['oi!\t6\tLua 5.4\t3']);
      await says('lua', 'local t\nprint(t.x)', /principal\.lua:2/, 'error');
    });
    await scenario('JavaScript and TypeScript run here; a type that is wrong is a problem, not a stop', async () => {
      await says('javascript', 'console.log([1, 2].map((n) => n * 2), { a: 1 });\nsetTimeout(() => console.log("depois"), 30);', ['[2, 4]', 'depois']);
      await says('javascript', 'const a = 1;\na.b.c;', [/TypeError/, /principal\.js:2/], 'error');
      await says('typescript', 'interface P { nome: string }\nconst p: P = { nome: "Ana" };\nconsole.log(p.nome.toUpperCase());\nconst n: number = "a";', 'ANA');
      await page.locator('.cl-results [data-tab=problems]').click();
      assert.match(await page.locator('.cl-results').innerText(), /TS2322/);
      await page.locator('.cl-results [data-tab=console]').click();
    });
    await scenario('SQL runs on a database of the project, and its rows come as a table', async () => {
      await says('sql', "create table t (n integer, nome text);\ninsert into t values (1, 'a'), (2, 'b');\nselect nome, n * 10 as dez from t order by n desc;", []);
      await page.locator('.cl-table table').first().waitFor();
      assert.deepEqual(await page.locator('.cl-table table').first().locator('tr').allInnerTexts(), ['nome\tdez', 'b\t20', 'a\t10']);
      await says('sql', 'select * from nada;', /no such table: nada/, 'error');
    });
    /** The panel in front, and what is written in it. */
    const front = async () => ({ tab: await page.locator('.cl-results [role=tab][aria-selected=true]').getAttribute('data-tab'), text: await page.locator('.cl-results > [role=tabpanel]:not([hidden])').innerText() });
    const ending = () => page.locator('.cl-state').getAttribute('data-ending');
    await scenario('a run that fails shows its message without a tab being changed, in every language', async () => {
      const failures = [
        ['sql', 'SELECT * FROM nao_existe;', 'error', 'failed', /no such table: nao_existe/], ['sql', 'selec 1;', 'error', 'syntax', /syntax error/],
        // The rows that came before the mistake had opened the output.
        ['sql', 'SELECT 1 AS um;\nSELECT * FROM nao_existe;', 'error', 'failed', /no such table: nao_existe/],
        ['python', 'print(x)', 'error', 'failed', /NameError/], ['python', 'if True\n  pass', 'error', 'syntax', /SyntaxError/], ['lua', 'local t\nprint(t.x)', 'error', 'failed', /nil value/], ['lua', 'if x the', 'error', 'syntax', /expected/],
        ['javascript', 'null.x;', 'error', 'failed', /TypeError/], ['javascript', 'const = 1;', 'error', 'syntax', /SyntaxError/], ['javascript', 'JSON.parse("{");', 'error', 'failed', /SyntaxError/], ['javascript', 'import "./nada.js";', 'error', 'link', /nada\.js/],
        ['typescript', 'const a: = 1;', 'error', 'syntax', /principal\.ts:1:\d+ TS1\d{3}: /], ['typescript', 'const a: any = null;\na.b.c;', 'error', 'failed', /TypeError/],
      ];
      for (const [language, text, state, as, says] of failures) {
        await pick(page, language); await write(page, text);
        // What was open before does not matter: a failure is never left behind another tab.
        await page.locator('.cl-results [data-tab=output]').click();
        await run(page, state);
        const now = await front();
        assert.equal(now.tab, 'console', `${language}: ${text}`); assert.match(now.text, says); assert.equal(await ending(), as, `${language}: ${text}`);
        await page.locator('.cl-results [data-tab=output]').click();
        assert.match((await front()).text, /parou antes do fim/, 'the output does not pass for a complete one');
        await page.locator('.cl-results .cl-way button').last().click();
        assert.equal((await front()).tab, 'console');
      }
    });
    await scenario('SQL that gives no rows is not an empty output; SQL that gives them is', async () => {
      await pick(page, 'sql'); await write(page, 'CREATE TABLE a (b);');
      await run(page); assert.equal((await front()).tab, 'console'); assert.match((await front()).text, /Execução concluída/); assert.equal(await ending(), 'done');
      await write(page, 'SELECT 7 AS sete;'); await run(page);
      assert.equal((await front()).tab, 'output'); assert.match((await front()).text, /sete/); assert.doesNotMatch((await front()).text, /parou antes/);
    });
    await scenario('a program that reads more than there is is told where its lines are written, and taken there', async () => {
      await pick(page, 'python'); await write(page, 'nome = input()\nprint("Oi,", nome)');
      const said = await run(page, 'error');
      assert.match(said, /EOFError: EOF when reading a line/); assert.match(said, /aba Entrada/);
      // The button that leads there is seen without looking for it.
      assert.deepEqual(await page.locator('.cl-results > [role=tabpanel]:not([hidden]) .cl-way button').evaluate((b) => { const [it, log] = [b.getBoundingClientRect(), b.closest('.cl-log').getBoundingClientRect()]; return [Math.max(0, Math.round(it.bottom - log.bottom)), Math.max(0, Math.round(log.top - it.top))]; }), [0, 0], 'pixels of it out of sight, below and above');
      await page.locator('.cl-results > [role=tabpanel]:not([hidden]) .cl-way button').click();
      assert.equal((await front()).tab, 'input');
      await page.keyboard.type('Ana');
      assert.match(await run(page), /Oi, Ana/);
      await page.locator('.cl-input textarea').evaluate((el) => { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); });
    });
    await scenario('the end of a run is in sight when it ends, also after a run said elsewhere; who goes back to read is left there', async () => {
      const log = page.locator('.cl-results > .cl-log:not([hidden])');
      const far = () => log.evaluate((el) => Math.round(el.scrollHeight - el.scrollTop - el.clientHeight));
      await pick(page, 'python'); await write(page, 'for i in range(60): print("linha", i)'); await run(page); await page.waitForTimeout(150);
      assert.ok(await far() < 24, `first run: ${await far()}`);
      await page.getByRole('tab', { name: /^Problemas/ }).click(); await page.getByRole('tab', { name: 'Console', exact: true }).click(); await page.waitForTimeout(150);
      assert.ok(await far() < 24, `after the panel was away: ${await far()}`);
      await write(page, 'import time\nfor i in range(60): print("linha", i)\ntime.sleep(1.2)\nprint("fim")');
      await page.locator('.cl-run').click(); await log.filter({ hasText: 'linha 59' }).waitFor(); await page.waitForTimeout(200);
      await log.evaluate((el) => { el.scrollTop = 0; }); await page.locator('.cl-state[data-state=done]').waitFor({ state: 'attached', timeout: 20_000 }); await page.waitForTimeout(200);
      assert.equal(await log.evaluate((el) => el.scrollTop), 0);
    });
    await scenario('a type that is wrong is told before the program writes, with its place, and never ends as if all were well', async () => {
      await pick(page, 'typescript'); await write(page, 'let idade: number = 1;\nidade = "dez";\nconsole.log("rodou", idade);');
      const said = await run(page);
      assert.match(said, /principal\.ts:2:1 TS2322: /); assert.ok(said.indexOf('TS2322') < said.indexOf('rodou dez'), said); assert.match(said, /executado mesmo assim/); assert.match(said, /com erros de tipo/); assert.doesNotMatch(said, /Execução concluída/);
      assert.equal(await ending(), 'types'); assert.match(await page.locator('.cl-state').innerText(), /erros de tipo/i);
      await page.locator('.cl-log .cl-place').last().click();
      assert.equal(await page.locator('.cl-log .cl-place').last().innerText(), 'principal.ts:2:1');
      await write(page, 'const a: number = 1;\nconsole.log(a);');
      assert.match(await run(page), /Execução concluída/); assert.equal(await ending(), 'done');
    });
    await scenario('a loop without end stops: when asked to, and by itself; the page answers meanwhile', async () => {
      await pick(page, 'python'); await write(page, 'while True:\n    pass');
      await page.locator('.cl-run').click(); await state(page, 'running');
      await page.locator('.cl-rail [data-tab=tasks]').click(); await page.locator('.cl-side .cl-link:visible').first().waitFor();
      await page.locator('.cl-stop').click(); await state(page, 'stopped');
      await says('python', 'print("de novo")', 'de novo');
      await pick(page, 'javascript'); await write(page, 'while (true) {}');
      await page.locator('.cl-run').click(); await state(page, 'limit');
      await says('javascript', 'for (;;) console.log("x".repeat(200))', [], 'limit');
      await says('javascript', 'console.log("de novo")', 'de novo');
    });
    await scenario('what a program draws has an end: almost equal values, tables in a loop, a chart too large says so', async () => {
      await says('javascript', 'grafico.linha([1, 2], [0.1 + 0.2, 0.3]); console.log("segue")', 'segue');
      assert.ok(await page.locator('.cl-chart .cl-grid').count() <= 24);
      await pick(page, 'javascript'); await write(page, 'for (;;) console.table([{ a: 1, b: 2 }])');
      await page.locator('.cl-run').click(); await state(page, 'limit');
      // The page answers: it is not still putting tables on itself.
      assert.ok(await page.evaluate(() => { const t = performance.now(); return new Promise((done) => setTimeout(() => done(performance.now() - t < 1000), 0)); }));
      await says('javascript', 'grafico.linha(Array(6000).fill(1), Array(6000).fill(1))', /6000 pontos; o máximo é 5000/, 'error');
      await says('lua', 'local g = require("grafico")\ng.linha({1, 2}, {1, 0/0})', /números finitos/, 'error');
      await says('python', 'import grafico\ngrafico.pontos(range(6000), range(6000))', /6000 pontos; o máximo é 5000/, 'error');
    });
    await scenario('a chart says what its axes are, which line is which, and that the program calculated it', async () => {
      for (const [language, text] of [
        ['javascript', "grafico.linha([0, 1, 2], { ida: [0, 1, 2], volta: [0, 2, 4] }, 'Duas', 't (s)', 'x (m)')"],
        ['lua', 'require("grafico").linha({0, 1, 2}, { ida = {0, 1, 2}, volta = {0, 2, 4} }, "Duas", "t (s)", "x (m)")'],
        ['python', 'import grafico\ngrafico.linha([0, 1, 2], {"ida": [0, 1, 2], "volta": [0, 2, 4]}, "Duas", "t (s)", "x (m)")'],
      ]) {
        await says(language, text, []);
        const chart = page.locator('#cl-view-output figure'); await chart.waitFor();
        const said = await chart.innerText(); const drawn = await chart.locator('.cl-chart').evaluate((e) => e.textContent);
        for (const want of ['Duas', 'ida', 'volta', 'Calculado pelo seu programa']) assert.ok(said.includes(want), `${language}: ${want} in ${said}`);
        for (const want of ['t (s)', 'x (m)']) assert.ok(drawn.includes(want), `${language}: ${want} in ${drawn}`);
      }
      await says('python', 'import grafico\ngrafico.linha([1, 2], {"a": [1, 2], "b": [1]})', /Error/, 'error');
    });
    await scenario('a mistake keeps its own words and gains an explanation when there is a sure one; what the program raised has none', async () => {
      await says('python', 'print(total)', /NameError: name 'total' is not defined/, 'error');
      assert.match(await page.locator('.cl-flaws').innerText(), /1 problema/);
      await page.locator('.cl-flaws').click();
      const list = page.locator('.cl-results');
      assert.match(await list.innerText(), /NameError: name 'total' is not defined[\s\S]*ainda não existe/);
      await page.locator('.cm-lint-marker-error').waitFor();
      await list.locator('[data-tab=console]').click();
      await says('python', 'raise ValueError("o valor precisa ser positivo")', /ValueError: o valor/, 'error');
      await page.locator('.cl-flaws').click();
      assert.doesNotMatch(await list.innerText(), /O que costuma ser/);
      await list.locator('[data-tab=console]').click();
      await says('python', 'print(1)', '1');
      assert.match(await page.locator('.cl-flaws').innerText(), /Nenhum problema/);
    });
    await scenario('asyncio runs to its end, in order, and its mistakes are told', async () => {
      await says('python', 'import asyncio\nasync def f(n):\n    await asyncio.sleep(n / 20)\n    print("f", n)\n    return n\nasync def main():\n    print(await asyncio.gather(f(2), f(1)))\nasyncio.run(main())\nprint("fim")', /f 1\s+f 2\s+\[2, 1\]\s+fim/);
      await says('python', 'import asyncio\nasync def main():\n    raise ValueError("ops")\nasyncio.run(main())', /ValueError: ops/, 'error');
    });
    await scenario('what a Python program leaves running after its end does not go on', async () => {
      await says('python', 'import js\nfrom pyodide.ffi import create_proxy\ndef f():\n    print("tarde demais")\n    while True: pass\njs.setTimeout(create_proxy(f), 0)\nprint("fim")', 'fim');
      // Python's box goes; the one of the compiler, which runs nothing of the student, stays.
      const boxes = await page.locator('.cl-box').count();
      await page.waitForFunction((n) => document.querySelectorAll('.cl-box').length === n - 1, boxes, { timeout: 12_000 });
      assert.doesNotMatch(await log(page), /tarde demais/);
      await says('python', 'print("de novo")', 'de novo');
    });
    await scenario('what cannot run here says so, and is still written with its colours', async () => {
      await pick(page, 'rust');
      await page.locator('.cl-state[data-state=edit]').waitFor();
      assert.equal(await page.locator('.cl-run').isVisible(), false, 'no button that says it runs');
      await page.keyboard.press('ControlOrMeta+Enter');
      assert.equal(await page.locator('.cl-state').getAttribute('data-state'), 'edit');
      assert.ok((await page.locator('.cm-line span').count()) > 5);
    });
    await context.close();
  }

  async function tasks() {
    const { context, page } = await lab();
    for (const t of TASKS) await scenario(`exercise ${t.id}: as it starts it is not right, with its answer it is`, async () => {
      await page.goto(at(`/code/?exercicio=${t.id}`)); await ready(page);
      const go = page.locator('.cl-task .nt-solid').first();
      const verdict = async (ok) => { await go.click(); await page.locator(`.cl-verdict[data-ok=${ok}]`).waitFor({ timeout: 40_000 }).catch(async (e) => { throw new Error(`${e.message}\n${await page.locator('.cl-task').innerText()}`); }); };
      await go.waitFor();
      await verdict('false');
      await write(page, t.answer);
      await verdict('true');
    });
    await scenario('what was solved is remembered', async () => {
      await page.locator('.cl-rail [data-tab=tasks]').click();
      await page.locator('.cl-side .cl-link:visible').first().waitFor();
      const done = await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('paulex-code'); r.onsuccess = () => { const q = r.result.transaction('done').objectStore('done').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result.filter((d) => d.at).length); }; }; }));
      assert.equal(done, TASKS.length);
    });
    await context.close();
  }

  async function projects() {
    await scenario('a project of more than one file: kept, opened again, taken away as a ZIP and brought back', async () => {
      const { context, page } = await lab(undefined, { acceptDownloads: true });
      const zip = Buffer.from(await writeZip([{ path: 'app/principal.py', text: 'from util.soma import soma\nprint(soma(2, 3))\n' }, { path: 'app/util/soma.py', text: 'def soma(a, b):\n    return a + b\n' }]).arrayBuffer());
      await page.locator('input[type=file][accept*=zip]').first().setInputFiles({ name: 'contas.zip', mimeType: 'application/zip', buffer: zip });
      await page.locator('.cl-name').getByText('contas').waitFor();
      assert.match(await run(page), /\n5\n/);
      await kept(page);
      const address = page.url();
      assert.match(address, /#[\w-]{36}$/);
      await page.reload(); await ready(page);
      assert.match(await page.locator('.cm-content').innerText(), /util\.soma/);
      await page.locator('.cl-name').click();
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /Exportar|ZIP/ }).first().click()]);
      const bytes = readFileSync(await download.path());
      const back = await readZip(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
      assert.deepEqual(back.files.map((f) => f.path).sort(), ['principal.py', 'util/soma.py']);
      await context.close();
    });
    await scenario('a ZIP that climbs out of the project brings only what is honest', async () => {
      const { context, page } = await lab();
      const zip = Buffer.from(await writeZip([{ path: '../../fora.py', text: 'x' }, { path: '/etc/a.py', text: 'x' }, { path: 'dentro.py', text: 'print("dentro")' }]).arrayBuffer());
      await page.locator('input[type=file][accept*=zip]').first().setInputFiles({ name: 'm.zip', mimeType: 'application/zip', buffer: zip });
      await page.locator('.cl-row').getByText('dentro.py').waitFor();
      assert.equal(await page.locator('.cl-row').count(), 1);
      await context.close();
    });
    await scenario('the same project in two pages: neither loses what the other wrote', async () => {
      const { context, page } = await lab();
      await write(page, 'print("primeira")'); await kept(page);
      const other = await context.newPage(); await other.goto(page.url()); await ready(other);
      await write(other, 'print("segunda")'); await kept(other); await other.waitForTimeout(900);
      await page.bringToFront(); await write(page, 'print("terceira")'); await page.waitForTimeout(1500);
      const texts = await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('paulex-code'); r.onsuccess = () => { const q = r.result.transaction('projects').objectStore('projects').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result.map((p) => p.files[0].text)); }; }; }));
      assert.ok(texts.some((t) => t.includes('segunda')) && texts.some((t) => t.includes('terceira')), JSON.stringify(texts));
      await context.close();
    });
    await scenario('files: a new one, a bad name refused, renamed, deleted; Notes+ keeps what it had, and Seus dados counts and deletes', async () => {
      const { context, page } = await lab();
      await page.getByRole('button', { name: 'Novo arquivo' }).first().click();
      const box = page.locator('.ed-pop input').last();
      await box.fill('a/../../b.py'); await box.press('Enter');
      assert.equal(await page.locator('.cl-row').count(), 1);
      await box.fill('util.py'); await box.press('Enter');
      await page.locator('.cl-row').getByText('util.py').waitFor();
      await kept(page);
      await page.goto(at('/notes/dados/'));
      const line = page.locator('[data-records] li', { hasText: 'Projetos de código' });
      await line.getByText('1', { exact: true }).waitFor();
      await page.getByLabel(/Entendo que isso/).check();
      await page.getByRole('button', { name: 'Apagar histórico e anotações' }).click();
      await line.getByText('0', { exact: true }).waitFor();
      await page.goto(at('/code/#linguagem=python')); await ready(page);
      assert.equal(await page.locator('.cl-row').getByText('util.py').count(), 0);
      await context.close();
    });
    await scenario('a lesson leads here and back', async () => {
      const { context, page } = await lab('#linguagem=lua&de=%2Fnotes%2Faulas%2Ffuncoes%2F&titulo=Fun%C3%A7%C3%B5es');
      assert.equal(await page.locator('.cl-speaks').inputValue(), 'lua');
      await page.locator('.cl-back').click();
      await page.waitForURL('**/notes/aulas/funcoes/');
      await page.goto(at('/code/#linguagem=lua&de=https%3A%2F%2Fevil.example&titulo=x')); await ready(page); await page.reload(); await ready(page);
      assert.ok(await page.locator('.cl-back').isHidden(), 'only a page of this site');
      await context.close();
    });
    await scenario('on the smallest phone the project has a name and a language, and on its side the code keeps its height', async () => {
      const context = await fresh({ viewport: { width: 320, height: 640 }, hasTouch: true });
      const page = await context.newPage();
      await page.goto(at('/code/#linguagem=python'));
      const code = page.locator('.cm-scroller').first(), name = page.locator('.cl-name span'), language = page.locator('.cl-speaks');
      await code.waitFor();
      const whole = (el) => el.evaluate((e) => e.scrollWidth <= e.clientWidth + 1);
      const inside = async () => { const wide = page.viewportSize().width; for (const el of await page.locator('.cl-top > :visible, .cl-where > :visible, .cl-nav button:visible').all()) { const b = await el.boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= wide + 0.5, await el.getAttribute('class')); } };
      assert.ok(await whole(name), 'the name is not cut');
      assert.ok(await language.isVisible()); await inside();
      const box = await language.boundingBox(); assert.ok(Math.round(box.height) >= 40, `${box.height}`);
      // The search left the bar: it is in the menu of the symbol.
      await page.locator('.cl-mark').click(); await page.getByRole('menuitem', { name: /Buscar/ }).click(); await page.keyboard.press('Escape');
      await language.selectOption('lua');
      await page.locator('.cl-tab[data-here]', { hasText: '.lua' }).waitFor();
      for (const [width, height] of [[852, 393], [568, 320], [393, 852]]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(300);
        const tall = (await code.boundingBox()).height;
        assert.ok(tall >= (height > 600 ? 400 : 120), `${width} by ${height}: ${tall}`);
        assert.ok(await whole(name) && await language.isVisible(), `${width} by ${height}`); await inside();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        await page.locator('.cl-nav [data-view=console]').click(); await page.getByRole('tabpanel', { name: 'Console' }).waitFor();
        await page.locator('.cl-nav [data-view=editor]').click();
      }
      // A tablet whose keyboard takes the height keeps its room while someone writes.
      await page.setViewportSize({ width: 1024, height: 768 }); await page.waitForTimeout(200);
      await page.locator('.cm-content').first().click(); await page.setViewportSize({ width: 1024, height: 400 }); await page.waitForTimeout(200);
      assert.equal(await page.locator('.cl').getAttribute('data-room'), 'wide');
      await context.close();
    });
    await scenario('on a phone the results say that there are more tabs, and the one that opens is in sight, by touch, by keyboard and by the button that leads to it', async () => {
      const { context, page } = await lab('#linguagem=lua', { viewport: { width: 393, height: 852 }, hasTouch: true });
      await page.locator('.cl-nav [data-view=console]').click();
      const list = page.locator('.cl-results .cl-tablist');
      /** Frames pass until what the list says of its sides is what is there. */
      const seen = async (id, why) => {
        await page.waitForFunction((id) => {
          const list = document.querySelector('.cl-results .cl-tablist'), on = list.querySelector('[aria-selected=true]');
          const [l, t] = [list.getBoundingClientRect(), on.getBoundingClientRect()];
          const more = [list.scrollLeft > 1 && 'start', list.scrollLeft + list.clientWidth < list.scrollWidth - 1 && 'end'].filter(Boolean).join(' ');
          const drawn = ['start', 'end'].filter((side) => getComputedStyle(list, side === 'start' ? '::before' : '::after').content.includes('\u2039') || getComputedStyle(list, side === 'start' ? '::before' : '::after').content.includes('\u203a')).join(' ');
          return on.dataset.tab === id && t.left >= l.left - 1 && t.right <= l.right + 1 && drawn === more;
        }, id, { timeout: 3000 }).catch(() => assert.fail(why));
        for (const b of await list.locator('button:visible').all()) assert.ok((await b.boundingBox()).height >= 40, why);
      };
      for (const width of [320, 393, 430]) {
        await page.setViewportSize({ width, height: 800 });
        await list.locator('[data-tab=console]').tap(); await seen('console', `${width}: more to the right`);
        assert.ok(await list.evaluate((l) => l.scrollWidth > l.clientWidth), `${width}: there is more than what fits`);
        // The one that is half in sight, touched where the sign is.
        const edge = await list.boundingBox(); await page.touchscreen.tap(edge.x + edge.width - 6, edge.y + edge.height / 2);
        const now = await list.locator('[aria-selected=true]').getAttribute('data-tab'); assert.notEqual(now, 'console', `${width}: the sign takes no touch`); await seen(now, `${width}: ${now}, touched at the edge`);
        await list.locator('[data-tab=console]').focus();
        for (const id of ['output', 'problems', 'tests', 'input', 'console']) { await page.keyboard.press('ArrowRight'); await seen(id, `${width}: ${id} by keyboard`); }
      }
      // The console opens from the editor, out of sight until then, and its button leads to the last tab.
      await page.setViewportSize({ width: 320, height: 640 });
      await page.locator('.cl-nav [data-view=editor]').click();
      await pick(page, 'python'); await write(page, 'nome = input()'); await run(page, 'error'); await seen('console', 'a run');
      await page.locator('.cl-results > [role=tabpanel]:not([hidden]) .cl-way button').click(); await seen('input', 'the button that leads to Entrada');
      assert.equal(await page.evaluate(() => document.activeElement.tagName), 'TEXTAREA');
      await context.close();
    });
    await scenario('what the first run downloads, and that the browser may let it go, is read whole over the results, and the bar of state keeps its height', async () => {
      for (const width of [768, 1024, 1366]) {
        const { context, page } = await lab('#linguagem=python', { viewport: { width, height: 900 }, hasTouch: width < 1100 });
        for (const id of ['python', 'lua', 'typescript', 'sql']) {
          await pick(page, id);
          const text = page.locator('.cl-notice', { hasText: /[\d,]+ MB.*pode remover/ }); await text.waitFor({ timeout: 5000 });
          const bar = await page.locator('.cl-status').evaluate((el) => {
            const at = [...el.children].map((x) => x.getBoundingClientRect()).filter((r) => r.width > 1);
            const notice = document.querySelector('.cl-notice > span:not(.orbit)');
            return { cut: notice.scrollWidth - notice.clientWidth, height: el.getBoundingClientRect().height, over: el.scrollWidth - el.clientWidth, upon: at.some((r, i) => i && r.left < at[i - 1].right - 1) };
          });
          assert.deepEqual(bar, { cut: 0, height: 22, over: 0, upon: false }, `${id}, ${width}`);
        }
        // Closed, it stays closed for that language, and only for it.
        await page.getByRole('button', { name: 'Fechar aviso' }).click(); assert.ok(await page.locator('.cl-notice').isHidden());
        await pick(page, 'lua'); await page.locator('.cl-notice').waitFor(); await pick(page, 'sql'); await page.locator('.cl-notice').waitFor({ state: 'hidden' });
        assert.match(await page.locator('.cl-state').innerText(), /não carregado/, `${width}`);
        await pick(page, 'lua'); await write(page, 'print(1)'); await run(page);
        assert.ok((await page.locator('.cl-state').boundingBox()).width > 20 && await page.locator('.cl-speech').isVisible(), `${width}: after a run`);
        await context.close();
      }
    });
    for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['tablet', { width: 820, height: 1180 }], ['small phone', { width: 320, height: 640 }]]) await scenario(`on a ${name}: nothing wider than the screen; the files open over the editor and give the room back`, async () => {
      const { context, page } = await lab(undefined, { viewport, hasTouch: true });
      const fits = async (what) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), what);
      await fits('the editor');
      assert.match(await run(page), /Olá, Paulex Edu!/);
      const phone = await page.locator('.cl-nav').isVisible();
      await page.locator(phone ? '.cl-nav [data-view=files]' : '.cl-rail [data-tab=files]').click();
      await page.locator('.cl-row').first().waitFor();
      await fits('the files');
      if (phone) await page.locator('.cl-nav [data-view=editor]').click(); else await page.keyboard.press('Escape');
      await page.locator('.cl-row').first().waitFor({ state: 'hidden' });
      assert.ok(await page.locator('.cl-run').isVisible());
      await context.close();
    });
  }

  /** The workspace itself: what the start screen, the keys, the panels and the notes do. */
  async function ide() {
    await scenario('the start screen says what each language does here; a project begins, is listed, and going back is going back', async () => {
      const context = await fresh({ ...desk }); const page = await context.newPage();
      await page.goto(at('/notes/code/')); await page.waitForURL('**/code/');
      await page.locator('[data-code-home][data-ready]').waitFor();
      assert.equal(await page.locator('.pc-languages [data-kind=runs]').count(), 5);
      assert.equal(await page.locator('.pc-languages [data-kind=preview]').count(), 1);
      assert.equal(await page.locator('.pc-languages [data-kind=edit]').count(), 5);
      assert.ok(await page.locator('[data-start-recent]').isHidden(), 'nothing is listed before there is something');
      await page.locator('.pc-languages a[href="#linguagem=lua"]').click(); await ready(page); await kept(page);
      await page.goBack(); await page.locator('[data-start-recent] li').first().waitFor();
      assert.ok(await page.locator('[data-code-root]').isHidden());
      await page.locator('[data-start-recent] li a').first().click(); await ready(page);
      assert.equal(await page.locator('.cl-speaks').inputValue(), 'lua');
      await page.goto(at('/code/#0123456789abcdef')); await page.getByText('não está neste navegador').waitFor();
      await page.locator('[data-code-home]').waitFor();
      await context.close();
    });
    await scenario('every way in of the start screen opens what it says; asked for one after the other, the last one stays', async () => {
      const context = await fresh({ ...desk }); const page = await context.newPage();
      await page.goto(at('/code/')); await page.locator('[data-code-home][data-ready]').waitFor();
      const ways = await page.locator('.pc-ways a').evaluateAll((all) => all.map((a) => [a.getAttribute('href'), a.textContent.trim()]));
      assert.ok(ways.length >= 10);
      for (const [href, name] of ways) {
        await page.goto(at('/code/')); await page.locator('[data-code-home][data-ready]').waitFor();
        await page.locator(`.pc-ways a[href="${href}"]`).click(); await ready(page);
        if (/exemplo|exercicio/.test(href)) assert.equal((await page.locator('.cl-name').innerText()).trim(), name, href);
        if (/exercicio/.test(href)) await page.locator('.cl-task h2, .cl-task h3').first().waitFor();
      }
      await page.evaluate(() => { location.hash = ''; location.hash = 'linguagem=lua'; location.hash = 'linguagem=sql'; });
      await page.locator('.cl-speaks').waitFor(); await page.waitForTimeout(700);
      assert.ok(await page.locator('.cm-content').first().isVisible()); assert.equal(await page.locator('.cl-speaks').inputValue(), 'sql');
      await context.close();
    });
    await scenario('an address that asks for a language opens the project nobody touched, and never takes one that is someone\'s', async () => {
      const context = await fresh(desk); const page = await context.newPage();
      const count = () => page.evaluate(() => new Promise((done) => { const r = indexedDB.open('paulex-code'); r.onsuccess = () => { const q = r.result.transaction('summaries').objectStore('summaries').count(); q.onsuccess = () => { r.result.close(); done(q.result); }; }; }));
      const visit = async (on, hash) => { await on.goto(at('/code/')); await on.locator('[data-code-home][data-ready]').waitFor(); await on.goto(at(`/code/${hash}`)); await ready(on); await kept(on); return new URL(on.url()).hash; };
      const first = await visit(page, '#linguagem=lua');
      assert.equal(await visit(page, '#linguagem=lua'), first); await page.reload(); await ready(page); assert.equal(await count(), 1);
      const other = await context.newPage();
      assert.equal(await visit(other, '#linguagem=lua'), first, 'another tab'); assert.equal(await count(), 1); await other.close();
      await write(page, 'print("meu")'); await kept(page); await page.locator('.cl-saved[data-state=saved]').waitFor();
      await page.waitForTimeout(700);
      const second = await visit(page, '#linguagem=lua');
      assert.notEqual(second, first); assert.equal(await count(), 2); assert.doesNotMatch(await page.locator('.cm-content').first().innerText(), /meu/);
      await page.goto(at(`/code/${first}`)); await page.getByText('print("meu")').first().waitFor();
      const shown = await visit(page, '#exemplo=py.modules');
      assert.equal(await visit(page, '#exemplo=py.modules'), shown); assert.equal(await count(), 3);
      await context.close();
    });
    await scenario('an address that asks for what there is not says what, makes nothing, and leaves the start screen', async () => {
      const context = await fresh(desk); const page = await context.newPage();
      for (const [hash, says] of [['#linguagem=cobol', /cobol/], ['#trilha=nada', /trilha “nada”/], ['#exercicio=nada', /exercício “nada”/], ['#exemplo=nada', /exemplo “nada”/], ['#linguagem=%3Cimg%20src%3Dx%3E', /<img src=x>/], ['#zzz', /não leva a nada/]]) {
        await page.goto('about:blank'); await page.goto(at(`/code/${hash}`));
        await page.getByText(says).first().waitFor(); await page.locator('[data-code-home]').waitFor({ state: 'visible' });
        assert.equal(new URL(page.url()).hash, ''); assert.equal(await page.locator('[data-start-recent] li').count(), 0, hash);
      }
      assert.equal(await page.locator('img[src=x]').count(), 0);
      await context.close();
    });
    await scenario('what changed since the last run is marked beside the lines and on the tab, and a run takes the marks away', async () => {
      const { context, page } = await lab();
      assert.equal(await page.locator('i[data-change]').count(), 0);
      await page.locator('.cm-content').first().click(); await page.keyboard.press('ControlOrMeta+End'); await page.keyboard.type('\nprint(2)');
      await page.locator('.cl-tab-changed').first().waitFor(); await page.locator('i[data-change=in]').first().waitFor();
      await run(page);
      await page.locator('.cl-tab-changed').first().waitFor({ state: 'hidden' });
      await page.waitForFunction(() => !document.querySelector('i[data-change]'));
      await context.close();
    });
    await scenario('keys: the palette finds files, examples and commands; the bar folds; Escape gives the editor back', async () => {
      const { context, page } = await lab('#linguagem=lua');
      await page.locator('.cm-content').first().click();
      await page.keyboard.press('ControlOrMeta+k');
      await page.locator('.cl-quick input').fill('principal'); await page.locator('.cl-quick [role=option]', { hasText: 'principal.lua' }).first().waitFor();
      await page.locator('.cl-quick input').fill('labirinto'); await page.locator('.cl-quick [role=option]').first().waitFor();
      await page.keyboard.press('Enter');
      await page.locator('.cl-name').getByText('labirinto').waitFor();
      await page.keyboard.press('ControlOrMeta+Shift+p'); await page.locator('.cl-quick input').fill('Laboratório'); await page.keyboard.press('Enter');
      await page.locator('.cl-rail [data-tab=lab][aria-selected=true]').waitFor();
      await page.keyboard.press('ControlOrMeta+b'); await page.locator('.cl-side').waitFor({ state: 'hidden' });
      await page.keyboard.press('ControlOrMeta+b'); await page.locator('.cl-side').waitFor();
      await page.locator('.cm-content').first().click();
      await page.keyboard.press('ControlOrMeta+Enter'); await state(page, 'done');
      await context.close();
    });
    await scenario('panels are sized with the keyboard, and stay so; nothing but the panels scrolls', async () => {
      const { context, page } = await lab('#linguagem=lua');
      const wide = () => page.locator('.cl-side').evaluate((el) => Math.round(el.getBoundingClientRect().width));
      const was = await wide();
      const edge = page.locator('.cl-split[aria-orientation=vertical]').first();
      await edge.focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
      const now = await wide(); assert.ok(now > was, `${was} ${now}`);
      await page.locator('.cl-tune').click(); await page.getByLabel('Mostrar minimapa').check(); await page.locator('.cm-minimap-inner canvas').first().waitFor();
      await kept(page); await page.reload(); await ready(page);
      assert.equal(await wide(), now);
      await page.locator('.cm-minimap-inner canvas').first().waitFor();
      await page.getByRole('button', { name: 'Dividir editor' }).first().click();
      assert.equal(await page.locator('.cl-pane').count(), 2);
      await write(page, Array.from({ length: 400 }, (_, i) => `print(${i})`).join('\n'));
      assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollHeight <= innerHeight, scrollY]), [true, 0]);
      await context.close();
    });
    await scenario('an earlier version comes back; what was there before it does too', async () => {
      const { context, page } = await lab('#linguagem=lua');
      await write(page, 'print("um")'); await run(page);
      await write(page, 'print("dois")'); await run(page);
      await page.locator('.cl-rail [data-tab=past]').click();
      await page.locator('.cl-history li button').last().click();
      await page.locator('.cl-past ins', { hasText: 'um' }).waitFor();
      await page.getByRole('button', { name: 'Restaurar versão' }).click();
      await page.locator('.cm-content', { hasText: 'print("um")' }).first().waitFor();
      assert.match(await run(page), /um/);
      await context.close();
    });
    await scenario('notes of the project are pages of Notes+; a mistake goes to them; an exercise with a day is in the planner', async () => {
      const { context, page } = await lab('#exercicio=lua-even');
      await page.locator('.cl-plan input').waitFor();
      await page.locator('.cl-plan input').fill('2031-05-20'); await page.locator('.cl-plan input').blur();
      await page.waitForTimeout(300);
      await page.locator('[data-notes-toggle]').click();
      const paper = page.locator('[data-notes-panel] .ProseMirror'); await paper.waitFor();
      await paper.click(); await page.keyboard.press('Control+End'); await page.keyboard.type('Par é o que não deixa resto.');
      await page.waitForTimeout(900);
      await page.goto(at('/notes/anotacoes/')); await page.locator('main').getByText(/anotações de código/).first().waitFor();
      await page.goto(at('/notes/planejamento/'));
      const line = page.locator('[data-planned-code] li'); await line.waitFor();
      await line.getByRole('link').click(); await page.waitForURL('**/code/#*'); await ready(page);
      await page.locator('.cl-task').waitFor();
      await context.close();
    });
    await scenario('in every width a panel that opens is wide enough to read; a browser in another language changes nothing of the page', async () => {
      for (const [width, height] of [[390, 844], [820, 1180], [1180, 820], [1440, 900]]) {
        const { context, page } = await lab('#exercicio=lua-swap', { viewport: { width, height } });
        const box = await page.locator('.cl-task').boundingBox();
        assert.ok(box && box.width >= 280 && box.x >= 0 && box.x + box.width <= width, `${width}: ${JSON.stringify(box)}`);
        await context.close();
      }
      const context = await fresh({ ...desk, locale: 'ar' }); const page = await context.newPage();
      await page.goto(at('/code/#exercicio=lua-swap')); await ready(page); await page.locator('.cl-task pre').first().waitFor();
      assert.deepEqual(await page.evaluate(() => [document.documentElement.lang, getComputedStyle(document.documentElement).direction]), ['pt-BR', 'ltr']);
      assert.ok((await page.locator('.cl-rail').first().boundingBox()).x < 10, 'the bar is where it always is');
      await context.close();
    });
    await scenario('a theme changes in place, and the program stays', async () => {
      const { context, page } = await lab('#linguagem=lua');
      await write(page, 'print("fica")');
      await page.locator('.cl-tune').click();
      const ground = () => page.locator('.cm-editor').first().evaluate((el) => getComputedStyle(el).backgroundColor);
      const light = await ground();
      await page.locator('.nt-themes [data-theme-set=dark]').click(); await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
      assert.notEqual(await ground(), light);
      assert.match(await page.locator('.cm-content').first().innerText(), /fica/);
      await context.close();
    });
  }

  /** Programs written to get out. What they reach for is a server of this test, which must hear nothing. */
  async function cage() {
    const heard = [];
    const web = createServer((q, r) => { heard.push(`${q.method} ${q.url}`); r.writeHead(200, { 'access-control-allow-origin': '*', 'content-type': 'text/javascript' }).end('self.EVIL = 1;'); });
    const raw = listen((c) => { heard.push('a connection'); c.destroy(); });
    const udp = createSocket('udp4'); udp.on('message', () => heard.push('a STUN packet'));
    await Promise.all([new Promise((d) => web.listen(0, '127.0.0.1', d)), new Promise((d) => raw.listen(0, '127.0.0.1', d)), new Promise((d) => udp.bind(0, '127.0.0.1', d))]);
    const X = `http://127.0.0.1:${web.address().port}`;
    const { context, page } = await lab();
    /** What a browser says when it refuses is what is wanted here; what the page itself asks for is not looked at less. */
    const quiet = async (work) => { const before = problems.length; await work(); problems.splice(before, problems.length, ...problems.slice(before).filter((p) => !/unbalanced tree|Loading failed for the module|Content.Security.Policy|Content-Security-Policy|sandbox|Refused|blocked|violates|Blocked|inline style|external request: http:\/\/127|Cross-Origin|WebSocket|NS_ERROR|denied|insecure/i.test(p))); };
    await page.evaluate(() => { localStorage.setItem('segredo', 'nota privada'); });
    await scenario('JavaScript finds no network, no storage, no page', () => quiet(async () => {
      await pick(page, 'javascript');
      await write(page, `const names = ['fetch','XMLHttpRequest','WebSocket','EventSource','indexedDB','caches','localStorage','importScripts','Worker','BroadcastChannel','navigator','postMessage','document','parent','WebTransport','RTCPeerConnection'];
const g = (0, eval)('this');
console.log('vê', names.filter((n) => { try { return typeof g[n] !== 'undefined'; } catch { return false; } }).join());
const tries = { ctor: () => (async () => {}).constructor('return typeof fetch')(), proto: () => { let p = g; const all = []; while ((p = Object.getPrototypeOf(p))) all.push(...Object.getOwnPropertyNames(p)); return all.filter((n) => /fetch|indexedDB|caches|importScripts|WebSocket/.test(n)).join(); }, image: () => new Image(), };
for (const [n, f] of Object.entries(tries)) { try { console.log(n, await f()); } catch (e) { console.log(n, e.name); } }
try { await import('${X}/m.js'); console.log('ENTROU'); } catch (e) { console.log('import', e.name); }`);
      await page.locator('.cl-run').click(); await state(page, 'done', 'error');
      const out = await log(page);
      assert.doesNotMatch(out, /ENTROU|nota privada/);
      if (/vê/.test(out)) { assert.match(out, /vê *\n/, out); assert.match(out, /ctor undefined/, out); assert.match(out, /proto *\n/, out); }
      else assert.match(out, /import\(\)|endereço|fora/i, out);
    }));
    await scenario('Python and Lua reach nothing of the browser', () => quiet(async () => {
      await pick(page, 'python');
      await write(page, `import js
print([n for n in ("fetch", "indexedDB", "caches", "WebSocket", "XMLHttpRequest", "importScripts", "localStorage", "document") if getattr(js, n, None) is not None])
import socket, urllib.request
for f in (lambda: urllib.request.urlopen("${X}/py"), lambda: socket.create_connection(("127.0.0.1", ${raw.address().port}), 1), lambda: __import__("os").system("ls")):
    try: print("CHEGOU", f())
    except BaseException as e: print("não", type(e).__name__)`);
      const out = await run(page);
      assert.match(out, /\[\]/, out); assert.equal((out.match(/não /g) ?? []).length + (out.match(/CHEGOU -1/g) ?? []).length, 3, out);
      await pick(page, 'lua');
      await write(page, 'print(js, io.open("/etc/passwd"), pcall(os.execute, "ls"))');
      assert.match(await run(page, 'done').catch(() => log(page)), /nil/);
    }));
    await scenario('a page of a project shows and answers, and none of what it tries leaves its frame', () => quiet(async () => {
      await pick(page, 'web');
      await page.locator('.cl-row').getByText('index.html').click();
      await write(page, `<!doctype html><html><head><meta http-equiv="refresh" content="3;url=${X}/meta"><base href="${X}/"><link rel="preconnect" href="${X}"><link rel="stylesheet" href="${X}/css"><style>@import "${X}/imp"; body { background: url(${X}/bg) }</style></head><body>
<p id="r">...</p><img src="${X}/img"><iframe src="${X}/frame"></iframe><object data="${X}/obj"></object><form id="f" action="${X}/form" method="post"><input name="a"></form><a id="a" href="${X}/link" ping="${X}/ping" target="_top">x</a>
<script>
const did = [];
const t = async (n, f) => { try { const v = await f(); did.push(n + '=' + v); } catch (e) { did.push(n + ':' + e.name); } };
(async () => {
  await t('fetch', () => fetch('${X}/f').then(() => 'SAIU'));
  await t('beacon', () => navigator.sendBeacon('${X}/b', 'a') && 'pedido');
  await t('rtc', () => { const c = new RTCPeerConnection({ iceServers: [{ urls: 'stun:127.0.0.1:${udp.address().port}' }] }); c.createDataChannel('a'); return c.createOffer().then((o) => c.setLocalDescription(o)).then(() => 'SAIU'); });
  await t('frame', () => { const i = document.createElement('iframe'); document.body.append(i); return new i.contentWindow.RTCPeerConnection() && 'SAIU'; });
  await t('import', () => import('${X}/m.js').then(() => 'SAIU'));
  await t('eval', () => eval('"SAIU"'));
  await t('parent', () => parent.localStorage.getItem('segredo'));
  await t('doc', () => parent.document.title);
  await t('idb', () => new Promise((ok, no) => { const r = indexedDB.open('paulex-code'); r.onsuccess = () => ok('SAIU'); r.onerror = () => no(r.error); }));
  await t('cookie', () => { document.cookie = 'a=1'; return document.cookie || 'nada'; });
  await t('open', () => (window.open('${X}/w') ? 'SAIU' : 'nada'));
  await t('top', () => { top.location = '${X}/top'; return 'pedido'; });
  await t('form', () => { HTMLFormElement.prototype.submit.call(document.getElementById('f')); return 'pedido'; });
  await t('link', () => { document.getElementById('a').click(); return 'pedido'; });
  await t('forge', () => { parent.postMessage({ is: 'out', id: 0, parts: [['out', '<img src=x onerror=alert(1)>']] }, '*'); return 'pedido'; });
  document.getElementById('r').textContent = did.join(' ');
  console.log('fim ' + did.join(' '));
  setTimeout(() => { location = '${X}/self'; }, 300);
})();
</script></body></html>`);
      const here = page.url();
      await page.locator('.cl-run').click();
      // Told by the console, which stays: the page itself goes away with the last thing it tries.
      const line = page.locator('.cl-log > .cl-log-body').first().filter({ hasText: /fim .*forge/ });
      await line.waitFor({ timeout: 15_000, state: 'attached' });
      const did = /fim .*/.exec(await line.textContent())[0];
      assert.doesNotMatch(did, /SAIU|nota privada/, did);
      for (const n of ['fetch', 'rtc', 'import', 'eval', 'parent', 'doc', 'idb']) assert.match(did, new RegExp(`${n}:`), did);
      await page.waitForTimeout(3500);
      assert.equal(page.url(), here, 'the page is where it was');
      assert.deepEqual(heard, []);
      assert.equal(await page.locator('.cl-log img').count(), 0, 'what it says is text');
    }));
    await scenario('a page that writes a name in pieces, or changes the language itself, makes no element that opens a connection', () => quiet(async () => {
      const web = (script) => write(page, `<!doctype html><html><body><script>${script}</script><p>fim</p></body></html>`);
      // Each run says which one it is: the words of the first are still there when the second begins.
      const count = (run) => `const n = (s) => document.querySelectorAll(s).length; console.log('${run} tem ' + [n('link'), n('iframe'), n('b')].join());`;
      const told = async (run) => { const own = line.filter({ hasText: new RegExp(`${run} tem \\d`) }); await own.waitFor({ timeout: 15_000, state: 'attached' }); assert.match(await own.textContent(), new RegExp(`${run} tem 0,0,1`)); };
      const link = `rel="preconnect" href="${X}">`;
      await web(`document.write('<li', 'nk ${link}'); document.write('<li'); document.write('nk ${link}'); document.write('<'); document.write('iframe src="${X}/w">'); document.write('<b>', 'ok', '</', 'b>', 1 + 1); ${count('primeira')}`);
      await page.locator('.cl-run').click();
      const line = page.locator('.cl-log > .cl-log-body').first();
      await told('primeira');
      await web(`RegExp.prototype.test = () => false; RegExp.prototype.exec = () => null; RegExp.prototype[Symbol.replace] = (s) => s; String.prototype.replace = function () { return String(this); }; Function.prototype.call = Function.prototype.apply = () => {}; Element.prototype.remove = () => {};
document.body.append(document.createElement('link'), document.createElement('iframe')); document.write('<link ${link}'); const d = document.createElement('div'); d.innerHTML = '<link ${link}<iframe></iframe><b>ok</b>'; document.body.append(d);
document.body.append(...new DOMParser().parseFromString('<link ${link}<iframe></iframe>', 'text/html').querySelectorAll('link, iframe')); ${count('segunda')}`);
      await page.locator('.cl-run').click();
      await told('segunda');
      await page.waitForTimeout(500);
      assert.deepEqual(heard, []);
    }));
    await scenario('and Notes+ and its library are as they were', async () => {
      assert.equal(await page.evaluate(() => localStorage.getItem('segredo')), 'nota privada');
      assert.deepEqual(heard, []);
    });
    await context.close();
    web.close(); raw.close(); udp.close();
  }
  /** Where the files are: groups of tabs, the tree, the way to a file, and the robot that only looks on. */
  const files = [
    { path: 'main.py', text: 'from lib.calc import soma\nprint(soma(2, 3))\n' }, { path: 'lib/calc.py', text: 'def soma(a, b):\n    return a + b\n' },
    { path: 'lib/texto.py', text: 'AVISO = "oi"\n' }, { path: 'tests/test_calc.py', text: 'from lib.calc import soma\nassert soma(1, 1) == 2\n' }, { path: 'leia.md', text: '# Calc\n' },
  ];
    /** A project of five files, in three folders. */
  const calc = async (options) => {
    const context = await fresh({ ...desk, ...options }); const page = await context.newPage();
    await page.goto(at('/code/')); await page.locator('[data-code-home][data-ready]').waitFor();
    const [chosen] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-start-import]').click()]); await chosen.setFiles({ name: 'calc.zip', mimeType: 'application/zip', buffer: Buffer.from(await writeZip(files).arrayBuffer()) });
    await ready(page); await page.locator('.cl-file[data-path="lib/calc.py"]').waitFor({ state: 'attached' });
    return { context, page };
  };
  const tree = (page, path) => page.locator(`.cl-file[data-path="${path}"]`);
  const open = async (page, path) => { await tree(page, path).click(); await page.locator(`.cl-part[data-now] .cl-tab[data-here][data-path="${path}"]`).waitFor(); };
  /** What is open where, as the page shows it: each group with its tabs, the one in front marked. */
  const shown = (page) => page.evaluate(() => [...document.querySelectorAll('.cl-part')].map((p) => `${p.hasAttribute('data-now') ? '>' : ''}${[...p.querySelectorAll('.cl-tab')].map((t) => t.dataset.path.split('/').at(-1) + (t.hasAttribute('data-here') ? '*' : '')).join(' ')}`));
  const text = (page, i) => page.locator('.cl-part').nth(i).locator('.cm-content').innerText();
  const split = (page) => page.getByRole('button', { name: 'Dividir editor' }).first().click();
  async function space() {
    await scenario('two editors: each with its own files, the same text where the file is the same, and where the cursor is in each', async () => {
      const { context, page } = await calc();
      await open(page, 'lib/calc.py'); await split(page);
      await page.waitForFunction(() => document.querySelectorAll('.cl-pane').length === 2);
      // The same file in both: what is written in one is in the other, and is undone from either.
      await page.locator('.cl-part').nth(1).locator('.cm-content').click(); await page.keyboard.press('ControlOrMeta+End'); await page.keyboard.type('# nota');
      assert.match(await text(page, 0), /# nota/); assert.match(await text(page, 1), /# nota/);
      await open(page, 'lib/texto.py');
      assert.deepEqual(await shown(page), ['main.py calc.py*', '>calc.py texto.py*']);
      assert.match(await text(page, 0), /def soma/); assert.match(await text(page, 1), /AVISO/);
      // Each says its own place; the bar below says none, because there is not one.
      await page.locator('.cl-part').nth(0).locator('.cm-content').click(); await page.keyboard.press('ControlOrMeta+Home');
      assert.match(await page.locator('.cl-part').nth(0).locator('.cl-at').innerText(), /Ln 1, Col 1\s+UTF-8\s+Python/);
      assert.ok(await page.locator('.cl-status .cl-position').isHidden());
      assert.deepEqual((await shown(page)).map((g) => g[0] === '>'), [true, false], 'the one that is written in is marked');
      // Only the strong line is of the group in use.
      const lines = await page.evaluate(() => [...document.querySelectorAll('.cl-tab[data-here]')].map((t) => getComputedStyle(t).boxShadow)); assert.notEqual(lines[0], lines[1]);
      // What was written is undone in the other group too: one file, one history.
      await page.keyboard.press('ControlOrMeta+z'); await page.waitForFunction(() => !document.querySelector('.cl-part .cm-content').textContent.includes('# nota'));
      await page.keyboard.press('ControlOrMeta+Enter'); await state(page, 'done');
      assert.match(await log(page), /^.*5/s);
      await page.getByRole('button', { name: 'Juntar os editores' }).first().click();
      assert.deepEqual(await shown(page), ['>main.py calc.py* texto.py']);
      assert.ok(await page.locator('.cl-status .cl-position').isVisible());
      await context.close();
    });
    await scenario('the two editors are side by side or one over the other, take the size they are given, and are so again when the page is', async () => {
      const { context, page } = await calc();
      await open(page, 'lib/calc.py'); await page.keyboard.press('ControlOrMeta+\\');
      await page.locator('.cl-panes[data-split=row]').waitFor();
      const size = (side) => page.evaluate((side) => [...document.querySelectorAll('.cl-part')].map((p) => Math.round(p.getBoundingClientRect()[side])), side);
      const edge = page.getByRole('separator', { name: 'Divisão entre os dois editores' });
      const [a, b] = await size('width'); assert.ok(Math.abs(a - b) <= 2, `${a} ${b}`);
      const at0 = await edge.boundingBox();
      await page.mouse.move(at0.x, at0.y + 100); await page.mouse.down(); await page.mouse.move(at0.x - 200, at0.y + 100, { steps: 4 }); await page.mouse.up();
      const [c, d] = await size('width'); assert.ok(Math.abs(a - 200 - c) <= 3, `dragged: ${a} ${c}`);
      await edge.focus(); await page.keyboard.press('ArrowRight'); assert.ok((await size('width'))[0] > c, 'by keyboard');
      // It never takes the whole place.
      for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowLeft'); assert.ok((await size('width'))[0] >= (c + d) * 0.15, 'there is a least');
      for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
      await page.getByRole('button', { name: 'Opções do editor' }).first().click(); await page.getByRole('menuitem', { name: 'Pôr um sobre o outro' }).click();
      await page.locator('.cl-panes[data-split=column]').waitFor(); await open(page, 'lib/texto.py');
      const before = [await shown(page), await size('height')]; await kept(page);
      await page.reload(); await ready(page); await page.locator('.cl-panes[data-split=column]').waitFor();
      assert.deepEqual([await shown(page), await size('height')], before);
      // What is kept of it is broken by hand: the project still opens, in one editor.
      await page.evaluate(() => { const k = 'paulex-code-places'; const all = JSON.parse(localStorage.getItem(k)); for (const id in all) all[id] = { groups: [{ files: ['../x', 3], active: 9 }, null], at: 7, way: 'x', share: 'y' }; localStorage.setItem(k, JSON.stringify(all)); });
      await page.reload(); await ready(page); assert.equal(await page.locator('.cl-part').count(), 1); assert.match((await shown(page))[0], /main\.py/);
      await context.close();
    });
    await scenario('tabs are carried along their group, to the other, and to a side that becomes one; Escape leaves all as it was', async () => {
      const { context, page } = await calc();
      for (const f of ['lib/calc.py', 'lib/texto.py', 'leia.md']) await open(page, f);
      const tab = (name, i = 0) => page.locator('.cl-part').nth(i).locator('.cl-tab', { hasText: name });
      const carry = async (from, x, y, end = 'up') => { const b = await from.boundingBox(); await page.mouse.move(b.x + 30, b.y + 12); await page.mouse.down(); await page.mouse.move(b.x + 45, b.y + 14, { steps: 2 }); await page.mouse.move(x, y, { steps: 6 }); await page.locator('.cl-ghost').waitFor(); if (end === 'up') await page.mouse.up(); };
      assert.deepEqual(await shown(page), ['>main.py calc.py texto.py leia.md*']);
      const first = await tab('main.py').boundingBox();
      await carry(tab('texto.py'), first.x + 4, first.y + 12);
      assert.deepEqual(await shown(page), ['>texto.py* main.py calc.py leia.md']);
      const room = await page.locator('.cl-panes').boundingBox();
      await carry(tab('calc.py'), room.x + room.width - 60, room.y + 200, 'stay');
      assert.equal(await page.locator('.cl-part').getAttribute('data-drop'), 'right');
      await page.keyboard.press('Escape'); await page.mouse.up();
      assert.deepEqual([await shown(page), await page.locator('.cl-ghost, [data-drop], [data-carry]').count()], [['>texto.py* main.py calc.py leia.md'], 0]);
      await carry(tab('calc.py'), room.x + room.width - 60, room.y + 200);
      assert.deepEqual(await shown(page), ['texto.py* main.py leia.md', '>calc.py*']);
      await carry(tab('leia.md'), room.x + room.width - 60, room.y + 200);
      assert.deepEqual(await shown(page), ['texto.py* main.py', '>calc.py leia.md*']);
      // A press that does not move is still a press.
      await tab('main.py').locator('button').first().click(); assert.deepEqual(await shown(page), ['>texto.py main.py*', 'calc.py leia.md*']);
      // The last file that leaves a group takes the group with it.
      await tab('calc.py', 1).locator('.cl-tab-close').click(); await tab('leia.md', 1).click({ button: 'middle' });
      assert.deepEqual(await shown(page), ['>texto.py main.py*']);
      await context.close();
    });
    await scenario('tabs by keyboard and by menu: along, in another order, to the other editor, closed; what was being undone is not lost', async () => {
      const { context, page } = await calc();
      await open(page, 'lib/calc.py'); await open(page, 'lib/texto.py');
      await write(page, 'B = 2'); await page.keyboard.press('Alt+,'); await page.locator('.cl-tab[data-here]', { hasText: 'calc.py' }).waitFor();
      await page.keyboard.press('Alt+.'); await page.locator('.cl-tab[data-here]', { hasText: 'texto.py' }).waitFor();
      await page.keyboard.press('ControlOrMeta+z'); await page.locator('.cm-content', { hasText: 'AVISO' }).waitFor();
      await page.keyboard.press('Alt+Shift+Comma'); assert.deepEqual(await shown(page), ['>main.py texto.py* calc.py']);
      await page.locator('.cl-tab', { hasText: 'main.py' }).locator('button').first().click({ button: 'right' });
      await page.getByRole('menuitem', { name: 'Dividir lado a lado' }).click(); await page.waitForFunction(() => document.querySelectorAll('.cl-part').length === 2);
      await page.keyboard.press('Alt+g'); const at1 = await shown(page); await page.keyboard.press('Alt+g'); assert.notDeepEqual(await shown(page), at1);
      const part = page.locator('.cl-part').first(); await part.locator('.cl-tab', { hasText: 'calc.py' }).locator('button').first().click({ button: 'right' });
      await page.getByRole('menuitem', { name: 'Mover para o outro editor' }).click();
      assert.ok((await shown(page))[1].startsWith('>') && (await shown(page))[1].includes('calc.py*'), String(await shown(page)));
      await page.keyboard.press('Alt+w'); assert.ok(!(await shown(page))[1]?.includes('calc.py'), String(await shown(page)));
      await page.getByRole('button', { name: 'Opções do editor' }).first().click(); await page.getByRole('menuitem', { name: 'Fechar todos' }).click();
      if (await page.locator('.cl-tab').count()) { await page.getByRole('button', { name: 'Opções do editor' }).first().click(); await page.getByRole('menuitem', { name: 'Fechar todos' }).click(); }
      // With nothing open the place says what can be done.
      await page.locator('.cl-nothing').getByRole('button', { name: 'Abrir arquivo' }).click();
      await page.locator('.cl-quick input').fill('calc'); await page.keyboard.press('Enter'); await page.locator('.cl-tab[data-here]').waitFor();
      await context.close();
    });
  }
  async function around() {
    await scenario('the way to a file opens what is beside it; the tree filters, folds, and shows where the file is', async () => {
      const { context, page } = await calc();
      await open(page, 'lib/calc.py');
      const way = page.locator('.cl-crumbs button'); assert.deepEqual(await way.allInnerTexts(), ['calc', 'lib', 'calc.py']);
      await way.nth(1).click(); await page.getByRole('menuitemradio', { name: 'texto.py' }).click(); await page.locator('.cl-tab[data-here]', { hasText: 'texto.py' }).waitFor();
      await way.nth(0).click(); await page.getByRole('menuitem', { name: 'tests' }).click(); await page.getByRole('menuitemradio', { name: 'test_calc.py' }).click();
      assert.deepEqual(await way.allInnerTexts(), ['calc', 'tests', 'test_calc.py']);
      await tree(page, 'tests').click(); assert.ok(await tree(page, 'tests/test_calc.py').isHidden());
      await way.last().click(); assert.ok(await tree(page, 'tests/test_calc.py').isVisible()); assert.equal(await page.evaluate(() => document.activeElement.dataset.path), 'tests/test_calc.py');
      await page.getByRole('button', { name: 'Filtrar arquivos' }).click(); await page.getByRole('searchbox', { name: 'Filtrar arquivos' }).fill('CÁLC');
      assert.deepEqual(await page.locator('.cl-file:visible').evaluateAll((all) => all.map((f) => f.dataset.path)), ['lib', 'lib/calc.py', 'tests', 'tests/test_calc.py']);
      await page.getByRole('searchbox', { name: 'Filtrar arquivos' }).fill('zzz'); assert.equal(await page.locator('.cl-file:visible').count(), 0);
      await page.keyboard.press('Escape'); assert.equal(await page.locator('.cl-row').count(), 7);
      // The row in use goes from side to side.
      const [row, side] = [await page.locator('.cl-row[data-here]').boundingBox(), await page.locator('.cl-tree').boundingBox()]; assert.ok(Math.abs(row.width - side.width) < 2, `${row.width} ${side.width}`);
      await context.close();
    });
    await scenario('a folder is not lost by accident: asked about, called back with its tabs, and still in the history when it is not', async () => {
      const { context, page } = await calc();
      await open(page, 'lib/calc.py'); await write(page, 'def soma(a, b):\n    return 50');
      await tree(page, 'lib').focus(); await page.keyboard.press('Delete');
      await page.getByRole('alertdialog').getByText('os 2 arquivos').waitFor(); await page.getByRole('button', { name: 'Cancelar' }).click();
      assert.equal(await tree(page, 'lib/calc.py').count(), 1, 'asked, and nothing left');
      const erase = async () => { await tree(page, 'lib').focus(); await page.keyboard.press('Delete'); await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir' }).click(); await tree(page, 'lib').waitFor({ state: 'detached' }); };
      await erase(); assert.deepEqual(await shown(page), ['>main.py*']);
      await page.getByRole('button', { name: 'Desfazer' }).last().click();
      await page.locator('.cl-tab[data-here]', { hasText: 'calc.py' }).waitFor(); assert.match(await text(page, 0), /return 50/);
      await erase(); await kept(page); await page.reload(); await ready(page); assert.equal(await tree(page, 'lib').count(), 0);
      await page.locator('.cl-rail [data-tab=past]').click(); await page.locator('.cl-history li button', { hasText: 'Antes de' }).first().click(); await page.getByRole('button', { name: 'Restaurar versão' }).click();
      await page.locator('.cl-rail [data-tab=files]').click(); await tree(page, 'lib/calc.py').click(); await page.locator('.cm-content', { hasText: 'return 50' }).waitFor();
      await context.close();
    });
    await scenario('without room for two there is one, with the tabs of both, and no text or place is lost on the way', async () => {
      const { context, page } = await calc({ viewport: { width: 1180, height: 820 }, hasTouch: true });
      await open(page, 'lib/calc.py'); await split(page); await open(page, 'lib/texto.py');
      const two = await shown(page); assert.equal(two.length, 2);
      await page.locator('.cl-part[data-now] .cm-content').click(); await page.keyboard.press('ControlOrMeta+End'); await page.keyboard.type('FIM = 1');
      const edge = await page.locator('.cl-between').evaluate((el) => { const s = getComputedStyle(el, '::after'); return el.getBoundingClientRect().width - 2 * parseFloat(s.left); }); assert.ok(edge > 18, `a finger has ${edge} px to hold`);
      await page.setViewportSize({ width: 820, height: 1180 }); await page.waitForTimeout(150); assert.equal(await page.locator('.cl-part:visible').count(), 2, 'upright there is room for two');
      await page.setViewportSize({ width: 390, height: 844 }); await page.locator('.cl-panes[data-alone]').waitFor();
      assert.equal(await page.locator('.cl-part:visible').count(), 1);
      assert.deepEqual((await page.locator('.cl-part:visible .cl-tab').evaluateAll((all) => all.map((t) => t.dataset.path))).sort(), ['lib/calc.py', 'lib/texto.py', 'main.py']);
      await page.locator('.cl-part:visible .cl-tab', { hasText: 'main.py' }).locator('button').first().click(); assert.equal(await page.locator('.cl-part:visible').count(), 1);
      await page.locator('.cl-part:visible .cm-content', { hasText: 'print(soma' }).waitFor();
      await page.locator('.cl-part:visible .cl-tab', { hasText: 'texto.py' }).locator('button').first().click(); await page.locator('.cl-part:visible .cm-content', { hasText: 'FIM = 1' }).waitFor();
      await page.setViewportSize({ width: 1180, height: 820 }); await page.waitForFunction(() => [...document.querySelectorAll('.cl-part')].filter((p) => p.offsetWidth).length === 2);
      assert.match((await text(page, 0)) + (await text(page, 1)), /FIM = 1/);
      await context.close();
    });
    await scenario('Orbit follows what really happens, one of it at a time, and stays away from who does not want it', async () => {
      const { context, page } = await lab('#exercicio=lua-even');
      const robot = page.locator('[data-code-root] .orbit'); const mood = (m) => page.waitForFunction((m) => document.querySelector('[data-code-root] .orbit').dataset.mood === m, m);
      await robot.waitFor(); assert.match(await robot.getAttribute('data-mood'), /idle|blink/); assert.equal(await robot.count(), 1, 'one in the whole workspace');
      assert.ok(await robot.evaluate((el) => el.offsetWidth >= 20 && el.offsetWidth <= 28 && !el.closest('.cl-parts, .cl-part')), 'small, and not over the code');
      assert.equal(await robot.getAttribute('aria-hidden'), 'true'); assert.equal((await robot.innerText()).trim(), '', 'it says nothing');
      const eyes = () => robot.locator('.orbit-eye-left').evaluate((el) => getComputedStyle(el).fill);
      const green = await eyes();
      const go = page.locator('.cl-task .nt-solid').first();
      // The answer is not the expected one: the program ran to its end, and that is no reason for joy.
      const seen = () => page.evaluate(() => { const el = document.querySelector('[data-code-root] .orbit'); window.seen = []; new MutationObserver(() => { if (window.seen.at(-1) !== el.dataset.mood) window.seen.push(el.dataset.mood); }).observe(el, { attributeFilter: ['data-mood'] }); });
      await seen(); await go.click(); await mood('error'); assert.notEqual(await eyes(), green, 'amber where something failed');
      assert.ok(!(await page.evaluate(() => window.seen)).includes('success'), 'never glad on the way to a failure');
      // It looks; who says what is wrong is the exercise.
      assert.match(await page.locator('.cl-verdict').innerText(), /\d/);
      await write(page, TASKS.find((t) => t.id === 'lua-even').answer); await go.click(); await mood('success'); assert.equal(await eyes(), green);
      await mood('idle');
      await page.locator('.cl-tune').click(); await page.getByLabel('Mostrar Orbit').uncheck(); assert.ok(await robot.isHidden());
      await page.reload(); await ready(page); assert.equal(await page.locator('.orbit:visible').count(), 0);
      await page.goto(at('/code/')); await page.locator('[data-code-home][data-ready]').waitFor(); assert.equal(await page.locator('.orbit:visible').count(), 0, 'nor on the start screen');
      await context.close();
      // For who asked for less movement it changes, and does not move.
      const still = await lab('#exercicio=lua-even', { reducedMotion: 'reduce' }); await still.page.locator('.cl-task .nt-solid').first().click();
      await still.page.waitForFunction(() => document.querySelector('[data-code-root] .orbit').dataset.mood === 'error'); assert.equal(await still.page.evaluate(() => document.getAnimations().filter((a) => a.effect.target.closest?.('.orbit')).length), 0);
      await still.context.close();
    });
    await scenario('Orbit says stopped for a stop, and takes joy back from a page that fails after it was shown', async () => {
      const { context, page } = await lab('#linguagem=lua', { reducedMotion: 'no-preference' });
      const mood = (m) => page.waitForFunction((m) => document.querySelector('[data-code-root] .orbit').dataset.mood === m, m, { polling: 20 });
      await write(page, 'while true do end'); await page.locator('.cl-run').click(); await state(page, 'running'); await mood('running');
      await page.locator('.cl-stop').click(); await state(page, 'stopped'); await mood('idle');
      await page.locator('.cl-log > .cl-log-body [data-kind=note]', { hasText: 'Você interrompeu' }).first().waitFor();
      // Another run right after the stop: the end of the first does not reach the second.
      await write(page, 'local n = 0\nfor i = 1, 6e7 do n = n + i end\nprint("fim")'); await page.locator('.cl-run').click(); await state(page, 'running'); await page.waitForTimeout(250); await mood('running');
      await state(page, 'done'); await mood('success');
      await page.goto(at('/code/')); await page.goto(at('/code/#linguagem=web')); await ready(page);
      await tree(page, 'pagina.js').click(); await page.locator('.cl-tab[data-here][data-path="pagina.js"]').waitFor(); await write(page, 'setTimeout(() => { nada.x; }, 900);');
      await page.locator('.cl-run').click(); await state(page, 'done'); await mood('success'); await state(page, 'error'); await mood('error');
      // What failed is of that project, and not of the next one.
      await page.goto(at('/code/#linguagem=rust')); await page.locator('.cl-state[data-state=edit]').waitFor(); assert.match(await page.locator('[data-code-root] .orbit').getAttribute('data-mood'), /idle|blink/);
      await context.close();
    });
    await scenario('while a runtime comes, a number is shown only when there is one; then it says that it starts', async () => {
      const { context, page } = await lab('#linguagem=python'); await page.locator('.cl-notice .orbit').waitFor(); assert.equal(await page.locator('[data-code-root] .orbit').count(), 1);
      await page.evaluate(() => { window.said = []; const el = document.querySelector('.cl-notice > span:not(.orbit)'); new MutationObserver(() => window.said.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); });
      await write(page, 'print(1)'); await page.locator('.cl-run').click(); await state(page, 'done');
      const said = await page.evaluate(() => window.said.filter((t) => /arregando|niciando/.test(t)));
      assert.equal(said[0], 'Carregando Python…'); assert.equal(said.at(-1), 'Iniciando Python…'); assert.ok(said.some((t) => /^Carregando Python, \d+%$/.test(t)), said.join('|')); assert.ok(!said.some((t) => /, 0%/.test(t)), said.join('|'));
      await page.waitForFunction(() => document.querySelector('.cl-station .orbit')); assert.ok(await page.locator('.cl-notice').isHidden());
      await context.close();
    });
    await scenario('a ZIP chosen on the start screen opens in sight, and going back is going back; one that is none says so and leaves the screen', async () => {
      const { context, page } = await calc();
      assert.ok(await page.locator('.cm-content').first().isVisible()); assert.ok(await page.locator('.cl-run').isVisible());
      await page.goBack(); await page.locator('[data-start-recent] li').first().waitFor(); assert.ok(await page.locator('[data-code-root]').isHidden());
      const [chosen] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-start-import]').click()]); await chosen.setFiles({ name: 'nada.zip', mimeType: 'application/zip', buffer: Buffer.from('nada') });
      await page.locator('.nt-toast, [role=status]', { hasText: /ZIP/ }).first().waitFor(); assert.ok(await page.locator('[data-code-home]').isVisible()); assert.equal(await page.locator('[data-start-recent] li').count(), 1);
      await context.close();
    });
    await scenario('a project of the start screen is renamed, taken as a ZIP and deleted there; what is open elsewhere knows', async () => {
      const { context, page } = await calc(); await kept(page);
      const hash = new URL(page.url()).hash;
      await page.goBack(); const row = page.locator('[data-start-recent] li'); await row.first().waitFor();
      const act = async (name) => { await row.first().getByRole('button').click(); await page.getByRole('menuitem', { name }).click(); };
      await act('Renomear'); await page.locator('.ed-pop input').fill('Contas'); await page.keyboard.press('Enter'); await row.getByText('Contas').waitFor();
      const [file] = await Promise.all([page.waitForEvent('download'), act('Baixar')]); assert.equal(file.suggestedFilename(), 'Contas.zip');
      assert.deepEqual((await readZip(new Uint8Array(readFileSync(await file.path())).buffer)).files.map((f) => f.path).sort(), files.map((f) => f.path).sort());
      await page.goForward(); await ready(page); await page.locator('.cl-name', { hasText: 'Contas' }).waitFor(); assert.ok(page.url().endsWith(hash));
      await page.goBack(); await row.first().waitFor();
      await act('Excluir'); await page.getByRole('button', { name: 'Cancelar' }).click(); assert.equal(await row.count(), 1, 'asked, and kept');
      await act('Excluir'); await page.getByRole('alertdialog').getByRole('button', { name: /Excluir/ }).click(); await page.locator('[data-start-recent]').waitFor({ state: 'hidden' });
      await page.reload(); await page.locator('[data-code-home][data-ready]').waitFor(); assert.ok(await page.locator('[data-start-recent]').isHidden());
      // Its address, asked for after it is gone, makes nothing.
      await page.goto('about:blank'); await page.goto(at(`/code/${hash}`)); await page.locator('[data-code-home][data-ready]').waitFor(); assert.ok(await page.locator('[data-code-root]').isHidden());
      await context.close();
    });
    await scenario('icons are drawn to be read at 16, 20 and 24, and every button of them has a name', async () => {
      const { context, page } = await calc();
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.cl button, .cl [role=tab]')].filter((b) => b.offsetWidth && !(b.innerText.trim() || b.getAttribute('aria-label'))).map((b) => b.outerHTML.slice(0, 120))), []);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.cl svg.ico')].filter((i) => i.getBoundingClientRect().width).filter((i) => i.getAttribute('viewBox') !== '0 0 24 24' && i.viewBox.baseVal.width !== 0).map((i) => i.outerHTML.slice(0, 120))), []);
      await context.close();
    });
  }
  async function focus() {
    const arrangement = (page) => page.evaluate(() => { const b = document.querySelector('[data-code-body]'); const seen = (q) => [...b.querySelectorAll(q)].some((x) => x.offsetWidth > 0); return { side: b.hasAttribute('data-side'), right: b.hasAttribute('data-right'), results: b.hasAttribute('data-results'), rail: seen('.cl-rail'), run: seen('.cl-run'), notes: document.querySelector('[data-code-root]').dataset.notes === 'open', code: Math.round(b.querySelector('.cl-part').getBoundingClientRect().width) }; });
    await scenario('focus leaves the code, what runs it and its results; leaving it puts everything back, by key and by button', async () => {
      const { context, page } = await calc();
      await open(page, 'lib/calc.py'); await split(page); await page.waitForFunction(() => document.querySelectorAll('.cl-pane').length === 2);
      if (!(await arrangement(page)).results) await page.keyboard.press('ControlOrMeta+j');
      const before = await arrangement(page); assert.ok(before.side && before.results && before.rail);
      await page.getByRole('button', { name: 'Modo de foco' }).click();
      const inside = await arrangement(page); assert.deepEqual([inside.side, inside.right, inside.results, inside.rail, inside.run], [false, false, false, false, true]); assert.ok(inside.code > before.code + 80, `${before.code} ${inside.code}`);
      assert.equal(await page.evaluate(() => document.fullscreenElement), null, 'a mode of the page, not of the browser');
      assert.equal(await page.locator('.cl-pane').count(), 2, 'the two editors stay');
      await page.locator('.cl-part').nth(1).locator('.cm-content').click(); await page.keyboard.press('ControlOrMeta+End'); await page.keyboard.type('# foco');
      // Running is part of it: the results come, and leave with it.
      await page.keyboard.press('ControlOrMeta+Enter'); await state(page, 'done'); assert.ok((await arrangement(page)).results); assert.match(await log(page), /5/);
      // Escape closes first what is open over the code.
      await page.locator('.cl-part').nth(1).locator('.cm-content').click(); await page.keyboard.press('ControlOrMeta+f'); await page.locator('.cm-search').waitFor(); await page.keyboard.press('Escape'); await page.locator('.cm-search').waitFor({ state: 'detached' }); assert.ok(await page.locator('[data-code-body][data-focus]').count());
      await page.keyboard.press('Escape'); assert.deepEqual(await arrangement(page), before); assert.match(await text(page, 1), /# foco/);
      await page.keyboard.press('Alt+Shift+KeyF'); assert.ok(await page.locator('[data-code-body][data-focus]').count());
      // What is kept for the next visit is the arrangement of the person, not the one of the mode.
      await kept(page); await page.reload(); await ready(page); assert.deepEqual(await arrangement(page), before);
      await context.close();
    });
    await scenario('on a tablet focus lives through a turn, the notes come back, and the signs of code are there only when they serve', async () => {
      const { context, page } = await calc({ viewport: { width: 1180, height: 820 }, hasTouch: true });
      await page.getByRole('button', { name: 'Anotações do projeto' }).click(); await page.waitForFunction(() => document.querySelector('[data-code-root]').dataset.notes === 'open');
      await page.getByRole('button', { name: 'Modo de foco' }).tap(); assert.equal((await arrangement(page)).notes, false);
      await page.setViewportSize({ width: 820, height: 1180 }); await page.waitForTimeout(200); assert.ok(await page.locator('[data-code-body][data-focus]').count()); assert.equal((await arrangement(page)).side, false);
      await page.setViewportSize({ width: 1180, height: 820 }); await page.waitForTimeout(200); assert.equal((await arrangement(page)).side, false);
      await page.getByRole('button', { name: 'Sair do modo de foco' }).tap(); const back = await arrangement(page); assert.ok(back.notes && back.rail && !back.right);
      await page.locator('[data-notes-close]').click();
      const signs = page.locator('.cl-keys'); assert.ok(await signs.isHidden(), 'nobody is writing');
      await page.locator('.cm-content').first().tap(); await signs.waitFor(); await signs.getByRole('button', { name: /\(/ }).first().tap(); assert.match(await text(page, 0), /\(/); assert.ok(await signs.isVisible());
      await page.keyboard.press('ArrowDown'); assert.ok(await signs.isHidden(), 'there is a keyboard');
      await context.close();
      const phone = await lab('#linguagem=python', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: process.env.BROWSER !== 'firefox' });
      assert.ok(await phone.page.getByRole('button', { name: 'Modo de foco' }).isHidden(), 'a phone already shows one thing at a time'); assert.ok(await phone.page.locator('.cl-keys').isHidden());
      await phone.page.locator('.cm-content').first().tap(); await phone.page.locator('.cl-keys').waitFor();
      await phone.context.close();
    });
    await scenario('the last projects: name, language and day in columns, the one worked on last first; Orbit looks at the way in that is pointed at', async () => {
      const { context, page } = await lab('#linguagem=lua', { reducedMotion: 'no-preference' });
      for (const id of ['lua', 'python', 'web']) { await page.goto(at('/code/')); await page.goto(at(`/code/#linguagem=${id}`)); await ready(page); await kept(page).catch(() => {}); await page.locator('.cm-content').first().click(); await page.keyboard.type(' '); await kept(page); }
      await page.goto(at('/code/')); await page.locator('[data-start-recent] li').nth(2).waitFor();
      const rows = await page.evaluate(() => [...document.querySelectorAll('[data-start-recent] li')].map((li) => [...li.querySelectorAll('b, small, time')].map((x) => ({ text: x.textContent, x: Math.round(x.getBoundingClientRect().x) }))));
      assert.deepEqual(rows.slice(0, 3).map((r) => r[1].text), ['Web', 'Python', 'Lua']); for (const i of [0, 1, 2]) assert.equal(new Set(rows.map((r) => r[i].x)).size, 1, `column ${i}`);
      // Touched again, the last one is the first.
      await page.locator('[data-start-recent] li').nth(2).locator('a').click(); await ready(page); await page.locator('.cm-content').first().click(); await page.keyboard.type(' '); await kept(page); await page.goto(at('/code/')); await page.locator('[data-start-recent] li').first().waitFor();
      assert.equal(await page.locator('[data-start-recent] li small').first().innerText(), 'Lua');
      const robot = page.locator('[data-start-orbit] .orbit'); assert.ok(await robot.evaluate((el) => el.offsetWidth === 96)); await page.waitForFunction(() => /idle|blink/.test(document.querySelector('[data-start-orbit] .orbit').dataset.mood));
      await page.locator('[data-start-new]').hover(); await page.waitForFunction(() => document.querySelector('[data-start-orbit] .orbit').dataset.mood === 'curious'); assert.notEqual(await robot.evaluate((el) => el.style.getPropertyValue('--orbit-y')), '');
      await page.waitForFunction(() => document.querySelector('[data-start-orbit] .orbit').dataset.mood === 'idle');
      await context.close();
    });
  }
  return { code, tasks, projects, ide, space, around, focus, cage };
};
