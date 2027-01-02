// What there is to learn from: examples, exercises, a page of consultation, and the mistakes that came back. An exercise is checked by
// running the program itself, in the same box as Executar; there is no model of a language here, and no opinion.
import { EXAMPLES, SCIENCE, type Example } from '../../content/code/examples.ts';
import { REFERENCE } from '../../content/code/reference.ts';
import { TASKS, taskOf, type Case, type Task } from '../../content/code/tasks.ts';
import { TRAIL, type Part } from '../../content/code/trail.ts';
import { ALGORITHMS, type AlgorithmId } from '../../lib/code/algorithms.ts';
import { LANGUAGES, languageOf, type LanguageId, type RuntimeId } from '../../lib/code/languages.ts';
import type { Cell, Said } from '../../lib/code/protocol.ts';
import type { CodeFile, Project } from '../../lib/code/project.ts';
import type { Shelf } from '../../lib/code/shelf.ts';
import type { IconId } from '../../lib/notes/icons.ts';
import { intl } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/code.ts';
import { msg as say } from '../../i18n/words/tasks.ts';
import { PCODE_STATUS } from '../../content/editorial.ts';
import { h } from '../study/app.ts';
import { statusNote } from '../study/status.ts';
import { icon } from '../notes/dom.ts';
import { appear } from '../notes/motion.ts';
import { orbit } from './orbit.ts';
import { toast } from '../notes/store.ts';
import type { Engine } from './engine.ts';
import { isKept, sizeOf, versionOf } from './files.ts';
import { table, seconds } from './results.ts';

type Key = Parameters<typeof say>[0];
export { TASKS, EXAMPLES, taskOf };
export const titleOf = (t: Task): string => say(`${t.id}.title` as Key);
export const exampleTitle = (e: Example): string => say(`ex.${e.id}` as Key);

export interface Opens { example(id: string): void; task(id: string): void; part(id: Part['id']): void; reference(topic?: string): void; visual(id: AlgorithmId): void; place(project: string, path: string | null, line: number | null): void }
const row = (name: IconId, run: () => void, ...inside: (Node | string)[]): HTMLElement => h('li', {}, h('button', { type: 'button', class: 'cl-link', onclick: run }, icon(name), h('span', {}, ...inside)));
const small = (text: string): HTMLElement => h('small', {}, text);
const group = (title: string | HTMLElement, open: boolean, ...inside: (Node | null)[]): HTMLElement => h('details', { class: 'cl-group', open }, h('summary', {}, icon('open'), title), ...inside);
const named = (id: LanguageId): HTMLElement => h('span', { translate: 'no' }, languageOf(id).name);
/** The language of the project first, then the others in their order. */
const from = (language: LanguageId): readonly LanguageId[] => [language, ...LANGUAGES.map((l) => l.id).filter((id) => id !== language)];
export const dayText = (day: string): string => intl.date(new Date(`${day}T12:00:00`).getTime(), { day: 'numeric', month: 'short' });
const partDone = (p: Part, solved: ReadonlySet<string>): boolean => p.tasks.every((t) => solved.has(t));

