// Flashcards: write them, answer the ones of the day, change or take them away. The question stays in sight beside its answer: the student
// compares the two and says, alone, whether it was known.
import { answered, dueCards, newCard, SIDE, type Card } from '../../lib/notes/cards.ts';
import { dayNumber } from '../../lib/study/calendar.ts';
import type { SubjectId } from '../../lib/taxonomy.ts';
import { h } from '../study/app.ts';
import { icon } from './dom.ts';
import { appear } from './motion.ts';
import { changed, keepStored, library, onChange, toast } from './store.ts';
import { msg } from '../../i18n/words/notes.ts';

const root = document.querySelector<HTMLElement>('[data-cards]')!;
/** The subjects, with their names as the page shows them. */
const names = document.querySelector<HTMLSelectElement>('[data-subjects]')!;
const nameOf = (id: SubjectId): string => names.querySelector(`option[value="${id}"]`)!.textContent!;
const areaOf = (c: Card): string | undefined => (c.subject ? names.querySelector<HTMLOptionElement>(`option[value="${c.subject}"]`)!.dataset['area'] : undefined);

let cards: Card[] = [];
/** The round under way: the cards it began with, and how many were known at first. */
let round: { ids: string[]; at: number; known: number } | null = null;
let subject: SubjectId | '' = '';
let editing: string | null = null;

const failed = () => toast(msg('cards.failed'));
async function put(id: string, how: (card: Card | null) => Card | null): Promise<boolean> {
  try { await (await library).changeCard(id, how); keepStored(); await read(); changed({}); return true; } catch { failed(); return false; }
}
async function read(): Promise<void> { cards = await (await library).cards(); }

/* ---- Writing. */
let sides = 0;
const side = (name: 'front' | 'back', label: string, value = ''): HTMLElement => {
  const wrong = h('span', { class: 'fc-wrong', id: `fc-${name}-${++sides}`, hidden: true }, msg(`cards.empty.${name}`));
  const box = h('textarea', { name, rows: '3', maxlength: String(SIDE), 'aria-required': 'true', 'aria-describedby': wrong.id, oninput: () => { if (box.value.trim()) tell(box, false); } }, value);
  return h('label', { class: 'st-field' }, h('span', {}, label), box, wrong);
};
/** What is missing is said beside the field, in the page: what the browser says by itself is in its own language, and gone in a moment. */
function tell(box: HTMLElement, wrong: boolean): void { box.setAttribute('aria-invalid', String(wrong)); document.getElementById(box.getAttribute('aria-describedby')!)!.hidden = !wrong; }
function chooser(value: SubjectId | null): HTMLElement {
  const select = h('select', { name: 'subject' }, h('option', { value: '' }, msg('cards.noSubject')), [...names.options].map((o) => h('option', { value: o.value }, o.textContent!)));
  select.value = value ?? '';
  return h('label', { class: 'st-field' }, h('span', {}, msg('cards.subject')), select);
}
function form(card: Card | null, done: () => void): HTMLFormElement {
  const el: HTMLFormElement = h('form', { class: 'fc-form', novalidate: true, onsubmit: async (e: Event) => {
    e.preventDefault();
    const data = new FormData(el);
    const [front, back] = [String(data.get('front')).trim(), String(data.get('back')).trim()];
    for (const [name, text] of [['back', back], ['front', front]] as const) { const box = el.elements.namedItem(name) as HTMLElement; tell(box, !text); if (!text) box.focus(); }
    if (!front || !back) return;
    const about = (String(data.get('subject')) || null) as SubjectId | null;
    const now = Date.now();
    const next = card ? null : newCard(front, back, about, now);
    if (!(await put(card?.id ?? next!.id, (there) => next ?? (there && { ...there, front, back, subject: about, updatedAt: now })))) return;
    done();
  } }, h('div', { class: 'fc-sides' }, side('front', msg('cards.front'), card?.front), side('back', msg('cards.back'), card?.back)),
    h('div', { class: 'st-row' }, chooser(card ? card.subject : subject || null),
      h('button', { class: `st-btn${card || !cards.length ? ' st-primary' : ''}`, type: 'submit' }, msg(card ? 'cards.save' : 'cards.add')),
      card ? h('button', { class: 'st-btn', type: 'button', onclick: done }, msg('cards.cancel')) : null));
  return el;
}
async function remove(card: Card): Promise<void> {
  if (!(await put(card.id, () => null))) return;
  draw();
  // The focus was on what is gone.
  root.querySelector<HTMLElement>('[data-cards-title]')?.focus();
  toast(msg('cards.removed'), { label: msg('cards.undo'), run: () => void put(card.id, () => card).then((ok) => { if (ok) draw(); }) });
}

