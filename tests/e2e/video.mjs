// The courses area and the page of a video. The player is YouTube's own, which no test may depend on: here its API is answered by a
// small double with the same calls and events (https://developers.google.com/youtube/iframe_api_reference). What it proves is how this
// site uses the API, not that YouTube plays: docs/videos.md says what was seen with the real one.
import assert from 'node:assert/strict';
import { pagesOf, storeOf } from './editor.mjs';

const LIST = 'PLTPg64KdGgYhYpS5nXdFgdqEZDOS5lARB';
const VIDEOS = ['aaaaaaaaaa1', 'bbbbbbbbbb2', 'cccccccccc3'];
const API = 'https://www.youtube.com/iframe_api';

/** The pictures of the covers: the one thing the catalogue asks of another site. */
export const isCover = (r) => /^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/(mqdefault|sddefault|hq720)\.jpg$/.test(r.url()) && r.resourceType() === 'image';
export const covers = (context) => context.route('https://i.ytimg.com/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#4a5568"/></svg>' }));

/** In the page: window.YT, with time that runs as the clock does, times the speed. */
function double(videos) {
  const says = window.__tube = { made: [], error: 0, long: 600, /** How long it takes to say which video it turned to, as the real one does. */ late: 250 };
  window.YT = { Player: class {
    constructor(place, o) {
      const f = document.createElement('iframe');
      const vars = new URLSearchParams(Object.entries(o.playerVars).map(([k, v]) => [k, String(v)]));
      f.src = `${o.host}/embed/${o.videoId ?? 'videoseries'}?${vars}`;
      place.replaceWith(f);
      Object.assign(this, { f, o, list: o.playerVars.list ? videos : null, id: o.videoId ?? videos[0], from: Number(o.playerVars.start ?? 0), since: 0, rate: 1, state: -1, known: 0 });
      says.made.push(this);
      setTimeout(() => { if (says.error) o.events.onError({ data: says.error }); else o.events.onReady({ target: this }); }, 20);
    }
    tell(s) { this.state = s; this.o.events.onStateChange({ data: s, target: this }); }
    getCurrentTime() { return this.from + (this.since ? ((performance.now() - this.since) / 1000) * this.rate : 0); }
    hold() { this.from = this.getCurrentTime(); this.since = 0; }
    getDuration() { return says.long; }
    getVideoData() { return performance.now() < this.known ? { video_id: null, title: null, author: null } : { video_id: this.id, title: `Aula de ${this.id}`, author: 'Canal de teste' }; }
    getPlaylist() { return this.list; }
    getPlaylistIndex() { return this.list ? this.list.indexOf(this.id) : -1; }
    playVideo() { if (!this.since) this.since = performance.now(); this.tell(1); }
    pauseVideo() { this.hold(); this.tell(2); }
    seekTo(s) { const on = this.since; this.from = s; this.since = on && performance.now(); }
    playVideoAt(i) { this.id = this.list[i]; this.known = performance.now() + says.late; this.from = 0; this.since = performance.now(); this.tell(3); this.tell(1); }
    end() { this.from = says.long; this.since = 0; this.tell(0); }
    getAvailablePlaybackRates() { return [0.5, 1, 1.5, 2]; }
    getPlaybackRate() { return this.rate; }
    setPlaybackRate(r) { this.hold(); this.since = performance.now(); this.rate = r; this.o.events.onPlaybackRateChange({ data: r }); }
    getIframe() { return this.f; }
    destroy() { this.f.remove(); }
  } };
  window.onYouTubeIframeAPIReady();
}

