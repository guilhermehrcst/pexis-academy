// The page editor. Each block is a plain textarea: the browser's own caret, spelling, dictation and pen
// handwriting work untouched, and what is stored is text. It saves by itself, never over another tab's work.
import { parseMath } from '../../lib/notes/math.ts';
import { emptyNote, following, fromText, isBlank, lessonNoteId, mark, newBlock, NOTE_LIMITS, noteTitle, toMarkdown, type BlockType, type Note, type NoteBlock } from '../../lib/notes/notes.ts';
import type { TopicId } from '../../lib/study/types.ts';
import { h } from '../study/app.ts';
import { icon, mathElement } from './dom.ts';
import { appear, slide } from './motion.ts';
import { notes, toast } from './store.ts';

const NAMES: Readonly<Record<BlockType, [string, string]>> = {
  p: ['Texto', ''], h2: ['Título', '#'], h3: ['Subtítulo', '##'], ul: ['Lista', '-'], ol: ['Lista numerada', '1.'], todo: ['Tarefa', '[]'], quote: ['Citação', '>'], math: ['Fórmula', '$$'], code: ['Código', '```'],
};
const HOLDER: Partial<Record<BlockType, string>> = { h2: 'Título', h3: 'Subtítulo', ul: 'Item', ol: 'Item', todo: 'Tarefa', quote: 'Citação', math: 'x^2 - 5x + 6 = 0', code: 'Código' };
const grows = CSS.supports('field-sizing', 'content');
const fit = (el: HTMLTextAreaElement) => { if (!grows) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } };

export interface Editor {
  readonly note: Note;
  /** Adds a block at the end and puts the caret there. */
  add(t: BlockType, text: string): void;
  flush(): void;
  close(): void;
}

