// What every page has around it: the header that leads to the five environments, at every width; and that the interface is in
// Portuguese for everyone, also for who had chosen another language while there were others.
import assert from 'node:assert/strict';
import { newPage, saved, storeOf } from './editor.mjs';

export const header = ({ scenario, fresh, at }) => ({
  async header() {
    await Promise.all([
      scenario('Portuguese for everyone: an old choice of language is forgotten without an error, and nothing of a language is brought', async () => {
        for (const [chosen, locale] of [['ar', 'pt-BR'], ['ja', 'en-US'], ['nonsense', 'ar'], [null, 'zh-TW']]) {
          const context = await fresh({ locale });
          const page = await context.newPage();
          const brought = [];
          const wrong = [];
          page.on('request', (r) => { if (/words-[a-z]{2}|noto-/.test(r.url())) brought.push(r.url()); });
          page.on('pageerror', (e) => wrong.push(e.message));
          await page.goto(at('/sobre/'));
          if (chosen) await page.evaluate((c) => { localStorage.setItem('paulex.lang', c); localStorage.setItem('paulex.theme', 'dark'); }, chosen);
          for (const path of ['/', '/cursos/', '/biblioteca/', '/museu/', '/code/', '/notes/']) {
            await page.goto(at(path));
            await page.waitForLoadState('load');
            assert.deepEqual(await page.evaluate(() => [document.documentElement.lang, getComputedStyle(document.documentElement).direction, localStorage.getItem('paulex.lang')]), ['pt-BR', 'ltr', null], `${path} ${chosen} ${locale}`);
            if (chosen) assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark', 'the theme is another choice, and stays');
            assert.ok(await page.locator('h1').first().textContent());
            assert.equal(await page.locator('[data-lang], [data-lang-open], [hreflang]').count(), 0);
          }
          assert.deepEqual([brought, wrong], [[], []]);
          await context.close();
        }
      }),
      scenario('what the student wrote, in any writing, stays as it was written', async () => {
        const context = await fresh();
        const page = await context.newPage();
        await newPage(page, at);
        const text = 'Frações 分数 भिन्न كسور Дроби ½ ∑';
        await page.locator('.ed-doc').last().click();
        await page.keyboard.insertText(text);
        await saved(page);
        const before = await storeOf(page);
        await page.evaluate(() => localStorage.setItem('paulex.lang', 'ar'));
        await page.reload();
        await page.locator('.ed-doc', { hasText: 'Frações' }).waitFor();
        assert.ok((await page.locator('.ed-doc').last().innerText()).includes(text));
        assert.deepEqual(await storeOf(page), before);
        await context.close();
      }),
      scenario('the header: four doors, one marked; the search by click and by keyboard; the list of a phone; and the way into Notes+', async () => {
        const context = await fresh({ viewport: { width: 1280, height: 800 } });
        const page = await context.newPage();
        await page.goto(at('/'));
        assert.equal(await page.locator('.door:visible').count(), 4);
        assert.equal(await page.locator('.door[data-here]').count(), 0, 'the Home is none of them');
        for (const [door, path] of [['courses', '/cursos/'], ['museum', '/museu/'], ['code', '/code/']]) {
          await page.goto(at('/'));
          await page.locator(`.door[data-door=${door}]`).click();
          await page.waitForURL(`**${path}`);
          if (door !== 'courses') assert.equal(await page.locator('.door[aria-current=page]').getAttribute('data-door'), door);
        }
        await page.goto(at('/materias/fisica/'));
        assert.equal(await page.locator('.door[data-here]').getAttribute('data-door'), 'courses', 'a subject is a guide to the courses');
        const height = await page.locator('.edu-header').evaluate((el) => el.offsetHeight);
        assert.ok(height >= 64 && height <= 72);
        await page.mouse.wheel(0, 900);
        await page.waitForFunction(() => document.querySelector('.edu-header').hasAttribute('data-scrolled'));
        assert.deepEqual(await page.locator('.edu-header').evaluate((el) => [Math.round(el.getBoundingClientRect().top), el.offsetHeight]), [0, height]);
        const seek = page.locator('.seek');
        const open = () => seek.evaluate((el) => el.open);
        await seek.locator('summary').click();
        assert.ok(await open());
        await page.keyboard.press('Escape');
        assert.equal(await open(), false);
        assert.ok(await seek.locator('summary').evaluate((el) => el === document.activeElement));
        await page.keyboard.press('Enter');
        assert.ok(await open());
        await page.mouse.click(20, 700);
        assert.equal(await open(), false);
        await seek.locator('summary').click();
        await page.keyboard.type('python');
        await page.keyboard.press('Enter');
        await page.waitForURL('**/buscar/?q=python');
        await page.locator('.edu-header .open').click();
        await page.waitForURL('**/notes/');
        await context.close();
        const phone = await fresh({ viewport: { width: 390, height: 844 }, hasTouch: true });
        const small = await phone.newPage();
        await small.goto(at('/'));
        assert.equal(await small.locator('.door:visible').count(), 0);
        await small.locator('[data-burger]').tap();
        // Open, its two lines cross in the middle.
        await small.waitForFunction(() => { const i = document.querySelector('[data-burger] i'); return [getComputedStyle(i), getComputedStyle(i, '::after')].every((s) => { const m = new DOMMatrix(s.transform); return m.b !== 0 && m.e === 0 && m.f === 0 && s.translate === 'none'; }); });
        assert.equal(await small.locator('.door:visible').count(), 4);
        await small.keyboard.press('Escape');
        assert.equal(await small.locator('[data-burger]').getAttribute('aria-expanded'), 'false');
        assert.ok(await small.locator('[data-burger]').evaluate((el) => el === document.activeElement));
        await small.locator('[data-burger]').tap();
        await small.locator('.door[data-door=library]').tap();
        await small.waitForURL('**/biblioteca/');
        await phone.close();
      }),
      scenario('the institutional footer is the Home\'s; on every page the header\'s menu holds the theme, the policies and the licences', async () => {
        const context = await fresh({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
        const page = await context.newPage();
        const open = () => page.locator('.site-menu[open]').count();
        for (const path of ['/', '/cursos/', '/cursos/assistir/', '/biblioteca/', '/museu/', '/notes/', '/code/', '/sobre/', '/materias/fisica/']) {
          await page.goto(at(path));
          assert.equal(await page.locator('.edu-footer').count(), path === '/' ? 1 : 0, path);
          assert.equal(await page.locator('[data-site-menu]').count(), path === '/notes/' ? 0 : 1, path);
        }
        const summary = page.locator('[data-site-menu] > summary');
        for (const [path, theme] of [['/', 'light'], ['/museu/', 'dark']]) {
          await page.goto(at(path));
          await summary.click();
          await page.locator(`.site-pop [data-theme-set=${theme}]`).click();
          assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
          // Every control of a page says the same.
          assert.deepEqual([...new Set(await page.locator('[data-theme-set][aria-pressed=true]').evaluateAll((all) => all.map((b) => b.dataset.themeSet)))], [theme], path);
        }
        await page.keyboard.press('Escape');
        assert.equal(await open(), 0, 'Escape closes it');
        await summary.click();
        await page.mouse.click(5, 830);
        assert.equal(await open(), 0, 'a press outside closes it');
        // A place of the same page must not stay under the menu that led to it.
        await page.goto(at('/sobre/'));
        await summary.click();
        await page.locator('.site-pop a[href$="#privacidade"]').click();
        await page.waitForURL('**/sobre/#privacidade');
        assert.equal(await open(), 0, 'a link followed closes it');
        await page.goto(at('/cursos/'));
        await summary.click();
        await page.locator('.site-pop a[href$="#licencas"]').click();
        await page.waitForURL('**/sobre/#licencas');
        await context.close();
      }),
      scenario('every place fits every width, and nothing of the header overlaps', async () => {
        const wide = [];
        const paths = ['/', '/cursos/', '/biblioteca/', '/museu/', '/materias/fisica/', '/code/', '/notes/', '/notes/desafios/', '/notes/anotacoes/', '/notes/laboratorio/', '/notes/dados/'];
        await Promise.all([0, 1, 2].map(async (lane) => {
          const context = await fresh({ reducedMotion: 'reduce' });
          const page = await context.newPage();
          for (const path of paths.filter((_, i) => i % 3 === lane)) {
            await page.goto(at(path));
            for (const width of [320, 390, 768, 820, 1000, 1024, 1180, 1440]) {
              await page.setViewportSize({ width, height: 800 });
              const over = await page.evaluate(() => { const frame = document.querySelector('[data-notes] .nt-main'); return Math.max(document.documentElement.scrollWidth - innerWidth, frame ? frame.scrollWidth - frame.clientWidth : 0); });
              if (over > 0) wide.push(`${width} ${path} +${over}px`);
              const cut = await page.evaluate(() => { const bar = document.querySelector('.edu-header .inner'); return bar ? [...bar.querySelectorAll('.brand, .line > li, .actions > *')].filter((el) => el.offsetWidth && getComputedStyle(el).visibility !== 'hidden' && !el.closest('.nav:not([data-x])')?.matches('[style*=none]')).map((el) => el.getBoundingClientRect()).filter((b, i, all) => b.left < -1 || b.right > innerWidth + 1 || all.some((o, j) => j > i && b.top < o.bottom && o.top < b.bottom && b.left < o.right - 1 && o.left < b.right - 1)).length : 0; });
              if (cut) wide.push(`${width} ${path} header overlaps`);
            }
          }
          await context.close();
        }));
        assert.deepEqual(wide, []);
      }),
    ]);
  },
});
