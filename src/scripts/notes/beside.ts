// The notes beside what is being studied: a lesson of Notes+ (lesson.ts) or a video (src/scripts/learn/watch.ts). A column whose
// width the reader chooses, or a sheet on a narrow screen, with the page of the notebook that belongs to it.
import { SPRINGS } from '../../lib/notes/spring.ts';
import { msg } from '../../i18n/words/notes.ts';
import { h, url } from '../study/app.ts';
import type { Editor, load as Load, OpenOptions } from './editor/open.ts';
import { STATUS_TEXT } from './editor/session.ts';
import { reduced, say, slide, springs } from './motion.ts';
import { changed, library } from './store.ts';

export interface BesideOptions {
  /** What holds the page and the panel: .ls, with its parts (src/pages/notes/aulas/[id].astro). */
  root: HTMLElement;
  /** The page of the notebook, asked for when the panel opens. null: there is none yet, and `waiting` says why. */
  subject(): { id: string; draft: Parameters<typeof Load>[1] } | null;
  waiting?: string;
  more?: Pick<OpenOptions, 'tap'>;
}
export interface Beside {
  isOpen(): boolean;
  open(): Promise<Editor | null>;
  close(): void;
  /** The page that is open, if any. */
  page(): Promise<Editor | null> | null;
  /** What is being studied changed: what was written is kept, and the page of the new one takes its place. */
  turn(): Promise<void>;
  panel: HTMLElement;
}

