// What leaves the notebook, what comes back, and the notebook without a connection.
import assert from 'node:assert/strict';
import { newPage, saved, storeOf } from './editor.mjs';

const read = async (download) => { const parts = []; for await (const c of await download.createReadStream()) parts.push(c); return Buffer.concat(parts); };
const exported = async (page, item) => {
  await page.getByRole('button', { name: 'Opções da página' }).click();
  await page.getByRole('menuitem', { name: 'Exportar…' }).click();
  const down = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: item }).click();
  const d = await down;
  return { name: d.suggestedFilename(), data: await read(d) };
};
const drawn = async (page) => {
  // The page goes on scrolling to the new block for a moment.
  const ink = page.locator('.ink').first();
  let box = await ink.boundingBox();
  for (let last = null; last !== box.y;) { last = box.y; await page.waitForTimeout(150); box = await ink.boundingBox(); }
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 260, box.y + 120, { steps: 12 });
  await page.mouse.up();
};
/** A page with a bit of everything: a title, words, a formula, a graph and a drawing. */
async function mixed(page, at) {
  await newPage(page, at, 'Parábolas');
  await page.keyboard.type('## Vértice');
  await page.keyboard.press('Enter');
  await page.keyboard.type('O ponto <mais alto> & único.');
  await page.keyboard.press('Enter');
  for (const what of ['/grafico', '/desenho']) { await page.keyboard.type(what); await page.getByRole('option').first().waitFor(); await page.keyboard.press('Enter'); await page.locator('.ed-pop.ed-list').waitFor({ state: 'detached' }); }
  await page.locator('.ink').waitFor();
  await page.waitForFunction(() => document.querySelector('.ink canvas').width > 0);
  await drawn(page);
  await saved(page);
}