export function editor(root: HTMLElement, initial: Note, status: (text: string) => void): Editor {
  let note = initial;
  let seen = note.updatedAt;
  let dirty = false;
  let timer = 0;
  let open = true;

  /* ---- Saving. */
  function flush(): void {
    clearTimeout(timer);
    if (!dirty || (seen === 0 && isBlank(note))) return;
    let result = notes.save(note, seen, Date.now());
    if (result === 'conflict') {
      // Another tab saved (or removed) this page meanwhile. Both versions stay: this one becomes a copy.
      note = { ...note, id: emptyNote(Date.now()).id, title: `${noteTitle(note)} (cópia)`.slice(0, NOTE_LIMITS.title), lesson: null };
      result = notes.save(note, 0, Date.now());
      if (result === 'saved') { title.value = note.title; toast('Esta página mudou em outra aba. A sua versão foi salva como cópia.'); }
    }
    if (result === 'saved') { dirty = false; seen = note.updatedAt; status('Salvo neste navegador'); document.dispatchEvent(new CustomEvent('notes:changed', { detail: note.id })); }
    else status('Não foi possível salvar. Exporte a página para não perdê-la.');
  }
  const touch = () => { dirty = true; status('Salvando…'); clearTimeout(timer); timer = window.setTimeout(flush, 400); };
  const leaving = () => { if (document.visibilityState === 'hidden') flush(); };
  const elsewhere = () => {
    if (dirty) return;
    const current = notes.get(note.id);
    if (current && current.updatedAt !== seen) { note = current; seen = current.updatedAt; draw(); }
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', leaving);
  window.addEventListener('storage', elsewhere);

  /* ---- Blocks. */
  const title = h('textarea', { class: 'ed-title', rows: 1, 'aria-label': 'Título da página', placeholder: 'Sem título', maxlength: String(NOTE_LIMITS.title) });
  const list = h('div', { class: 'ed-blocks' });
  const rowOf = (id: string) => list.querySelector<HTMLElement>(`[data-id="${id}"]`)!;
  const area = (id: string) => rowOf(id).querySelector('textarea')!;
  const focus = (id: string, caret: number) => { const el = area(id); el.focus(); el.setSelectionRange(caret, caret); };
  const at = (id: string) => note.blocks.findIndex((b) => b.id === id);

  function number(): void {
    let n = 0;
    note.blocks.forEach((b) => { n = b.t === 'ol' ? n + 1 : 0; if (n) rowOf(b.id).querySelector('.ed-bullet')!.textContent = `${n}.`; });
  }
  function insert(index: number, block: NoteBlock, show = true): void {
    if (note.blocks.length >= NOTE_LIMITS.blocks) { toast('Esta página chegou ao limite de blocos. Continue em uma nova.'); return; }
    note.blocks.splice(index, 0, block);
    const el = row(block);
    list.insertBefore(el, list.children[index] ?? null);
    fit(el.querySelector('textarea')!);
    if (show) appear(el);
    number();
    touch();
  }
  function remove(index: number): void {
    const [gone] = note.blocks.splice(index, 1);
    rowOf(gone!.id).remove();
    if (!note.blocks.length) insert(0, newBlock(), false);
    number();
    touch();
  }
  function change(block: NoteBlock, t: BlockType, text = block.text): void {
    block.t = t;
    block.text = text;
    if (t === 'todo') block.done = false; else delete block.done;
    const el = row(block);
    rowOf(block.id).replaceWith(el);
    fit(el.querySelector('textarea')!);
    number();
    touch();
  }
  function shift(block: NoteBlock, by: -1 | 1): void {
    const i = at(block.id);
    const other = note.blocks[i + by];
    if (!other) return;
    const [a, b] = [rowOf(block.id), rowOf(other.id)];
    const [ya, yb] = [a.offsetTop, b.offsetTop];
    note.blocks[i] = other;
    note.blocks[i + by] = block;
    if (by < 0) list.insertBefore(a, b); else list.insertBefore(b, a);
    slide(a, 0, ya - a.offsetTop);
    slide(b, 0, yb - b.offsetTop);
    number();
    touch();
  }

  /* ---- The block menu. */
  let menu: { el: HTMLElement; from: HTMLElement } | null = null;
  function closeMenu(back = false): void {
    if (!menu) return;
    const { el, from } = menu;
    menu = null;
    from.setAttribute('aria-expanded', 'false');
    el.remove();
    if (back) from.focus();
  }
  function openMenu(block: NoteBlock, from: HTMLElement): void {
    closeMenu();
    const i = at(block.id);
    const pick = (run: () => void) => () => { closeMenu(); run(); };
    const into = (t: BlockType) => pick(() => {
      // An empty block becomes the chosen kind; a written one gets a new neighbour of it.
      if (!block.text.trim()) { change(block, t, ''); focus(block.id, 0); return; }
      const next = newBlock(t);
      insert(at(block.id) + 1, next);
      focus(next.id, 0);
    });
    const item = (label: string, key: string, run: () => void, disabled = false) => h('button', { type: 'button', role: 'menuitem', tabindex: '-1', disabled, onclick: run }, label, key ? h('kbd', {}, key) : null);
    const el = h('div', { class: 'ed-menu', role: 'menu', 'aria-label': 'Bloco' },
      ...(Object.keys(NAMES) as BlockType[]).map((t) => item(NAMES[t][0], NAMES[t][1], into(t))),
      h('hr', { role: 'separator' }),
      item('Mover para cima', '', pick(() => { shift(block, -1); focus(block.id, 0); }), i === 0),
      item('Mover para baixo', '', pick(() => { shift(block, 1); focus(block.id, 0); }), i === note.blocks.length - 1),
      item('Apagar bloco', '', pick(() => {
        const index = at(block.id);
        const copy = { ...block };
        remove(index);
        focus(note.blocks[Math.max(0, index - 1)]!.id, 0);
        if (copy.text.trim()) toast('Bloco apagado.', { label: 'Desfazer', run: () => { if (open) { insert(Math.min(index, note.blocks.length), copy); focus(copy.id, copy.text.length); } } });
      })));
    el.addEventListener('keydown', (e) => {
      const items = [...el.querySelectorAll<HTMLButtonElement>('button:enabled')];
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (step) { e.preventDefault(); items[(items.indexOf(document.activeElement as HTMLButtonElement) + step + items.length) % items.length]!.focus(); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(true); }
      if (e.key === 'Tab') closeMenu();
    });
    menu = { el, from };
    from.setAttribute('aria-expanded', 'true');
    from.closest('.ed-block')!.append(el);
    appear(el);
    el.querySelector('button')!.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
  }
  const outside = (e: Event) => { if (menu && !menu.el.contains(e.target as Node) && !menu.from.contains(e.target as Node)) closeMenu(); };
  document.addEventListener('pointerdown', outside);

  function row(block: NoteBlock): HTMLElement {
    const text = h('textarea', { rows: 1, 'aria-label': NAMES[block.t][0], placeholder: HOLDER[block.t] ?? (note.blocks.length === 1 ? 'Escreva, ou digite / para escolher um bloco' : ''), maxlength: String(NOTE_LIMITS.text), spellcheck: block.t === 'code' || block.t === 'math' ? 'false' : 'true' });
    text.value = block.text;
    const preview = block.t === 'math' ? h('div', { class: 'ed-math' }) : null;
    const formula = () => {
      if (!preview) return;
      if (!block.text.trim()) { preview.replaceChildren(h('p', {}, 'A fórmula aparece aqui.')); return; }
      try { preview.replaceChildren(mathElement(parseMath(block.text))); } catch { preview.replaceChildren(h('p', {}, 'Falta alguma parte. Exemplos: 3/4, x^2, raiz(16), 2(x + 1) = 10')); }
    };
    formula();
    text.addEventListener('input', (e) => {
      if (block.t === 'p' && text.value === '/' && !(e as InputEvent).isComposing) { block.text = text.value = ''; openMenu(block, add); touch(); return; }
      const m = block.t === 'p' && !(e as InputEvent).isComposing ? mark(text.value) : null;
      if (m) { change(block, m.t, m.text); focus(block.id, 0); return; }
      block.text = text.value;
      fit(text);
      formula();
      touch();
    });
    text.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      const i = at(block.id);
      const [from, to] = [text.selectionStart, text.selectionEnd];
      if (e.key === 'Enter' && !e.shiftKey && (block.t !== 'code' || e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        if (!block.text && following(block.t) !== 'p') { change(block, 'p'); focus(block.id, 0); return; }
        const next = newBlock(following(block.t), text.value.slice(to));
        block.text = text.value = text.value.slice(0, from);
        fit(text);
        formula();
        insert(i + 1, next, false);
        focus(next.id, 0);
      } else if (e.key === 'Backspace' && from === 0 && to === 0) {
        if (block.t !== 'p') { e.preventDefault(); change(block, 'p'); focus(block.id, 0); return; }
        const before = note.blocks[i - 1];
        if (!before) return;
        e.preventDefault();
        const caret = before.text.length;
        before.text += block.text;
        remove(i);
        const el = area(before.id);
        el.value = before.text;
        fit(el);
        focus(before.id, caret);
      } else if (e.key === 'ArrowUp' && e.altKey) { e.preventDefault(); shift(block, -1); text.focus(); }
      else if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); shift(block, 1); text.focus(); }
      else if (e.key === 'ArrowUp' && to === 0) { const before = note.blocks[i - 1]; e.preventDefault(); if (before) focus(before.id, before.text.length); else title.focus(); }
      else if (e.key === 'ArrowDown' && from === text.value.length) {
        const after = note.blocks[i + 1];
        if (after) { e.preventDefault(); focus(after.id, 0); }
        else if (block.t !== 'p') { e.preventDefault(); const next = newBlock(); insert(i + 1, next, false); focus(next.id, 0); }
      }
    });
    text.addEventListener('paste', (e) => {
      const pasted = e.clipboardData?.getData('text/plain') ?? '';
      if (block.t === 'code' || !/\n/.test(pasted.trim())) return;
      e.preventDefault();
      const blocks = fromText(pasted);
      const i = at(block.id);
      const tail = text.value.slice(text.selectionEnd);
      block.text = text.value.slice(0, text.selectionStart);
      if (tail) blocks.push(newBlock('p', tail));
      if (block.text) { text.value = block.text; fit(text); } else { blocks[0]!.id = block.id; Object.assign(block, blocks.shift()); change(block, block.t); }
      blocks.forEach((b, n) => insert(i + 1 + n, b, false));
      const last = blocks.at(-1) ?? block;
      focus(last.id, last.text.length);
    });
    const add = h('button', { class: 'ed-add', type: 'button', 'aria-label': 'Abrir opções do bloco', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => { if (menu?.from === add) closeMenu(true); else openMenu(block, add); } }, icon('plus'));
    const lead = block.t === 'todo'
      ? h('input', { type: 'checkbox', checked: block.done ?? false, 'aria-label': 'Concluída', onchange: (e: Event) => { block.done = (e.target as HTMLInputElement).checked; touch(); } })
      : block.t === 'ul' || block.t === 'ol' ? h('span', { class: 'ed-bullet', 'aria-hidden': 'true' }, '•') : null;
    return h('div', { class: 'ed-block', 'data-id': block.id, 'data-t': block.t }, add, h('div', { class: 'ed-body' }, lead, h('div', {}, preview, text)));
  }

  function draw(): void {
    closeMenu();
    title.value = note.title;
    list.replaceChildren(...note.blocks.map(row));
    number();
    for (const el of [title, ...list.querySelectorAll('textarea')]) fit(el);
  }
  title.addEventListener('input', () => { title.value = title.value.replace(/\n/g, ' '); note.title = title.value; fit(title); touch(); });
  title.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' && !e.isComposing) || (e.key === 'ArrowDown' && title.selectionStart === title.value.length)) { e.preventDefault(); focus(note.blocks[0]!.id, 0); }
  });
  root.replaceChildren(h('div', { class: 'ed' }, title, list));
  draw();
  const refit = () => { for (const el of [title, ...list.querySelectorAll('textarea')]) fit(el); };
  window.addEventListener('resize', refit);
  // Heights measured before the reading font arrives would be wrong.
  void document.fonts.ready.then(refit);
  status(note.updatedAt ? 'Salvo neste navegador' : 'Nova página');

  return {
    get note() { return note; },
    add(t, text) {
      const last = note.blocks.at(-1)!;
      if (!last.text && last.t === 'p') change(last, t, text); else insert(note.blocks.length, newBlock(t, text));
      const end = note.blocks.at(-1)!;
      focus(end.id, end.text.length);
      rowOf(end.id).scrollIntoView({ block: 'nearest' });
    },
    flush,
    close() {
      flush();
      open = false;
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', leaving);
      window.removeEventListener('storage', elsewhere);
      window.removeEventListener('resize', refit);
      document.removeEventListener('pointerdown', outside);
    },
  };
}

/** The page of a lesson: the one already there, or a new one that is stored when something is written. */
export const lessonNote = (topic: TopicId, title: string): Note => notes.get(lessonNoteId(topic)) ?? emptyNote(Date.now(), { id: lessonNoteId(topic), title, lesson: topic });

export function download(note: Note): void {
  const link = h('a', { href: URL.createObjectURL(new Blob([toMarkdown(note)], { type: 'text/markdown;charset=utf-8' })), download: `${noteTitle(note).replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'anotacao'}.md` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
