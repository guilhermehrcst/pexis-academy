// What is one thing in every page: the shape of a thumbnail (.video-thumbnail, src/styles/global.css) and the editorial voice of the museum
// and the library (src/styles/editorial.css), which the rest of the workspace does not take, nor asks for.
import assert from 'node:assert/strict';

const SIZES = [[1440, 900], [1180, 820], [820, 1180], [390, 844]];
/** The first family of what is asked for, and whether the browser is really drawing with it. */
const voice = (page, selector) => page.locator(selector).first().evaluate((el) => {
  const s = getComputedStyle(el); const family = s.fontFamily.split(',')[0].replaceAll('"', '').replaceAll("'", '');
  return { family, drawn: document.fonts.check(`${s.fontWeight} ${s.fontSize} "${family}"`, el.textContent), weight: s.fontWeight, tall: +(parseFloat(s.lineHeight) / parseFloat(s.fontSize)).toFixed(2), close: +(parseFloat(s.letterSpacing) / parseFloat(s.fontSize)).toFixed(3) };
});
const TITLE = { family: 'Newsreader', drawn: true, weight: '500', tall: 1.08, close: -0.025 };

/** Pages with something in their address: where it is, and what is to be seen of it. The first ones filter by it; the last ones do not. */
const ASKED = [
  ['/cursos/?ver=playlists', '.library [data-answer-title]'], ['/cursos/?q=fisica', '.library'], ['/biblioteca/?q=machado', '[data-works]'], ['/museu/?exposicao=linguagens', '.mu'], ['/code/#linguagem=cobol', '[data-code-home] h1'], ['/notes/?view=nada', '.nt-main h1'],
  ['/cursos/assistir/#x', '.nt-main'], ['/cursos/assistir/#v=ClFyG_x2-9k', '.nt-main'], ['/notes/biblioteca/?view=fichas', '.nt-main h1'], ['/notes/anotacoes/#x', '.nt-main h1'],
];
/** Seen, and no longer waiting: before its clothes come, nothing of a page is hidden, and nothing of it is drawn either. */
const shown = (page, selector) => page.locator(`:root:not([data-wait]) ${selector} >> visible=true`).first();