/** Exercises: the way through Lua, what each language has to solve, what was planned, and the mistakes that came back. */
export async function tasksView(el: HTMLElement, language: LanguageId, shelf: Shelf, opens: Opens): Promise<void> {
  const [done, slips] = await Promise.all([shelf.done().catch(() => []), shelf.slips().catch(() => [])]);
  const solved = new Set(done.filter((d) => d.at).map((d) => d.id));
  const days = new Map(done.flatMap((d) => (d.day && !d.at ? [[d.id, d.day] as const] : [])));
  const one = (t: Task): HTMLElement => row(solved.has(t.id) ? 'check' : 'task', () => opens.task(t.id), titleOf(t), small([msg(`learn.level${t.level}`), solved.has(t.id) ? msg('learn.done') : '', days.has(t.id) ? msg('learn.planned', { day: dayText(days.get(t.id)!) }) : ''].filter(Boolean).join(', ')));
  const mine = slips.slice(0, 8);
  el.replaceChildren(
    group(say('trail.title'), language === 'lua' || solved.size === 0, h('p', { class: 'nt-muted nt-small' }, say('trail.progress', { done: TRAIL.filter((p) => partDone(p, solved)).length, count: TRAIL.length })),
      h('ol', { role: 'list' }, ...TRAIL.map((p) => row(partDone(p, solved) ? 'check' : 'route', () => opens.part(p.id), say(`trail.${p.id}.title`))))),
    ...from(language).flatMap((id) => { const tasks = TASKS.filter((t) => t.language === id); return tasks.length ? [group(named(id), id === language, h('ul', { role: 'list' }, ...tasks.map(one)))] : []; }),
    group(msg('learn.slips'), mine.length > 0, mine.length ? h('ul', { role: 'list' }, ...mine.map((s) => h('li', { class: 'cl-slip' },
      h('button', { type: 'button', class: 'cl-link', onclick: () => opens.place(s.project, s.path, s.line) }, icon('warn'), h('span', {}, h('b', { translate: 'no', dir: 'auto' }, `${s.name}: ${s.message}`.slice(0, 160)), small(`${languageOf(s.language).name}, ${msg('learn.slipTimes', { count: s.times })}`))),
      h('button', { type: 'button', class: 'nt-btn nt-quiet nt-square', 'aria-label': msg('learn.forget'), title: msg('learn.forget'), onclick: (e: Event) => { void shelf.forget(s.id); (e.currentTarget as HTMLElement).closest('li')!.remove(); } }, icon('close'))))) : h('p', { class: 'nt-muted nt-small' }, msg('learn.slipsNone'))));
}

/** Documentation: the shape of what is used most, the keys, and what is not here. */
export function docsView(el: HTMLElement, language: LanguageId, opens: Opens, keys: readonly (readonly [string, string])[]): void {
  const topics = REFERENCE[language] ?? [];
  el.replaceChildren(
    group(h('span', {}, msg('learn.reference'), ' ', named(language)), true, topics.length ? h('ul', { role: 'list' }, ...topics.map(([t]) => row('text', () => opens.reference(t), say(`ref.${t}`)))) : h('p', { class: 'nt-muted nt-small' }, msg('learn.referenceNone', { language: languageOf(language).name }))),
    group(msg('set.keys'), true, h('dl', { class: 'cl-keys-list' }, ...keys.map(([label, key]) => h('div', {}, h('dt', {}, label), h('dd', {}, h('kbd', {}, key))))), h('p', { class: 'nt-muted nt-small' }, msg('editor.escape'))),
    group(msg('docs.limits'), true, h('ul', { class: 'cl-limits' }, ...[msg('panel.noTerminal'), msg('docs.packages'), msg('docs.input'), msg('set.safe'), msg('docs.edit', { names: LANGUAGES.filter((l) => !l.runs).map((l) => l.name).join(', ') })].map((t) => h('li', {}, t)))));
}

/** The laboratory: algorithms to watch, numbers to draw, programs to start from, and what this browser holds to run them. */
export async function labView(el: HTMLElement, language: LanguageId, opens: Opens, free: () => void): Promise<void> {
  const ids: readonly RuntimeId[] = ['python', 'lua', 'javascript', 'typescript', 'sql'];
  const kept = await Promise.all(ids.map(isKept));
  const mb = (n: number): string => `${intl.number(n / 1024 ** 2, { maximumFractionDigits: 1 })} MB`;
  const example = (e: Example): HTMLElement => row('code', () => opens.example(e.id), exampleTitle(e));
  el.replaceChildren(
    group(msg('learn.visual'), true, h('ul', { role: 'list' }, ...ALGORITHMS.map((a) => row('graph', () => opens.visual(a), msg(`visual.${a}`))))),
    group(msg('lab.science'), language === 'python', h('ul', { role: 'list' }, ...EXAMPLES.filter((e) => SCIENCE.includes(e.id)).map(example)), h('p', { class: 'nt-muted nt-small' }, msg('lab.numpy'))),
    ...from(language).map((id) => group(h('span', {}, msg('learn.examples'), ' ', named(id)), id === language, languageOf(id).runs ? null : h('p', { class: 'nt-muted nt-small' }, msg('learn.only', { language: languageOf(id).name })), h('ul', { role: 'list' }, ...EXAMPLES.filter((e) => e.language === id).map(example)))),
    group(msg('lab.runtimes'), false, h('ul', { class: 'cl-runtimes', role: 'list' }, ...ids.map((id, i) => h('li', {}, h('b', { translate: 'no' }, `${languageOf(id).name} ${versionOf(id)}`), small(`${mb(sizeOf(id))}, ${kept[i] ? msg('lab.kept') : msg('lab.notKept')}`)))), h('button', { type: 'button', class: 'nt-btn', onclick: free }, msg('set.reset'))));
}

