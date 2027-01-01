// What a student writes when the browser cannot keep it: no room, a database that does not open, a tab that closes, a site that was updated meanwhile.
// Each of these lost text once. A fault is made by stubbing IndexedDB in the page.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const full = (page) => page.evaluate(() => {
  const put = IDBObjectStore.prototype.put;
  window.room = () => { IDBObjectStore.prototype.put = put; };
  IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); };
});
const room = (page) => page.evaluate(() => window.room());
/** As a person closes it. Closed by force, a tab of Firefox loses what was written in pagehide even where no code of ours runs. */
const closed = async (page) => { const gone = page.waitForEvent('close', { timeout: 15_000 }); await page.close({ runBeforeUnload: true }); await gone; };
const journals = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => /journal/.test(k)));
const newPage = async (page, at, title) => {
  await page.goto(at('/notes/anotacoes/'));
  await page.getByRole('button', { name: 'Nova página', exact: true }).click();
  await page.locator('.ed-title').waitFor();
  await page.keyboard.type(title); await page.keyboard.press('Enter');
};
const saved = (page) => page.locator('.nb-state[data-is="saved"]').waitFor({ state: 'attached' });
const openNote = async (page, title) => { await page.locator('[data-list] a', { hasText: title }).click(); await page.waitForFunction((t) => document.querySelector('.ed-title')?.value === t, title); };
const codeReady = (page) => page.locator('[data-code-body][data-ready] .cm-content').first().waitFor({ state: 'attached' });
const code = async (page, text) => { await page.locator('.cm-content').first().click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type(text); };
const kept = (page) => page.locator('.cl-saved[data-state=saved]').waitFor({ state: 'attached' });
const projects = (page) => page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('paulex-code'); r.onsuccess = () => { const q = r.result.transaction('projects').objectStore('projects').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result.map((p) => p.files.map((f) => f.text).join('|'))); }; }; }));
/** The database named does not open while the tab has the mark. */
const shutWhen = (page, name) => page.addInitScript((n) => {
  const open = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function (...a) { if (a[0] === n && sessionStorage.getItem('shut')) throw new DOMException('no', 'UnknownError'); return open.apply(this, a); };
}, name);
const shut = (page, on) => page.evaluate((v) => { if (v) sessionStorage.setItem('shut', '1'); else sessionStorage.removeItem('shut'); }, on);

