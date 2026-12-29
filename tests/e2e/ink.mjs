// Writing by hand, end to end. The pen here is the browser's own Pointer Events, made by the test: it proves what the
// page does with them. It does not prove how an iPad with an Apple Pencil feels; docs/notes-ipad.md is for that.
import assert from 'node:assert/strict';
import { newPage, pagesOf, saved, storeOf } from './editor.mjs';

/** A pointer drawn through points given in fractions of the surface; `end` may be cancelled by the system. */
const hand = (page, points, { type = 'pen', id = 7, buttons = 1, end = 'pointerup', pressure = 0.6, at = 0, down = true } = {}) => page.evaluate(async ({ points, type, id, buttons, end, pressure, at, down }) => {
  const el = document.querySelectorAll('.ink')[at];
  const r = el.getBoundingClientRect();
  const fire = (name, [x, y], i, held) => el.dispatchEvent(new PointerEvent(name, { bubbles: true, cancelable: true, composed: true, pointerId: id, pointerType: type, isPrimary: true, clientX: r.left + x * r.width, clientY: r.top + y * r.height, button: name === 'pointermove' ? -1 : buttons === 32 ? 5 : 0, buttons: held, pressure: held ? pressure * (0.6 + 0.4 * Math.sin(i)) : 0, tiltX: type === 'pen' ? 30 : 0, tiltY: 0 }));
  if (down) fire('pointerdown', points[0], 0, buttons);
  for (const [i, p] of points.slice(1).entries()) { fire('pointermove', p, i + 1, buttons); if (i % 8 === 0) await new Promise(requestAnimationFrame); }
  if (end) fire(end, points.at(-1), 0, 0);
}, { points, type, id, buttons, end, pressure, at, down });
const line = (x1, y1, x2, y2, n = 24) => Array.from({ length: n + 1 }, (_, i) => [x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
const strokes = async (page) => { await saved(page); return (await storeOf(page, 'strokes')).sort((a, b) => a.order - b.order); };
const span = (s) => { const x = s.points.filter((_, i) => i % 6 === 0); const y = s.points.filter((_, i) => i % 6 === 1); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
/** How many pixels of the lower canvas have ink. */
const inked = (page, at = 0) => page.evaluate((at) => { const c = document.querySelectorAll('.ink')[at].querySelector('canvas'); const o = new OffscreenCanvas(c.width, c.height).getContext('2d', { willReadFrequently: true }); o.drawImage(c, 0, 0); const d = o.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; }, at);
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b}`);
const hold = (page, name) => page.getByRole('toolbar', { name: 'Escrita à mão' }).getByRole('button', { name, exact: true }).click();
async function withInk(page, at) {
  await newPage(page, at, 'Tinta');
  await page.keyboard.type('/escrita');
  await page.getByRole('option').first().waitFor();
  await page.keyboard.press('Enter');
  await page.locator('.ink').waitFor();
  await page.waitForFunction(() => document.querySelector('.ink canvas').width > 0);
}
const kind = async (page, at, name) => {
  await page.goto(at('/notes/anotacoes/'));
  await page.locator('[data-new-kind]').click();
  await page.getByRole('menuitem', { name }).click();
  await page.locator('.ink').first().waitFor();
  await page.waitForFunction(() => document.querySelector('.ink canvas').width > 0);
};

export const groups = ({ scenario, fresh, at }) => ({
  async ink() {
  await scenario('ink: a pen writes with pressure and tilt; the palm does not; a cancelled pen keeps its line; all of it stays', async () => {
    const context = await fresh({ hasTouch: true });
    const page = await context.newPage();
    await withInk(page, at);
    await hand(page, line(0.1, 0.2, 0.6, 0.3));
    await hand(page, line(0.3, 0.8, 0.5, 0.9), { type: 'touch', id: 21 }); // a palm, right after
    await hand(page, line(0.1, 0.5, 0.6, 0.5), { end: 'pointercancel' });
    const list = await strokes(page);
    assert.equal(list.length, 2);
    const [x1, y1, x2] = span(list[0]);
    near(x1, 80, 3, 'start'); near(x2, 480, 6, 'end');
    const force = list[0].points.filter((_, i) => i % 6 === 2);
    assert.ok(Math.max(...force) - Math.min(...force) > 0.05, 'pressure varies');
    assert.equal(list[0].points[3], 30);
    assert.ok(y1 > 0);
    const before = await inked(page);
    assert.ok(before > 200);
    await page.reload();
    await page.waitForFunction(() => document.querySelector('.ink canvas')?.width > 0);
    await page.waitForTimeout(200);
    near(await inked(page), before, before * 0.05, 'the same ink after opening again');
    await context.close();
  });

  await scenario('ink: with no pen a finger writes once the area is awake; after a pen it only moves the page, or as chosen', async () => {
    const context = await fresh({ hasTouch: true });
    const page = await context.newPage();
    await withInk(page, at);
    await hand(page, line(0.1, 0.2, 0.5, 0.2), { type: 'touch', id: 21 }); // asleep: a tap only wakes it
    await hand(page, line(0.1, 0.3, 0.5, 0.3), { type: 'touch', id: 21 });
    assert.equal((await strokes(page)).length, 1);
    assert.equal(await page.locator('.ink').evaluate((el) => getComputedStyle(el).touchAction), 'none');
    await hand(page, line(0.1, 0.4, 0.5, 0.4));
    await page.waitForTimeout(650);
    await hand(page, line(0.1, 0.6, 0.5, 0.6), { type: 'touch', id: 22 });
    assert.equal((await strokes(page)).length, 2);
    assert.notEqual(await page.locator('.ink').evaluate((el) => getComputedStyle(el).touchAction), 'none');
    await hold(page, 'Mais da escrita à mão');
    await page.getByRole('menuitem', { name: 'O dedo sempre escreve' }).or(page.getByRole('menuitemcheckbox', { name: 'O dedo sempre escreve' })).or(page.getByRole('menuitemradio', { name: 'O dedo sempre escreve' })).click();
    await hand(page, line(0.1, 0.7, 0.5, 0.7), { type: 'touch', id: 23 });
    assert.equal((await strokes(page)).length, 3);
    // A second finger takes back the line of the first.
    await hand(page, line(0.1, 0.8, 0.2, 0.8, 3), { type: 'touch', id: 24, end: null });
    await hand(page, line(0.5, 0.8, 0.5, 0.7, 3), { type: 'touch', id: 25 });
    await hand(page, [[0.2, 0.8]], { type: 'touch', id: 24, down: false });
    assert.equal((await strokes(page)).length, 3);
    await context.close();
  });

  await scenario('ink: erasers, whole and in part, the end of a pen, and undo of each', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await withInk(page, at);
    await hand(page, line(0.1, 0.3, 0.8, 0.3));
    await hand(page, line(0.1, 0.6, 0.8, 0.6));
    const full = await inked(page);
    await hold(page, 'Borracha');
    await hold(page, 'Borracha');
    await page.getByRole('radio', { name: 'Só onde passar' }).click();
    await page.keyboard.press('Escape');
    await hand(page, line(0.45, 0.15, 0.45, 0.45));
    let list = await strokes(page);
    assert.equal(list.length, 3, 'one line became two');
    await hold(page, 'Borracha');
    await page.getByRole('radio', { name: 'O traço inteiro' }).click();
    await page.keyboard.press('Escape');
    await hold(page, 'Caneta');
    await hand(page, line(0.3, 0.5, 0.3, 0.7), { buttons: 32 }); // turned around
    assert.equal((await strokes(page)).length, 2);
    await page.locator('.ink').focus();
    await page.keyboard.press('Control+z');
    assert.equal((await strokes(page)).length, 3);
    await page.keyboard.press('Control+z');
    list = await strokes(page);
    assert.equal(list.length, 2);
    near(await inked(page), full, full * 0.02, 'as it was');
    await page.keyboard.press('Control+Shift+z');
    assert.equal((await strokes(page)).length, 3);
    await context.close();
  });

  await scenario('ink: the lasso moves, grows, copies, recolours and deletes; the keyboard does too', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await withInk(page, at);
    await hand(page, line(0.2, 0.3, 0.4, 0.4));
    await hand(page, line(0.7, 0.3, 0.8, 0.4));
    await hold(page, 'Laço');
    await hand(page, [[0.15, 0.2], [0.45, 0.2], [0.45, 0.5], [0.15, 0.5], [0.15, 0.22]]);
    const sel = page.getByRole('group', { name: '1 traço selecionado' });
    await sel.waitFor();
    const was = span((await strokes(page))[0]);
    const box = await sel.boundingBox();
    const scale = 800 / (await page.locator('.ink').boundingBox()).width;
    await page.mouse.move(box.x + 6, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 46, box.y + box.height / 2 + 30, { steps: 5 });
    await page.mouse.up();
    let now = span((await strokes(page)).find((s) => span(s)[2] < 480));
    near(now[0] - was[0], 40 * scale, 1.5, 'moved across'); near(now[1] - was[1], 30 * scale, 1.5, 'moved down');
    const grip = await sel.getByRole('button', { name: 'Mudar o tamanho' }).boundingBox();
    await page.mouse.move(grip.x + 22, grip.y + 22);
    await page.mouse.down();
    await page.mouse.move(grip.x + 62, grip.y + 40, { steps: 5 });
    await page.mouse.up();
    const big = (await strokes(page)).map(span).sort((a, b) => a[0] - b[0])[0];
    assert.ok(big[2] - big[0] > (now[2] - now[0]) * 1.15, 'larger');
    await page.getByRole('button', { name: 'Mudar a cor' }).click();
    await page.getByRole('menuitem', { name: 'Azul' }).click();
    assert.deepEqual((await strokes(page)).map((s) => s.color).sort(), ['blue', 'ink']);
    await page.locator('.ink').focus();
    await page.keyboard.press('Control+d');
    assert.equal((await strokes(page)).length, 3);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Control+x');
    assert.equal((await strokes(page)).length, 2);
    await page.keyboard.press('Control+v');
    assert.equal((await strokes(page)).length, 3);
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    assert.equal((await strokes(page)).length, 0);
    await page.keyboard.press('Control+z');
    assert.equal((await strokes(page)).length, 3);
    await context.close();
  });

  await scenario('ink: shapes, a ruler that guides the pen, text on the sheet; the paper changes and the strokes do not', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await withInk(page, at);
    await hold(page, 'Formas');
    await hold(page, 'Formas');
    await page.getByRole('radio', { name: 'Retângulo' }).click();
    await page.keyboard.press('Escape');
    await hand(page, line(0.1, 0.1, 0.3, 0.3));
    assert.deepEqual(span((await strokes(page))[0]).map(Math.round), [80, 32, 240, 96]);
    await hold(page, 'Texto');
    await page.locator('.ink').click({ position: { x: 300, y: 60 } });
    await page.getByRole('textbox', { name: 'Texto na folha' }).fill('v₀ = 3 m/s');
    await page.keyboard.press('Enter');
    assert.equal((await strokes(page)).at(-1).text, 'v₀ = 3 m/s');
    await hold(page, 'Régua');
    const ruler = page.getByRole('slider', { name: /^Régua/ });
    await ruler.focus();
    for (let i = 0; i < 10; i++) await page.keyboard.press('Shift+ArrowRight');
    assert.equal(await ruler.getAttribute('aria-valuetext'), '10 graus');
    await hold(page, 'Caneta');
    const along = await page.evaluate(() => { const [r, i] = [document.querySelector('.ink-ruler'), document.querySelector('.ink').getBoundingClientRect()]; const b = r.getBoundingClientRect(); const a = (10 * Math.PI) / 180; const up = r.offsetHeight / 2 + 4; const c = [b.left + b.width / 2 + Math.sin(a) * up, b.top + b.height / 2 - Math.cos(a) * up]; return [-120, -60, 0, 60, 120].map((d, n) => [(c[0] + Math.cos(a) * d + (n % 2) * 3 - i.left) / i.width, (c[1] + Math.sin(a) * d - (n % 2) * 6 - i.top) / i.height]); });
    await hand(page, along);
    const ruled = (await strokes(page)).at(-1).points;
    const [dx, dy] = [ruled.at(-6) - ruled[0], ruled.at(-5) - ruled[1]];
    near((Math.atan2(dy, dx) * 180) / Math.PI, 10, 0.2, 'the angle of the ruler');
    for (let i = 0; i < ruled.length; i += 6) near((ruled[i] - ruled[0]) * dy - (ruled[i + 1] - ruled[1]) * dx, 0, 1, 'straight');
    const before = JSON.stringify(await strokes(page));
    await hold(page, 'Papel');
    await page.getByRole('radio', { name: 'Quadriculado' }).click();
    await page.getByRole('radio', { name: 'Sempre escuro' }).click();
    await page.keyboard.press('Escape');
    assert.equal(JSON.stringify(await strokes(page)), before);
    assert.notEqual(await page.locator('.ink').evaluate((el) => getComputedStyle(el).backgroundColor), await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
    const node = (await pagesOf(page))[0].content.doc.content.find((n) => n.type === 'ink');
    assert.deepEqual([node.attrs.paper, node.attrs.tone], ['grid', 'dark']);
    await context.close();
  });

  await scenario('ink: turning the tablet and leaving at once lose nothing; a copied block has ink of its own', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await page.setViewportSize({ width: 1180, height: 820 });
    await withInk(page, at);
    await hand(page, line(0.1, 0.2, 0.9, 0.8, 60));
    const points = JSON.stringify((await strokes(page))[0].points);
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.waitForTimeout(300);
    assert.ok(await inked(page) > 200);
    const fits = await page.evaluate(() => { const c = document.querySelector('.ink canvas'); const r = c.getBoundingClientRect(); return Math.abs(c.width - r.width * devicePixelRatio) < 2; });
    assert.ok(fits, 'the picture has the density of the screen');
    assert.equal(JSON.stringify((await strokes(page))[0].points), points);
    // The block, duplicated from its handle.
    await page.locator('.ink').hover();
    await page.locator('.ed-handle').click();
    await page.getByRole('menuitem', { name: 'Duplicar' }).click();
    await page.waitForFunction(() => document.querySelectorAll('.ink').length === 2);
    await page.waitForTimeout(300);
    let list = await strokes(page);
    assert.equal(list.length, 2);
    assert.notEqual(list[0].surface, list[1].surface);
    await hold(page, 'Borracha');
    await hand(page, line(0.4, 0.2, 0.6, 0.8), { at: 1 });
    list = await strokes(page);
    assert.equal(list.length, 1, 'only the copy lost its line');
    // Written and left in the same breath.
    await hold(page, 'Caneta');
    await hand(page, line(0.1, 0.9, 0.5, 0.9, 12));
    await page.goto(at('/notes/'));
    await page.goto(at('/notes/anotacoes/'));
    await page.waitForTimeout(400);
    assert.equal((await storeOf(page, 'strokes')).length, 2);
    await context.close();
  });
  },

  async sheets() {
  await scenario('notebook: sheets are added, moved, deleted and brought back; each keeps its strokes', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await kind(page, at, 'Caderno');
    await hand(page, line(0.2, 0.1, 0.6, 0.1));
    await page.getByRole('button', { name: 'Adicionar folha' }).click();
    await page.getByText('Folha 2 de 2').waitFor();
    await page.waitForFunction(() => document.querySelectorAll('.ink')[1].querySelector('canvas').width > 0);
    await hand(page, line(0.2, 0.2, 0.6, 0.2), { at: 1 });
    await hand(page, line(0.2, 0.3, 0.6, 0.3), { at: 1 });
    assert.equal((await strokes(page)).length, 3);
    const ids = async () => (await pagesOf(page))[0].content.sheets.map((s) => s.surface);
    const [a, b] = await ids();
    await page.getByRole('button', { name: 'Opções da folha' }).nth(1).click();
    await page.getByRole('menuitem', { name: 'Mover para cima' }).click();
    await saved(page);
    await page.waitForTimeout(700);
    assert.deepEqual(await ids(), [b, a]);
    await page.getByRole('button', { name: 'Opções da folha' }).first().click();
    await page.getByRole('menuitem', { name: 'Apagar folha' }).click();
    await page.getByText('Folha 1 de 1').waitFor();
    await page.getByRole('button', { name: 'Desfazer' }).last().click();
    await page.getByText('Folha 1 de 2').waitFor();
    await page.waitForTimeout(700);
    await page.reload();
    await page.getByText('Folha 1 de 2').waitFor();
    await page.waitForFunction(() => document.querySelector('.ink canvas').width > 0);
    await page.waitForTimeout(200);
    assert.ok(await inked(page) > 200);
    assert.equal((await strokes(page)).length, 3);
    // Larger, by the button: the sheet grows and is drawn again at the new size.
    const w = (await page.locator('.ink').first().boundingBox()).width;
    await page.getByRole('button', { name: 'Ampliar' }).click();
    await page.waitForTimeout(300);
    near((await page.locator('.ink').first().boundingBox()).width, w * 1.25, 2, 'zoom');
    await context.close();
  });

  await scenario('board: no edges; it moves, zooms and shows all that is drawn', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await kind(page, at, 'Quadro livre');
    await hand(page, line(0.2, 0.3, 0.5, 0.5));
    const box = await page.locator('.ink').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(1500, 900);
    await page.waitForTimeout(150);
    assert.ok(await inked(page) < 5, 'out of sight');
    await hand(page, line(0.2, 0.3, 0.5, 0.5));
    const list = await strokes(page);
    near(span(list[1])[0] - span(list[0])[0], 1500, 2, 'further on the same board');
    await page.getByRole('button', { name: 'Ver tudo' }).click();
    await page.waitForTimeout(100);
    assert.notEqual(await page.locator('.ink-zoom output').textContent(), '100%');
    assert.ok(await inked(page) > 200);
    await page.reload();
    await page.waitForFunction(() => document.querySelector('.ink canvas')?.width > 0);
    await page.waitForTimeout(300);
    assert.ok(await inked(page) > 200, 'opens where the drawing is');
    await context.close();
  });
  },
});