/** What else there is to find by name: topics of consultation, algorithms and the parts of the trail. */
export const places = (language: LanguageId): { title: string; kind: string; icon: IconId; open(o: Opens): void }[] => [
  ...(REFERENCE[language] ?? []).map(([t]) => ({ title: say(`ref.${t}`), kind: msg('learn.reference'), icon: 'text' as const, open: (o: Opens) => o.reference(t) })),
  ...ALGORITHMS.map((a) => ({ title: msg(`visual.${a}`), kind: msg('right.visual'), icon: 'graph' as const, open: (o: Opens) => o.visual(a) })),
  ...TRAIL.map((p) => ({ title: say(`trail.${p.id}.title`), kind: say('trail.title'), icon: 'route' as const, open: (o: Opens) => o.part(p.id) })),
];

/** One part of the way through Lua: something to read, programs to run, something to change and something to solve. */
export async function lessonPanel(el: HTMLElement, id: Part['id'], shelf: Shelf, opens: Opens): Promise<void> {
  const at = TRAIL.findIndex((p) => p.id === id);
  const part = TRAIL[at]!;
  const solved = new Set((await shelf.done().catch(() => [])).filter((d) => d.at).map((d) => d.id));
  const step = (to: Part | undefined, text: string, name: string): HTMLElement | null => (to ? h('button', { type: 'button', class: `nt-btn ${name}`, onclick: () => opens.part(to.id) }, text) : null);
  el.replaceChildren(h('article', { class: 'cl-task cl-lesson' },
    h('p', { class: 'nt-muted nt-small' }, say('trail.part', { number: at + 1, count: TRAIL.length })), h('h2', {}, say(`trail.${id}.title`)),
    at === 0 ? h('p', { class: 'cl-origin' }, say('trail.about')) : null,
    h('p', { class: 'cl-say' }, say(`trail.${id}.text`)),
    h('h3', {}, say('trail.read')), h('ul', { role: 'list' }, ...EXAMPLES.filter((e) => part.examples.includes(e.id)).map((e) => row('code', () => opens.example(e.id), exampleTitle(e)))),
    h('h3', {}, say('trail.try')), h('p', { class: 'cl-say' }, say(`trail.${id}.try`)),
    h('h3', {}, say('trail.solve')), h('ul', { role: 'list' }, ...TASKS.filter((t) => part.tasks.includes(t.id)).map((t) => row(solved.has(t.id) ? 'check' : 'task', () => opens.task(t.id), titleOf(t), small(solved.has(t.id) ? msg('learn.done') : msg(`learn.level${t.level}`))))),
    h('div', { class: 'nt-row' }, step(TRAIL[at - 1], say('trail.back'), ''), step(TRAIL[at + 1], say('trail.next'), 'nt-solid')), statusNote(PCODE_STATUS)));
}

