// The notebook, end to end: writing, keeping, organising. notes.mjs runs these with its browser and its server.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/** What the database of the notebook holds, read straight from it. */
export const storeOf = (page, store) => page.evaluate((store) => new Promise((done, fail) => {
  const open = indexedDB.open('paulex-notes');
  open.onerror = () => fail(open.error);
  open.onsuccess = () => {
    const db = open.result;
    if (!db.objectStoreNames.contains(store)) { db.close(); done([]); return; }
    const all = db.transaction(store).objectStore(store).getAll();
    all.onsuccess = () => { db.close(); done(all.result.map((r) => (r.points ? { ...r, points: [...r.points] } : r.data ? { ...r, data: r.data.byteLength } : r))); };
  };
}), store);
/** Each page with its content as "kind:text" lines. */
export async function pagesOf(page) {
  const bodies = new Map((await storeOf(page, 'bodies')).map((b) => [b.id, b.content]));
  const text = (n) => n.text ?? n.attrs?.tex ?? (n.content ?? []).map(text).join('');
  const lines = (n) => (n.content ?? []).flatMap((c) => (/_list$/.test(c.type) ? c.content.map((i) => `${c.type.replace('_list', '')}${i.attrs.done ? '+' : ''}:${text(i)}`) : [`${c.type === 'heading' ? `h${c.attrs.level}` : c.type}:${text(c)}`]));
  return (await storeOf(page, 'pages')).map((p) => ({ ...p, content: bodies.get(p.id), blocks: bodies.get(p.id)?.kind === 'document' ? lines(bodies.get(p.id).doc) : [] }));
}
export const old = (id, title, text = 'base', over = {}) => ({ version: 1, id, title, lesson: null, createdAt: 1, updatedAt: 1, blocks: [{ id: 'b', t: 'p', text }], ...over });
export const saved = (page) => page.locator('.nb-state').getByText('Salvo neste navegador').waitFor();
export async function newPage(page, at, title = 'Página') {
  await page.goto(at('/notes/anotacoes/'));
  await page.getByRole('button', { name: 'Nova página', exact: true }).click();
  await page.locator('.ed-title').waitFor();
  await page.keyboard.type(title);
  await page.keyboard.press('Enter');
}
const paste = (page, data) => page.evaluate((data) => { const d = new DataTransfer(); for (const [type, value] of Object.entries(data)) d.setData(type, value); const e = new ClipboardEvent('paste', { bubbles: true, cancelable: true }); Object.defineProperty(e, 'clipboardData', { value: d }); document.querySelector('.ed-doc').dispatchEvent(e); }, data);
const shown = (page) => page.locator('.ed-doc').evaluate((el) => [...el.children].map((c) => c.tagName.toLowerCase()));

