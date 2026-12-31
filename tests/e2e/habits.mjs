// The rest of the workspace: the cards the student writes, what was done, what was kept, and one address for each place.
import assert from 'node:assert/strict';
import { storeOf } from './editor.mjs';

const cardsOf = async (page) => (await storeOf(page, 'prefs')).filter((r) => r.key.startsWith('card:')).map((r) => r.value);

export const groups = ({ scenario, fresh, at }) => {
  const write = async (page, front, back, subject) => {
    const form = page.locator('.fc-write');
    await form.locator('[name="front"]').fill(front);
    await form.locator('[name="back"]').fill(back);
    if (subject) await form.locator('[name="subject"]').selectOption(subject);
    await form.getByRole('button', { name: 'Criar cartão' }).click();
    await page.locator('.fc-list').getByText(front, { exact: true }).waitFor();
  };
  return {
    async habits() {
      await scenario('flashcards: written, answered by the rule that is stated, and there after a reload', async () => {
        const context = await fresh({ reducedMotion: 'reduce' });
        const page = await context.newPage();
        await page.goto(at('/notes/flashcards/'));
        await page.getByRole('heading', { name: 'Escreva seu primeiro cartão' }).waitFor();
        await write(page, 'Capital do Império em 1822?', 'Rio de Janeiro', 'historia');
        await write(page, '<b>7 × 8</b>', '56');
        assert.equal(await page.locator('.fc-list b').count(), 0, 'what is written is text');
        await page.getByRole('heading', { name: '2 cartões para hoje' }).waitFor();
        await page.getByRole('button', { name: 'Começar' }).click();
        assert.ok(!(await page.locator('.fc-back').isVisible()), 'the answer waits');
        assert.equal(await page.locator('[data-known]:visible').count(), 0, 'and so does saying whether it was known');
        const first = await page.locator('.fc-front .fc-text').innerText();
        await page.getByRole('button', { name: 'Mostrar resposta' }).click();
        assert.equal(await page.locator('.fc-front .fc-text').innerText(), first, 'the question stays beside its answer');
        await page.getByRole('button', { name: 'Acertei' }).click();
        await page.getByText('Cartão 2 de 2').waitFor();
        await page.keyboard.press('Space');
        await page.keyboard.press('1');
        await page.getByText('Você acertou 1 de 2 cartões.').waitFor();
        await page.getByText('O próximo volta em 1 dia.').waitFor();
        await page.reload();
        await page.getByRole('heading', { name: 'Nada para hoje' }).waitFor();
        const kept = Object.fromEntries((await cardsOf(page)).map((c) => [c.front, c]));
        const known = kept[first];
        const missed = Object.values(kept).find((c) => c.front !== first);
        assert.equal(known.due - missed.due, 2, 'known: 3 days; missed: 1');
        assert.deepEqual([known.missed, missed.missed], [0, 1]);
        await context.close();
      });

      await scenario('flashcards: changed, filtered, taken away and brought back; an empty side is not kept', async () => {
        const context = await fresh({ reducedMotion: 'reduce' });
        const page = await context.newPage();
        await page.goto(at('/notes/flashcards/'));
        await write(page, 'H2O', 'água', 'quimica');
        await write(page, 'Verbo de ligação', 'liga o sujeito ao predicativo', 'portugues');
        await page.locator('.fc-write [name="front"]').fill('   ');
        await page.locator('.fc-write [name="back"]').fill('só um lado');
        await page.getByRole('button', { name: 'Criar cartão' }).click();
        await page.getByText('Escreva a pergunta e a resposta.').waitFor();
        assert.equal((await cardsOf(page)).length, 2);
        await page.reload();
        await page.locator('.fc-subjects').getByRole('button', { name: 'Química' }).click();
        assert.equal(await page.locator('.fc-list > li').count(), 1);
        await page.getByRole('button', { name: 'Editar cartão: H2O' }).click();
        await page.locator('.fc-list [name="back"]').fill('água, o solvente');
        await page.getByRole('button', { name: 'Salvar cartão' }).click();
        await page.locator('.fc-list').getByText('água, o solvente').waitFor();
        await page.getByRole('button', { name: 'Apagar cartão: H2O' }).click();
        await page.getByRole('button', { name: 'Desfazer' }).click();
        await page.locator('.fc-list').getByText('água, o solvente').waitFor();
        assert.equal((await cardsOf(page)).length, 2);
        await context.close();
      });

      await scenario('flashcards: the ones of the day are in the review and in the progress, and the copy brings them to another browser', async () => {
        const context = await fresh({ reducedMotion: 'reduce' });
        const page = await context.newPage();
        await page.goto(at('/notes/progresso/'));
        await page.getByText('Ainda não há nada para mostrar').waitFor();
        await page.goto(at('/notes/flashcards/'));
        await write(page, 'A', 'B');
        await page.goto(at('/notes/revisao/'));
        await page.getByRole('heading', { name: '1 flashcard para hoje' }).waitFor();
        await page.getByRole('link', { name: 'Abrir os flashcards' }).click();
        await page.waitForURL('**/notes/flashcards/');
        await page.goto(at('/notes/progresso/'));
        await page.getByRole('link', { name: '1 cartão para rever' }).waitFor();
        await page.goto(at('/notes/dados/'));
        const down = page.waitForEvent('download');
        await page.getByRole('button', { name: 'Baixar uma cópia de tudo' }).click();
        const parts = []; for await (const c of await (await down).createReadStream()) parts.push(c);
        const mine = await cardsOf(page);
        assert.equal(mine.length, 1);
        await context.close();
        const other = await fresh();
        const there = await other.newPage();
        await there.goto(at('/notes/dados/'));
        await there.locator('input[type=file]').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.concat(parts) });
        await there.getByText('1 flashcard').first().waitFor();
        assert.deepEqual(await cardsOf(there), mine);
        await other.close();
      });

      await scenario('the library of the student shows what was kept, by kind, each leading to where it is', async () => {
        const context = await fresh({ reducedMotion: 'reduce' });
        const page = await context.newPage();
        await page.goto(at('/notes/biblioteca/'));
        await page.getByText('Nada guardado ainda.').waitFor();
        // Kept as a student keeps it: from the library, and from the Home.
        await page.goto(at('/biblioteca/?obra=dom-casmurro'));
        await page.locator('[data-one] [data-do="saved"]').click();
        await page.locator('[data-one] [data-do="saved"][aria-pressed="true"]').waitFor();
        await page.goto(at('/'));
        await page.locator('#cursos .save').first().click();
        await page.waitForFunction(() => document.querySelector('#cursos .save').getAttribute('aria-pressed') === 'true');
        await page.goto(at('/notes/biblioteca/'));
        await page.getByRole('heading', { name: 'Obras', exact: true }).waitFor();
        assert.match(await page.locator('[data-kept]').innerText(), /Dom Casmurro[\s\S]*salvo[\s\S]*Cursos/);
        await page.locator('[data-kept]').getByRole('link', { name: /Dom Casmurro/ }).click();
        await page.waitForURL('**/biblioteca/?obra=dom-casmurro');
        await context.close();
      });

      await scenario('one address for each place: it leads there, keeps what follows it, and going back does not fall in it again', async () => {
        const context = await fresh({ reducedMotion: 'reduce' });
        const page = await context.newPage();
        await page.goto(at('/museu/'));
        await page.goto(at('/notes/?view=planejamento'));
        await page.waitForURL('**/notes/planejamento/');
        await page.goBack();
        await page.waitForURL('**/museu/');
        await page.goto(at('/notes/?view=anotacoes#nova'));
        await page.waitForURL(/\/notes\/anotacoes\/#?/);
        for (const wrong of ['inexistente', 'constructor', '//example.com', '']) {
          await page.goto(at(`/notes/?view=${encodeURIComponent(wrong)}`));
          await page.locator('.nt-main h1').first().waitFor();
          assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, new URL(at('/notes/')).pathname, wrong);
        }
        await context.close();
      });
    },
  };
};
