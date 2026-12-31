// The museum: the plan leads to the rooms, a room and an object are an address, the models do what they say, and it stands without script.
import assert from 'node:assert/strict';
import { pagesOf } from './editor.mjs';

const ROOMS = ['sistema-solar', 'historia-computacao', 'linguagens', 'aviacao-brasileira', 'dinossauros', 'atomo'];
export const groups = ({ scenario, fresh, at }) => {
  const open = async (path, options = {}) => {
    const context = await fresh({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', ...options });
    const page = await context.newPage();
    await page.goto(at(path));
    await page.locator('[data-museum][data-live]').waitFor();
    return { context, page };
  };
  const room = (page) => page.locator('[data-room]:visible');
  return {
    async museum() {
      await scenario('museum: a door opens its room without a reload, and going back returns to the plan and to where one was', async () => {
        const { context, page } = await open('/museu/');
        await page.evaluate(() => { window.same = true; });
        assert.equal(await room(page).count(), 0);
        assert.equal(await page.locator('.mu-plan a').count(), ROOMS.length);
        const door = page.locator('.mu-plan [data-at="dinossauros"] a');
        await door.scrollIntoViewIfNeeded();
        const y = await page.evaluate(() => scrollY);
        await door.click();
        assert.match(page.url(), /\/museu\/\?exposicao=dinossauros$/);
        assert.equal(await room(page).getAttribute('data-room'), 'dinossauros');
        assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Dinossauros');
        assert.match(await page.title(), /^Dinossauros \| Museu/);
        await page.locator('[data-room]:visible [data-see]').nth(1).click();
        assert.match(page.url(), /\?exposicao=dinossauros&objeto=triceratops$/);
        assert.equal(await page.locator('[data-object]:visible').count(), 1);
        assert.match(await page.locator('[data-object]:visible dl').innerText(), /Domínio público nos Estados Unidos/);
        await page.locator('[data-back]:visible').click();
        assert.match(page.url(), /\?exposicao=dinossauros$/);
        await page.goBack(); await page.goBack(); await page.goBack();
        assert.match(page.url(), /\/museu\/$/);
        assert.equal(await room(page).count(), 0);
        await page.waitForFunction((want) => Math.abs(scrollY - want) < 4, y);
        assert.ok(await page.evaluate(() => window.same));
        await context.close();
      });
      await scenario('museum: an address shared opens the room or the object, and an unknown one says so and shows the plan', async () => {
        for (const id of ROOMS) { const { context, page } = await open(`/museu/?exposicao=${id}`); assert.equal(await room(page).getAttribute('data-room'), id); await context.close(); }
        const { context, page } = await open('/museu/?exposicao=sistema-solar&objeto=saturno#sistema-solar');
        assert.equal(await page.locator('[data-object]:visible').getAttribute('data-object'), 'saturno');
        assert.match(page.url(), /objeto=saturno$/);
        await page.goto(at('/museu/?exposicao=%3Cscript%3E')); await page.locator('[data-live]').waitFor();
        assert.ok(await page.locator('[data-gone]').isVisible()); assert.ok(await page.locator('.mu-plan').isVisible());
        await page.goto(at('/museu/?exposicao=atomo&objeto=saturno')); await page.locator('[data-live]').waitFor();
        assert.equal(await room(page).getAttribute('data-room'), 'atomo');
        await context.close();
      });
      await scenario('museum: the planets move while they are seen, and stop when asked, when out of sight and when the room is left', async () => {
        const { context, page } = await open('/museu/?exposicao=sistema-solar');
        const days = async () => Number((await page.locator('[data-days]').textContent()).replace(/\D/g, ''));
        const where = () => page.locator('[data-planet="terra"].mu-planet').getAttribute('transform');
        await page.locator('[data-desk]:visible').waitFor();
        await page.locator('[data-speed]').selectOption('365.25');
        const first = await where();
        await page.locator('[data-play]').click();
        await page.waitForFunction(() => Number(document.querySelector('[data-days]').textContent.replace(/\D/g, '')) > 400);
        assert.match(await page.locator('[data-laps]').textContent(), /^[1-9]\d* voltas? completas?/);
        assert.notEqual(await where(), first);
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(400);
        const away = await days(); await page.waitForTimeout(500);
        assert.equal(await days(), away, 'out of sight it rests');
        await page.locator('[data-play]').scrollIntoViewIfNeeded();
        await page.waitForFunction((n) => Number(document.querySelector('[data-days]').textContent.replace(/\D/g, '')) > n, away);
        await page.locator('[data-play]').click();
        const stopped = await days(); await page.waitForTimeout(300);
        assert.equal(await days(), stopped);
        await page.locator('[data-pick="netuno"]').click();
        assert.match(await page.locator('[data-facts]').innerText(), /4\.49\d milhões de km/);
        await page.locator('[data-scale]').selectOption('near');
        assert.match(await page.locator('[data-facts]').innerText(), /fora deste desenho/);
        await context.close();
      });
      await scenario('museum: the engine adds, spoils every line after an error, and never goes past its wheels', async () => {
        const { context, page } = await open('/museu/?exposicao=historia-computacao');
        await page.locator('[data-turn="10"]').click();
        const line = () => page.locator('[data-lines] tr').last().innerText();
        assert.match(await line(), /11\s+66\s+66/);
        await page.locator('[data-slip]').click(); await page.locator('[data-turn="1"]').click();
        assert.equal(await page.locator('[data-lines] [data-wrong]').count(), 2);
        assert.ok(await page.locator('[data-spoiled]').isVisible());
        await page.locator('[data-table]').selectOption('cannonballs');
        for (let i = 0; i < 12 && await page.locator('[data-turn="10"]').isEnabled(); i++) await page.locator('[data-turn="10"]').click();
        assert.ok(await page.locator('[data-turn="1"]').isDisabled());
        assert.ok(Number((await page.locator('[data-lines] tr').last().locator('td').first().innerText()).replace(/\D/g, '')) <= 99_999);
        await context.close();
      });
      await scenario('museum: the balloon, the ruler, the programs and the gold foil answer', async () => {
        const { context, page } = await open('/museu/?exposicao=aviacao-brasileira');
        const says = (k) => page.locator(`[data-says="${k}"]`).innerText();
        await page.locator('[data-craft-of="six"]').click();
        assert.equal(await says('fate'), 'Fica em equilíbrio');
        await page.locator('[data-in="gas"]').selectOption('illuminating');
        assert.equal(await says('fate'), 'Não sai do chão');
        await page.goto(at('/museu/?exposicao=dinossauros')); await page.locator('[data-tall]').waitFor();
        await page.locator('[data-tall]').fill('2');
        assert.match(await page.locator('[data-people]').last().innerText(), /^20 pessoas/);
        await page.goto(at('/museu/?exposicao=linguagens')); await page.locator('[data-step="add"]').click();
        assert.equal(await page.locator('[data-lit]').count(), 4);
        await page.goto(at('/museu/?exposicao=atomo'));
        const counted = async () => (await page.locator('[data-counted]').allInnerTexts()).map(Number);
        await page.locator('[data-fire]').click();
        await page.waitForFunction(() => [...document.querySelectorAll('[data-counted]')].reduce((n, x) => n + Number(x.textContent), 0) === 40);
        assert.ok((await counted())[1] > 0, 'a nucleus turns some');
        await page.locator('[data-kind="spread"]').click(); await page.locator('[data-fire]').click();
        await page.waitForFunction(() => [...document.querySelectorAll('[data-counted]')].reduce((n, x) => n + Number(x.textContent), 0) === 40);
        assert.deepEqual(await counted(), [40, 0, 0], 'spread charge turns none');
        await context.close();
      });
      await scenario('museum: a room starts one page in the notebook, with its address, and the second time opens the same one', async () => {
        const { context, page } = await open('/museu/?exposicao=atomo');
        const start = async () => { await page.locator('[data-note]:visible').click(); await page.locator('.nt-toast button').waitFor(); assert.equal(await page.locator('.nt-toast').count(), 1, 'one thing is said'); await page.locator('.nt-toast button').click(); await page.waitForURL(/\/notes\/anotacoes\/#/); };
        await start();
        const pages = await pagesOf(page);
        assert.equal(pages.length, 1);
        assert.ok(JSON.stringify(pages[0]).includes('?exposicao=atomo'));
        await page.goto(at('/museu/?exposicao=atomo')); await start();
        assert.equal((await pagesOf(page)).length, 1);
        await context.close();
      });
      await scenario('museum: without script every room, label and table is there, and the doors lead to them', async () => {
        const context = await fresh({ viewport: { width: 1200, height: 900 }, javaScriptEnabled: false });
        const page = await context.newPage();
        await page.goto(at('/museu/'));
        assert.equal(await page.locator('[data-room]:visible').count(), ROOMS.length);
        assert.equal(await page.locator('[data-desk]:visible, [data-doing]:visible').count(), 0, 'no control that would do nothing');
        assert.ok(await page.locator('[data-object] dl:visible').count() >= 24);
        assert.equal(await page.locator('.mu-plan a').first().getAttribute('href').then((h) => h.replace(/^\/pexis-academy/, '')), '/museu/?exposicao=sistema-solar#sistema-solar');
        await context.close();
      });
    },
  };
};
