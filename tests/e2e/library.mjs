// The library: what is shown is the address, what the student keeps stays in this browser, and a work whose licence allows a copy is read
// and written on in Notes+.
import assert from 'node:assert/strict';
import { pagesOf, storeOf } from './editor.mjs';

export const groups = ({ scenario, fresh, at }) => {
  const open = async (path, options = {}) => {
    const context = await fresh({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', ...options });
    const page = await context.newPage();
    await page.goto(at(path));
    await page.locator('[data-works][data-live]').waitFor();
    return { context, page };
  };
  const found = (page) => page.locator('[data-found] li:visible');
  const one = (page) => page.locator('[data-one]:visible');

  return {
    async library() {
      await scenario('library: formats and filters combine without a reload, are in the address, and going back undoes them', async () => {
        const { context, page } = await open('/biblioteca/');
        await page.evaluate(() => { window.same = true; });
        assert.ok(await page.locator('[data-shelf]:visible').count() >= 10, 'a shelf for each discipline');
        await page.locator('[data-format-chip="livro"]').click();
        const books = await found(page).count();
        await page.locator('[data-more]').click();
        await page.locator('[data-fine] [name="category"]').selectOption('computacao');
        assert.match(page.url(), /\?tipo=livro&disciplina=computacao$/);
        const both = await found(page).count();
        assert.ok(both > 0 && both < books, `${both} of ${books}`);
        assert.equal(await page.locator('[data-format-chip][aria-current]').innerText(), 'Livros');
        await page.goBack();
        assert.equal(await found(page).count(), books);
        await page.goBack();
        await page.locator('[data-shelves]').waitFor();
        assert.ok(await page.evaluate(() => window.same), 'the page is the same');
        const total = await page.locator('[data-shelves] li[data-item]').count();
        assert.equal(new Set(await page.locator('[data-shelves] li[data-item]').evaluateAll((all) => all.map((x) => x.dataset.work))).size, total, 'every work went back to its shelf, once');
        await context.close();
      });

      await scenario('library: the search finds a work by a word of its author; an address that asks for nothing known says so', async () => {
        const { context, page } = await open('/biblioteca/');
        await page.locator('.lh-search input').first().fill('babbage');
        await page.keyboard.press('Enter');
        await page.waitForURL(/q=babbage/);
        assert.ok(await found(page).count() >= 1);
        await page.goto(at('/biblioteca/?obra=nao-existe'));
        await page.getByText('Esta obra não está no acervo').waitFor();
        await page.goto(at('/biblioteca/?tipo=nada&disciplina=nada'));
        await page.locator('[data-shelves]').waitFor();
        assert.equal(new URL(page.url()).search, '', 'what is not known leaves the address');
        await context.close();
      });

      await scenario('library: the addresses of the materials lead here and keep what they asked for', async () => {
        const context = await fresh();
        const page = await context.newPage();
        await page.goto(at('/materiais/?caminho=vestibulares&tipo=provas'));
        await page.waitForURL(/\/biblioteca\/\?tipo=prova&nivel=vestibular/);
        assert.ok(await found(page).count() >= 1);
        await context.close();
      });

      await scenario('library: a work opens here with its facts, and what is kept is there after a reload', async () => {
        const { context, page } = await open('/biblioteca/?tipo=livro');
        const first = found(page).first();
        const title = await first.locator('.title').innerText();
        await first.locator('.title a').click();
        await one(page).waitFor();
        assert.equal(await page.locator('[data-one-title]').innerText(), title);
        assert.equal(await page.evaluate(() => document.activeElement.matches('[data-one-title]')), true, 'the focus goes to what opened');
        assert.match(await page.locator('[data-do="source"]').getAttribute('href'), /^https:\/\//);
        assert.equal(await page.locator('[data-do="source"]').getAttribute('rel'), 'noopener noreferrer');
        for (const fact of ['Condições de uso', 'Conferida na fonte em', 'Fonte']) assert.ok((await page.locator('[data-one-facts]').innerText()).includes(fact), fact);
        await page.locator('[data-do="saved"]').click();
        await page.locator('[data-do="favorite"]').click();
        await page.locator('[data-do="favorite"][aria-pressed="true"]').waitFor();
        await page.locator('[data-back]').click();
        assert.match(page.url(), /\?tipo=livro$/, 'back to the answer it came from');
        await page.goto(at('/biblioteca/?ver=salvos'));
        await found(page).first().waitFor();
        assert.deepEqual(await found(page).locator('.title').allInnerTexts(), [title]);
        await page.goto(at('/biblioteca/?ver=favoritos'));
        await found(page).first().waitFor();
        await page.goto(at('/biblioteca/?ver=historico'));
        await page.locator('[data-none]:visible').waitFor();
        // The courses keep to courses.
        await page.goto(at('/cursos/?ver=favoritos'));
        await page.locator('[data-course-library][data-live]').waitFor();
        assert.equal(await page.locator('[data-course-library] li[data-kind]:visible').count(), 0);
        await context.close();
      });

      await scenario('one path through the environments: a room, a work, the language it teaches, and back', async () => {
        const context = await fresh({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
        const page = await context.newPage();
        await page.goto(at('/museu/?exposicao=linguagens'));
        await page.locator('#linguagens').getByRole('link', { name: 'O tutorial do Python' }).click();
        await page.waitForURL('**/biblioteca/?obra=tutorial-python');
        const ways = page.locator('[data-ways]');
        await ways.waitFor();
        assert.deepEqual(await ways.getByRole('link').allInnerTexts(), ['Linguagens de programação', 'Abrir o PCode em Python']);
        await ways.getByRole('link', { name: 'Abrir o PCode em Python' }).click();
        await page.waitForURL('**/code/#**');
        const back = page.getByRole('link', { name: /O tutorial do Python/ });
        await back.waitFor({ timeout: 20000 });
        await back.click();
        await page.waitForURL('**/biblioteca/?obra=tutorial-python');
        await page.locator('[data-ways]').getByRole('link', { name: 'Linguagens de programação' }).click();
        await page.waitForURL(/\/museu\/\?exposicao=linguagens/);
        // A work that leads nowhere says nothing.
        await page.goto(at('/biblioteca/?obra=dom-casmurro'));
        await page.locator('[data-one]:visible').waitFor();
        assert.ok(!(await page.locator('[data-ways]').isVisible()));
        await context.close();
      });

      await scenario('library: a paper with an open licence is read in Notes+, once, with the PDF as it came', async () => {
        const { context, page } = await open('/biblioteca/?obra=deutsch-jozsa');
        await page.locator('[data-do="read"]').click();
        await page.waitForURL('**/notes/anotacoes/#obra-deutsch-jozsa');
        await page.locator('.ed-pdf canvas').first().waitFor({ timeout: 20000 });
        const [file] = await storeOf(page, 'files');
        assert.equal(file.data, 477185, 'every byte');
        const pages = await pagesOf(page);
        assert.equal(pages.filter((p) => p.id === 'obra-deutsch-jozsa').length, 1);
        await page.goto(at('/biblioteca/?obra=deutsch-jozsa'));
        await page.locator('[data-do="read"]').click();
        await page.waitForURL('**/notes/anotacoes/#obra-deutsch-jozsa');
        await page.locator('.ed-pdf canvas').first().waitFor({ timeout: 20000 });
        assert.equal((await storeOf(page, 'files')).length, 1, 'opened again, not brought again');
        await page.goto(at('/biblioteca/?ver=historico'));
        await found(page).first().waitFor();
        assert.equal(await found(page).count(), 1);
        await context.close();
      });

      await scenario('library: a PDF of the student goes with the work it belongs to; what is not a PDF is refused', async () => {
        const { context, page } = await open('/biblioteca/?tipo=livro');
        await found(page).first().locator('.title a').click();
        const bring = async (file) => { const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-do="own"]').click()]); await chooser.setFiles(file); };
        await bring({ name: 'livro.pdf', mimeType: 'application/pdf', buffer: Buffer.from('isto não é um PDF') });
        await page.getByText('Este arquivo não é um PDF.').waitFor();
        assert.equal((await pagesOf(page)).length, 0, 'nothing is left behind');
        await bring('public/library/deutsch-jozsa.pdf');
        await page.waitForURL('**/notes/anotacoes/#obra-*');
        await page.locator('.ed-pdf canvas').first().waitFor({ timeout: 20000 });
        await context.close();
      });

      await scenario('library: the list is chosen once; on a phone everything is reached and nothing overflows', async () => {
        const { context, page } = await open('/biblioteca/', { viewport: { width: 360, height: 740 }, hasTouch: true });
        await page.locator('[data-view="list"]').click();
        await page.waitForTimeout(200);
        await page.reload();
        await page.locator('[data-works][data-as="list"]').waitFor();
        for (const path of ['/biblioteca/', '/biblioteca/?tipo=artigo', '/biblioteca/?obra=entropias']) {
          await page.goto(at(path));
          await page.locator('[data-works][data-live]').waitFor();
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
        }
        await context.close();
      });

      await scenario('library: without a script every work is there and leads to its source', async () => {
        const context = await fresh({ javaScriptEnabled: false });
        const page = await context.newPage();
        await page.goto(at('/biblioteca/'));
        const works = page.locator('li[data-work]:visible .title a');
        assert.ok(await works.count() > 80);
        for (const a of [works.first(), works.last()]) assert.match(await a.getAttribute('href'), /^https:\/\//);
        assert.equal(await page.locator('[data-tools]:visible').count(), 0, 'no control that does nothing');
        await context.close();
      });
    },
  };
};