export const groups = ({ scenario, fresh, at, problems }) => ({
  async opening() {
    await scenario('a page with something in its address is there in less than a second, and nothing waits for a clock', async () => {
      const context = await fresh({ viewport: { width: 1366, height: 800 } });
      const page = await context.newPage();
      for (const [path, what] of ASKED) {
        await page.goto('about:blank');
        await page.goto(at(path), { waitUntil: 'commit' });
        await shown(page, what).waitFor({ timeout: 8000 });
        // From the page itself: what the machine of the test takes to open a tab is not of the page.
        const ms = await page.evaluate(() => performance.now());
        assert.ok(ms < 1000, `${path}: ${Math.round(ms)} ms`);
        assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-wait')), false, path);
      }
      await context.close();
    });
    await scenario('when the scripts of a page do not come, what it has is shown whole', async () => {
      const context = await fresh({ viewport: { width: 1366, height: 800 } });
      const page = await context.newPage();
      await page.route(/\/_astro\/.*\.js/, (r) => r.abort());
      for (const [path, what] of ASKED) {
        await page.goto('about:blank'); await page.goto(at(path), { waitUntil: 'commit' });
        await shown(page, what.replace(' [data-answer-title]', '')).waitFor({ timeout: 4000 });
      }
      await context.close();
    });
    await scenario('while the scripts are late, a page that filters says it is opening, in the theme it will have; then it is filtered', async () => {
      const context = await fresh({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
      const page = await context.newPage();
      await page.route(/\/_astro\/.*\.js/, async (r) => { await new Promise((done) => setTimeout(done, 1500)); await r.continue().catch(() => {}); });
      for (const [path, box] of [['/cursos/?ver=playlists', '.library'], ['/museu/?exposicao=linguagens', '.mu'], ['/code/#linguagem=cobol', '[data-code-home]'], ['/biblioteca/?q=machado', '[data-works]']]) {
        await page.goto('about:blank'); await page.goto(at(path), { waitUntil: 'commit' });
        await page.locator(box).first().waitFor({ state: 'attached' });
        await page.waitForTimeout(700);
        const late = await page.locator(box).first().evaluate((el) => { const s = getComputedStyle(el, '::before'); return { says: s.content, seen: s.visibility, clear: s.opacity, theme: document.documentElement.dataset.theme, wait: document.documentElement.hasAttribute('data-wait') }; });
        assert.match(late.says, /Abrindo/, path); assert.deepEqual([late.seen, late.clear, late.theme, late.wait], ['visible', '1', 'dark', true], path);
        await page.locator(`:root:not([data-wait]) ${box}`).first().waitFor({ timeout: 15_000 });
      }
      await context.close();
    });
    await scenario('a page that filters nothing never hides itself', async () => {
      const context = await fresh({ viewport: { width: 1366, height: 800 } });
      const page = await context.newPage();
      await page.route(/\/_astro\/.*\.js/, async (r) => { await new Promise((done) => setTimeout(done, 1500)); await r.continue().catch(() => {}); });
      for (const path of ['/cursos/assistir/#x', '/notes/biblioteca/?view=fichas', '/notes/aulas/funcoes/#x', '/sobre/#privacidade']) {
        await page.goto('about:blank'); await page.goto(at(path), { waitUntil: 'commit' });
        await page.locator('main').first().waitFor({ timeout: 1400 });
        assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-wait')), false, path);
      }
      await context.close();
    });
    await scenario('the policy of a page: what is written into it does not run, no other address is asked for, and only the player frames YouTube', async () => {
      for (const path of ['/', '/cursos/', '/cursos/assistir/', '/biblioteca/', '/museu/', '/sobre/', '/notes/anotacoes/', '/code/']) {
        const context = await fresh({ viewport: { width: 1366, height: 800 } });
        const page = await context.newPage();
        const asked = [];
        await page.route(/outside\.example/, (r) => { asked.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: 'window.outside = true' }); });
        await page.goto(at(path));
        const said = await page.evaluate(async () => {
          const wrong = []; document.addEventListener('securitypolicyviolation', (e) => wrong.push(e.effectiveDirective.replace('script-src-elem', 'script-src')));
          const add = (tag, props) => { const el = Object.assign(document.createElement(tag), props); document.body.append(el); return el; };
          add('script', { textContent: 'window.inline = true' }); add('script', { src: 'https://outside.example/a.js' }); add('img', { src: 'https://outside.example/a.png' }); add('iframe', { src: 'https://outside.example/' });
          add('object', { data: 'https://outside.example/a' });
          const told = await fetch('https://outside.example/data').then(() => 'answered', () => 'refused');
          await new Promise((done) => setTimeout(done, 400));
          return { told, inline: window.inline === true, outside: window.outside === true, wrong: [...new Set(wrong)] };
        });
        assert.deepEqual([said.told, said.outside, asked], ['refused', false, []], path);
        // PCode is the one that lets what is written in place run: its programs do, in frames of their own (docs/security.md).
        assert.equal(said.inline, path === '/code/', path);
        for (const rule of ['connect-src', 'frame-src', 'img-src', 'script-src']) assert.ok(said.wrong.includes(rule), `${path}: ${rule}`);
        await context.close();
      }
    });
    await scenario('a formula wider than the screen is reached by keyboard, says what it is and scrolls; one that fits is no stop on the way', async () => {
      const context = await fresh({ viewport: { width: 320, height: 700 } });
      const page = await context.newPage();
      await page.goto(at('/notes/aulas/equacoes/'));
      const wide = page.locator('.ls-formula[tabindex="0"]');
      await wide.first().waitFor();
      const state = () => page.locator('.ls-formula').evaluateAll((all) => all.map((el) => [el.scrollWidth > el.clientWidth + 1, el.tabIndex === 0, el.getAttribute('role'), !!el.getAttribute('aria-label')]));
      for (const [over, stop, role, named] of await state()) assert.deepEqual([stop, role, named], [over, over ? 'group' : null, over]);
      await page.keyboard.press('Tab'); await wide.first().focus();
      await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => document.activeElement.scrollLeft > 0);
      assert.notEqual(await wide.first().evaluate((el) => getComputedStyle(el).outlineStyle), 'none');
      await page.setViewportSize({ width: 1366, height: 800 });
      await page.waitForFunction(() => !document.querySelector('.ls-formula[tabindex]'));
      assert.ok((await state()).every(([over, stop, role, named]) => !over && !stop && !role && !named));
      await context.close();
    });
    // What the browser says, a moment later, of the scripts these scenarios took away or left behind.
    await new Promise((done) => setTimeout(done, 500));
    for (let i = problems.length - 1; i >= 0; i--) if (/outside\.example|Content[- ]Security[- ]Policy|net::ERR_FAILED|(?:Loading failed for the|[Ii]mport(?:ing|ed)?(?: a)?(?: dynamically imported)?|error loading dynamically imported) module|bounce tracker/.test(problems[i])) problems.splice(i, 1);
  },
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
      const asked = []; page.on('request', (r) => { if (r.resourceType() === 'font' && /newsreader/.test(r.url())) asked.push(r.url()); });
      for (const path of ['/', '/cursos/', '/cursos/assistir/', '/notes/', '/notes/anotacoes/', '/code/']) {
        await page.goto(at(path)); await page.evaluate(() => document.fonts.ready);
        assert.deepEqual(asked, [], path);
      }
      for (const path of ['/biblioteca/', '/museu/']) {
        await page.goto(at(path)); await page.evaluate(() => document.fonts.ready);
        // One file, of this site: the one cut for these titles.
        assert.deepEqual([...new Set(asked.splice(0))].map((url) => new URL(url).pathname.replace(/\.[\w-]+\.woff2$/, '').split('/').pop()), ['newsreader-titles'], path);
        assert.match(await page.locator('link[rel=preload][href*=newsreader]').getAttribute('href'), /^\/pexis-academy\/_astro\//);
      }
      await context.close();
    });
  },
});
