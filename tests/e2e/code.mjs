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
      assert.equal(await page.locator('.pc-languages [data-kind=runs]').count(), 6);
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
      await page.locator('.cl-history summary').click();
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
    await scenario('in every width a panel that opens is wide enough to read; in Arabic the page turns and the program does not', async () => {
      for (const [width, height] of [[390, 844], [820, 1180], [1180, 820], [1440, 900]]) {
        const { context, page } = await lab('#exercicio=lua-swap', { viewport: { width, height } });
        const box = await page.locator('.cl-task').boundingBox();
        assert.ok(box && box.width >= 280 && box.x >= 0 && box.x + box.width <= width, `${width}: ${JSON.stringify(box)}`);
        await context.close();
      }
      const context = await fresh({ ...desk, locale: 'ar' }); const page = await context.newPage();
      await page.goto(at('/code/#exercicio=lua-swap')); await ready(page); await page.locator('.cl-task pre').first().waitFor();
      assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
      const [rail, line, pane] = await Promise.all(['.cl-rail', '.cm-line', '.cl-pane'].map((q) => page.locator(q).first().evaluate((el) => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect().toJSON(); })));
      assert.ok(rail.x > 1300, 'the bar is on the right');
      assert.ok(line.x - pane.x < 90, `the program begins on the left: ${line.x} ${pane.x}`);
      await context.close();
    });
    await scenario('themes and languages change in place, and the program stays', async () => {
      const { context, page } = await lab('#linguagem=lua');
      await write(page, 'print("fica")');
      await page.locator('.cl-tune').click();
      const ground = () => page.locator('.cm-editor').first().evaluate((el) => getComputedStyle(el).backgroundColor);
      const light = await ground();
      await page.locator('[data-theme-set=dark]').click(); await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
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
    const quiet = async (work) => { const before = problems.length; await work(); problems.splice(before, problems.length, ...problems.slice(before).filter((p) => !/Loading failed for the module|Content.Security.Policy|Content-Security-Policy|sandbox|Refused|blocked|violates|Blocked|inline style|external request: http:\/\/127|Cross-Origin|WebSocket|NS_ERROR|denied|insecure/i.test(p))); };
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
    await scenario('and Notes+ and its library are as they were', async () => {
      assert.equal(await page.evaluate(() => localStorage.getItem('segredo')), 'nota privada');
      assert.deepEqual(heard, []);
    });
    await context.close();
    web.close(); raw.close(); udp.close();
  }
  return { code, tasks, projects, ide, cage };
};