/** `sites`: the addresses a scenario serves by itself, which are not outside. */
export const losses = ({ scenario, fresh, at, sites }) => ({
  loss: async () => {
    await scenario('Notes+ without room: another page opens, and what was written comes back when there is room', async () => {
      const context = await fresh(); const page = await context.newPage();
      await newPage(page, at, 'Outra'); await saved(page);
      await newPage(page, at, 'Minha'); await page.keyboard.type('antes '); await saved(page);
      await full(page); await page.keyboard.type('sem espaço');
      await page.locator('.nb-state[data-is="failed"]').waitFor({ state: 'attached' });
      await openNote(page, 'Outra');
      assert.equal((await journals(page)).length, 1);
      // Still no room: the page is not opened as it was before, where writing would put an older text over the newer.
      await page.locator('[data-list] a', { hasText: 'Minha' }).click();
      await page.getByText('está guardado à parte').waitFor();
      await openNote(page, 'Outra'); await room(page);
      await openNote(page, 'Minha');
      await page.locator('.ed-doc p', { hasText: 'antes sem espaço' }).waitFor();
      assert.deepEqual(await journals(page), []);
      await context.close();
    });
    await scenario('Notes+ with room nowhere: the page stays open, and says so', async () => {
      const context = await fresh(); const page = await context.newPage();
      await newPage(page, at, 'Outra'); await saved(page);
      await newPage(page, at, 'Minha'); await saved(page);
      const here = page.url();
      await full(page);
      await page.evaluate(() => { const set = Storage.prototype.setItem; window.small = () => { Storage.prototype.setItem = set; }; Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
      await page.keyboard.type('só na tela');
      await page.locator('[data-list] a', { hasText: 'Outra' }).click();
      await page.locator('.nt-toast', { hasText: 'ainda não foi salva' }).waitFor();
      assert.equal(page.url(), here);
      await page.locator('.ed-doc p', { hasText: 'só na tela' }).waitFor();
      await room(page); await page.locator('.ed-doc p').last().click(); await page.keyboard.press('End'); await page.keyboard.type('.'); await saved(page);
      await openNote(page, 'Outra'); await openNote(page, 'Minha');
      await page.locator('.ed-doc p', { hasText: 'só na tela.' }).waitFor();
      await context.close();
    });
    await scenario('Notes+: a database that does not open once takes nothing away', async () => {
      const context = await fresh(); const page = await context.newPage();
      await newPage(page, at, 'Interrompida'); await saved(page);
      const address = page.url();
      await full(page); await page.keyboard.type('última frase'); await closed(page);
      const again = await context.newPage(); await shutWhen(again, 'paulex-notes');
      await again.goto(at('/sobre/')); assert.equal((await journals(again)).length, 1); await shut(again, true);
      await again.goto(address); await again.getByText('está guardado à parte').waitFor();
      assert.equal((await journals(again)).length, 1);
      await shut(again, false); await again.reload();
      await again.locator('.ed-doc p', { hasText: 'última frase' }).waitFor();
      assert.deepEqual(await journals(again), []);
      await context.close();
    });
    const desk = { viewport: { width: 1440, height: 900 } };
    await scenario('what was not kept is written down in each of the two events a page may leave with', async () => {
      for (const event of ['beforeunload', 'pagehide']) for (const place of ['notes', 'code']) {
        const context = await fresh(desk); const page = await context.newPage();
        if (place === 'notes') { await newPage(page, at, 'Saída'); await page.keyboard.type('antes'); await saved(page); await full(page); await page.keyboard.type(' depois'); }
        else { await page.goto(at('/code/#linguagem=python')); await codeReady(page); await code(page, 'a = 1'); await kept(page); await full(page); await code(page, 'a = 2'); }
        assert.deepEqual(await journals(page), [], `${place}: nothing is written down before`);
        await page.evaluate((e) => { dispatchEvent(new Event(e)); }, event);
        assert.equal((await journals(page)).length, 1, `${place}: ${event}`);
        await context.close();
      }
    });
    await scenario('PCode without room: the project stays open, and is kept by itself when there is room', async () => {
      const context = await fresh(desk); const page = await context.newPage();
      await page.goto(at('/code/#linguagem=python')); await codeReady(page);
      await code(page, 'primeiro = 1'); await kept(page);
      await full(page); await code(page, 'nao_perder = 2');
      await page.locator('.cl-saved[data-state=failed]').waitFor({ state: 'attached' });
      await page.locator('.cl-name').click(); await page.getByRole('menuitem', { name: 'Duplicar projeto' }).click();
      await page.locator('.nt-toast', { hasText: 'ainda não foi salvo' }).waitFor();
      assert.match(await page.locator('.cm-content').first().innerText(), /nao_perder/);
      await room(page);
      await page.locator('.cl-saved[data-state=saved]').waitFor({ state: 'attached', timeout: 12_000 });
      assert.deepEqual(await projects(page), ['nao_perder = 2']);
      await context.close();
    });
    await scenario('PCode: what was written as a tab closed is not taken away by another tab, nor by a database that does not open', async () => {
      const context = await fresh(desk); const page = await context.newPage();
      await page.goto(at('/code/#linguagem=python')); await codeReady(page); await code(page, 'a = 1'); await kept(page);
      const address = page.url();
      const other = await context.newPage();
      await other.goto(at('/code/#linguagem=lua')); await codeReady(other); await code(other, 'b = 1'); await kept(other);
      await full(page); await page.bringToFront(); await code(page, 'a = 2'); await closed(page);
      await other.bringToFront(); await code(other, 'b = 2'); await kept(other); await other.waitForTimeout(800);
      assert.equal((await journals(other)).length, 1);
      await other.close();
      const again = await context.newPage(); await shutWhen(again, 'paulex-code');
      await again.goto(at('/sobre/')); await shut(again, true);
      await again.goto(at('/code/#linguagem=python')); await codeReady(again);
      assert.equal((await journals(again)).length, 1);
      await shut(again, false); await again.goto(at('/sobre/')); await again.goto(address); await codeReady(again);
      await again.locator('.cm-content', { hasText: 'a = 2' }).first().waitFor();
      assert.deepEqual((await projects(again)).sort(), ['a = 2', 'b = 2']);
      assert.deepEqual(await journals(again), []);
      await context.close();
    });
    await scenario('the site is updated under an open page: the parts it had not asked for yet still come', async () => {
      // A site of its own, with the address of this one, that changes its files as a new version does.
      const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
      const now = mkdtempSync(join(tmpdir(), 'paulex-update-'));
      const base = new URL(at('/')).pathname;
      const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
      const missed = [];
      const server = createServer((q, r) => {
        const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
        try { const f = join(now, path.slice(base.length), path.endsWith('/') ? 'index.html' : ''); const body = readFileSync(f); r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); r.end(body); } catch { missed.push(path); r.writeHead(404); r.end(); }
      });
      try {
        for (const part of ['_astro', 'notes', 'code', 'theme.js', 'favicon.svg', 'favicon-32.png', 'icon-192.png', 'apple-touch-icon.png']) cpSync(join(dist, part), join(now, part), { recursive: true });
        await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
        const site = `http://127.0.0.1:${server.address().port}`;
        sites.add(site);
        const context = await fresh({ serviceWorkers: 'allow' }); const page = await context.newPage();
        await page.goto(`${site}${base}notes/dados/`);
        await page.evaluate(async () => { await navigator.serviceWorker.ready; while (!(await caches.keys()).length) await new Promise((r) => setTimeout(r, 100)); });
        // Every script has another name now, in what names it too.
        const scripts = readdirSync(join(now, '_astro')).filter((f) => f.endsWith('.js'));
        const names = new Map(scripts.map((f) => [f, f.replace(/\.js$/, 'X.js')]));
        const pattern = new RegExp([...names.keys()].sort((a, b) => b.length - a.length).map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
        for (const dir of ['_astro', 'notes', 'code']) for (const f of readdirSync(join(now, dir), { recursive: true })) if (/\.(js|html|css)$/.test(f) && f !== 'sw.js' && !f.startsWith('runtimes')) { const p = join(now, dir, f); writeFileSync(p, readFileSync(p, 'utf8').replace(pattern, (m) => names.get(m))); }
        for (const [a, b] of names) renameSync(join(now, '_astro', a), join(now, '_astro', b));
        execFileSync(process.execPath, [fileURLToPath(new URL('../../scripts/offline.mjs', import.meta.url)), now]);
        await page.evaluate(async () => { const had = (await caches.keys()).length; await (await navigator.serviceWorker.getRegistration()).update(); while ((await caches.keys()).length === had) await new Promise((r) => setTimeout(r, 100)); await new Promise((r) => setTimeout(r, 500)); });
        const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /cópia de tudo/ }).click()]);
        assert.match(file.suggestedFilename(), /^notes-plus-.*\.json$/);
        assert.deepEqual(missed.filter((p) => p.includes('/_astro/')), []);
        await context.close();
      } finally { server.close(); rmSync(now, { recursive: true, force: true }); }
    });
  },
});