export const groups = ({ scenario, fresh, at, connection }) => ({
  async out() {
    await scenario('a page leaves as Markdown, text, HTML, SVG and PNG; the HTML runs nothing and asks for nothing', async () => {
      const context = await fresh();
      const page = await context.newPage();
      await mixed(page, at);
      const md = await exported(page, /Markdown/);
      assert.equal(md.name, 'Parábolas.md');
      assert.match(md.data.toString(), /# Parábolas[\s\S]*Vértice[\s\S]*O ponto/);
      assert.match((await exported(page, /Texto/)).data.toString(), /O ponto <mais alto> & único\./);
      const html = (await exported(page, /Página da web/)).data.toString();
      assert.match(html, /default-src 'none'/);
      assert.ok(html.includes('&lt;mais alto&gt; &amp;') && !/<script|https?:\/\/(?!www\.w3\.org)/.test(html));
      assert.equal((html.match(/<svg/g) ?? []).length, 2, 'the graph and the drawing');
      const svg = (await exported(page, /SVG/)).data.toString();
      assert.match(svg, /^<svg[\s\S]*<path/);
      assert.ok(!svg.includes('var(') && !svg.includes('currentColor'), 'colours of its own');
      const png = (await exported(page, /PNG/)).data;
      assert.equal(png.subarray(1, 4).toString(), 'PNG');
      assert.equal(png.readUInt32BE(16), 1600, 'twice the width of the block');
      // The printed page is a clean copy: only it is there while the browser prints.
      await page.evaluate(() => { window.print = () => { window.printed = document.querySelector('.nb-print').shadowRoot.textContent; }; });
      await page.getByRole('button', { name: 'Opções da página' }).click();
      await page.getByRole('menuitem', { name: 'Exportar…' }).click();
      await page.getByRole('menuitem', { name: /PDF/ }).click();
      await page.waitForFunction(() => window.printed?.includes('O ponto'));
      await page.emulateMedia({ media: 'print' });
      assert.deepEqual(await page.evaluate(() => [...document.body.children].filter((e) => e.checkVisibility()).map((e) => e.className)), ['nb-print']);
      if (page.context().browser().browserType().name() === 'chromium') assert.ok((await page.pdf({ format: 'A4' })).length > 5000);
      else assert.ok(await page.locator('.nb-print').evaluate((el) => el.offsetHeight > 200 && el.shadowRoot.textContent.includes('O ponto')));
      await page.emulateMedia({ media: 'screen' });
      await page.evaluate(() => dispatchEvent(new Event('afterprint')));
      await page.locator('.nb-print').waitFor({ state: 'detached' });
      await context.close();
    });
    await scenario('everything is saved in one file and comes back in another browser; again, it changes nothing', async () => {
      const one = await fresh();
      const page = await one.newPage();
      await mixed(page, at);
      await page.goto(at('/notes/dados/'));
      const down = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Baixar uma cópia de tudo' }).click();
      const d = await down;
      assert.match(d.suggestedFilename(), /^notes-plus-\d{4}-\d\d-\d\d\.json$/);
      const file = { name: 'copia.json', mimeType: 'application/json', buffer: await read(d) };
      const ink = await storeOf(page, 'strokes');
      await one.close();
      const two = await fresh();
      const other = await two.newPage();
      await other.goto(at('/notes/dados/'));
      const bring = async (f, says) => { await other.locator('input[type=file]').setInputFiles(f); await other.getByText(says).waitFor(); await other.reload(); };
      await bring({ ...file, buffer: Buffer.from('{"oi":1}') }, 'não é uma cópia do Notes+');
      await bring({ ...file, buffer: file.buffer.subarray(0, file.buffer.length / 2) }, 'não é uma cópia do Notes+');
      assert.equal((await storeOf(other, 'pages')).length, 0);
      await bring(file, '1 página trazida.');
      assert.deepEqual(await storeOf(other, 'strokes'), ink);
      await bring(file, '1 já estava igual.');
      assert.equal((await storeOf(other, 'pages')).length, 1);
      await other.goto(at('/notes/anotacoes/'));
      await other.getByRole('link', { name: /Parábolas/ }).first().click();
      await other.getByText('O ponto <mais alto> & único.').waitFor();
      await two.close();
    });
    await scenario('a text comes in as a page; what could run in it does not', async () => {
      const context = await fresh();
      const page = await context.newPage();
      await page.goto(at('/notes/anotacoes/'));
      const bring = async (name, text) => {
        await page.locator('[data-new-kind]').click();
        const chosen = page.waitForEvent('filechooser');
        await page.getByRole('menuitem', { name: /Trazer um texto/ }).click();
        await (await chosen).setFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
      };
      await bring('aula.md', '# Leis de Newton\n\nA **primeira** lei.\n\n- [x] ler\n\n$$F = ma$$\n');
      await page.getByText('primeira').waitFor();
      assert.equal(await page.locator('.ed-title').inputValue(), 'Leis de Newton');
      assert.equal(await page.locator('.ed-doc strong').innerText(), 'primeira');
      await bring('site.html', '<title>Do site</title><script>window.ran=1</script><p onclick="ran=1">Oi <a href="javascript:ran=1">link</a><img src=x onerror="window.ran=1"></p><iframe src="https://example.com"></iframe>');
      await page.getByText('Oi link').waitFor();
      assert.equal(await page.evaluate(() => window.ran), undefined);
      assert.equal(await page.locator('.ed-doc :is(a, iframe, script, [onclick])').count(), 0);
      await context.close();
    });
  },
  async offline() {
    await scenario('without a connection: pages never opened open, the notebook writes and keeps, and nothing stale is shown with one', async () => {
      const context = await fresh({ serviceWorkers: 'allow' });
      const page = await context.newPage();
      await page.goto(at('/notes/'));
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
      // A language is kept from its first use.
      await page.evaluate(() => localStorage.setItem('paulex.lang', 'ja'));
      await page.goto(at('/notes/'));
      await page.waitForFunction(() => document.documentElement.lang === 'ja' && !document.documentElement.hasAttribute('data-words'));
      await page.waitForFunction(async () => { for (const key of await caches.keys()) for (const r of await (await caches.open(key)).keys()) if (/words-ja-settings/.test(r.url)) return true; return false; });
      await page.evaluate(() => localStorage.setItem('paulex.lang', 'pt-BR'));
      connection.up = false;
      try {
        await page.evaluate(() => { localStorage.setItem('paulex.lang', 'ja'); localStorage.setItem('paulex.theme', 'dark'); });
        await page.goto(at('/notes/dados/'));
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
        await page.waitForFunction(() => !document.documentElement.hasAttribute('data-words'));
        assert.match(await page.locator('h1').textContent(), /[\u3040-\u9fff]/);
        await page.evaluate(() => localStorage.setItem('paulex.lang', 'pt-BR'));
        await newPage(page, at, 'No ônibus');
        await page.keyboard.type('Escrito sem internet. $x^2$ ');
        await saved(page);
        await page.reload();
        await page.getByText('Escrito sem internet.').waitFor();
        await page.locator('.ed-doc .katex, .ed-doc math').first().waitFor();
        await page.goto(at('/notes/laboratorio/'));
        await page.getByRole('heading', { level: 1 }).waitFor();
        await page.goto(at('/notes/simulado/?x=1'));
        await page.getByRole('heading', { level: 1 }).waitFor();
        assert.equal(await page.evaluate(() => document.fonts.ready.then(() => [...document.fonts].some((f) => /Geist/.test(f.family) && f.status === 'loaded'))), true);
      } finally { connection.up = true; }
      // With a connection the page comes from the site, not from what was kept.
      const answer = await page.goto(at('/notes/'));
      assert.equal(answer.status(), 200);
      const kept = await page.evaluate(async () => { const c = await caches.open((await caches.keys())[0]); const all = await c.keys(); return all.map((r) => new URL(r.url)).every((u) => u.origin === location.origin); });
      assert.ok(kept);
      await context.close();
    });
  },
});
