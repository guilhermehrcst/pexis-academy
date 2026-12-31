// The interface in its 15 languages, and the header that carries it: choosing, keeping, falling back, right to left, narrow and
// wide, without a connection; and that nothing of it touches what the student wrote or what the lessons say.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGUAGES } from '../../src/i18n/languages.ts';
import { newPage, saved, storeOf } from './editor.mjs';

const words = (code, part) => JSON.parse(readFileSync(new URL(`../../src/locales/${code}/${part}.json`, import.meta.url), 'utf8'));
const others = LANGUAGES.map((l) => l.code).filter((code) => code !== 'pt-BR');
const shown = (page) => page.waitForFunction(() => !document.documentElement.hasAttribute('data-words') && document.readyState === 'complete');
const lang = (page) => page.evaluate(() => [document.documentElement.lang, document.documentElement.dir, localStorage.getItem('paulex.lang')]);

export const languages = ({ scenario, fresh, at }) => {
  /** A context that has already chosen. */
  const chosen = async (code, options = {}) => {
    const context = await fresh(options);
    await context.addInitScript((c) => { if (location.protocol === 'http:' && !localStorage.getItem('paulex.lang')) localStorage.setItem('paulex.lang', c); }, code);
    return context;
  };
  return {
    async languages() {
      await Promise.all([
        scenario('each language is chosen in the footer, changes the page at once and stays, also in Notes+', async () => {
          const context = await fresh();
          const page = await context.newPage();
          await page.goto(at('/'));
          for (const code of [...others, 'pt-BR']) {
            await page.locator('[data-lang-open]').click();
            await page.locator(`#lang-${code}`).click();
            await page.waitForFunction((c) => document.documentElement.lang === c, code);
            await shown(page);
            assert.deepEqual(await lang(page), [code, code === 'ar' ? 'rtl' : 'ltr', code]);
            const plain = (s) => s.replaceAll('\u200E', '').replace(/\s+/g, ' ').trim();
            assert.equal(plain(await page.locator('h1 span').first().textContent()), plain(words(code, 'home')['hero.first']), code);
            assert.equal(plain(await page.locator('.edu-footer h2').first().textContent()), plain(words(code, 'footer')['title.learn']), code);
            assert.equal(await page.locator('[data-lang-name]').textContent(), LANGUAGES.find((l) => l.code === code).name);
          }
          await page.evaluate(() => localStorage.setItem('paulex.lang', 'de'));
          for (const [path, part, key, where] of [['/notes/', 'notes', 'finder.cursos', '.nt-side'], ['/notes/dados/', 'settings', 'page.lead', 'main'], ['/cursos/', 'courses', 'catalogue.lead', 'main']]) {
            await page.goto(at(path));
            await shown(page);
            assert.ok((await page.locator(where).first().textContent()).includes(words('de', part)[key]), `${path} ${key}`);
          }
          await context.close();
        }),
        scenario('the language of the browser is the first guess, the choice wins, an unknown one falls back to Portuguese', async () => {
          for (const [locale, expected] of [['en-US', 'en'], ['zh-TW', 'zh-Hant'], ['zh-CN', 'zh-Hans'], ['pt-PT', 'pt-BR'], ['sv-SE', 'pt-BR']]) {
            const context = await fresh({ locale });
            const page = await context.newPage();
            await page.goto(at('/cursos/'));
            assert.equal((await lang(page))[0], expected, locale);
            await context.close();
          }
          const context = await chosen('fr', { locale: 'en-US' });
          const page = await context.newPage();
          await page.goto(at('/cursos/'));
          assert.equal((await lang(page))[0], 'fr');
          await context.close();
        }),
        scenario('Portuguese brings no file of a language, and another brings only its own', async () => {
          const asked = async (context, path) => { const page = await context.newPage(); const list = []; page.on('request', (r) => { if (/words-|noto-/.test(r.url())) list.push(r.url().split('/').at(-1)); }); await page.goto(at(path)); await shown(page); return list; };
          const plain = await fresh();
          assert.deepEqual(await asked(plain, '/notes/'), []);
          await plain.close();
          const french = await chosen('fr');
          const files = await asked(french, '/cursos/');
          assert.ok(files.length > 0 && files.every((f) => f.startsWith('words-fr-')), files.join());
          assert.ok(!files.some((f) => /editor|settings/.test(f)), files.join());
          await french.close();
        }),
        scenario('the list: search, arrows, Enter, Escape, and the focus goes back', async () => {
          const context = await fresh();
          const page = await context.newPage();
          await page.goto(at('/sobre/'));
          const button = page.locator('[data-lang-open]');
          await button.focus();
          await page.keyboard.press('Enter');
          await page.locator('[data-lang-pop] input').waitFor();
          await page.keyboard.type('japon');
          assert.deepEqual(await page.locator('#languages li:visible').evaluateAll((l) => l.map((o) => o.dataset.code)), ['ja']);
          await page.keyboard.press('Escape');
          assert.ok(!(await page.locator('[data-lang-pop]').isVisible()));
          assert.ok(await button.evaluate((el) => el === document.activeElement));
          await page.keyboard.press('Enter');
          await page.keyboard.press('ArrowDown');
          await page.keyboard.press('Enter');
          await page.waitForFunction(() => document.documentElement.lang === 'en');
          await context.close();
        }),
        scenario('what the student wrote, in any writing, is the same in every language; the lessons stay in Portuguese', async () => {
          const context = await fresh();
          const page = await context.newPage();
          await newPage(page, at);
          const text = 'Frações 分数 भिन्न كسور Дроби ½ ∑';
          await page.locator('.ed-doc').last().click();
          await page.keyboard.insertText(text);
          await saved(page);
          const before = await storeOf(page);
          const address = page.url();
          for (const code of ['ar', 'ja', 'de']) {
            await page.evaluate((c) => localStorage.setItem('paulex.lang', c), code);
            await page.goto(address);
            await shown(page);
            await page.locator('.ed-doc', { hasText: 'Frações' }).waitFor();
            assert.ok((await page.locator('.ed-doc').last().innerText()).includes(text), code);
          }
          assert.deepEqual(await storeOf(page), before);
          await page.goto(at('/notes/aulas/funcoes/'));
          await shown(page);
          assert.equal(await page.locator('h1').getAttribute('lang') ?? await page.locator('h1').evaluate((el) => el.closest('[lang]').lang), 'pt-BR');
          assert.ok(await page.getByText(words('de', 'common')['content.portuguese']).first().isVisible());
          await context.close();
        }),
        scenario('right to left: the page turns; the brand, formulas, graphs and ink do not', async () => {
          const context = await chosen('ar', { viewport: { width: 1280, height: 800 } });
          const page = await context.newPage();
          await page.goto(at('/'));
          await shown(page);
          const side = (selector) => page.locator(selector).first().evaluate((el) => { const b = el.getBoundingClientRect(); return b.left + b.width / 2 > innerWidth / 2 ? 'right' : 'left'; });
          assert.equal(await side('.brand'), 'right');
          assert.equal(await side('.edu-header .open'), 'left');
          assert.equal(await page.locator('.neural').first().evaluate((el) => getComputedStyle(el).scale + getComputedStyle(el).transform), 'nonenone');
          await page.goto(at('/notes/aulas/funcoes/'));
          await shown(page);
          assert.equal(await side('[data-sidebar]'), 'right');
          for (const selector of ['math', '.lab-stage svg, svg.lab-stage']) assert.equal(await page.locator(selector).first().evaluate((el) => getComputedStyle(el).direction), 'ltr', selector);
          await context.close();
        }),
        scenario('the header: menus by click, by keyboard and by touch, one at a time, and the way into Notes+', async () => {
          const context = await fresh({ viewport: { width: 1280, height: 800 } });
          const page = await context.newPage();
          await page.goto(at('/'));
          const menu = (id) => page.locator(`details[data-menu=${id}]`);
          const open = (id) => menu(id).evaluate((el) => el.open);
          await menu('courses').locator('summary').click();
          await menu('subjects').locator('summary').click();
          assert.deepEqual([await open('courses'), await open('subjects')], [false, true]);
          await page.keyboard.press('Escape');
          assert.equal(await open('subjects'), false);
          assert.ok(await menu('subjects').locator('summary').evaluate((el) => el === document.activeElement));
          await page.keyboard.press('Enter');
          assert.equal(await open('subjects'), true);
          await page.mouse.click(20, 700);
          assert.equal(await open('subjects'), false);
          const height = await page.locator('.edu-header').evaluate((el) => el.offsetHeight);
          assert.ok(height >= 64 && height <= 72);
          await page.mouse.wheel(0, 900);
          await page.waitForFunction(() => document.querySelector('.edu-header').hasAttribute('data-scrolled'));
          assert.deepEqual(await page.locator('.edu-header').evaluate((el) => [Math.round(el.getBoundingClientRect().top), el.offsetHeight]), [0, height]);
          await menu('search').locator('summary').click();
          await page.keyboard.type('python');
          await page.keyboard.press('Enter');
          await page.waitForURL('**/buscar/?q=python');
          await page.locator('.edu-header .open').click();
          await page.waitForURL('**/notes/');
          await context.close();
          const phone = await fresh({ viewport: { width: 390, height: 844 }, hasTouch: true });
          const small = await phone.newPage();
          await small.goto(at('/'));
          await small.locator('[data-burger]').tap();
          // Open, its two lines cross in the middle.
          await small.waitForFunction(() => { const i = document.querySelector('[data-burger] i'); return [getComputedStyle(i), getComputedStyle(i, '::after')].every((s) => { const m = new DOMMatrix(s.transform); return m.b !== 0 && m.e === 0 && m.f === 0 && s.translate === 'none'; }); });
          await small.locator('details[data-menu=courses] summary').tap();
          assert.ok(await small.locator('details[data-menu=courses] .to').first().isVisible());
          await small.keyboard.press('Escape');
          await small.keyboard.press('Escape');
          assert.equal(await small.locator('[data-burger]').getAttribute('aria-expanded'), 'false');
          await phone.close();
        }),
        scenario('the longest, the widest and the turned languages fit every width', async () => {
          const wide = [];
          await Promise.all(['de', 'ru', 'ar', 'ja'].map(async (code) => {
            const context = await chosen(code, { reducedMotion: 'reduce' });
            const page = await context.newPage();
            for (const path of ['/', '/cursos/', '/materias/fisica/', '/notes/', '/notes/desafios/', '/notes/anotacoes/', '/notes/laboratorio/', '/notes/dados/']) {
              await page.goto(at(path));
              await shown(page);
              for (const width of [320, 390, 768, 1000, 1024, 1440]) {
                await page.setViewportSize({ width, height: 800 });
                const over = await page.evaluate(() => { const frame = document.querySelector('[data-notes] .nt-main'); return Math.max(document.documentElement.scrollWidth - innerWidth, frame ? frame.scrollWidth - frame.clientWidth : 0); });
                if (over > 0) wide.push(`${code} ${width} ${path} +${over}px`);
                const cut = await page.evaluate(() => { const bar = document.querySelector('.edu-header .inner'); return bar ? [...bar.querySelectorAll('.brand, .line > li, .actions > *')].filter((el) => el.offsetWidth && getComputedStyle(el).visibility !== 'hidden' && !el.closest('.nav:not([data-x])')?.matches('[style*=none]')).map((el) => el.getBoundingClientRect()).filter((b, i, all) => b.left < -1 || b.right > innerWidth + 1 || all.some((o, j) => j > i && b.top < o.bottom && o.top < b.bottom && b.left < o.right - 1 && o.left < b.right - 1)).length : 0; });
                if (cut) wide.push(`${code} ${width} ${path} header overlaps`);
              }
            }
            await context.close();
          }));
          assert.deepEqual(wide, []);
        }),
      ]);
    },
  };
};