export function beside({ root, subject, waiting, more }: BesideOptions): Beside {
  const panel = root.querySelector<HTMLElement>('[data-notes-panel]')!;
  const split = root.querySelector<HTMLElement>('[data-split]')!;
  const toggleNotes = document.querySelector<HTMLButtonElement>('[data-notes-toggle]')!;
  const narrow = matchMedia('(max-width: 899px)');
  const status = panel.querySelector<HTMLElement>('[data-notes-status]')!;
  let page: Promise<Editor | null> | null = null;
  async function openPage(): Promise<Editor | null> {
    const holder = panel.querySelector<HTMLElement>('[data-notes-editor]')!;
    const about = subject();
    if (!about) { holder.replaceChildren(h('p', { class: 'st-notice' }, waiting ?? '')); return null; }
    // The editor is large, and whoever only came to read or to watch does not wait for it.
    const parts = await import('./editor/open.ts').catch(() => null);
    // Asked for again, it is fetched again.
    if (!parts) { page = null; holder.replaceChildren(h('p', { class: 'st-notice' }, msg('lesson.semEditor'))); return null; }
    const loaded = await parts.load(about.id, about.draft).catch(() => 'damaged' as const);
    if (typeof loaded === 'string') { holder.replaceChildren(h('p', { class: 'st-notice' }, msg(loaded === 'newer' ? 'lesson.estaPaginaFoiEscritaPor' : loaded === 'waiting' ? 'lesson.espera' : 'lesson.oConteudoDestaPaginaNao'))); return null; }
    // Sent to the trash and asked for again: it comes back.
    if (loaded.page.trashedAt !== null) { await (await library).patch([loaded.page.id], () => ({ trashedAt: null })); loaded.page = { ...loaded.page, trashedAt: null }; changed(); }
    return parts.openEditor(holder, loaded, { status: (s) => { status.dataset['is'] = s; say(status, STATUS_TEXT[s]); }, navigate: (id) => location.assign(`${url('/notes/anotacoes/')}#${id}`), ...more });
  }
  const isOpen = () => root.dataset['notes'] === 'open';
  const body = root.querySelector<HTMLElement>('.ls-body')!;

  const sheet = springs([1], SPRINGS.panel, ([p]) => { panel.style.transform = p! < 0.001 ? '' : `translateY(${p! * 100}%)`; }, () => { if (sheet.values[0]! > 0.5) shut(); }, 0.002);
  function shut(): void {
    delete root.dataset['notes'];
    panel.style.transform = '';
    toggleNotes.setAttribute('aria-expanded', 'false');
  }
  function openNotes(): Promise<Editor | null> {
    page ??= openPage();
    if (!isOpen()) {
      const before = body.getBoundingClientRect().left;
      root.dataset['notes'] = 'open';
      toggleNotes.setAttribute('aria-expanded', 'true');
      if (narrow.matches) sheet.set([reduced() ? 0 : 1]);
      else { slide(panel, 60); slide(body, before - body.getBoundingClientRect().left); }
      try { sessionStorage.setItem('paulex.notes.panel', 'open'); } catch { /* opens closed next time */ }
      dispatchEvent(new Event('resize'));
    }
    if (narrow.matches) sheet.to([0]);
    return page;
  }
  function closeNotes(velocity?: number): void {
    void page?.then((p) => p?.flush());
    try { sessionStorage.removeItem('paulex.notes.panel'); } catch { /* nothing was kept */ }
    if (panel.contains(document.activeElement)) toggleNotes.focus({ preventScroll: true });
    if (narrow.matches) { sheet.to([1], velocity); if (reduced()) shut(); return; }
    const before = body.getBoundingClientRect().left;
    shut();
    slide(body, before - body.getBoundingClientRect().left);
  }
  toggleNotes.hidden = false;
  toggleNotes.addEventListener('click', () => { if (isOpen()) closeNotes(); else openNotes(); });
  panel.querySelector('[data-notes-close]')!.addEventListener('click', () => closeNotes());
  narrow.addEventListener('change', () => { if (isOpen()) sheet.set([0]); });

  /* The divider: by hand, or with the arrow keys. */
  const width = (px: number, keepIt: boolean) => {
    const max = Math.min(720, root.clientWidth - 380);
    const w = Math.round(Math.min(max, Math.max(280, px)));
    root.style.setProperty('--notes', `${w}px`);
    split.setAttribute('aria-valuenow', String(w));
    split.setAttribute('aria-valuemax', String(Math.max(280, max)));
    if (keepIt) { try { localStorage.setItem('paulex.notes.width', String(w)); } catch { /* lasts for this page */ } dispatchEvent(new Event('resize')); }
  };
  /** The column's width; the panel itself is wider, it runs to the edge of the window. */
  const panelWidth = () => Number.parseFloat(getComputedStyle(root).gridTemplateColumns.split(' ').at(-1)!);
  split.addEventListener('pointerdown', (e) => {
    split.setPointerCapture(e.pointerId);
    const start = panelWidth() + e.clientX;
    const move = (m: PointerEvent) => width(start - m.clientX, false);
    const up = () => { split.removeEventListener('pointermove', move); width(panelWidth(), true); };
    split.addEventListener('pointermove', move);
    split.addEventListener('lostpointercapture', up, { once: true });
  });
  split.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: 32, ArrowRight: -32 }[e.key];
    if (d) { e.preventDefault(); width(panelWidth() + d, true); }
  });
  try { const saved = Number(localStorage.getItem('paulex.notes.width')); if (saved) width(saved, false); } catch { /* default width */ }

  /* The sheet on a phone or a narrow tablet: pulled down by its grip, it follows and leaves. */
  const grip = panel.querySelector<HTMLElement>('[data-grip]')!;
  // Pulled, these uncover what was under them where the pull began: Safari would go on to drag the link that is there.
  for (const pulled of [grip, split]) pulled.addEventListener('mousedown', (e) => { e.preventDefault(); pulled.focus({ preventScroll: true }); });
  grip.addEventListener('pointerdown', (down) => {
    grip.setPointerCapture(down.pointerId);
    const height = panel.offsetHeight;
    const from = sheet.values[0]! * height;
    let last = { y: down.clientY, t: down.timeStamp, v: 0 };
    const move = (e: PointerEvent) => {
      last = { y: e.clientY, t: e.timeStamp, v: ((e.clientY - last.y) / height / Math.max(1, e.timeStamp - last.t)) * 1000 };
      sheet.set([Math.max(0, (from + e.clientY - down.clientY) / height)]);
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('lostpointercapture', () => {
      grip.removeEventListener('pointermove', move);
      if (sheet.values[0]! > 0.4 || last.v > 1.2) closeNotes(last.v); else sheet.to([0], last.v);
    }, { once: true });
  });

  return {
    isOpen, open: openNotes, close: () => closeNotes(), page: () => page, panel,
    async turn() {
      const before = page;
      page = null;
      // Its last words are only on the screen: it stays there, and says it could not be saved.
      if (!await ((await before)?.close() ?? true)) { page = before; return; }
      if (isOpen()) { page ??= openPage(); await page; } else panel.querySelector('[data-notes-editor]')!.replaceChildren();
    },
  };
}
/** Whether it was open in the last page: it stays open from one lesson to the next. Never on a narrow screen, where it covers. */
export const wasOpen = (): boolean => { try { return Boolean(sessionStorage.getItem('paulex.notes.panel')) && !matchMedia('(max-width: 899px)').matches; } catch { return false; } };