/* ---- Answering. */
const returns = (card: Card): string => { const days = card.due - dayNumber(Date.now()); return days <= 0 ? msg('cards.dueToday') : msg('cards.returns', { count: days }); };
function begin(list: readonly Card[]): void { round = { ids: list.map((c) => c.id), at: 0, known: 0 }; ask(); }
function ask(): void {
  // One taken away in another tab is skipped.
  while (round && round.at < round.ids.length && !cards.some((c) => c.id === round!.ids[round!.at])) round.ids.splice(round.at, 1);
  if (!round || round.at >= round.ids.length) { finish(); return; }
  const card = cards.find((c) => c.id === round!.ids[round!.at])!;
  const back = h('div', { class: 'fc-back', tabindex: '-1', hidden: true }, h('p', { class: 'fc-label' }, msg('cards.back')), h('p', { class: 'fc-text' }, card.back));
  const show = h('button', { class: 'st-btn st-primary', type: 'button', onclick: () => {
    back.hidden = false;
    show.hidden = true;
    say.hidden = false;
    appear(back);
    back.focus({ preventScroll: true });
    back.scrollIntoView({ block: 'nearest' });
  } }, msg('cards.show'));
  const answer = (known: boolean) => { void put(card.id, (there) => there && answered(there, known, Date.now())).then((ok) => { if (!ok || !round) return; round.at++; if (known) round.known++; ask(); }); };
  const say = h('div', { class: 'st-row', role: 'group', 'aria-label': msg('cards.didYouKnow'), hidden: true },
    h('button', { class: 'st-btn', type: 'button', 'data-known': 'no', onclick: () => answer(false) }, msg('cards.missed')),
    h('button', { class: 'st-btn', type: 'button', 'data-known': 'yes', onclick: () => answer(true) }, msg('cards.known')));
  const front = h('div', { class: 'fc-front', tabindex: '-1' }, h('p', { class: 'fc-label' }, msg('cards.front')), h('p', { class: 'fc-text' }, card.front));
  root.replaceChildren(h('article', { class: 'fc-round', 'data-hue': areaOf(card), 'aria-label': msg('cards.at', { at: round.at + 1, total: round.ids.length }) },
    h('header', {}, h('p', { class: 'nt-muted' }, msg('cards.at', { at: round.at + 1, total: round.ids.length }), card.subject ? `, ${nameOf(card.subject)}` : ''),
      h('button', { class: 'st-btn', type: 'button', onclick: () => { round = null; draw(); root.querySelector<HTMLElement>('button')?.focus(); } }, msg('cards.stop'))),
    front, back, h('footer', {}, show, say)));
  front.focus({ preventScroll: true });
}
function finish(): void {
  const { ids, known } = round!;
  round = null;
  draw(ids.length ? h('p', { class: 'fc-done', role: 'status', tabindex: '-1' }, msg('cards.done', { known, count: ids.length })) : null);
  root.querySelector<HTMLElement>('.fc-done')?.focus();
}
// 1 and 2 answer, for who has a keyboard; Enter and the space bar already press the button in focus.
document.addEventListener('keydown', (e) => {
  if (!round || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest('dialog, input, textarea, select')) return;
  const back = root.querySelector<HTMLElement>('.fc-back')!;
  if ((e.key === '1' || e.key === '2') && !back.hidden) { e.preventDefault(); root.querySelector<HTMLElement>(`[data-known="${e.key === '1' ? 'no' : 'yes'}"]`)!.click(); }
  if (e.key === ' ' && back.hidden && !(e.target as Element).closest('button')) { e.preventDefault(); root.querySelector<HTMLElement>('.fc-round footer > button')!.click(); }
});