// Three groups that share nothing, so they run side by side.
export const groups = ({ scenario, fresh, at, problems }) => ({
  async editor() {
  await scenario('editor: marks, lists, tasks, formulas, moving blocks, saved and reloaded', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await newPage(page, at, 'Bhaskara');
    const type = async (text) => { await page.keyboard.type(text); await page.keyboard.press('Enter'); };
    await type('# Passos');
    await type('1. dividir');
    await type('somar');
    await page.keyboard.press('Enter'); // an empty item ends the list
    await type('[] refazer');
    await page.keyboard.press('Enter');
    await page.keyboard.type('vale **muito** $x = 1/2$');
    assert.equal(await page.locator('.ed-conta mfrac').count(), 1);
    assert.equal(await page.locator('.ed-doc strong').textContent(), 'muito');
    await page.keyboard.press('Alt+ArrowUp');
    await page.getByRole('checkbox', { name: 'Concluída' }).check();
    await saved(page);
    const [note] = await pagesOf(page);
    assert.deepEqual([note.title, ...note.blocks], ['Bhaskara', 'h1:Passos', 'ordered:dividir', 'ordered:somar', 'paragraph:vale muito x = 1/2', 'task+:refazer']);
    await page.reload();
    await page.locator('.ed-doc strong').waitFor();
    assert.deepEqual(await shown(page), ['h1', 'ol', 'p', 'ul']);
    assert.equal(await page.locator('.ed-title').inputValue(), 'Bhaskara');
    await context.close();
  });

  await scenario('editor: the / menu by keyboard; backspace joins; delete a block and undo; undo and redo from the bar', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await newPage(page, at);
    await page.keyboard.type('/tit');
    assert.equal(await page.getByRole('listbox', { name: 'Inserir' }).count(), 1);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    assert.deepEqual(await shown(page), ['h1']);
    await page.keyboard.type('ab');
    await page.keyboard.press('Enter');
    await page.keyboard.type('cd');
    await page.keyboard.press('Home');
    await page.keyboard.press('Backspace');
    assert.equal(await page.locator('.ed-doc').innerText(), 'abcd');
    // Escape puts the menu away and leaves what was typed.
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('/x');
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('listbox').count(), 0);
    assert.match(await page.locator('.ed-doc').innerText(), /\/x/);
    await page.locator('.ed-doc h1').hover();
    await page.getByRole('button', { name: 'Opções do bloco' }).click();
    await page.getByRole('menuitem', { name: 'Apagar bloco' }).click();
    assert.deepEqual(await shown(page), ['p']);
    await page.locator('.nt-toast').getByRole('button', { name: 'Desfazer' }).click();
    assert.deepEqual(await shown(page), ['h1', 'p']);
    await page.locator('.nb-tools').getByRole('button', { name: 'Refazer' }).click();
    assert.deepEqual(await shown(page), ['p']);
    await page.keyboard.press('Control+z');
    assert.deepEqual(await shown(page), ['h1', 'p']);
    await context.close();
  });

  await scenario('editor: paste from Markdown, from a page and from a hostile one; code keeps its lines', async () => {
    const context = await fresh();
    const page = await context.newPage();
    page.on('dialog', () => problems.push('a dialog opened'));
    await newPage(page, at);
    await paste(page, { 'text/plain': '## Lista\n\n- um\n- dois\n\n```python\nx = 1\n\ny = 2\n```\n\nfim' });
    assert.deepEqual(await shown(page), ['h1', 'ul', 'div', 'p']);
    assert.equal(await page.locator('.ed-code code').textContent(), 'x = 1\n\ny = 2');
    await paste(page, { 'text/html': '<h1 onclick="alert(1)">Título</h1><p style="font-weight:700">forte</p><script>alert(1)</script><a href="javascript:alert(1)">mau</a> <a href="https://exemplo.org/">bom</a><img src="x" onerror="alert(1)"><iframe src="https://exemplo.org"></iframe>', 'text/plain': 'x' });
    assert.equal(await page.locator('.ed-doc :is(script, iframe, img:not(.ProseMirror-separator), [onclick])').count(), 0);
    assert.deepEqual(await page.locator('.ed-doc a').evaluateAll((a) => a.map((x) => x.getAttribute('href'))), ['https://exemplo.org/']);
    await saved(page);
    await context.close();
  });

  await scenario('editor: the bar formats a selection, a link refuses a script, a table grows, blocks turn into others', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await newPage(page, at);
    await page.keyboard.type('uma frase');
    await page.keyboard.press('Shift+Home');
    const bar = page.getByRole('toolbar', { name: 'Formatação' });
    await bar.getByRole('button', { name: 'Negrito' }).click();
    await bar.getByRole('button', { name: 'Negrito', pressed: true }).waitFor();
    await bar.getByRole('button', { name: 'Marca-texto' }).click();
    await page.getByRole('button', { name: 'Verde' }).click();
    assert.equal(await page.locator('.ed-doc span[data-mark=green]').textContent(), 'uma frase');
    await page.keyboard.press('Control+k');
    await page.getByRole('textbox', { name: 'Endereço do link' }).fill('javascript:alert(1)');
    await page.keyboard.press('Enter');
    await page.getByText('Use um endereço completo').waitFor();
    await page.getByRole('textbox', { name: 'Endereço do link' }).fill('exemplo.org');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.ed-doc a').getAttribute('href'), 'https://exemplo.org/');
    await bar.getByRole('button', { name: 'Texto', exact: true }).click();
    await page.getByRole('menuitemradio', { name: 'Citação' }).click();
    assert.deepEqual(await shown(page), ['blockquote']);
    assert.equal(await page.locator('blockquote a strong, blockquote strong').count() > 0, true, 'the marks stay');
    await page.keyboard.press('Control+Alt+0');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('/tabela');
    await page.keyboard.press('Enter');
    await page.keyboard.type('a');
    await page.keyboard.press('Tab');
    await page.keyboard.type('b');
    await page.getByRole('button', { name: 'Linha abaixo' }).click();
    assert.equal(await page.locator('.ed-doc tr').count(), 4);
    await context.close();
  });

  await scenario('editor: a block is dragged by its handle; a formula is written, drawn and corrected', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await newPage(page, at);
    await page.keyboard.type('um'); await page.keyboard.press('Enter');
    await page.keyboard.type('dois'); await page.keyboard.press('Enter');
    await page.keyboard.type('três');
    await page.locator('.ed-doc p').nth(2).hover();
    const from = await page.locator('.ed-handle').boundingBox();
    const to = await page.locator('.ed-doc p').first().boundingBox();
    await page.mouse.move(from.x + 20, from.y + 20); await page.mouse.down();
    for (let i = 1; i <= 6; i++) await page.mouse.move(from.x + 20, from.y + 20 + ((to.y + 2 - from.y - 20) * i) / 6);
    await page.mouse.up();
    assert.deepEqual(await page.locator('.ed-doc p').allInnerTexts(), ['três', 'um', 'dois']);
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('/formula');
    await page.keyboard.press('Enter');
    await page.getByRole('textbox', { name: 'Fórmula' }).fill('\\int_0^1 x^2\\,dx = \\begin{pmatrix} 1 \\\\ 2 \\end{pmatrix}');
    await page.keyboard.press('Enter');
    await page.locator('.ed-doc .ed-math .katex').waitFor();
    await page.locator('.ed-doc .ed-math').click();
    await page.getByRole('textbox', { name: 'Fórmula' }).fill('\\frac{');
    await page.locator('.ed-pop').getByText('Falta alguma parte').waitFor();
    await page.keyboard.press('Escape');
    assert.match(await page.locator('.ed-doc .ed-math').getAttribute('data-tex'), /int_0/);
    await saved(page);
    await context.close();
  });

  },
  async shelves() {
  await scenario('a page goes to the trash and comes back; export as Markdown; erased for good only when asked twice', async () => {
    const context = await fresh({ acceptDownloads: true });
    const page = await context.newPage();
    await newPage(page, at, 'Minha página');
    await page.keyboard.type('texto');
    await saved(page);
    const options = page.getByRole('button', { name: 'Opções da página' });
    await options.click();
    await page.getByRole('menuitem', { name: 'Exportar…' }).click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /Markdown/ }).click()]);
    assert.equal(download.suggestedFilename(), 'Minha página.md');
    assert.match(readFileSync(await download.path(), 'utf8'), /^# Minha página\n\ntexto/);
    await options.click();
    await page.getByRole('menuitem', { name: 'Mover para a lixeira' }).click();
    const undo = page.locator('.nt-toast').getByRole('button', { name: 'Desfazer' });
    await undo.waitFor();
    assert.ok((await pagesOf(page))[0].trashedAt > 0);
    assert.equal(await page.locator('[data-list] a').count(), 0);
    await undo.click();
    await page.locator('[data-list] a').waitFor();
    await page.getByRole('button', { name: 'Opções de Minha página' }).click();
    await page.getByRole('menuitem', { name: 'Mover para a lixeira' }).click();
    await undo.waitFor();
    await page.locator('[data-view]').click();
    await page.getByRole('menuitemradio', { name: 'Lixeira' }).click();
    await page.getByRole('button', { name: 'Esvaziar a lixeira' }).click();
    assert.equal((await pagesOf(page)).length, 1, 'asked first');
    await page.getByRole('button', { name: 'Excluir para sempre' }).click();
    await page.getByText('A lixeira está vazia.').waitFor();
    assert.deepEqual([await pagesOf(page), await storeOf(page, 'bodies'), await storeOf(page, 'texts')], [[], [], []]);
    await context.close();
  });

  await scenario('shelves: folders, subpages, tags, favourites, archive, search inside the text, order', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await newPage(page, at, 'Física');
    await page.keyboard.type('a queda livre dos corpos');
    await saved(page);
    await page.getByRole('button', { name: 'Nova pasta' }).click();
    await page.getByRole('textbox', { name: 'Nome da pasta' }).fill('Provas');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: /^Provas/ }).waitFor();
    const more = page.getByRole('button', { name: 'Opções da página' });
    await more.click();
    await page.getByRole('menuitem', { name: 'Mover para…' }).click();
    await page.getByRole('menuitemradio', { name: 'Provas' }).click();
    await page.getByRole('button', { name: /^Provas\s*1 página/ }).click();
    assert.equal(await page.locator('[data-list] a').count(), 1);
    await more.click();
    await page.getByRole('menuitem', { name: 'Nova subpágina' }).click();
    await page.waitForFunction(() => !document.querySelector('.ed-title').value);
    await page.keyboard.type('Exercícios');
    await saved(page);
    await more.click();
    await page.getByRole('menuitem', { name: 'Etiquetas…' }).click();
    await page.getByRole('combobox', { name: 'Nova etiqueta' }).fill('vestibular');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await more.click();
    await page.getByRole('menuitem', { name: 'Favoritar' }).click();
    await page.getByRole('img', { name: 'Favorita' }).waitFor();
    const pages = await pagesOf(page);
    const [parent, child] = [pages.find((p) => p.title === 'Física'), pages.find((p) => p.title === 'Exercícios')];
    assert.deepEqual([child.parent, child.folder, child.tags, child.favorite], [parent.id, parent.folder, ['vestibular'], true]);
    await page.getByRole('searchbox', { name: 'Buscar nas páginas' }).fill('QUEDA corpos');
    await page.waitForFunction(() => document.querySelectorAll('[data-list] a').length === 1);
    assert.match(await page.locator('[data-list] a').innerText(), /Física\s+.*queda livre/);
    await page.getByRole('searchbox').fill('');
    await page.locator('[data-view]').click();
    await page.getByRole('menuitemradio', { name: 'vestibular' }).click();
    assert.equal(await page.locator('[data-list] a').count(), 1);
    await more.click();
    await page.getByRole('menuitem', { name: 'Arquivar' }).click();
    await page.getByText('Nenhuma página com esta etiqueta.').waitFor();
    // What the content is and where it is kept do not step on each other.
    await page.locator('.ed-doc').click();
    await page.keyboard.type('mais');
    await saved(page);
    assert.ok((await pagesOf(page)).find((p) => p.title === 'Exercícios').archivedAt > 0);
    await context.close();
  });

  },
  async keeping() {
  await scenario('the pages of the first Notes+ come in whole, once, and their originals stay', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await page.goto(at('/sobre/'));
    const lesson = old('aula-funcoes', 'Funções', '', { lesson: 'funcoes', createdAt: 5, updatedAt: 9, blocks: [{ id: 'a', t: 'h2', text: 'Vértice' }, { id: 'b', t: 'p', text: 'uma\nduas linhas' }, { id: 'c', t: 'todo', text: 'rever', done: true }, { id: 'd', t: 'math', text: 'x = 1/2' }, { id: 'e', t: 'code', text: 'a = 1\nb = 2' }] });
    await page.evaluate((note) => localStorage.setItem('paulex.notes.v1.aula-funcoes', JSON.stringify(note)), lesson);
    for (let i = 0; i < 2; i++) { await page.goto(at('/notes/')); await page.locator('.ws-notes a', { hasText: 'Funções' }).waitFor(); }
    const pages = await pagesOf(page);
    assert.equal(pages.length, 1);
    assert.deepEqual([pages[0].id, pages[0].link, pages[0].createdAt], ['aula-funcoes', { kind: 'lesson', id: 'funcoes' }, 5]);
    assert.deepEqual(pages[0].blocks, ['h1:Vértice', 'paragraph:umaduas linhas', 'task+:rever', 'math_block:x = 1/2', 'code_block:a = 1\nb = 2']);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('paulex.notes.v1.aula-funcoes'))), lesson);
    await page.goto(at('/notes/aulas/funcoes/'));
    await page.getByRole('button', { name: 'Anotar', exact: true }).click();
    await page.locator('.ls-panel .ed-doc h1', { hasText: 'Vértice' }).waitFor();
    await context.close();
  });

  await scenario('two tabs on one page: the later writer keeps a copy, nothing is lost; an idle tab follows', async () => {
    const context = await fresh();
    const seed = await context.newPage();
    await seed.goto(at('/sobre/'));
    await seed.evaluate((note) => localStorage.setItem('paulex.notes.v1.dupla', JSON.stringify(note)), old('dupla', 'Dupla'));
    const [a, b] = [await context.newPage(), await context.newPage()];
    for (const p of [a, b]) { await p.goto(at('/notes/anotacoes/#dupla')); await p.locator('.ed-doc p', { hasText: 'base' }).waitFor(); }
    // The words of one tab appear in the other while nothing is being written there.
    await a.locator('.ed-doc p').click();
    await a.keyboard.press('End');
    await a.keyboard.type(' nova');
    await b.locator('.ed-doc p', { hasText: 'base nova' }).waitFor();
    // Now both write before either has saved.
    const write = (p, text) => p.evaluate((text) => { const el = document.querySelector('.ed-doc'); el.focus(); getSelection().selectAllChildren(el.querySelector('p')); document.execCommand('insertText', false, text); }, text);
    await Promise.all([write(a, 'de a'), write(b, 'de b')]);
    await a.waitForFunction(() => document.querySelectorAll('[data-list] a').length === 2);
    assert.deepEqual((await pagesOf(a)).map((n) => n.blocks[0]).sort(), ['paragraph:de a', 'paragraph:de b']);
    await context.close();
  });

  await scenario('a tab closed in the middle of a word: what was written comes back', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await newPage(page, at, 'Interrompida');
    await saved(page);
    // The database stops answering, as it does when the tab is killed; the page says it is leaving.
    await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('gone', 'AbortError'); }; });
    await page.keyboard.type('última frase');
    await page.close();
    const again = await context.newPage();
    await again.goto(at('/notes/anotacoes/'));
    await again.locator('[data-list] a', { hasText: 'Interrompida' }).click();
    await again.locator('.ed-doc p', { hasText: 'última frase' }).waitFor();
    assert.equal(await again.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('paulex.journal.'))), false);
    await context.close();
  });

  await scenario('hostile text stays text; a damaged page is kept, said, and does not hide the others', async () => {
    const context = await fresh();
    const page = await context.newPage();
    page.on('dialog', () => problems.push('a dialog opened'));
    await page.goto(at('/sobre/'));
    const evil = '<img src=x onerror=alert(1)>';
    await page.evaluate(({ evil, note }) => {
      localStorage.setItem('paulex.notes.v1.mal', JSON.stringify({ ...note, blocks: [{ id: 'a', t: 'p', text: evil }, { id: 'b', t: 'math', text: `${evil} = 1` }, { id: 'c', t: 'math', text: '\\href{javascript:alert(1)}{x}' }] }));
      localStorage.setItem('paulex.notes.v1.torta', '{"version":');
      localStorage.setItem('paulex.study.v1', JSON.stringify({ version: 1, favorites: { lessons: [evil], resources: ['"><script>'] }, attempts: [{ q: evil, at: 1, correct: true, source: 'practice' }] }));
    }, { evil, note: old('mal', evil) });
    for (const path of ['/notes/anotacoes/#mal', '/notes/', '/notes/dados/', '/notes/revisao/']) {
      await page.goto(at('/sobre/'));
      await page.goto(at(path));
      if (path.endsWith('mal')) await page.locator('.ed-doc p', { hasText: 'onerror' }).waitFor();
      assert.equal(await page.locator('.nt img, .nt main script, .nt [href^=javascript]').count(), 0, path);
    }
    await page.goto(at('/notes/anotacoes/'));
    await page.locator('[data-unreadable]').getByText('1 página antiga não pôde ser lida').waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('paulex.notes.v1.torta')), '{"version":');
    await context.close();
  });

  await scenario('a full storage is said, never "saved"; the text stays on screen and is saved when there is room', async () => {
    const context = await fresh();
    const page = await context.newPage();
    await page.goto(at('/notes/anotacoes/'));
    await page.getByRole('button', { name: 'Nova página', exact: true }).click();
    await page.locator('.ed-title').waitFor();
    await page.evaluate(() => { const put = IDBObjectStore.prototype.put; window.room = () => { IDBObjectStore.prototype.put = put; }; IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
    await page.keyboard.type('não cabe');
    await page.getByText(/Não foi possível salvar/).waitFor();
    assert.equal(await page.locator('.ed-title').inputValue(), 'não cabe');
    assert.deepEqual(await pagesOf(page), []);
    await page.evaluate(() => window.room());
    await page.keyboard.type(' ainda');
    await saved(page);
    assert.equal((await pagesOf(page))[0].title, 'não cabe ainda');
    await context.close();
  });

  await scenario('phone: the bar is over the bottom edge, the handle opens the menu, nothing is wider than the screen', async () => {
    const context = await fresh({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await newPage(page, at, 'No telefone');
    await page.keyboard.type('texto');
    const bar = await page.getByRole('toolbar', { name: 'Formatação' }).boundingBox();
    assert.ok(Math.abs(bar.y + bar.height - 844) <= 1, `${bar.y + bar.height}`);
    await page.locator('.ed-handle').tap();
    await page.getByRole('menuitem', { name: 'Duplicar' }).tap();
    assert.deepEqual(await page.locator('.ed-doc p').allInnerTexts(), ['texto', 'texto']);
    await page.getByRole('button', { name: 'Inserir', exact: true }).first().tap();
    await page.getByRole('option', { name: /^Tabela/ }).tap();
    assert.equal(await page.locator('.nt-main').evaluate((el) => el.scrollWidth - el.clientWidth), 0);
    await page.getByRole('link', { name: 'Páginas' }).tap();
    await page.locator('[data-list] a', { hasText: 'No telefone' }).waitFor();
    await context.close();
  });
  },
});
