// What is one thing in every page: the shape of a thumbnail (.video-thumbnail, src/styles/global.css) and the editorial voice of the museum
// and the library (src/styles/editorial.css), which the rest of the workspace does not take, nor asks for.
import assert from 'node:assert/strict';

const SIZES = [[1440, 900], [1180, 820], [820, 1180], [390, 844]];
/** The first family of what is asked for, and whether the browser is really drawing with it. */
const voice = (page, selector) => page.locator(selector).first().evaluate((el) => {
  const s = getComputedStyle(el); const family = s.fontFamily.split(',')[0].replaceAll('"', '').replaceAll("'", '');
  return { family, drawn: document.fonts.check(`${s.fontWeight} ${s.fontSize} "${family}"`, el.textContent), weight: s.fontWeight, tall: +(parseFloat(s.lineHeight) / parseFloat(s.fontSize)).toFixed(2), close: +(parseFloat(s.letterSpacing) / parseFloat(s.fontSize)).toFixed(3) };
});
const TITLE = { family: 'Newsreader Variable', drawn: true, weight: '500', tall: 1.08, close: -0.025 };

export const groups = ({ scenario, fresh, at }) => ({
  async look() {
    await scenario('every thumbnail of a course, a playlist or a lesson is 16:9 with corners of 8px, and what grows stays inside it', async () => {
      const context = await fresh({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      for (const [path, least] of [['/', 5], ['/cursos/', 12], ['/cursos/?ver=playlists', 4], ['/cursos/?ver=trilhas', 1]]) {
        await page.goto(at(path));
        if (path.startsWith('/cursos/?')) await page.locator('[data-answer-title]:visible').waitFor();
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          const all = await page.evaluate(() => {
            const shown = [...document.querySelectorAll('.video-thumbnail')].filter((el) => el.checkVisibility());
            // A picture of a video, or one of the catalogue's, in a card and out of a thumbnail (the mark of who offers it is another thing).
            const loose = [...document.querySelectorAll('main li[data-item] img, main .feature img')].filter((el) => !el.closest('.video-thumbnail, .avatar')).length;
            return { loose, shapes: shown.map((el) => { const s = getComputedStyle(el); const b = el.getBoundingClientRect(); return { ratio: b.width / b.height, rest: [s.borderRadius, s.overflow, s.boxShadow, s.borderWidth].join(' ') }; }) };
          });
          assert.ok(all.shapes.length >= least, `${path} ${width}: ${all.shapes.length}`);
          assert.equal(all.loose, 0, path);
          for (const { ratio, rest } of all.shapes) { assert.ok(Math.abs(ratio - 16 / 9) < 0.02, `${path} ${width}: ${ratio}`); assert.equal(rest, '8px hidden none 0px', path); }
        }
      }
      await context.close();
    });

    await scenario('the covers of the library and the pictures of the museum keep their own shape', async () => {
      const context = await fresh({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      await page.goto(at('/biblioteca/'));
      assert.equal(await page.locator('.wk-cover[data-look=book]:visible').first().evaluate((el) => getComputedStyle(el).borderRadius), '2px 5px 5px 2px');
      await page.goto(at('/museu/'));
      assert.equal(await page.locator('.mu-plan img').first().evaluate((el) => getComputedStyle(el).borderRadius), '0px');
      assert.equal(await page.locator('.video-thumbnail').count(), 0);
      await context.close();
    });

    await scenario('the titles of the museum and of the library are in Newsreader; what is used in them is not', async () => {
      for (const colorScheme of ['light', 'dark']) {
        const context = await fresh({ viewport: { width: 1440, height: 900 }, colorScheme, reducedMotion: 'reduce' });
        const page = await context.newPage();
        await page.goto(at('/museu/')); await page.evaluate(() => document.fonts.ready);
        for (const title of ['.mu-open h1', '.mu-tag b', '#departamentos']) assert.deepEqual(await voice(page, title), TITLE, title);
        for (const used of ['header a', '.mu-open p', '.mu-tag small', '.mu-depts dt']) assert.doesNotMatch((await voice(page, used)).family, /Newsreader/, used);
        await page.goto(at('/museu/?exposicao=aviacao-brasileira#aviacao-brasileira')); await page.evaluate(() => document.fonts.ready);
        const room = (selector) => `#aviacao-brasileira ${selector}`;
        for (const title of ['.mu-head h2', '.mu-text h3', '.mu-time b', '.mu-object h4', '.mu-near a']) assert.deepEqual(await voice(page, room(title)), TITLE, title);
        for (const used of ['.mu-lead', '.mu-btn', '.mu-onward h3', '.mu-sources h3', '.mu-object dt']) assert.doesNotMatch((await voice(page, room(used))).family, /Newsreader/, used);
        await page.goto(at('/biblioteca/')); await page.locator('[data-works][data-live]').waitFor(); await page.evaluate(() => document.fonts.ready);
        for (const title of ['.wk-top h1', '[data-shelf=literatura] h2']) assert.deepEqual(await voice(page, title), TITLE, title);
        for (const used of ['.lh-doors a', '.nt-item', '.wk-chip', '.wk-tools button', '.wk-top p', '.wk-cards h3', '.wk-link']) assert.doesNotMatch((await voice(page, used)).family, /Newsreader/, used);
        await page.locator('[data-shelf=literatura] .wk-cards a').first().click();
        await page.locator('[data-one]').waitFor();
        assert.deepEqual(await voice(page, '#obra-titulo'), TITLE);
        await context.close();
      }
    });

    await scenario('the font of those titles is not asked for where no title uses it', async () => {
      const context = await fresh({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      const asked = []; page.on('request', (r) => { if (/newsreader/.test(r.url())) asked.push(r.url()); });
      for (const path of ['/', '/cursos/', '/cursos/assistir/', '/notes/', '/notes/anotacoes/', '/code/']) {
        await page.goto(at(path)); await page.evaluate(() => document.fonts.ready);
        assert.deepEqual(asked, [], path);
      }
      for (const path of ['/biblioteca/', '/museu/']) {
        await page.goto(at(path)); await page.evaluate(() => document.fonts.ready);
        // One file: everything Portuguese writes is in the Latin one. It is of this site.
        assert.deepEqual([...new Set(asked.splice(0))].map((url) => new URL(url).pathname.replace(/\.[\w-]+\.woff2$/, '').split('/').pop()), ['newsreader-latin-opsz-normal'], path);
        assert.match(await page.locator('link[rel=preload][href*=newsreader]').getAttribute('href'), /^\/pexis-academy\/_astro\//);
      }
      await context.close();
    });
  },
});