/* ---- The page. */
function draw(first: HTMLElement | null = null): void {
  const now = Date.now();
  const mine = subject ? cards.filter((c) => c.subject === subject) : cards;
  const due = dueCards(mine, now);
  const used = [...names.options].map((o) => o.value as SubjectId).filter((id) => cards.some((c) => c.subject === id));
  const next = mine.length ? Math.min(...mine.map((c) => c.due)) - dayNumber(now) : 0;
  const list = [...mine].sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1));
  root.replaceChildren(...[
    first,
    cards.length ? h('div', { class: 'st-panel fc-today' }, h('h2', {}, due.length ? msg('cards.today', { count: due.length }) : msg('cards.noneToday')),
      due.length ? h('div', { class: 'st-row' }, h('button', { class: 'st-btn st-primary', type: 'button', 'data-begin': '', onclick: () => begin(due) }, msg('cards.begin')))
        : h('p', { class: 'st-muted' }, mine.length ? msg('cards.next', { count: next }) : msg('cards.noneHere'))) : null,
    h('section', { class: 'fc-write' }, h('h2', {}, msg(cards.length ? 'cards.new' : 'cards.first')), form(null, () => { draw(); root.querySelector<HTMLElement>('.fc-write textarea')!.focus(); toast(msg('cards.added')); })),
    cards.length ? h('section', { class: 'st-section' }, h('h2', { tabindex: '-1', 'data-cards-title': '' }, msg('cards.all', { count: mine.length })),
      used.length ? h('div', { class: 'fc-subjects', role: 'group', 'aria-label': msg('cards.filter') }, ['' as const, ...used].map((id) => h('button', { class: 'st-btn', type: 'button', 'aria-pressed': String(subject === id), onclick: () => { subject = id; draw(); root.querySelector<HTMLElement>('.fc-subjects [aria-pressed="true"]')!.focus(); } }, id ? nameOf(id) : msg('cards.everySubject')))) : null,
      h('ul', { class: 'fc-list', role: 'list' }, list.map(row))) : null,
  ].filter((el) => el !== null));
}
function row(card: Card): HTMLElement {
  const back = () => { editing = null; draw(); root.querySelector<HTMLElement>(`[data-edit="${card.id}"]`)?.focus(); };
  if (editing === card.id) return h('li', { 'data-hue': areaOf(card) }, form(card, back));
  return h('li', { 'data-hue': areaOf(card) },
    h('div', { class: 'fc-pair' }, h('p', {}, card.front), h('p', { class: 'nt-muted' }, card.back)),
    h('p', { class: 'nt-muted nt-small' }, [card.subject ? nameOf(card.subject) : '', returns(card)].filter(Boolean).join(', ')),
    h('div', { class: 'fc-tools' },
      h('button', { class: 'nt-btn nt-quiet nt-square', type: 'button', 'data-edit': card.id, 'aria-label': msg('cards.edit', { card: card.front.slice(0, 60) }), onclick: () => { editing = card.id; draw(); root.querySelector<HTMLElement>('.fc-list textarea')!.focus(); } }, icon('pencil')),
      h('button', { class: 'nt-btn nt-quiet nt-square', type: 'button', 'aria-label': msg('cards.remove', { card: card.front.slice(0, 60) }), onclick: () => void remove(card) }, icon('trash'))));
}

/** What another tab changed is shown, unless something is being written or answered here. */
const busy = (): boolean => round !== null || editing !== null || [...root.querySelectorAll('textarea')].some((t) => t.value !== '');
const refresh = () => { read().then(() => { if (!busy()) draw(); }, failed); };
read().then(() => draw(), () => { draw(); failed(); });
// What is changed here is drawn here already; drawing it again would take the focus, and what was just said, away.
onChange(refresh, 'notes:elsewhere');