export function reference(el: HTMLElement, language: LanguageId, topic?: string): void {
  const list = REFERENCE[language] ?? [];
  el.replaceChildren(h('h2', {}, msg('learn.reference'), ' ', h('span', { translate: 'no' }, languageOf(language).name)), list.length
    ? h('dl', { class: 'cl-ref' }, ...list.map(([t, text]) => h('div', { 'data-topic': t }, h('dt', {}, say(`ref.${t}`), h('button', { type: 'button', class: 'nt-btn nt-quiet nt-square', 'aria-label': msg('learn.insert'), title: msg('learn.insert'), onclick: () => { void navigator.clipboard?.writeText(text).then(() => toast(msg('learn.copied')), () => {}); } }, icon('copy'))), h('dd', {}, h('pre', { translate: 'no' }, h('code', {}, text))))))
    : h('p', { class: 'nt-muted' }, msg('learn.referenceNone', { language: languageOf(language).name })));
  const there = topic ? el.querySelector<HTMLElement>(`[data-topic="${topic}"]`) : null;
  if (there) { there.scrollIntoView({ block: 'start' }); appear(there); }
}

/** The same text, whatever spaces end its lines. */
const tidy = (text: string): string => text.split('\n').map((l) => l.trimEnd()).join('\n').trim();
export interface Verdict { ok: boolean; got: string | readonly (readonly Cell[])[]; error: string | null; ms: number }
export const right = (c: Case, got: Verdict['got']): boolean => (typeof c.want === 'string' ? typeof got === 'string' && tidy(got) === tidy(c.want) : typeof got !== 'string' && JSON.stringify(got) === JSON.stringify(c.want));

/** Runs one case: the program, and after it, in the same file, what asks it a question. */
export async function tryCase(engine: Engine, hear: (take: ((m: Said) => void) | null) => void, project: Project, c: Case): Promise<Verdict> {
  let text = '';
  let rows: Cell[][] = [];
  hear((m) => { if (m.is === 'out') for (const [kind, t] of m.parts) { if (kind === 'out' && text.length < 20_000) text += t; } else if (m.is === 'table') ({ rows } = m); });
  const files: CodeFile[] = project.files.map((f) => (f.path === project.main && c.probe ? { ...f, text: `${f.text}\n${c.probe}\n` } : f));
  try {
    const o = await engine.run({ language: project.language, owner: `${project.id} test`, files, main: project.main, input: c.input ?? '', seconds: 10, db: null });
    const got = typeof c.want === 'string' ? tidy(text) : rows;
    const error = o.state === 'done' ? null : o.error ? `${o.error.name}: ${o.error.message}` : o.why ?? o.state;
    return { ok: !error && right(c, got), got, error, ms: o.ms };
  } finally { hear(null); }
}