export const groups = ({ scenario, fresh, at, outside }) => {
  /** Requests to YouTube are counted, answered here, and allowed only in these contexts. */
  const watching = async (options = {}, videos = VIDEOS) => {
    const context = await fresh({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', ...options });
    outside.add(context);
    const asked = [];
    await context.route('https://www.youtube.com/**', (route) => { asked.push(route.request().url()); return route.request().url() === API ? route.fulfill({ contentType: 'text/javascript', body: `(${double})(${JSON.stringify(videos)})` }) : route.abort(); });
    await context.route('https://www.youtube-nocookie.com/**', (route) => { asked.push(route.request().url()); return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>player</title><body style="background:#000">' }); });
    const page = await context.newPage();
    return { context, page, asked };
  };
  const play = async (page) => { await page.locator('[data-start]').click(); await page.locator('[data-controls][data-playing=true]').waitFor(); };
  const player = (page, does) => page.evaluate((does) => { const p = window.__tube.made.at(-1); return new Function('p', `return ${does}`)(p); }, does);
  const itemsOf = async (page) => new Map((await storeOf(page, 'prefs')).map((r) => [r.key, r.value]));
  const visible = async (page) => { await page.locator('[data-course-library][data-live]').waitFor(); return page.locator('[data-shelves] li[data-kind]:visible').count(); };

  return {
    async courses() {
      await scenario('courses: filters combine without a reload, are in the address, and going back undoes them', async () => {
        const { context, page } = await watching();
        await page.goto(at('/cursos/'));
        await page.evaluate(() => { window.same = true; });
        const all = await page.locator('[data-shelf]:visible h2').allInnerTexts();
        for (const name of ['Cursos em destaque', 'Videoaulas selecionadas', 'Explore por disciplina', 'Trilhas de aprendizagem', 'Instituições de ensino']) assert.ok(all.includes(name), name);
        assert.ok(!all.includes('Continue estudando'), 'nothing begun: nothing to go on with');
        await page.locator('[data-filter]', { hasText: 'Ensino Médio' }).click();
        const one = await visible(page);
        await page.locator('[data-filter]', { hasText: 'Matemática' }).click();
        const both = await visible(page);
        assert.ok(both > 0 && both < one, `${both} of ${one}`);
        assert.match(page.url(), /nivel=medio&disciplina=matematica/);
        assert.equal(await page.locator('[data-answer-title]').innerText(), 'Ensino Médio · Matemática');
        assert.equal(await page.locator('[data-filter][aria-current=true]').count(), 2);
        // Chosen again, it is let go.
        await page.locator('[data-filter]', { hasText: 'Ensino Médio' }).click();
        assert.ok(!page.url().includes('nivel'));
        // Going back is told to the page a moment after the address changes: each step waits for what it says.
        const back = async (mode, title) => { await page.goBack(); await page.waitForFunction(([mode, title]) => document.querySelector('[data-course-library]').dataset.mode === mode && (!title || document.querySelector('[data-answer-title]').innerText === title), [mode, title]); };
        const answers = await page.locator('[data-course-library]').getAttribute('data-mode');
        await back(answers, 'Ensino Médio · Matemática');
        assert.equal(await visible(page), both);
        await back(answers, 'Ensino Médio');
        await back('explore', '');
        assert.equal(await page.locator('[data-course-library]').getAttribute('data-mode'), 'explore');
        assert.equal(await page.evaluate(() => window.same), true);
        // The same address opened alone says the same, and never shows the whole for a moment.
        await page.addInitScript(() => {
          window.least = Infinity;
          new MutationObserver(() => { if (document.querySelector('[data-course-library][data-live]')) window.least = Math.min(window.least, document.querySelectorAll('[data-shelves] li[data-kind][hidden]').length); })
            .observe(document, { subtree: true, attributeFilter: ['hidden', 'data-live'] });
        });
        await page.goto(at('/cursos/?nivel=medio&disciplina=matematica'));
        assert.equal(await visible(page), both);
        assert.ok(await page.evaluate(() => window.least > 0 && window.least < Infinity), 'what was put away came back while the page was opening');
        // The addresses shared before still find what they asked for.
        await page.goto(at('/cursos/?caminho=ensino-medio&tema=matematica'));
        assert.equal(await visible(page), both);
        await page.goto(at('/cursos/#cursos-pre-militar'));
        await page.waitForURL('**/cursos/?nivel=pre-militar');
        await context.close();
      });

      await scenario('courses: header and sidebar stay while the catalogue scrolls, and the filters stay at hand', async () => {
        for (const viewport of [{ width: 1440, height: 900 }, { width: 1024, height: 768 }, { width: 390, height: 844 }]) {
          const { context, page } = await watching({ viewport });
          await page.goto(at('/cursos/'));
          const top = () => page.evaluate(() => ['.lh', '[data-sidebar]', '[data-course-filters]'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top)));
          const before = await top();
          await page.evaluate(() => { document.querySelector('.nt-main').scrollTop = 1500; });
          await page.waitForTimeout(80);
          const after = await top();
          assert.deepEqual(after.slice(0, 2), before.slice(0, 2));
          assert.ok(after[2] >= 0 && after[2] <= before[2], `${after}`);
          assert.equal(await page.evaluate(() => document.scrollingElement.scrollTop), 0);
          await context.close();
        }
      });

      await scenario('courses: the grid has four, three, two and one columns', async () => {
        for (const [width, height, columns] of [[1680, 1000, 4], [1440, 900, 3], [1024, 768, 3], [768, 1024, 2], [390, 844, 1]]) {
          const { context, page } = await watching({ viewport: { width, height } });
          await page.goto(at('/cursos/?ver=videoaulas'));
          assert.equal(await page.locator('[data-shelf=videoaulas] .cards').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length), columns, String(width));
          await context.close();
        }
      });

      await scenario('courses: the search suggests from the catalogue, by keyboard, and says nothing to anyone', async () => {
        const { context, page, asked } = await watching();
        await page.goto(at('/cursos/'));
        await page.keyboard.press('/');
        await page.keyboard.type('fisica');
        await page.getByRole('option').first().waitFor();
        await page.keyboard.press('ArrowDown');
        assert.equal(await page.locator('#sugestoes [aria-selected=true]').count(), 1);
        await page.keyboard.press('Escape');
        await page.keyboard.press('Enter');
        await page.waitForURL('**/cursos/?q=fisica');
        assert.ok(await visible(page) > 0);
        assert.equal(await page.locator('[data-beyond-link]').getAttribute('href'), '/pexis-academy/buscar/?q=fisica');
        await page.locator('[data-search-field]').fill('zzzz');
        await page.keyboard.press('Enter');
        await page.locator('[data-none]').getByText('Nada no catálogo').waitFor();
        // An address of YouTube in the search is offered here.
        await page.locator('[data-search-field]').fill(`https://youtu.be/${VIDEOS[0]}?t=90`);
        await page.getByRole('option', { name: 'Abrir este vídeo aqui' }).click();
        await page.waitForURL(`**/cursos/assistir/#v=${VIDEOS[0]}&t=90`);
        assert.deepEqual(asked, [], 'YouTube was not asked for anything');
        await context.close();
      });

      await scenario('courses: the menu keeps, prefers, separates and takes to Notes+; it all survives a reload and can be undone', async () => {
        const { context, page } = await watching();
        // Only Chromium lets a test read what was copied: what is written is noted on its way.
        await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => { window.__copied = text; } } }); });
        await page.goto(at('/cursos/?ver=cursos'));
        const card = page.locator('[data-shelf=cursos] li[data-item]:visible').first();
        const title = (await card.locator('.title').innerText()).trim();
        const pick = async (name, on = card) => { await on.locator('[data-card-menu]').click(); await page.getByRole('menuitemradio', { name }).or(page.getByRole('menuitem', { name })).click(); };
        await pick('Salvar na biblioteca');
        await page.getByText('Salvo na sua biblioteca.').waitFor();
        await pick('Adicionar aos favoritos');
        await page.getByText('Adicionado aos favoritos.').waitFor();
        await pick('Estudar mais tarde');
        await page.getByText('Separado para estudar mais tarde.').waitFor();
        for (const place of ['biblioteca', 'favoritos', 'depois']) {
          await page.goto(at(`/cursos/?ver=${place}`));
          await page.locator('[data-fill=mine] .title').first().waitFor();
          assert.deepEqual((await page.locator('[data-fill=mine] .title').allInnerTexts()).map((t) => t.trim()), [title], place);
        }
        // Kept is not opened: the history is only of what was opened.
        await page.goto(at('/cursos/?ver=historico'));
        await page.getByText('Você ainda não abriu nenhum curso').waitFor();
        await page.goto(at('/cursos/?ver=biblioteca'));
        const kept = page.locator('[data-fill=mine] li').first();
        await pick('Adicionar ao Notes+', kept);
        await page.getByText('Página criada no Notes+.').waitFor();
        await pick('Adicionar ao Notes+', kept);
        await page.getByText('Esta página já existe no Notes+.').waitFor();
        assert.equal((await pagesOf(page)).length, 1);
        await pick('Compartilhar', kept);
        assert.match(await page.waitForFunction(() => window.__copied).then((v) => v.jsonValue()), /^https:\/\//);
        await pick('Salvo na biblioteca', kept);
        await page.getByText('Sua biblioteca está vazia.').waitFor();
        await context.close();
      });

      await scenario('courses: an address brings a video of any public channel; a wrong one is told, and nothing is sent', async () => {
        const { context, page, asked } = await watching();
        await page.goto(at('/cursos/?ver=videoaulas'));
        const field = page.locator('[data-add] input');
        await field.fill('https://vimeo.com/123');
        await page.keyboard.press('Enter');
        assert.match(await page.locator('[data-add] [role=alert]').innerText(), /não é o endereço/);
        assert.equal(await field.getAttribute('aria-invalid'), 'true');
        await field.fill(`https://www.youtube.com/watch?v=${VIDEOS[1]}`);
        await page.keyboard.press('Enter');
        await page.waitForURL(`**/cursos/assistir/#v=${VIDEOS[1]}`);
        assert.deepEqual(asked, []);
        assert.equal((await itemsOf(page)).get(`video:${VIDEOS[1]}`).saved, true);
        await context.close();
      });

      await scenario('courses: a phone has the sidebar as a drawer that takes and gives back the focus', async () => {
        const { context, page } = await watching({ viewport: { width: 390, height: 844 }, hasTouch: true });
        await page.goto(at('/cursos/'));
        const open = page.locator('.lh [data-side-toggle]');
        await open.click();
        await page.locator('[data-sidebar][data-over]').waitFor();
        assert.equal(await page.evaluate(() => document.querySelector('[data-sidebar]').contains(document.activeElement)), true);
        await page.keyboard.press('Escape');
        await page.locator('[data-sidebar]:not([data-over])').waitFor({ state: 'attached' });
        assert.equal(await open.evaluate((el) => el === document.activeElement), true);
        await open.click();
        await page.locator('[data-sidebar]').getByText('Videoaulas', { exact: true }).click();
        await page.waitForURL('**/cursos/?tipo=videoaula');
        await page.locator('[data-sidebar]:not([data-over])').waitFor({ state: 'attached' });
        await context.close();
      });
    },

    async watching() {
      await scenario('video: the page is there at once, whatever came glued to its address; a cover that does not come leaves no broken picture', async () => {
        const context = await fresh({ viewport: { width: 1200, height: 800 } });
        const page = await context.newPage();
        for (const path of ['/cursos/assistir/#v=ClFyG_x2-9k', '/cursos/assistir/?fbclid=x#v=ClFyG_x2-9k', '/cursos/assistir/?v=xx']) {
          await page.goto('about:blank');
          await page.goto(at(path), { waitUntil: 'domcontentloaded' });
          // Less than what theme.js waits for a page that never says it is drawn.
          await page.locator('main h1').waitFor({ timeout: 2000 });
        }
        await context.close();
        const shut = await fresh({ viewport: { width: 1200, height: 800 }, javaScriptEnabled: true });
        await shut.route(/ytimg/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: 'closed' }));
        const courses = await shut.newPage();
        await courses.goto(at('/cursos/'));
        await courses.locator('.video .cover').first().scrollIntoViewIfNeeded();
        await courses.waitForFunction(() => document.querySelector('.video .cover img').hidden);
        assert.equal(await courses.locator('.video .cover .line').first().isVisible(), true);
        await shut.close();
      });
      await scenario('video: nothing of YouTube is asked for before Assistir; then the official player opens without cookies', async () => {
        const { context, page, asked } = await watching();
        await page.goto(at(`/cursos/assistir/#lista=${LIST}`));
        await page.locator('[data-start]').waitFor();
        assert.match(await page.locator('h1').innerText(), /Matemática Básica/);
        assert.deepEqual(asked, []);
        await play(page);
        assert.equal(asked[0], API);
        const frame = new URL(asked[1]);
        assert.equal(frame.origin, 'https://www.youtube-nocookie.com');
        for (const [k, v] of [['list', LIST], ['listType', 'playlist'], ['playsinline', '1'], ['rel', '0'], ['hl', 'pt']]) assert.equal(frame.searchParams.get(k), v);
        assert.equal(frame.searchParams.get('controls'), null, 'its own controls and marks are left as they are');
        assert.equal(await page.locator('[data-player] iframe').getAttribute('title'), 'Player do YouTube');
        // Nothing lies over the player.
        assert.equal(await page.evaluate(() => { const r = document.querySelector('[data-player] iframe').getBoundingClientRect(); return [[0.5, 0.5], [0.05, 0.05], [0.95, 0.95], [0.5, 0.95]].every(([x, y]) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y).tagName === 'IFRAME'); }), true);
        await context.close();
      });

      await scenario('video: the lessons of the playlist, the next one, the end, and what is counted', async () => {
        const { context, page } = await watching();
        await page.goto(at(`/cursos/assistir/#lista=${LIST}`));
        await play(page);
        await page.locator('[data-lessons-list] li').nth(2).waitFor();
        assert.equal(await page.locator('[data-lessons-count]').innerText(), '0 de 3 concluídas');
        // The list may come a moment before the player says the name of the lesson.
        await page.waitForFunction((name) => document.querySelector('h1').innerText === name, `Aula de ${VIDEOS[0]}`);
        await player(page, 'p.end()');
        await page.getByText('1 de 3 concluídas').waitFor();
        await page.locator('[data-next]').click();
        await page.waitForURL(`**#v=${VIDEOS[1]}&lista=${LIST}`);
        await page.locator('h1', { hasText: VIDEOS[1] }).waitFor();
        await page.locator('[data-lessons-list] button').nth(2).click();
        await page.waitForURL(`**#v=${VIDEOS[2]}&lista=${LIST}`);
        assert.equal(await page.locator('[data-next]').isDisabled(), true);
        await page.locator('[data-toggle-play]').click();
        await page.locator('[data-controls][data-playing=false]').waitFor();
        const kept = await itemsOf(page);
        assert.ok(kept.get(`video:${VIDEOS[0]}`).doneAt > 0);
        assert.equal(kept.get(`video:${VIDEOS[2]}`).doneAt, null);
        assert.deepEqual(kept.get(`playlist:${LIST}`).videos, VIDEOS);
        // Watching is not studying: nothing of it is in the record of the exercises.
        assert.equal(await page.evaluate(() => localStorage.getItem('paulex.study.v1')), null);
        await context.close();
      });

      await scenario('video: a lesson that has not said its name yet is already the one on the page, and the notes are of it', async () => {
        const { context, page } = await watching();
        await page.goto(at(`/cursos/assistir/#lista=${LIST}`));
        await play(page);
        await page.evaluate(() => { window.__tube.late = 1e9; });
        await page.locator('[data-lessons-list] button').nth(2).click();
        await page.waitForURL(`**#v=${VIDEOS[2]}&lista=${LIST}`);
        await page.locator('h1', { hasText: 'Aula 3' }).waitFor();
        await page.locator('[data-mark]').first().click();
        await page.locator('.ed-doc').getByText(/^00:0\d/).waitFor();
        await noted(page);
        const pages = await pagesOf(page);
        assert.equal(pages.length, 1);
        assert.equal(pages[0].id, `video-${Buffer.from(VIDEOS[2]).toString('hex')}`);
        // Then the name comes.
        await page.evaluate(() => { window.__tube.made.at(-1).known = 0; });
        await page.locator('h1', { hasText: `Aula de ${VIDEOS[2]}` }).waitFor();
        await context.close();
      });

      await scenario('video: played time is real time, a jump is not counted, and it goes on from where it stopped', async () => {
        const { context, page } = await watching();
        await page.goto(at(`/cursos/assistir/#v=${VIDEOS[0]}`));
        await play(page);
        await player(page, 'p.seekTo(300)');
        await page.locator('[data-by="10"]').click();
        await page.waitForTimeout(1200);
        await page.locator('[data-toggle-play]').click();
        await page.waitForFunction((id) => document.querySelector('[data-toggle-play]').getAttribute('aria-label') === 'Reproduzir', 0);
        await page.waitForTimeout(150);
        const it = (await itemsOf(page)).get(`video:${VIDEOS[0]}`);
        assert.ok(it.position >= 310 && it.position < 316, `${it.position}`);
        assert.ok(it.played > 0.8 && it.played < 5, `${it.played}`);
        await page.reload();
        await page.getByRole('button', { name: /Continuar de 05:1\d/ }).click();
        await page.locator('[data-controls][data-playing=true]').waitFor();
        assert.ok(await player(page, 'p.o.playerVars.start') >= 310);
        // In the catalogue it is what one goes on with.
        await page.goto(at('/cursos/'));
        await page.locator('[data-shelf=continue] li').getByText(`Aula de ${VIDEOS[0]}`).waitFor();
        await page.locator('[data-shelf=continue] .lc-bar').waitFor({ state: 'attached' });
        await context.close();
      });

      await scenario('video: a moment goes into the notes, is written, and brings the video back; the notes are the ones of Notes+', async () => {
        const { context, page } = await watching();
        await page.goto(at(`/cursos/assistir/#v=${VIDEOS[0]}`));
        await play(page);
        await player(page, 'p.seekTo(522)');
        await page.locator('[data-mark]').click();
        await page.locator('.ed-doc a', { hasText: '08:42' }).waitFor();
        await page.keyboard.type('Função quadrática $x^2$ ');
        await page.keyboard.press('Enter');
        await page.keyboard.type('[] Refazer o exemplo');
        await noted(page);
        const mark = page.locator('[data-markers] button').first();
        await mark.waitFor();
        assert.match(await mark.innerText(), /08:42\s+Função quadrática/);
        await player(page, 'p.seekTo(10)');
        await mark.click();
        assert.ok(await player(page, 'p.getCurrentTime()') >= 521);
        await player(page, 'p.seekTo(10)');
        await page.locator('.ed-doc a', { hasText: '08:42' }).click();
        assert.ok(await player(page, 'p.getCurrentTime()') >= 521);
        assert.equal(context.pages().length, 1, 'the link did not open YouTube');
        const [made] = await pagesOf(page);
        assert.equal(made.title, `Aula de ${VIDEOS[0]}`);
        // The same page in the notebook, with the way back to the video.
        await page.locator('[data-open-page]').click();
        await page.waitForURL(`**/notes/anotacoes/#${made.id}`);
        await page.locator('.ed-doc').getByText('Função quadrática').waitFor();
        await page.locator(`a[href$="/cursos/assistir/#v=${VIDEOS[0]}"]`).first().click();
        await page.waitForURL(`**/cursos/assistir/#v=${VIDEOS[0]}`);
        await context.close();
      });

      await scenario('video: the player goes on to another lesson and whoever writes is not taken from the page', async () => {
        const { context, page } = await watching();
        await page.goto(at(`/cursos/assistir/#lista=${LIST}`));
        await page.locator('[data-notes-toggle]').click();
        await page.getByText('Cada aula tem a sua página.').waitFor();
        await play(page);
        await page.locator('.ed-doc').click();
        await page.keyboard.type('Da primeira');
        await player(page, 'p.playVideoAt(1)');
        await page.getByText('Você está anotando na aula anterior.').waitFor();
        assert.equal(await page.locator('.ed-doc').getByText('Da primeira').count(), 1);
        await page.locator('[data-turn-go]').click();
        await page.locator('.ed-doc').getByText('Da primeira').waitFor({ state: 'detached' });
        await page.locator('.ed-doc').click();
        await page.keyboard.type('Da segunda');
        await noted(page);
        const made = await pagesOf(page);
        assert.deepEqual(made.map((p) => p.blocks[0]).sort(), ['paragraph:Da primeira', 'paragraph:Da segunda']);
        await context.close();
      });

      await scenario('video: each trouble is told in its own words, with a way out', async () => {
        for (const [code, words, retry] of [[2, 'não reconheceu este endereço', true], [100, 'não existe mais ou é privado', false], [150, 'não permite que ele toque fora', false], [153, 'não aceitou abrir o player', true]]) {
          const { context, page } = await watching();
          await context.addInitScript((code) => { let t; Object.defineProperty(window, '__tube', { get: () => t, set: (v) => { t = v; t.error = code; } }); }, code);
          await page.goto(at(`/cursos/assistir/#v=${VIDEOS[0]}`));
          await page.locator('[data-start]').click();
          await page.locator('[data-trouble]').getByText(words).waitFor();
          assert.equal(await page.locator('[data-retry]').isVisible(), retry, String(code));
          assert.equal(await page.locator('[data-official]').getAttribute('href'), `https://www.youtube.com/watch?v=${VIDEOS[0]}`);
          await context.close();
        }
      });

      await scenario('video: with YouTube out of reach the page says so, the notes still work, and it can be tried again', async () => {
        const context = await fresh({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
        outside.add(context);
        let up = false;
        await context.route('https://www.youtube.com/**', (route) => (up ? route.fulfill({ contentType: 'text/javascript', body: `(${double})(${JSON.stringify(VIDEOS)})` }) : route.abort()));
        await context.route('https://www.youtube-nocookie.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '' }));
        const page = await context.newPage();
        await page.goto(at(`/cursos/assistir/#v=${VIDEOS[0]}`));
        await page.locator('[data-start]').click();
        await page.locator('[data-trouble]').getByText('não respondeu').waitFor();
        await page.locator('[data-notes-toggle]').click();
        await page.locator('.ed-doc').click();
        await page.keyboard.type('Sem o vídeo');
        await noted(page);
        up = true;
        await page.locator('[data-retry]').click();
        await page.locator('[data-controls][data-playing=true]').waitFor();
        assert.equal(await page.locator('[data-trouble]').isVisible(), false);
        await context.close();
      });

      await scenario('video: on a phone the player stays in sight above the sheet of notes', async () => {
        for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }]) {
          const { context, page } = await watching({ viewport, hasTouch: true, isMobile: true });
          await page.goto(at(`/cursos/assistir/#v=${VIDEOS[0]}`));
          await play(page);
          await page.locator('[data-mark]').click();
          await page.locator('.ed-doc a').waitFor();
          const [stage, panel] = await page.evaluate(() => ['[data-stage]', '[data-notes-panel]'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }));
          assert.ok(stage.top >= 0 && stage.bottom <= panel.top + 1, `${viewport.width}: ${JSON.stringify([stage, panel])}`);
          await context.close();
        }
      });

      await scenario('video: by the keyboard alone', async () => {
        const { context, page } = await watching();
        await page.goto(at(`/cursos/assistir/#v=${VIDEOS[0]}`));
        // Hidden until the script of the page is there, and what is hidden takes no focus.
        await page.locator('[data-start]').waitFor();
        await page.locator('[data-start]').focus();
        await page.keyboard.press('Enter');
        await page.locator('[data-controls][data-playing=true]').waitFor();
        assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-toggle-play')), true, 'the focus goes on to the controls');
        await page.keyboard.press('Space');
        await page.locator('[data-controls][data-playing=false]').waitFor();
        assert.ok(await page.evaluate(() => document.querySelector('.nt-main').scrollWidth <= document.querySelector('.nt-main').clientWidth));
        await context.close();
      });

      await scenario('video: an address with nothing in it, or without JavaScript, still leads somewhere', async () => {
        const { context, page } = await watching();
        await page.goto(at('/cursos/assistir/#v=nada'));
        await page.getByRole('heading', { name: 'Nenhum vídeo escolhido' }).waitFor();
        await page.locator('.lw-empty a').click();
        await page.waitForURL('**/cursos/?tipo=videoaula');
        await context.close();
        const bare = await fresh({ javaScriptEnabled: false });
        const still = await bare.newPage();
        await still.goto(at('/cursos/assistir/'));
        assert.match(await still.locator('.lh-note').innerText(), /precisam de JavaScript/);
        await still.goto(at('/cursos/'));
        assert.ok(await still.locator('li[data-item]').count() > 70);
        await bare.close();
      });
    },
  };
};
/** The panel beside says it in its bar. */
const noted = (page) => page.locator('[data-notes-status]').getByText('Salvo neste navegador').waitFor();