export interface TaskUses { task: Task; project(): Project; run(at: (i: number, v: Verdict) => void): Promise<Verdict[] | null>; next(t: Task): void; review(): void; /** The day it is meant for, as it was and as it changes. */ day: string | null; plan(day: string | null): void; note(): void }
export function taskPanel(el: HTMLElement, { task, run, next, review, day, plan, note }: TaskUses): { test(): Promise<void>; stale(): void } {
  const k = (name: string): string => say(`${task.id}.${name}` as Key);
  let shown = 0;
  const hints = h('ol', { class: 'cl-hints', role: 'list' });
  const more = h('button', { type: 'button', class: 'nt-btn', onclick: () => { shown++; const li = h('li', {}, h('b', {}, msg('task.hintN', { number: shown })), h('p', {}, k(`hint${shown}`))); hints.append(li); appear(li); dress(); } });
  const dress = (): void => { more.hidden = shown >= task.hints; more.textContent = msg('task.hint', { left: task.hints - shown }); };
  const got = task.cases.map(() => h('div', { class: 'cl-got' }));
  const value = (v: Verdict['got']): HTMLElement => (typeof v === 'string' ? h('pre', { translate: 'no' }, v || msg('task.nothing')) : table(v[0]?.map((_, i) => String(i + 1)) ?? [], v, 0, msg('task.got')));
  const items = task.cases.map((c, i) => h('li', { class: 'cl-case' }, h('p', { class: 'cl-case-name' }, h('i', { class: 'cl-dot', 'aria-hidden': 'true' }), msg('task.case', { number: i + 1 })),
    c.input ? h('div', {}, h('small', {}, msg('task.input')), h('pre', { translate: 'no' }, c.input.trimEnd())) : null, c.probe ? h('div', {}, h('small', {}, msg('task.try')), h('pre', { translate: 'no' }, c.probe)) : null,
    h('div', {}, h('small', {}, msg('task.want')), value(c.want)), got[i]!));
  const verdict = h('p', { class: 'cl-verdict', role: 'status' });
  const robot = orbit(40);
  const go = h('button', { type: 'button', class: 'nt-btn nt-solid', onclick: () => { void test(); } }, icon('check'), h('span', {}, msg('task.run')));
  const after = h('div', { class: 'nt-row', hidden: true });
  const when = h('input', { type: 'date', value: day ?? '', onchange: () => plan(/^\d{4}-\d{2}-\d{2}$/.test(when.value) ? when.value : null) });
  const others = TASKS.filter((t) => t.language === task.language);
  const following = others[others.indexOf(task) + 1];
  async function test(): Promise<void> {
    if (go.disabled) return;
    go.disabled = true;
    after.hidden = true;
    items.forEach((li, i) => { li.removeAttribute('data-ok'); got[i]!.replaceChildren(); });
    verdict.textContent = msg('task.running', { at: 1, count: task.cases.length });
    const began = performance.now();
    robot.tell('run');
    const all = await run((i, v) => {
      items[i]!.dataset['ok'] = String(v.ok);
      got[i]!.replaceChildren(h('small', {}, v.ok ? msg('task.pass') : v.error ? msg('task.broke') : msg('task.fail'), ` (${seconds(v.ms)})`), ...(v.ok ? [] : v.error ? [h('pre', { translate: 'no', class: 'nt-danger' }, v.error)] : [h('small', {}, msg('task.got')), value(v.got)]));
      appear(got[i]!);
      if (i + 1 < task.cases.length) verdict.textContent = msg('task.running', { at: i + 2, count: task.cases.length });
    }).catch(() => null);
    go.disabled = false;
    if (!all) { verdict.textContent = ''; robot.tell('stop'); return; }
    const passed = all.filter((v) => v.ok).length;
    const won = passed === task.cases.length;
    verdict.dataset['ok'] = String(won);
    robot.tell(won ? 'pass' : 'fail');
    verdict.textContent = won ? msg('task.all', { count: passed, time: seconds(performance.now() - began) }) : msg('task.some', { passed, count: task.cases.length });
    after.replaceChildren(...(won && following ? [h('button', { type: 'button', class: 'nt-btn nt-solid', onclick: () => next(following) }, msg('task.next'))] : []), ...(won ? [h('button', { type: 'button', class: 'nt-btn', onclick: note }, icon('notes'), h('span', {}, msg('notes.done')))] : []), ...(all.some((v) => v.error) ? [h('button', { type: 'button', class: 'nt-btn', onclick: review }, msg('task.review'))] : []));
    after.hidden = !after.firstChild;
  }
  el.replaceChildren(h('article', { class: 'cl-task' },
    h('h2', {}, titleOf(task)), h('p', { class: 'nt-muted' }, `${msg('task.goal')}: ${k('goal')}`), h('p', { class: 'cl-say' }, k('say')),
    h('div', { class: 'nt-row cl-try' }, go, robot.el, verdict), after,
    h('h3', {}, msg('task.cases')), h('ol', { role: 'list' }, ...items),
    hints, more,
    h('label', { class: 'cl-plan' }, h('span', {}, msg('task.plan')), when),
    h('details', {}, h('summary', {}, msg('task.why')), h('p', {}, k('why')), h('h3', {}, msg('task.whyTitle')), h('pre', { translate: 'no' }, h('code', {}, task.answer))),
    h('p', { class: 'nt-muted nt-small' }, msg('task.proof')), statusNote(PCODE_STATUS)));
  dress();
  return { test, stale: () => { if (verdict.textContent && !go.disabled) { verdict.textContent = msg('task.changed'); delete verdict.dataset['ok']; } } };
}
