// The workspace of PCode: one project open at a time, its files in the editor, and what its programs answer. Programs run elsewhere
// (engine.ts, preview.ts); this page only hears what they say. Everything is kept in this browser, as it is written.
import type { AlgorithmId } from '../../lib/code/algorithms.ts';
import { fileAddress, type Ask } from '../../lib/code/address.ts';
import type { Version, Why as Moment } from '../../lib/code/history.ts';
import { JOURNAL, journalOf, mendFrom, readJournal } from '../../lib/code/journal.ts';
import { diagnosis, endingOf, isFailure, panelAfter, type Ending } from '../../lib/code/ending.ts';
import { explain, type Help } from '../../lib/code/explain.ts';
import { LANGUAGES, languageOf, syntaxOf, WEB_START, type LanguageId } from '../../lib/code/languages.ts';
import { addFile, fileAt, freePath, isUntouched, LIMITS, nameOf, newId, newProject, search, type Project } from '../../lib/code/project.ts';
import type { Problem, Said } from '../../lib/code/protocol.ts';
import type { Summary } from '../../lib/code/shelf.ts';
import { BACKUP_BYTES, readBackup, readZip, writeZip, ZipError, type Kept } from '../../lib/code/zip.ts';
import { LESSONS } from '../../content/study/index.ts';
import { ENVIRONMENTS } from '../../lib/environments.ts';
import type { IconId } from '../../lib/notes/icons.ts';
import { intl } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/code.ts';
import { h, url } from '../study/app.ts';
import { beside } from '../notes/beside.ts';
import { icon } from '../notes/dom.ts';
import { button, menu, pop, type Item } from '../notes/editor/pop.ts';
import { confirm } from '../notes/manage.ts';
import { slide } from '../notes/motion.ts';
import { keepStored, toast } from '../notes/store.ts';
import type { Pane } from './editor.ts';
import { Engine, versions, type Outcome, type State } from './engine.ts';
import { askName, explorer, sayBad } from './explorer.ts';
import { isKept, sizeOf } from './files.ts';
import { shelf } from './here.ts';
import { fileIcon, glyph } from './icons.ts';
import type { Opens, Verdict } from './learn.ts';
import { restore, versionList, versionView, when } from './past.ts';
import { dressOrbit, orbit } from './orbit.ts';
import { parts, spokenIn } from './parts.ts';
import { keepPlace, keepPrefs, prefs } from './prefs.ts';
import type { Preview } from './preview.ts';
import { quick, type Entry } from './quick.ts';
import { fileName } from './recent.ts';
import { log, problemItem, seconds, show } from './results.ts';
import { save as download } from './save.ts';
import { settingsView } from './settings.ts';
import { asView, select, tabList } from './tabs.ts';

const root = document.querySelector<HTMLElement>('[data-code-root]')!;
const body = root.querySelector<HTMLElement>('[data-code-body]')!;

/* ---- The room there is, and what is open in it. What decides is the room the workspace has, not the window: with the notes beside
        it, a wide window is a narrow one. Only a wide one remembers what was open. */
type Room = 'wide' | 'tight' | 'phone';
type View = 'files' | 'editor' | 'console' | 'preview' | 'settings';
/** A phone on its side is wide and has no height: with the console under it the editor had none left. One thing at a time there too.
 *  The keyboard of a tablet takes height as well, and is no reason to change the room under who writes: then only a turn of it is. */
let short = innerHeight < 480;
let lastWidth = innerWidth;
const measure = (): void => { if (innerWidth !== lastWidth || !document.activeElement?.matches('input, textarea, [contenteditable="true"]')) short = innerHeight < 480; lastWidth = innerWidth; };
const roomOf = (): Room => (body.clientWidth < 600 || short ? 'phone' : body.clientWidth < 880 ? 'tight' : 'wide');
let room: Room = roomOf();
const shownNow = { side: prefs.sideOpen, right: false, results: prefs.resultsOpen };
let view: View = 'editor';

let project: Project = newProject('python', msg('project.new'));
const spoken = (): ReturnType<typeof languageOf> => languageOf(project.language);

/* ---- Keeping: half a second after the last key, one at a time, and a note of what was not kept yet when the page leaves. */
const saved = h('span', { class: 'cl-saved', role: 'status' });
let timer = 0;
let dirty = false;
/** Between what was taken to be kept and the answer, it is not kept yet. */
let writing = false;
/** How long until what could not be kept is tried again. */
const RETRY = 8000;
let work: Promise<boolean> = Promise.resolve(true);
/** The project as it is goes beside its older versions: at each run, before something replaces it, and after a while of writing. */
let lastKept = 0;
const PAUSE = 10 * 60_000;
/** The texts of the last version, which what is written is compared with. Without one, they are the ones the project opened with. */
let base = new Map<string, string>();
const compareWith = (files: readonly { path: string; text: string }[]): void => { base = new Map(files.map((f) => [f.path, f.text])); editing.compare(); space.dots(); };
const remember = async (why: Moment, of = project): Promise<void> => {
  lastKept = Date.now();
  const now = structuredClone(of);
  const added = await shelf.remember(now, why).catch(() => null);
  if (added === null || of !== project) return;
  compareWith(now.files);
  if (added && sideNow === 'past') void drawPast();
};
const tell = (text: string, state: string): void => { saved.textContent = text; saved.dataset['state'] = state; };
function touch(): void { dirty = true; clearTimeout(timer); timer = window.setTimeout(() => { void keep(); }, 500); }
const forget = (id: string): void => { try { localStorage.removeItem(`${JOURNAL}:${id}`); } catch { /* There was none. */ } };
/** Says whether what was written is kept. */
function keep(): Promise<boolean> {
  clearTimeout(timer);
  work = work.then(async () => {
    if (!dirty) return true;
    dirty = false;
    writing = true;
    const now = project;
    const was = now.id;
    if (!saved.dataset['state'] || saved.dataset['state'] === 'failed') tell(msg('save.saving'), 'saving');
    try {
      const kept = await shelf.keep(structuredClone(now));
      if (kept.result === 'kept') now.rev = kept.rev;
      else {
        // Another tab wrote since, or deleted it: what is here goes on as a project of its own, and nothing of either is lost.
        now.id = newId(); now.rev = 0; now.name = msg('project.copy', { name: now.name }).slice(0, LIMITS.title);
        const again = await shelf.keep(structuredClone(now));
        if (again.result === 'kept') now.rev = again.rev;
        if (now === project) { address(); title(); }
        toast(msg('save.newer'));
      }
      if (now === project) { tell(shelf.lasting ? msg('save.saved') : msg('save.memory'), shelf.lasting ? 'saved' : 'failed'); address(); }
      if (shelf.lasting) forget(was);
      keepStored();
      if (now === project && Date.now() - lastKept > PAUSE) void remember('pause', now);
      return true;
    } catch {
      dirty = true; tell(msg('save.failed'), 'failed');
      clearTimeout(timer); timer = window.setTimeout(() => { void keep(); }, RETRY);
      return false;
    } finally { writing = false; }
  });
  return work;
}
// Both: Firefox closes a tab without waiting for what was written in the second, and a phone may never fire the first. A page that
// stays after all keeps the project right away, and then the note goes.
for (const leaving of ['beforeunload', 'pagehide']) addEventListener(leaving, () => {
  if (!dirty && !writing) return;
  try { localStorage.setItem(`${JOURNAL}:${project.id}`, journalOf(project)); } catch { /* Too big: the last half second is lost, not the project. */ }
  void keep();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) void keep(); });
/** What tabs wrote down as they closed, one note for each project. One is forgotten only when it is back in its project. */
async function recover(): Promise<void> {
  if (!shelf.lasting) return;
  let keys: string[] = [];
  try { keys = Object.keys(localStorage).filter((k) => k === JOURNAL || k.startsWith(`${JOURNAL}:`)); } catch { return; }
  let some = false;
  for (const key of keys) {
    try {
      const note = readJournal(localStorage.getItem(key));
      // One that cannot be read is left where it is.
      if (!note) continue;
      const { project: back, changed } = mendFrom(await shelf.get(note.id), note, (name) => msg('project.copy', { name }));
      if (back && changed) { if ((await shelf.keep(back)).result !== 'kept') continue; some = true; }
      localStorage.removeItem(key);
    } catch { /* There is no room, or no storage: next time. */ }
  }
  if (some) toast(msg('save.recovered'));
}

/* ---- The parts of the page. */
/** No file is open: what can be done about it. */
const nothing = h('div', { class: 'cl-nothing' }, h('h2', {}, msg('editor.none')), h('p', { class: 'nt-muted' }, msg('editor.noneText')), h('div', { class: 'nt-row' },
  h('button', { type: 'button', class: 'nt-btn nt-solid', onclick: () => { side('files', true); files.create(); } }, icon('plus'), h('span', {}, msg('files.new'))),
  h('button', { type: 'button', class: 'nt-btn', onclick: () => ask(false) }, icon('search'), h('span', {}, msg('editor.openFile')))));
const position = h('span', { class: 'cl-position' });
const runtime = h('span', { class: 'cl-runtime' });
const flawCount = h('span', {}, msg('state.noFlaws'));
const flawButton = h('button', { type: 'button', class: 'cl-flaws', title: msg('panel.problems'), onclick: () => results('problems', true) }, icon('warn'), flawCount);
const pill = h('span', { class: 'cl-state', role: 'status' });
const speech = h('span', { class: 'cl-speech', translate: 'no' });
const nameButton = h('button', { type: 'button', class: 'nt-btn nt-quiet cl-name', 'aria-haspopup': 'menu', onclick: () => { void projectMenu(); } });
const speaks = h('select', { class: 'cl-speaks', 'aria-label': msg('bar.language'), translate: 'no', onchange: () => changeLanguage(speaks.value as LanguageId) }, ...LANGUAGES.map((l) => h('option', { value: l.id }, l.name)));
const runButton = h('button', { type: 'button', class: 'cl-run', onclick: () => { void run(); } });
const stopButton = h('button', { type: 'button', class: 'nt-btn nt-quiet nt-square cl-stop', 'aria-label': msg('bar.stop'), title: msg('bar.stop'), onclick: () => stop() }, icon('stop'));
const consoleLog = log(msg('panel.consoleEmpty'), (p, l, c) => go(p, l, c));
const outputLog = log(msg('panel.outputEmpty'), (p, l, c) => go(p, l, c));
const problemList = h('ul', { class: 'cl-problems', role: 'list' });
const problemEmpty = h('p', { class: 'cl-hollow' }, msg('panel.problemsEmpty'));
const input = h('textarea', { 'aria-label': msg('panel.inputLabel'), spellcheck: 'false', autocapitalize: 'off', maxlength: String(LIMITS.input), oninput: () => { project.input = input.value; touch(); } });

/* ---- Editor. */
const flaws = new Map<string, Problem[]>();
let said: Problem[] = [];
let liveTimer = 0;
const space = parts({
  project: () => project, narrow: () => room === 'phone',
  typed(path, text) { const f = fileAt(project, path); if (!f) return; f.text = text; touch(); space.dots(path); taskView?.stale(); if (prefs.live && project.language === 'web' && looking) { clearTimeout(liveTimer); liveTimer = window.setTimeout(() => { if (looking) void run(); }, 700); } },
  moved(line, column) { position.textContent = msg('editor.position', { line, column }); position.title = msg('editor.positionSaid', { line, column }); },
  turned(asked) {
    files.draw(); dressPlace();
    if (!project.active) { position.textContent = ''; }
    if (asked) { if (room !== 'wide' && project.active) { shownNow.side = false; view = 'editor'; lay(); } touch(); }
  },
  run: () => { void run(); }, find: () => side('search', true),
  flaws(path, list) { flaws.set(path, list); problems(); },
  before: (path) => base.get(path) ?? null,
  tools, reveal: (path) => { side('files', true); files.reveal(path); }, nothing,
}, prefs.wrap, prefs.minimap);
const { editing } = space;
const pane = (): Pane => space.pane();
/** Where the cursor is, and what the file is written in: in the bar of state, or under each of the two editors. */
function dressPlace(): void {
  body.toggleAttribute('data-parts', space.many && !space.alone);
  speech.replaceChildren(h('span', {}, 'UTF-8'), h('span', {}, project.active ? spokenIn(project.active) : spoken().name));
  if (speaks.closest('.cl-where') && speaks.parentElement !== space.where) space.where.append(speaks);
}
function open(path: string): Promise<void> {
  if (!fileAt(project, path)) return Promise.resolve();
  if (room !== 'wide') { shownNow.side = false; view = 'editor'; lay(); }
  return space.open(path);
}
const go = (path: string, line: number, column?: number): void => { if (fileAt(project, path)) void open(path).then(() => pane().go(line, column)); };
function tools(): Item[] {
  const syntax = project.active ? syntaxOf(project.active) : null;
  return [
    { label: msg('editor.undo'), icon: 'undo', run: () => pane().undo() }, { label: msg('editor.redo'), icon: 'redo', run: () => pane().redo() },
    { label: msg('editor.find'), icon: 'search', line: true, hint: 'Ctrl F', run: () => pane().find() }, { label: msg('editor.comment'), icon: 'comment', hint: 'Ctrl /', run: () => pane().comment() },
    syntax === 'json' ? { label: msg('editor.format'), icon: 'text', run: () => { try { pane().put(`${JSON.stringify(JSON.parse(fileAt(project, project.active!)!.text), null, 2)}\n`); } catch { results('problems'); } } } : { label: msg('editor.indent'), icon: 'text', run: () => { pane().tidy(); toast(msg('editor.noFormat', { language: spoken().name })); } },
    ...noteItems(),
  ];
}

/* ---- Files. */
const files = explorer({
  project: () => project,
  open: (path) => { void open(path); touch(); },
  changed(what) {
    if (what?.renamed) space.renamed(...what.renamed);
    else if (what?.removed) space.removed();
    else if (what?.back) space.back();
    files.draw(); problems(); touch();
  },
  // What is deleted stays in the local history, after the offer to undo is gone.
  before: () => { void remember('before'); },
});

/* ---- Running. */
let running = false;
let testing: ((m: Said) => void) | null = null;
const engine = new Engine({
  state(s) { if (testing === null || s === 'loading' || s === 'running' || s === 'stopping') state(s); },
  // The share is of the bytes that came. Before the first of them, and while the runtime starts after the last, there is nothing to measure, and no number is shown.
  loading(share) { if (share < 0.005) return; runButton.style.setProperty('--share', String(share)); if (share >= 1) { const text = msg('state.loading'); pill.textContent = text; runButton.lastElementChild!.textContent = text; tellLoading(msg('notice.starting', { language: spoken().name })); return; } const text = msg('state.loadingShare', { share: intl.number(share, { style: 'percent' }) }); pill.textContent = text; runButton.lastElementChild!.textContent = text; tellLoading(msg('notice.loading', { language: spoken().name, share: intl.number(share, { style: 'percent' }) })); },
  said(m) { if (testing) testing(m); else hear(m); },
  checked(list) { if (!testing) wrongTypes(list); },
});
/** What the button of running says is what the engine is doing. How a run ended stays on it for a moment, and in the bar below. */
let after = 0;
/** What the compiler found comes before what the program writes, as in a terminal: the run that follows is not an answer to it. */
const wrongTypes = (list: readonly Problem[]): void => { const wrong = list.filter((p) => p.error); if (wrong.length) consoleLog.write('err', `${msg('panel.types')}\n${wrong.slice(0, 20).map((p) => `${diagnosis(p)}\n`).join('')}`); };
const STATE = { unloaded: 'state.unloaded', loading: 'state.loading', ready: 'state.ready', running: 'state.running', stopping: 'state.stopping', done: 'state.done', error: 'state.error', limit: 'state.limit', stopped: 'state.stopped' } as const satisfies Record<State, string>;
/** `right`: what ran ended well, and so is what it answered. */
function state(s: State | 'edit', as: Ending | null = null, right = true): void {
  pill.dataset['state'] = s;
  if (s === 'loading') tellLoading(msg('notice.preparing', { language: spoken().name })); else tellLoaded();
  // Orbit is told here, where the words are chosen, so that the two never say different things.
  if (s !== 'stopping') robot.tell(s === 'loading' ? 'load' : s === 'running' ? 'run' : s === 'error' || s === 'limit' ? 'fail' : s === 'done' ? (right && (!as || as === 'done') ? 'pass' : 'fail') : s === 'unloaded' || s === 'edit' ? 'clear' : 'stop');
  if (as) pill.dataset['ending'] = as; else delete pill.dataset['ending'];
  const now = s === 'edit' ? '' : as ? msg(`ending.${as}`) : msg(STATE[s]);
  pill.textContent = s === 'edit' ? msg('state.edit') : `${msg('state.local')}: ${now.charAt(0).toLocaleLowerCase()}${now.slice(1)}`;
  clearTimeout(after);
  const ended = s === 'done' || s === 'error' || s === 'limit' || s === 'stopped';
  const [name, text]: [IconId, string] = s === 'loading' ? ['play', msg('state.loading')] : s === 'running' ? ['play', msg('state.running')] : s === 'stopping' ? ['stop', msg('state.stopping')] : as === 'types' ? ['warn', msg('ending.types')] : s === 'done' ? ['check', msg('state.done')] : s === 'error' || s === 'limit' ? ['warn', msg('state.error')] : ['play', msg('bar.run')];
  runButton.dataset['state'] = s;
  if (as) runButton.dataset['ending'] = as; else delete runButton.dataset['ending'];
  runButton.style.setProperty('--share', s === 'loading' ? '0' : '1');
  runButton.replaceChildren(icon(name), h('span', {}, text));
  dressRun();
  if (ended) after = window.setTimeout(idle, 1600);
}
function idle(): void { clearTimeout(after); runButton.dataset['state'] = 'ready'; delete runButton.dataset['ending']; runButton.replaceChildren(icon('play'), h('span', {}, msg('bar.run'))); }
function hear(m: Said): void { const what = show(m, consoleLog, outputLog); if (what === 'rich' && tabNow() !== 'output') results('output'); }
/** A language that cannot run here has no button that says it can. */
const dressRun = (): void => {
  const { runs } = spoken();
  runButton.hidden = !runs; stopButton.hidden = !runs;
  runButton.setAttribute('aria-disabled', String(running));
  stopButton.setAttribute('aria-disabled', String(!running && !(project.language === 'web' && looking)));
};
const busy = (on: boolean): void => { running = on; dressRun(); };
function stop(): void { if (running) engine.stop(); else if (project.language === 'web' && looking) { looking = false; page?.stop(); state('stopped'); } }
const sizeText = (n: number): string => `${intl.number(n / 1024 ** 2, { maximumFractionDigits: n < 1024 ** 2 ? 2 : 1 })} MB`;
async function aboutRuntime(): Promise<void> {
  const { runs, runtimes, name } = spoken();
  if (!runs) { runtime.textContent = ''; tellAbout(msg('state.editAbout', { language: name })); return; }
  const now = project.language;
  const left = (await Promise.all(runtimes.map(async (r) => ((await isKept(r)) ? 0 : sizeOf(r))))).reduce((a, b) => a + b, 0);
  if (now !== project.language) return;
  const version = runtimes.map((r) => versions.get(r)).filter(Boolean).join(', ');
  const download = left > 100_000 && !version && pill.dataset['state'] === 'unloaded';
  runtime.textContent = version ? msg('state.version', { version }) : '';
  if (pill.dataset['state'] !== 'loading') tellAbout(download ? msg('state.download', { size: sizeText(left) }) : '');
}
/* What is worth knowing once, over the results: what the first run downloads, or that a language is not run here. It leaves when it is no longer
   true or when it is closed, and while a runtime comes it says how much of it has. */
const robot = orbit(24);
/** There is one Orbit here: in the notice while there is one, and else in the bar of the results, never over the code. */
const station = h('span', { class: 'cl-station' }, robot.el);
const noticeText = h('span', {});
const hushed = new Set<string>();
const notice = h('div', { class: 'cl-notice', role: 'note', hidden: true }, noticeText, button(msg('notice.close'), 'close', () => { hushed.add(project.language); showNotice(false); }));
function showNotice(on: boolean): void { if (notice.hidden === !on) return; notice.hidden = !on; if (on) notice.prepend(robot.el); else station.append(robot.el); }
let noticing = 0;
function tellAbout(text: string): void { notice.removeAttribute('data-loading'); noticeText.textContent = text; showNotice(Boolean(text) && !hushed.has(project.language)); if (text) robot.tell('wake'); }
/** One that is already here arrives in a moment: a line that came and went would only move the code. */
function tellLoading(text: string): void {
  noticeText.textContent = text;
  if (notice.hasAttribute('data-loading')) return;
  notice.setAttribute('data-loading', '');
  clearTimeout(noticing);
  if (notice.hidden) noticing = window.setTimeout(() => { if (notice.hasAttribute('data-loading')) showNotice(true); }, 500);
}
function tellLoaded(): void { clearTimeout(noticing); if (!notice.hasAttribute('data-loading')) return; notice.removeAttribute('data-loading'); showNotice(false); }
const whyText = (o: Outcome): string | null => {
  if (o.link) return msg(`why.link.${o.link.why}` as Parameters<typeof msg>[0], { path: o.link.path, name: o.link.what });
  if (o.state === 'stopped') return msg('why.stopped');
  return o.why && o.why !== 'link' ? msg(`why.${o.why}`, { seconds: project.settings.seconds }) : null;
};
/** The run before this one stays in the console, folded under its hour. */
let ranAt = '';
const foldConsole = (): void => { consoleLog.fold(ranAt); ranAt = `${project.main}, ${intl.date(Date.now(), { timeStyle: 'medium' })}`; };
async function run(): Promise<void> {
  if (running || !spoken().runs) return;
  if (!project.main || !fileAt(project, project.main)) { toast(msg('why.noMain')); return; }
  if (project.language === 'web') { await look(); return; }
  busy(true);
  void remember('run');
  foldConsole(); outputLog.clear();
  consoleLog.write('note', `${msg('panel.asked', { main: project.main })}\n`);
  said = []; editing.mark(said); problems();
  openResults();
  // A table or a chart opens the output when it comes (hear): until then there is nothing in it to see.
  if (tabNow() !== 'output') results('console');
  const ran = project;
  const o = await engine.run({ language: ran.language, owner: ran.id, files: structuredClone(ran.files), main: ran.main, input: ran.input, seconds: ran.settings.seconds, db: ran.language === 'sql' && ran.settings.keepDb && ran.db ? ran.db.slice(0) : null });
  busy(false);
  if (ran !== project) return;
  const end = endingOf(ran.language, o);
  state(o.state, end);
  const to = panelAfter(end, tabNow(), outputLog.empty());
  const why = whyText(o);
  // To stop is a choice, and not a failure.
  if (why) consoleLog.write(end === 'stopped' ? 'note' : 'err', `${why}\n`);
  if (o.detail && o.why === 'broken') consoleLog.write('note', `${o.detail.slice(0, 300)}\n`);
  const help = o.error && o.why !== 'link' ? helpFor(`${o.error.name}: ${o.error.message}`) : null;
  if (help) consoleLog.write('note', `${help.text}\n`);
  if (help?.id === 'eof') consoleLog.block(h('p', { class: 'cl-way' }, h('button', { type: 'button', class: 'nt-btn', onclick: () => { results('input', true); input.focus(); } }, msg('panel.toInput'))), true);
  if (end === 'types') consoleLog.write('warn', `${msg('panel.typesRan')}\n`);
  const last = ENDED[end];
  if (last) consoleLog.write(end === 'done' ? 'good' : end === 'types' || end === 'time' || end === 'output' ? 'warn' : 'note', `${msg(last, { time: seconds(o.ms) })}\n`);
  if (isFailure(end) || end === 'stopped') outputLog.block(h('p', { class: 'cl-way', role: 'note' }, h('span', {}, `${msg('panel.unfinished')} `), h('button', { type: 'button', class: 'nt-btn', onclick: () => results('console', true) }, msg('panel.toConsole'))));
  said = [...o.problems, ...(o.error && o.why !== 'link' ? [{ ...o.error, message: `${o.error.name}: ${o.error.message}`, code: '', error: true }] : []), ...(o.link ? [{ message: why!, path: o.link.path, line: o.link.line, column: null, code: '', error: true }] : [])];
  editing.mark(said); problems();
  if (to) results(to);
  if (o.error && o.why !== 'link') void shelf.slip({ language: ran.language, name: o.error.name, message: o.error.message, project: ran.id, path: o.error.path, line: o.error.line }).then(() => { if (sideNow === 'tasks') void drawSide(); }, () => {});
  if (ran.language === 'sql' && ran.settings.keepDb && o.db) { ran.db = o.db; touch(); }
  void aboutRuntime();
}
const ENDED: Partial<Record<Ending, 'panel.ended' | 'panel.endedTypes' | 'panel.endedSyntax' | 'panel.endedWrong' | 'panel.endedCut'>> = { done: 'panel.ended', types: 'panel.endedTypes', syntax: 'panel.endedSyntax', failed: 'panel.endedWrong', time: 'panel.endedCut', output: 'panel.endedCut' };
const helpFor = (message: string): { id: Help; text: string } | null => { const e = explain(project.language, message); return e && { id: e.id, text: msg('panel.why', { text: msg(`help.${e.id}`, { what: e.what }) }) }; };
function problems(): void {
  // What a run said of a line, and what the grammar says of it now, are one problem.
  const all = [...said, ...[...flaws.values()].flat().filter((f) => fileAt(project, f.path!) && !said.some((s) => s.path === f.path && s.line === f.line))];
  problemList.replaceChildren(...all.slice(0, 200).map((p) => problemItem(p, go, p.error ? helpFor(p.message)?.text ?? null : null)));
  problemEmpty.hidden = all.length > 0;
  flawCount.textContent = all.length ? msg('state.flaws', { count: all.length }) : msg('state.noFlaws');
  flawButton.dataset['kind'] = all.some((p) => p.error) ? 'error' : all.length ? 'warning' : 'none';
  const tab = resultTabs.querySelector('[data-tab="problems"] b');
  if (tab) { tab.textContent = all.length ? intl.number(all.length) : ''; tab.toggleAttribute('data-error', all.some((p) => p.error)); }
}

/* ---- The page of a web project. */
let page: Preview | null = null;
let looking = false;
async function pages(): Promise<Preview> {
  const { preview } = await import('./preview.ts');
  page ??= preview({
    project: () => project, engine, isLive: prefs.live, live(on) { prefs.live = on; keepPrefs(); if (on) void run(); },
    began() { foldConsole(); outputLog.clear(); said = []; editing.mark(said); problems(); state('loading'); },
    said(m) {
      if (m.is === 'fault') { said = [...said, { ...m.error, message: `${m.error.name}: ${m.error.message}`, code: '', error: true }].slice(0, 50); editing.mark(said); problems(); state('error', 'failed'); results('console'); void shelf.slip({ language: 'web', name: m.error.name, message: m.error.message, project: project.id, path: m.error.path, line: m.error.line }).catch(() => {}); }
      else if (m.is === 'shown') { if (pill.dataset['state'] === 'error') return; const end = endingOf('web', { state: 'done', why: null, error: null, problems: said, unread: false }); state('done', end); if (end === 'types') consoleLog.write('warn', `${msg('panel.typesRan')}\n`); } else hear(m);
    },
    ended(ok, wrong, list) {
      if (!ok) { state('error', wrong ? 'link' : 'unavailable'); results('console'); const text = wrong ? msg(`why.link.${wrong.why}` as Parameters<typeof msg>[0], { path: wrong.path, name: wrong.what }) : msg('why.broken'); consoleLog.write('err', `${text}\n`); said = wrong ? [{ message: text, path: wrong.path, line: wrong.line, column: null, code: '', error: true }] : []; }
      else { state('running'); said = [...list]; wrongTypes(list); if (list.some((p) => p.error)) results('console'); }
      editing.mark(said); problems();
    },
  });
  return page;
}
async function look(): Promise<void> {
  looking = true;
  void remember('run');
  right('preview', true);
  try { await (await pages()).show(); } catch (e) { state('error', 'unavailable'); results('console'); const why = (e as { why?: string }).why; consoleLog.write('err', `${msg(why === 'network' || why === 'altered' || why === 'insecure' ? `why.${why}` : 'why.broken')}\n`); }
}

/* ---- Results. */
type ResultTab = 'console' | 'output' | 'problems' | 'tests' | 'input';
const RESULTS: readonly ResultTab[] = ['console', 'output', 'problems', 'tests', 'input'];
const testList = h('ol', { class: 'cl-tests', role: 'list' });
const testNone = h('p', { class: 'cl-hollow' }, msg('panel.testsEmpty'));
const testGo = h('button', { type: 'button', class: 'nt-btn', hidden: true, onclick: () => { void testNow(); } }, icon('check'), h('span', {}, msg('task.run')));
const resultViews: Record<ResultTab, HTMLElement> = {
  console: consoleLog.el, output: outputLog.el, problems: h('div', { class: 'cl-log' }, problemEmpty, problemList), tests: h('div', { class: 'cl-log' }, testNone, testList, testGo),
  input: h('div', { class: 'cl-input' }, h('p', { class: 'nt-muted nt-small' }, msg('panel.inputAbout')), input),
};
const resultTabs = tabList<ResultTab>(msg('panel.results'), RESULTS.map((id) => [id, msg(`panel.${id}`)] as const), (id) => results(id, true));
const tabNow = (): ResultTab => (resultTabs.querySelector<HTMLElement>('[aria-selected="true"]')?.dataset['tab'] as ResultTab) ?? 'console';
function openResults(): void { if (room === 'phone') { if (view !== 'console') { view = 'console'; lay(); } } else if (!shownNow.results) { shownNow.results = true; lay(true); } }
function results(id: ResultTab, asked = false): void {
  select(resultTabs, id);
  for (const [k, el] of Object.entries(resultViews)) el.hidden = k !== id;
  if (asked) openResults();
}
const seePage = h('button', { type: 'button', class: 'cl-see-page', hidden: true, onclick: () => right('preview', true) }, msg('panel.preview'));
const foldResults = button(msg('panel.hide'), 'down', () => { if (room === 'phone') { view = 'editor'; lay(); return; } shownNow.results = !shownNow.results; lay(true); });
const resultPanel = h('section', { class: 'cl-results', 'aria-label': msg('panel.results') },
  h('div', { class: 'cl-results-bar' }, resultTabs, seePage, h('span', { class: 'cl-gap' }), station, button(msg('panel.copy'), 'copy', () => { void navigator.clipboard?.writeText((tabNow() === 'output' ? outputLog : consoleLog).text()).then(() => toast(msg('panel.copied')), () => {}); }), button(msg('panel.clear'), 'trash', () => { consoleLog.clear(); outputLog.clear(); }), foldResults),
  ...Object.entries(resultViews).map(([id, el]) => asView(id, el)));
/** Each case as it answered: the numbers are the ones of the exercise. */
function drawTests(all: readonly (Verdict | undefined)[]): void {
  testNone.hidden = all.length > 0 || Boolean(project.task);
  testGo.hidden = !project.task;
  testList.replaceChildren(...all.map((v, i) => h('li', { 'data-ok': v ? String(v.ok) : null }, icon(!v ? 'dots' : v.ok ? 'check' : 'close'), h('span', {}, msg('task.case', { number: i + 1 })), h('span', { class: 'nt-muted' }, !v ? '…' : `${v.ok ? msg('task.pass') : v.error ? msg('task.broke') : msg('task.fail')}, ${seconds(v.ms)}`))));
  const tab = resultTabs.querySelector<HTMLElement>('[data-tab="tests"] b')!;
  const done = all.filter((v) => v !== undefined);
  tab.textContent = done.length ? `${intl.number(done.filter((v) => v.ok).length)}/${intl.number(all.length)}` : '';
  tab.toggleAttribute('data-error', done.some((v) => !v.ok));
}

/* ---- The bar of activities, and the section of each. */
type SideTab = 'files' | 'search' | 'projects' | 'tasks' | 'docs' | 'lab' | 'past' | 'settings';
const SIDE: readonly (readonly [SideTab, IconId])[] = [['files', 'sheets'], ['search', 'search'], ['projects', 'list'], ['tasks', 'task'], ['docs', 'library'], ['lab', 'lab'], ['past', 'history'], ['settings', 'tune']];
let sideNow: SideTab = 'files';
const found = h('div', { class: 'cl-found' });
const asked = h('input', { type: 'search', 'aria-label': msg('search.label'), placeholder: msg('search.label'), oninput: () => find() });
function find(): void {
  const words = asked.value.trim();
  const hits = search(project, words);
  const named = words ? project.files.filter((f) => f.path.toLocaleLowerCase().includes(words.toLocaleLowerCase())).slice(0, 20) : [];
  found.replaceChildren(
    ...(named.length ? [h('h3', {}, msg('search.files')), h('ul', { role: 'list' }, ...named.map((f) => h('li', {}, h('button', { type: 'button', class: 'cl-link', translate: 'no', onclick: () => { void open(f.path); } }, fileIcon(f.path, Boolean(f.bytes)), h('span', {}, f.path))))), h('h3', {}, msg('search.lines'))] : []),
    h('p', { class: 'nt-muted nt-small', role: 'status' }, !words ? '' : hits.length ? msg('search.count', { count: hits.length }) : msg('search.none')),
    h('ul', { role: 'list' }, ...hits.map((x) => h('li', {}, h('button', { type: 'button', class: 'cl-link', translate: 'no', onclick: () => go(x.path, x.line, x.column) }, h('span', {}, h('small', {}, `${x.path}:${x.line}`), h('code', {}, x.text)))))));
}
const pastList = h('ul', { role: 'list' });
async function drawPast(): Promise<void> { const of = project.id; const list = await shelf.versions(of).catch(() => []); if (of === project.id) versionList(pastList, list, (v) => showPast(v)); }
const section = (name: string, ...inside: Node[]): HTMLElement => h('div', { class: name }, ...inside);
const sideViews: Record<SideTab, HTMLElement> = { files: section('cl-files-view', files.el), search: section('cl-search', asked, found), projects: section('cl-projects'), tasks: section('cl-learn'), docs: section('cl-learn'), lab: section('cl-learn'), past: section('cl-history', h('p', { class: 'nt-muted nt-small' }, msg('past.kept')), pastList), settings: section('cl-settings') };
const sideTabs = tabList<SideTab>(msg('bar.activities'), SIDE.map(([id, name]) => [id, msg(`side.${id}`), name] as const), (id) => { if (room !== 'phone' && shownNow.side && sideNow === id) { shownNow.side = false; lay(); } else side(id, true); }, true);
const sideTitle = h('h2', { class: 'cl-side-title' });
const sideBar = h('div', { class: 'cl-side' }, sideTitle, ...Object.entries(sideViews).map(([id, el]) => asView(id, el)));
function side(id: SideTab, openIt = false): void {
  sideNow = id;
  select(sideTabs, id);
  sideTitle.textContent = msg(`side.${id}`);
  for (const [k, el] of Object.entries(sideViews)) el.hidden = k !== id;
  if (openIt) {
    if (room === 'phone') { const to = id === 'settings' ? 'settings' : 'files'; if (view !== to) { view = to; lay(true); } }
    else if (!shownNow.side) { shownNow.side = true; if (room === 'tight') shownNow.right = false; lay(true); }
  }
  void drawSide();
  if (id === 'search' && openIt) asked.focus();
}
const lessonsOf = () => import('./learn.ts');
const opens: Opens = {
  example: (id) => { void openExample(id); }, task: (id) => { void openTask(id); }, part: (id) => { void openPart(id); },
  reference: (topic) => { topicNow = topic; right('reference', true); }, visual: (id) => { algorithm = id; right('visual', true); },
  place: (id, path, line) => { void openProject(id).then((ok) => { if (ok && path && line) go(path, line); }); },
};
async function drawSide(): Promise<void> {
  const el = sideViews[sideNow];
  if (sideNow === 'files') return;
  if (sideNow === 'past') { await drawPast(); return; }
  if (sideNow === 'search') { find(); return; }
  if (sideNow === 'projects') { await listProjects(); return; }
  if (sideNow === 'settings') { settingsView(el, choices, { project: () => project, dress, touched: touch, orbit: () => { dressOrbit(); robot.tell('greet'); }, reset: () => { engine.reset(); settle(); }, size: letterSize, speak: changeLanguage, async keep() { await keep(); } }); return; }
  const l = await lessonsOf();
  if (sideNow === 'tasks') await l.tasksView(el, project.language, shelf, opens);
  else if (sideNow === 'docs') l.docsView(el, project.language, opens, KEYS);
  else if (sideNow === 'lab') await l.labView(el, project.language, opens, () => { engine.reset(); settle(); toast(msg('set.resetDone')); });
}
async function openExample(id: string, link: Project['link'] = null): Promise<boolean> {
  const l = await lessonsOf();
  const e = l.EXAMPLES.find((x) => x.id === id);
  return e ? begin({ ...newProject(e.language, l.exampleTitle(e), e.files), input: e.input ?? '', link }) : false;
}
async function openTask(id: string, link: Project['link'] = null): Promise<boolean> {
  const l = await lessonsOf();
  const task = l.taskOf(id);
  if (!task) return false;
  const was = (await shelf.list()).find((s) => s.task === id);
  if (!await (was ? openProject(was.id) : start({ ...newProject(task.language, l.titleOf(task), task.files), task: id, link }))) return false;
  right('task', true);
  return true;
}
async function openPart(id: NonNullable<typeof partNow>): Promise<void> {
  partNow = id;
  // The first program of the part comes with it; what is open stays when it already is of this language.
  if (project.language !== 'lua' || !project.rev || project.task) { const { TRAIL } = await import('../../content/code/trail.ts'); await openExample(TRAIL.find((p) => p.id === id)!.examples[0]!); }
  right('lesson', true);
}

/* ---- Projects. */
async function listProjects(): Promise<void> {
  const all = await shelf.list().catch((): Summary[] => []);
  sideViews.projects.replaceChildren(
    h('div', { class: 'cl-files-bar' }, h('button', { type: 'button', class: 'nt-btn', onclick: (e: Event) => chooseNew(e.currentTarget as HTMLElement) }, icon('plus'), h('span', {}, msg('project.new'))), button(msg('project.import'), 'export', () => zipPick.click(), { class: 'nt-btn nt-quiet nt-square cl-in' })),
    all.length ? h('ul', { role: 'list' }, ...all.slice(0, 100).map((s) => h('li', {}, h('button', { type: 'button', class: 'cl-link', 'aria-current': s.id === project.id ? 'true' : null, onclick: () => { void openProject(s.id); } }, icon(s.task ? 'task' : 'folder'), h('span', {}, h('b', { dir: 'auto' }, s.name), h('small', {}, `${languageOf(s.language).name}, ${msg('project.files', { count: s.files })}, ${intl.date(s.updatedAt, { day: 'numeric', month: 'short' })}`)))))) : h('p', { class: 'nt-muted nt-small' }, msg('project.none')));
}
const chooseNew = (from: HTMLElement, more: Partial<Project> = {}): void => { menu(LANGUAGES.map((l) => ({ label: l.name, hint: l.runs ? msg('kind.runs') : msg('kind.edit'), run: () => { void start({ ...newProject(l.id, msg('project.new')), ...more }); } })), { from, label: msg('project.chooseLanguage') }); };
/** Before another project takes the place of this one. What could not be kept is only here: then this one stays. */
async function part(): Promise<boolean> { while (await keep()) if (!dirty) return true; toast(msg('save.stay'), { label: msg('project.export'), run: exportZip }); return false; }
async function start(p: Project): Promise<boolean> { if (!await part()) return false; put(p); dirty = true; await keep(); if (sideNow === 'projects') void listProjects(); return true; }
/** Starts a project an address or a list asks for, or opens the one that began the same way and nobody touched: asking twice does not
 *  leave two. What belongs to a lesson is found by its lesson (enter), and not here. */
async function begin(p: Project): Promise<boolean> {
  if (!p.link) {
    await keep();
    const alike = (await shelf.list().catch((): Summary[] => [])).filter((s) => s.language === p.language && s.name === p.name && !s.task && !s.link && s.files === p.files.length);
    for (const s of alike.slice(0, 20)) { const was = await shelf.get(s.id).catch(() => null); if (was && isUntouched(was, p)) return openProject(was.id); }
  }
  return start(p);
}
async function openProject(id: string): Promise<boolean> {
  if (!await part()) return false;
  const here = id === project.id && project.rev;
  const p = await shelf.get(id).catch(() => (here ? project : null));
  // What is open stays as it is, with what can be undone in it, unless another page wrote or deleted it since.
  if (here && p && p.rev === project.rev) { return true; }
  if (!p) { toast(msg('project.missing')); return false; }
  put(p);
  return true;
}
const zipPick = h('input', { type: 'file', accept: '.zip,application/zip', hidden: true, onchange: () => { const f = zipPick.files?.[0]; zipPick.value = ''; if (f) void importZip(f); } });
/** The projects taken away together come back beside the ones that are here: none is written over. */
async function bringAll(list: readonly Kept[], left: readonly string[]): Promise<boolean> {
  if (!list.length) throw new ZipError('broken');
  const made = list.map((k): Project => ({ ...newProject(k.language, k.name || msg('project.new'), [['x', '']]), files: k.files, folders: k.folders, input: k.input, main: k.main, active: k.main, open: [k.main] }));
  // All but the last go straight to the shelf; the last one opens, as any project that is started does.
  for (const p of made.slice(0, -1)) if (!("rev" in await shelf.keep(p))) throw new ZipError('broken');
  if (!await start(made.at(-1)!)) return false;
  toast([msg('zip.back', { count: made.length }), left.length ? msg('zip.left', { count: left.length, names: left.slice(0, 3).join(', ') }) : ''].filter(Boolean).join(' '));
  return true;
}
async function importZip(file: File): Promise<boolean> {
  try {
    if (file.size > BACKUP_BYTES) throw new ZipError('too-big');
    const data = await file.arrayBuffer();
    const all = await readBackup(data);
    if (all) return await bringAll(all.projects, all.left);
    const { files: list, left } = await readZip(data);
    if (!list.length) throw new ZipError('broken');
    const has = (ext: string): boolean => list.some((f) => f.path.toLowerCase().endsWith(`.${ext}`));
    const l = has('html') ? languageOf('web') : LANGUAGES.find((x) => x.id !== 'web' && has(x.extension)) ?? languageOf(project.language);
    const p = newProject(l.id, file.name.replace(/\.zip$/i, '') || msg('project.new'), [['x', '']]);
    p.files = []; p.open = []; p.active = null;
    for (const f of list) if (addFile(p, f)) left.push(f.path);
    const first = p.files.find((f) => nameOf(f.path) === l.main) ?? p.files.find((f) => f.path.endsWith(`.${l.extension}`)) ?? p.files[0]!;
    p.main = first.path; p.active = first.path; p.open = [first.path];
    if (!await start(p)) return false;
    if (left.length) toast(msg('zip.left', { count: left.length, names: left.slice(0, 3).join(', ') }));
    return true;
  } catch (e) { toast(msg(`zip.${e instanceof ZipError ? e.why : 'broken'}`)); return false; }
}
let recentNames: Summary[] = [];
const exportZip = (): void => { void keep(); download(`${fileName(project.name)}.zip`, writeZip(project.files, project.folders)); };
async function projectMenu(): Promise<void> {
  const from = nameButton;
  recentNames = await shelf.list().catch((): Summary[] => []);
  menu([
    ...recentNames.filter((s) => s.id !== project.id).slice(0, 4).map((s): Item => ({ label: s.name, icon: s.task ? 'task' : 'folder', run: () => { void openProject(s.id); } })),
    { label: msg('side.projects'), icon: 'list', run: () => side('projects', true) },
    { label: msg('project.new'), icon: 'plus', line: true, run: () => chooseNew(from) },
    { label: msg('project.rename'), icon: 'pencil', run: () => askName(from, msg('project.name'), project.name, msg('files.rename'), (name) => { if (!name) return 'empty'; project.name = name.slice(0, LIMITS.title); title(); space.redraw(); touch(); return null; }) },
    { label: msg('project.duplicate'), icon: 'copy', run: () => { void start({ ...structuredClone(project), id: newId(), rev: 0, name: msg('project.copy', { name: project.name }).slice(0, LIMITS.title), createdAt: Date.now() }); } },
    { label: msg('project.linkTo'), icon: 'link', run: () => linkTo(from) },
    { label: msg('project.export'), icon: 'export', line: true, run: exportZip },
    { label: msg('project.import'), icon: 'archive', run: () => zipPick.click() },
    { label: msg('project.delete'), icon: 'trash', danger: true, line: true, run: () => confirm(from, `${msg('project.deleteAsk', { name: project.name })} ${msg('project.deleteText')}`, msg('project.delete'), () => { void eraseProject(); }) },
  ], { from, label: msg('bar.name', { name: project.name }) });
}
async function eraseProject(): Promise<void> {
  clearTimeout(timer); dirty = false; await work;
  await shelf.remove(project.id).catch(() => {});
  forget(project.id); keepPlace(project.id, null);
  // Nothing takes its place by itself: the start screen has the others.
  project = newProject('python', msg('project.new'));
  location.hash = '';
}
function linkTo(from: HTMLElement): void {
  const choose = h('select', { 'aria-label': msg('project.linkTitle') }, h('option', { value: '' }, msg('project.linkNone')), ...LESSONS.map((l) => h('option', { value: l.id, lang: 'pt-BR', selected: project.link?.path === `/notes/aulas/${l.id}/` }, l.title)));
  const p = pop([h('h2', {}, msg('project.linkTitle')), choose, h('button', { type: 'button', class: 'nt-btn nt-solid', onclick: () => { const l = LESSONS.find((x) => x.id === choose.value); project.link = l ? { path: `/notes/aulas/${l.id}/`, title: l.title } : null; p.close(true); if (l) toast(msg('project.linked', { title: l.title })); origin(); touch(); } }, 'OK')], { from, label: msg('project.linkTitle'), class: 'ed-ask' });
  choose.focus();
}
const back = h('a', { class: 'nt-btn nt-quiet cl-back', hidden: true });
function origin(): void { back.hidden = !project.link; if (project.link) { back.href = url(project.link.path); const label = msg('lesson.back', { title: project.link.title }); back.replaceChildren(icon('back')); back.title = label; back.setAttribute('aria-label', label); } }
const title = (): void => { nameButton.replaceChildren(h('span', { dir: 'auto' }, project.name), icon('open')); nameButton.setAttribute('aria-label', msg('bar.name', { name: project.name })); };
const address = (): void => { if (project.rev) history.replaceState(null, '', `${location.pathname}#${project.id}`); };
function changeLanguage(id: LanguageId): void {
  if (id === project.language) return;
  const l = languageOf(id);
  const there = project.files.find((f) => f.path.endsWith(`.${l.extension}`));
  let main = there?.path;
  if (!main) for (const [path, text] of [[l.main, l.start], ...(id === 'web' ? WEB_START : [])] as [string, string][]) { if (id === 'web' && path !== l.main && fileAt(project, path)) continue; const to = freePath(project, path); const bad = addFile(project, { path: to, text }); if (bad) { sayBad(bad); speaks.value = project.language; return; } main ??= to; }
  stop();
  project.language = id; project.main = main!; project.task = null;
  settle();
  void open(main!);
  touch();
}

/** Another project takes the place of this one: nothing of the one before stays on the page, or runs. */
function put(p: Project): void {
  stop();
  engine.own(p.id);
  page?.stop(); looking = false; ranAt = '';
  const opened = lastKept = Date.now();
  project = p;
  flaws.clear(); said = [];
  consoleLog.clear(); outputLog.clear();
  input.value = p.input;
  asked.value = '';
  compareWith(p.files.filter((f) => !f.bytes));
  if (p.rev) void shelf.versions(p.id).then(([last]) => { if (last && p === project && lastKept === opened) compareWith(last.files); }, () => {});
  title(); origin(); drawTests([]); settle(); problems();
  if (room !== 'wide') view = 'editor';
  if (shownNow.right && !inherent(rightNow)) { shownNow.right = false; }
  lay();
  tell(p.rev ? msg('save.saved') : '', p.rev ? 'saved' : '');
  void space.load(p);
  if (p.rev) address();
  void drawSide();
  void notes.turn();
}
/** What depends on the language. */
function settle(): void {
  const l = spoken();
  speaks.value = l.id;
  dressPlace();
  state(l.runs ? 'unloaded' : 'edit');
  void aboutRuntime();
  resultTabs.querySelector<HTMLElement>('[data-tab="input"]')!.hidden = !l.input;
  if (!l.input && tabNow() === 'input') results('console');
  if (!inherent(rightNow)) { const best = (['task', 'lesson', 'preview'] as const).find(inherent); if (best) right(best); }
  dressRight();
  if (sideNow !== 'files') void drawSide();
  seePage.hidden = l.id !== 'web';
  files.draw(); space.redraw();
}

/* ---- The panel of support: closed while there is nothing for it to show. */
type RightTab = 'preview' | 'lesson' | 'task' | 'reference' | 'visual' | 'past';
const RIGHT: readonly RightTab[] = ['preview', 'lesson', 'task', 'reference', 'visual', 'past'];
let rightNow: RightTab = 'preview';
let partNow: Parameters<Opens['part']>[0] | null = null;
let topicNow: string | undefined;
let algorithm: AlgorithmId = 'linear';
let versionNow: Version | null = null;
let taskView: { stale(): void; test(): Promise<void> } | null = null;
let shownFor = '';
let seen: { stop(): void; show(id: AlgorithmId): void } | null = null;
/** Whether the project itself has it, without being asked for. */
const inherent = (id: RightTab): boolean => (id === 'preview' ? project.language === 'web' : id === 'task' ? Boolean(project.task) : id === 'lesson' && partNow !== null && project.language === 'lua');
const rightViews: Record<RightTab, HTMLElement> = { preview: h('div', { class: 'cl-view-fill' }), lesson: h('div', {}), task: h('div', {}), reference: h('div', {}), visual: h('div', {}), past: h('div', {}) };
const rightTabs = tabList<RightTab>(msg('bar.right'), RIGHT.map((id) => [id, msg(`right.${id}`)] as const), (id) => right(id));
const rightBar = h('aside', { class: 'cl-right', 'aria-label': msg('bar.right') }, h('div', { class: 'cl-results-bar' }, rightTabs, h('span', { class: 'cl-gap' }), button(msg('bar.close'), 'close', () => { closeRight(); })), ...Object.entries(rightViews).map(([id, el]) => asView(id, el)));
const closeRight = (): void => { shownNow.right = false; if (room === 'phone') view = 'editor'; const best = RIGHT.find(inherent); if (best) right(best); else seen?.stop(); lay(); };
function dressRight(): void { for (const id of RIGHT) rightTabs.querySelector<HTMLElement>(`[data-tab="${id}"]`)!.hidden = !inherent(id) && id !== rightNow; rightToggle.hidden = !RIGHT.some(inherent) && !shownNow.right; dressNav(); }
const rightShown = (): boolean => (room === 'phone' ? view === 'preview' : shownNow.right);
function right(id: RightTab, openIt = false): void {
  rightNow = id;
  select(rightTabs, id);
  for (const [k, el] of Object.entries(rightViews)) el.hidden = k !== id;
  if (openIt) {
    if (room === 'phone') { view = 'preview'; lay(true); }
    else if (!shownNow.right || room === 'tight') { const was = shownNow.right; shownNow.right = true; if (room === 'tight') shownNow.side = false; lay(!was); }
  }
  if (id !== 'visual') seen?.stop();
  dressRight();
  if (rightShown()) void fillRight();
}
async function fillRight(): Promise<void> {
  const id = rightNow;
  if (id === 'preview') { const p = await pages(); if (!p.el.isConnected) rightViews.preview.replaceChildren(p.el); return; }
  if (id === 'visual') { if (!seen) { const v = (await import('./visual.ts')).visual(); seen = v; rightViews.visual.replaceChildren(v.el); } seen.show(algorithm); return; }
  if (id === 'past') { if (versionNow) versionView(rightViews.past, project, versionNow, (only) => { void bringBack(only); }); return; }
  const l = await lessonsOf();
  if (id === 'reference') { l.reference(rightViews.reference, project.language, topicNow); topicNow = undefined; return; }
  if (id === 'lesson') { if (partNow) await l.lessonPanel(rightViews.lesson, partNow, shelf, opens); return; }
  const task = l.taskOf(project.task);
  const key = `${project.id} ${project.task}`;
  if (!task || shownFor === key) return;
  shownFor = key;
  const planned = (await shelf.done().catch(() => [])).find((d) => d.id === task.id);
  taskView = l.taskPanel(rightViews.task, {
    task, project: () => project, next: (t) => { void openTask(t.id); }, review: () => { side('tasks', true); toast(msg('task.reviewDone')); },
    day: planned?.day ?? null, plan(day) { void shelf.plan(task.id, day).then(() => { toast(day ? msg('task.planned', { day: l.dayText(day) }) : msg('task.unplanned')); if (sideNow === 'tasks') void drawSide(); }, () => toast(msg('save.failed'))); },
    note: () => { void addNotes([heading(msg('notes.doneTitle', { title: l.titleOf(task) })), paragraph(intl.date(Date.now(), { dateStyle: 'long' })), codeBlock(fileAt(project, project.main)?.text ?? '')]); },
    async run(at) {
      if (running) return null;
      busy(true);
      void remember('run');
      const ran = project;
      const all: Verdict[] = [];
      const told = (i: number, v: Verdict): void => { all[i] = v; at(i, v); drawTests(Array.from(task.cases, (_, n) => all[n])); };
      drawTests(Array.from(task.cases, () => undefined));
      robot.tell('run');
      try {
        if (ran.language === 'web') {
          const p = await pages();
          let since = performance.now();
          const ended = await p.test(task.cases.map((c) => c.probe!), (i, got, failed) => { const now = performance.now(); told(i, { ok: !failed && l.right(task.cases[i]!, got), got, error: failed ? got : null, ms: now - since }); since = now; });
          for (let i = 0; i < task.cases.length; i++) if (!all[i]) told(i, { ok: false, got: '', error: ended ? '?' : msg('why.broken'), ms: 0 });
        } else for (const [i, c] of task.cases.entries()) {
          const v = await l.tryCase(engine, (take) => { testing = take; }, structuredClone(ran), c);
          if (v.error === 'stopped') { testing = null; state('stopped'); drawTests([]); return null; }
          if (v.error) { const m = /^([\w.]+): ([\s\S]*)$/.exec(v.error); if (m) void shelf.slip({ language: ran.language, name: m[1]!, message: m[2]!, project: ran.id, path: ran.main, line: null }).catch(() => {}); }
          const e = v.error;
          told(i, { ...v, error: e === 'time' || e === 'output' || e === 'compile' || e === 'network' || e === 'broken' ? msg(`why.${e}`, { seconds: 10 }) : e });
        }
        const won = all.every((v) => v.ok);
        // The runtime ended well even where the answer is not the expected one: that is said beside the exercise, not by the runtime.
        state(all.some((v) => v.error) ? 'error' : 'done', null, won);
        if (!won) idle();
        await shelf.tried(task.id, won).catch(() => {});
        if (sideNow === 'tasks') void drawSide();
        return ran === project ? all : null;
      } finally { testing = null; busy(false); robot.tell('stop'); void aboutRuntime(); }
    },
  });
}
/** From the tab of tests: the panel of the exercise holds the cases, and shows itself. */
async function testNow(): Promise<void> { if (!project.task) return; right('task', room !== 'phone'); await fillRight(); await taskView?.test(); }

/* ---- Versions of the project that this browser kept. */
const showPast = (v: Version): void => { versionNow = v; right('past', true); };
async function bringBack(only?: string): Promise<void> {
  if (!versionNow) return;
  await remember('before');
  restore(project, versionNow, only);
  void space.refresh();
  files.draw(); space.redraw(); touch();
  toast(msg('past.restored', { when: when(versionNow.at) }));
  void fillRight();
}

/* ---- Notes of the project: a page of the notebook of Notes+, beside. The editor of notes is the one of Notes+; here are only the
        ways to it. */
const notesButton = button(msg('bar.notes'), 'notes', () => {}, { 'data-notes-toggle': '', 'aria-expanded': 'false', 'aria-controls': 'anotacoes-do-codigo' });
type Doc = Record<string, unknown>;
const words = (text: string, marks?: Doc[]): Doc[] => (text ? [{ type: 'text', text, ...(marks ? { marks } : {}) }] : []);
const heading = (text: string): Doc => ({ type: 'heading', attrs: { level: 3 }, content: words(text) });
const paragraph = (text: string, marks?: Doc[]): Doc => ({ type: 'paragraph', content: words(text, marks) });
const codeBlock = (text: string): Doc => ({ type: 'codeBlock', content: words(text.trimEnd().slice(0, 20_000)) });
const placeLink = (path: string): Doc => paragraph(`${project.name}: ${path}`, [{ type: 'link', attrs: { href: `${location.origin}${url(fileAddress(project.id, path))}` } }]);
async function addNotes(nodes: Doc[]): Promise<void> {
  await keep();
  const page = await notes.open();
  if (!page || !('add' in page)) return;
  (page as unknown as { add(nodes: object[]): void }).add(nodes);
  toast(msg('notes.taken'));
}
const noteItems = (): Item[] => {
  const f = project.active ? fileAt(project, project.active) : null;
  const wrong = said.find((p) => p.error);
  return [
    ...(f && !f.bytes ? [{ label: msg('notes.take'), icon: 'notes', line: true, run: () => { void addNotes([heading(f.path), codeBlock(f.text)]); } }, { label: msg('notes.link'), icon: 'link', run: () => { void addNotes([placeLink(f.path)]); } }] satisfies Item[] : []),
    ...(wrong ? [{ label: msg('notes.error'), icon: 'warn', run: () => { void addNotes([heading(msg('notes.errorTitle')), codeBlock(wrong.message), ...(wrong.path ? [placeLink(wrong.path)] : []), paragraph(msg('notes.errorWhy'))]); } }] satisfies Item[] : []),
    { label: msg('notes.learned'), icon: 'hint', run: () => { void addNotes([heading(msg('notes.learnedTitle')), paragraph(msg('notes.learnedText'))]); } },
  ];
};

/* ---- The look of the editor. */
const choices = document.querySelector<HTMLElement>('[data-code-choices]')!;
const coarse = matchMedia('(pointer: coarse)');
/** Under 16 px, the browser of an iPhone enlarges the page when a field is touched. */
const letterSize = (): number => prefs.size || (coarse.matches ? (room === 'phone' ? 16 : 14) : 13);
function dress(): void {
  body.style.setProperty('--cl-size', `${letterSize()}px`);
  body.style.setProperty('--cl-line', String(prefs.line));
  body.style.setProperty('--cl-ligatures', prefs.ligatures ? 'contextual' : 'none');
  editing.dress(prefs.wrap, prefs.minimap);
}

/* ---- The whole screen, where the browser lets it. */
const full = button(msg('bar.full'), 'full', () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().catch(() => {}); }, { 'aria-pressed': 'false' });
full.hidden = !document.fullscreenEnabled;
document.addEventListener('fullscreenchange', () => { const on = Boolean(document.fullscreenElement); const label = on ? msg('bar.unfull') : msg('bar.full'); full.setAttribute('aria-pressed', String(on)); full.setAttribute('aria-label', label); full.title = label; full.replaceChildren(glyph(on ? 'collapse' : 'expand')); });

/* ---- Where everything is. */
const rightToggle = button(msg('bar.right'), 'aside', () => { if (shownNow.right) { shownNow.right = false; lay(); } else right(rightNow, true); });
const sideToggle = button(msg('bar.side'), 'side', () => toggleSide());
const resultsToggle = button(msg('panel.results'), 'under', () => foldResults.click());
sideToggle.replaceChildren(glyph('panels')); resultsToggle.replaceChildren(glyph('panel-bottom'));
const BOUNDS = { side: [180, 460], right: [300, 900], results: [96, 700] } as const;
function handle(which: keyof typeof BOUNDS, label: string): HTMLElement {
  const flat = which === 'results';
  const [least, most] = BOUNDS[which];
  const el = h('div', { class: `cl-split${flat ? ' cl-split-flat' : ''}`, role: 'separator', tabindex: '0', 'aria-orientation': flat ? 'horizontal' : 'vertical', 'aria-label': label, 'aria-valuemin': String(least), 'aria-valuemax': String(most) });
  const set = (v: number): void => { prefs[which] = Math.round(Math.max(least, Math.min(most, v))); body.style.setProperty(`--cl-${which}`, `${prefs[which]}px`); el.setAttribute('aria-valuenow', String(prefs[which])); };
  const sign = flat ? -1 : which === 'side' ? 1 : -1;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const [from, was] = [flat ? e.clientY : e.clientX, prefs[which]];
    body.toggleAttribute('data-sizing', true);
    const moved = (m: PointerEvent): void => set(was + ((flat ? m.clientY : m.clientX) - from) * sign);
    el.addEventListener('pointermove', moved);
    el.addEventListener('lostpointercapture', () => { el.removeEventListener('pointermove', moved); body.removeAttribute('data-sizing'); keepPrefs(); }, { once: true });
  });
  el.addEventListener('dblclick', () => { set({ side: 240, right: 420, results: 220 }[which]); keepPrefs(); });
  el.addEventListener('keydown', (e) => { const by = { ArrowLeft: -24, ArrowRight: 24, ArrowUp: -24, ArrowDown: 24 }[e.key]; if (by === undefined || flat !== /Up|Down/.test(e.key)) return; e.preventDefault(); set(prefs[which] + by * sign); keepPrefs(); });
  set(prefs[which]);
  return el;
}
/** On a phone, one thing at a time. */
const NAV = [['files', 'sheets', 'nav.files'], ['editor', 'code', 'nav.editor'], ['console', 'under', 'nav.console'], ['preview', 'monitor', 'nav.preview'], ['settings', 'tune', 'nav.settings']] as const satisfies readonly (readonly [View, IconId, string])[];
const nav = h('nav', { class: 'cl-nav', 'aria-label': msg('nav.label') }, ...NAV.map(([id, name, key]) => h('button', { type: 'button', 'data-view': id, onclick: () => {
  if (id === 'files') side(sideNow === 'settings' ? 'files' : sideNow, true);
  else if (id === 'settings') side('settings', true);
  else if (id === 'preview') right(rightNow, true);
  else { view = id; lay(); }
} }, icon(name), h('span', {}, msg(key)))));
function dressNav(): void {
  for (const b of nav.querySelectorAll<HTMLElement>('button')) {
    const id = b.dataset['view'] as View;
    b.setAttribute('aria-current', String(id === view));
    if (id === 'preview') { b.hidden = !RIGHT.some(inherent) && view !== 'preview'; b.lastElementChild!.textContent = inherent('preview') ? msg('nav.preview') : msg(`right.${rightNow}`); }
  }
}
function lay(asked = false): void {
  const was = ['side', 'right', 'results'].map((name) => body.hasAttribute(`data-${name}`));
  const shown = room === 'phone' ? { side: view === 'files' || view === 'settings', right: view === 'preview', results: view === 'console' } : shownNow;
  body.dataset['room'] = room;
  body.dataset['view'] = view;
  body.toggleAttribute('data-side', shown.side);
  body.toggleAttribute('data-right', shown.right);
  body.toggleAttribute('data-results', shown.results);
  for (const t of sideTabs.querySelectorAll('[role="tab"]')) t.toggleAttribute('data-shut', !shown.side);
  for (const [b, on] of [[sideToggle, shown.side], [resultsToggle, shown.results], [rightToggle, shown.right]] as const) b.setAttribute('aria-expanded', String(on));
  space.fit(); dressPlace();
  const label = shown.results ? msg('panel.hide') : msg('panel.show');
  foldResults.setAttribute('aria-label', label); foldResults.title = label; foldResults.setAttribute('aria-expanded', String(shown.results));
  dressRight();
  if (asked && room !== 'phone') { if (shown.side && !was[0]) slide(sideBar, -24); if (shown.right && !was[1]) slide(rightBar, 24); if (shown.results && !was[2]) slide(resultPanel, 0, 16); }
  if (room === 'wide' && !before) { prefs.sideOpen = shownNow.side; prefs.resultsOpen = shownNow.results; keepPrefs(); }
}
/* ---- The mode of focus: the code, what runs it and what it answers. Everything else leaves, and comes back as it was. It is of this visit: nothing
   of it is kept, and it asks nothing of the browser (the whole screen is another command). */
let before: { side: boolean; right: boolean; results: boolean; notes: boolean } | null = null;
const focusButton = button(msg('bar.focus'), 'full', () => focus(!before), { 'aria-pressed': 'false' });
const notesOpen = (): boolean => root.dataset['notes'] === 'open';
function focus(on: boolean): void {
  if (on === Boolean(before) || (on && room === 'phone')) return;
  if (on) {
    before = { ...shownNow, notes: notesOpen() };
    Object.assign(shownNow, { side: false, right: false, results: false });
    if (before.notes) notesButton.click();
  } else {
    const was = before!;
    before = null;
    Object.assign(shownNow, { side: was.side, right: was.right, results: was.results });
    if (was.notes !== notesOpen()) notesButton.click();
  }
  body.toggleAttribute('data-focus', on);
  const label = msg(on ? 'bar.unfocus' : 'bar.focus');
  focusButton.setAttribute('aria-pressed', String(on)); focusButton.setAttribute('aria-label', label); focusButton.title = label; focusButton.replaceChildren(glyph(on ? 'collapse' : 'focus'));
  lay(true);
  if (on && project.active && (document.activeElement === document.body || !body.contains(document.activeElement) || !(document.activeElement as HTMLElement).offsetWidth)) pane().focus();
}
focusButton.replaceChildren(glyph('focus'));
/** Under a finger the keyboard of the device has no Tab and hides the signs of code. */
const keys = h('div', { class: 'cl-keys', role: 'toolbar', 'aria-label': msg('editor.keys') }, button(msg('editor.untab'), 'back', () => pane().indent(false)), button(msg('editor.tab'), 'next', () => pane().indent(true)), button(msg('editor.undo'), 'undo', () => pane().undo()), ...['(', '[', '{', '"', "'", '=', ':', ';', '<', '>', '/', '_', '#', '|'].map((k) => h('button', { type: 'button', class: 'nt-btn nt-quiet', translate: 'no', 'aria-label': msg('editor.key', { key: k }), onclick: () => pane().type(k) }, k)));
keys.addEventListener('pointerdown', (e) => e.preventDefault());
/* They are there while code is being written (code.css), and not for who has a keyboard: one of its own keys says so, and the one on the screen takes it back. */
body.addEventListener('keydown', (e) => { if (e.isTrusted && /^(Tab|Escape|Arrow\w+|Control|Meta|Alt|F\d+)$/.test(e.key)) body.setAttribute('data-keyboard', ''); });
const veil = h('div', { class: 'cl-veil', onclick: () => { shownNow.side = false; shownNow.right = false; lay(); } });

/* ---- What can be asked for by name or by keys. */
const mac = /Mac|iPad|iPhone/.test(navigator.platform);
const key = (text: string): string => (mac ? text.replace('Ctrl', '⌘').replace('Shift', '⇧') : text);
const KEYS: readonly (readonly [string, string])[] = [
  [msg('set.keyRun'), key('Ctrl Enter')], [msg('bar.stop'), key('Ctrl Shift Enter')], [msg('quick.all'), key('Ctrl K')], [msg('quick.commands'), `${key('Ctrl Shift P')}, F1`], [msg('set.keySave'), key('Ctrl S')], [msg('bar.side'), key('Ctrl B')], [msg('bar.focus'), 'Alt Shift F'], [msg('panel.results'), key('Ctrl J')],
  [msg('editor.nextTab'), 'Alt .'], [msg('editor.previousTab'), 'Alt ,'], [msg('editor.toRight'), 'Alt Shift .'], [msg('editor.toLeft'), 'Alt Shift ,'], [msg('editor.close'), 'Alt W'], [msg('editor.splitRight'), key('Ctrl \\')], [msg('editor.otherGroup'), 'Alt G'],
  [msg('set.keyFind'), key('Ctrl F')], [msg('set.keySearch'), key('Ctrl Shift F')], [msg('set.keyComment'), key('Ctrl /')], [msg('set.keyMulti'), key('Ctrl D')], [msg('set.keyComplete'), 'Ctrl Space'], [msg('files.rename'), 'F2'],
];
const keysOf = (label: string): string | undefined => KEYS.find(([l]) => l === label)?.[1];
const command = (title: string, name: IconId, run: () => void, more = ''): Entry => ({ title, icon: name, run, more, kind: msg('quick.command'), ...(keysOf(title) ? { keys: keysOf(title)! } : {}) });
function commands(): Entry[] {
  const { runs } = spoken();
  const theme = (id: string): void => { choices.querySelector<HTMLElement>(`[data-theme-set="${id}"]`)?.click(); };
  return [
    ...(runs ? [command(msg('bar.run'), 'play', () => { void run(); }, 'run'), command(msg('bar.stop'), 'stop', stop, 'stop')] : []),
    ...(project.task ? [command(msg('task.run'), 'check', () => { results('tests', true); void testNow(); }, 'test')] : []),
    command(msg('project.new'), 'plus', () => chooseNew(nameButton)), command(msg('project.import'), 'archive', () => zipPick.click(), 'zip'), command(msg('project.export'), 'export', exportZip, 'zip'),
    command(msg('files.new'), 'file', () => { side('files', true); files.create(); }), command(msg('set.keySave'), 'data', () => { dirty = true; void keep(); }),
    ...SIDE.map(([id, name]) => command(msg(`side.${id}`), name, () => side(id, true), msg('bar.activities'))),
    command(msg('bar.side'), 'side', toggleSide), command(msg('panel.results'), 'under', () => foldResults.click()),
    ...(room === 'phone' ? [] : [{ ...command(msg('bar.focus'), 'full', () => focus(!before)), ...(before ? { title: msg('bar.unfocus') } : {}) }]),
    ...(project.active ? [command(msg('editor.nextTab'), 'next', () => space.step(1)), command(msg('editor.previousTab'), 'back', () => space.step(-1)), command(msg('editor.close'), 'close', () => space.close(project.active!)),
      ...(space.many ? [command(msg('editor.join'), 'split', space.one), command(msg('editor.otherGroup'), 'split', space.other)] : [command(msg('editor.splitRight'), 'split', () => space.two('row')), command(msg('editor.splitDown'), 'split', () => space.two('column'))])] : []),
   
    command(msg('editor.find'), 'search', () => pane().find()), command(msg('editor.comment'), 'comment', () => pane().comment()), command(msg('editor.indent'), 'text', () => pane().tidy()),
    command(msg('bar.notes'), 'notes', () => notesButton.click(), 'notes+'), ...noteItems().map((i) => command(i.label, i.icon ?? 'notes', i.run, 'notes+')),
    ...([['auto', 'monitor', 'theme.auto'], ['light', 'sun', 'theme.light'], ['dark', 'moon', 'theme.dark']] as const).map(([id, name, key]) => command(msg(key), name, () => theme(id), 'theme')),
    ...(full.hidden ? [] : [command(msg('bar.full'), 'full', () => full.click())]), command(msg('bar.home'), 'pcode', () => { location.hash = ''; }),
  ];
}
const fileEntries = (): Entry[] => project.files.map((f) => ({ title: f.path, icon: 'file', file: f.path, kind: msg('quick.file'), own: true, run: () => { void open(f.path); } }));
async function everything(): Promise<Entry[]> {
  const [l, all] = await Promise.all([lessonsOf(), shelf.list().catch((): Summary[] => [])]);
  const about = (id: string): string => LANGUAGES.find((x) => x.id === id)?.name ?? '';
  return [
    ...fileEntries(), ...commands(),
    ...all.filter((s) => s.id !== project.id).map((s): Entry => ({ title: s.name, icon: 'folder', kind: msg('quick.project'), more: about(s.language), own: true, run: () => { void openProject(s.id); } })),
    ...l.TASKS.map((t): Entry => ({ title: l.titleOf(t), icon: 'task', kind: msg('right.task'), more: about(t.language), run: () => opens.task(t.id) })),
    ...l.EXAMPLES.map((e): Entry => ({ title: l.exampleTitle(e), icon: 'code', kind: msg('quick.example'), more: about(e.language), run: () => opens.example(e.id) })),
    ...l.places(project.language).map((p): Entry => ({ title: p.title, icon: p.icon, kind: p.kind, run: () => p.open(opens) })),
  ];
}
const ask = (only: boolean): void => { if (only) quick(msg('quick.commands'), async () => commands(), commands()); else quick(msg('quick.all'), everything, [...fileEntries().slice(0, 5), ...commands()]); };
const toggleSide = (): void => { if (room === 'phone') side(sideNow, true); else { shownNow.side = !shownNow.side; if (room === 'tight') shownNow.right = false; lay(true); } };

/* ---- The page. */
const symbol = h('button', { type: 'button', class: 'nt-btn nt-quiet cl-mark', 'aria-label': msg('bar.places'), title: msg('bar.places'), 'aria-haspopup': 'menu', onclick: () => menu([
  { label: msg('bar.home'), icon: 'pcode', run: () => { location.hash = ''; } },
  // On the narrowest screens the name of the project has the place of this button.
  ...(askButton.offsetWidth ? [] : [{ label: msg('quick.all'), icon: 'search', run: () => ask(false) } satisfies Item]),
  ...ENVIRONMENTS.filter((e) => e.id !== 'code').map((e, i): Item => ({ label: e.name ?? msg(`place.${e.id as 'courses'}`), icon: e.icon, line: i === 0, run: () => { void keep().then(() => location.assign(url(e.href))); } })),
], { from: symbol, label: msg('bar.places') }) }, icon('pcode'), h('b', { translate: 'no' }, 'PCode'));
const askButton = h('button', { type: 'button', class: 'cl-ask', 'aria-label': msg('quick.all'), 'aria-keyshortcuts': mac ? 'Meta+K' : 'Control+K', onclick: () => ask(false) }, icon('search'), h('span', {}, msg('quick.all')), h('kbd', { 'data-key': key('Ctrl K') }));
const tuneButton = button(msg('bar.settings'), 'tune', () => side('settings', true));
tuneButton.classList.add('cl-tune'); focusButton.classList.add('cl-full'); for (const b of [sideToggle, resultsToggle, rightToggle]) b.classList.add('cl-aside');
const top = h('div', { class: 'cl-top', role: 'toolbar', 'aria-label': msg('bar.tools') }, symbol, back, nameButton, h('span', { class: 'cl-gap' }), askButton, h('span', { class: 'cl-gap' }), speaks, runButton, stopButton, notesButton, h('span', { class: 'cl-layout', role: 'group', 'aria-label': msg('bar.layout') }, sideToggle, resultsToggle, rightToggle), focusButton, tuneButton);
const centre = h('section', { class: 'cl-centre', 'aria-label': msg('bar.editor') }, space.el, keys, notice, handle('results', msg('side.panelHeight')), resultPanel);
body.replaceChildren(h('h1', { class: 'sr-only', translate: 'no' }, 'PCode'), top, h('div', { class: 'cl-work' }, h('div', { class: 'cl-rail' }, sideTabs), sideBar, handle('side', msg('side.width')), centre, handle('right', msg('side.rightWidth')), rightBar, veil), h('div', { class: 'cl-status' }, saved, flawButton, h('span', { class: 'cl-gap' }), runtime, position, speech, pill), nav, zipPick);
const notes = beside({ root, subject: () => ({ id: `codigo-${project.id}`, draft: { title: msg('notes.title', { name: project.name }) } }) });
dress(); dressOrbit();
if (room !== 'wide') shownNow.side = false;
results('console'); side('files'); drawTests([]); state('unloaded'); lay();

/* A file let go over the workspace comes in. */
body.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); body.dataset['drop'] = msg('drop'); } });
body.addEventListener('dragleave', (e) => { if (!body.contains(e.relatedTarget as Node | null)) delete body.dataset['drop']; });
body.addEventListener('drop', (e) => { delete body.dataset['drop']; const list = [...(e.dataTransfer?.files ?? [])]; if (!list.length) return; e.preventDefault(); if (list.length === 1 && /\.zip$/i.test(list[0]!.name)) void importZip(list[0]!); else void files.bring(list); });
/** Keys of the workspace. In the notes, the keys are the ones of the notes. */
addEventListener('keydown', (e) => {
  if (root.hidden || e.defaultPrevented) return;
  const act = (run: () => void): void => { e.preventDefault(); run(); };
  // What lies over the editor of a tablet leaves with Escape, and the editor has the keys again.
  if (e.key === 'Escape' && room === 'tight' && (shownNow.side || shownNow.right) && !body.querySelector('[data-notes-panel]')?.contains(e.target as Node)) { act(() => { veil.click(); pane().focus(); }); return; }
  // The last thing Escape closes: what is open over the code (the search, a list of names, a menu) has it first.
  if (e.key === 'Escape' && before && !(e.target as Element).closest?.('dialog, .ed-pop, [data-notes-panel]')) { act(() => focus(false)); return; }
  if (e.key === 'F1' && !e.shiftKey && !e.altKey) { act(() => ask(true)); return; }
  if (e.altKey && !e.ctrlKey && !e.metaKey && !(e.target as Element).closest?.('[data-notes-panel], dialog, .ed-pop')) {
    // By the place of the key: with Alt, a Mac writes another sign.
    if (e.code === 'Period' || e.code === 'Comma') { const by = e.code === 'Period' ? 1 : -1; act(() => { if (e.shiftKey) space.shift(by); else space.step(by); }); }
    else if (e.code === 'KeyW' && !e.shiftKey && project.active) act(() => space.close(project.active!));
    else if (e.code === 'KeyF' && e.shiftKey) act(() => focus(!before));
    else if (e.code === 'KeyG' && !e.shiftKey && space.many) act(space.other);
    return;
  }
  if (!(e.ctrlKey || e.metaKey) || e.altKey || (e.target as Element).closest?.('[data-notes-panel]')) return;
  const k = e.key.toLowerCase();
  if (k === 'enter') act(e.shiftKey ? stop : () => { void run(); });
  else if (k === 'k' && !e.shiftKey) act(() => ask(false));
  else if (k === 'p' && e.shiftKey) act(() => ask(true));
  else if (k === 'f' && e.shiftKey) act(() => side('search', true));
  else if (k === 'b' && !e.shiftKey) act(toggleSide);
  else if (k === 'j' && !e.shiftKey) act(() => foldResults.click());
  else if (k === '\\') act(() => { if (!space.many) space.two('row'); else space.other(); });
  else if (k === 's' && !e.shiftKey) act(() => { dirty = true; void keep(); });
});
/* The keyboard of the device takes part of the screen: the workspace keeps to what is left. */
const seenView = window.visualViewport;
const fit = (): void => { const typing = seenView && innerHeight - seenView.height > 120; body.style.setProperty('--cl-tall', typing ? `${Math.max(220, seenView.height + seenView.offsetTop - body.getBoundingClientRect().top)}px` : ''); body.toggleAttribute('data-typing', Boolean(typing)); if (typing) body.removeAttribute('data-keyboard'); };
seenView?.addEventListener('resize', fit);
/** The language is beside Executar; where the bar has no place for it, over the code. */
const seat = (): void => { if (body.clientWidth < 480) { if (speaks.parentElement !== space.where) space.where.append(speaks); } else if (speaks.parentElement !== top) runButton.before(speaks); };
seat();
new ResizeObserver(() => {
  measure();
  const now = roomOf();
  if (body.clientWidth) seat();
  if (now === room || !body.clientWidth) return;
  const was = room;
  room = now;
  if (now === 'phone') focus(false);
  // In the mode of focus a turn of the tablet changes what is to come back, and not what is seen.
  const kept = before ?? shownNow;
  if (now === 'wide') { kept.side = prefs.sideOpen; kept.results = prefs.resultsOpen; }
  else { kept.side = false; if (was === 'wide') kept.right &&= inherent(rightNow); if (now === 'phone') view = 'editor'; }
  dress();
  lay();
}).observe(body);
/* What runs programs weighs: a page nobody looks at for a while lets it go. The next run brings it back from this browser. */
let away = 0;
document.addEventListener('visibilitychange', () => { clearTimeout(away); if (document.hidden) away = window.setTimeout(() => { if (!running) engine.reset(); }, 5 * 60_000); });

/* ---- The door (start.ts). */
let recovered: Promise<void> | null = null;
/** However the workspace is come into, what was left unsaved is back first, and it is only seen when each part has its place. */
async function arrive(find: () => Promise<boolean>): Promise<boolean> {
  await (recovered ??= recover());
  const ok = await find();
  // Seen when each part has its place (pcode.css), and not while they find it. A tab nobody looks at draws no frame: it does not wait.
  if (!('ready' in body.dataset)) await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), new Promise((r) => setTimeout(r, 120))]);
  body.dataset['ready'] = '';
  return ok;
}
/** Opens the ZIP that was chosen on the start screen. */
export const bring = (file: File): Promise<boolean> => arrive(() => importZip(file));
/** Opens what an address asks for. Says whether there was something to open. */
export async function enter(ask: Ask): Promise<boolean> {
  const ok = await arrive(async () => {
    if (ask.kind === 'project') { const there = await openProject(ask.id); if (there && ask.path && fileAt(project, ask.path)) await open(ask.path); return there; }
    if (ask.kind === 'task') return openTask(ask.id, ask.link);
    if (ask.kind === 'example') return openExample(ask.id, ask.link);
    if (ask.kind === 'trail') { await openPart(ask.part); return true; }
    if (ask.kind === 'none' || ask.kind === 'unknown') return false;
    const { link } = ask;
    const was = link && (await shelf.list().catch((): Summary[] => [])).find((s) => s.link === link.path);
    if (was) return openProject(was.id);
    return begin(link ? { ...newProject(ask.language ?? 'python', link.title || msg('project.new')), link } : newProject(ask.language ?? 'python', msg('project.new')));
  });
  if (ok && !navigator.onLine && spoken().runs) void Promise.all(spoken().runtimes.map(isKept)).then((all) => { if (all.every(Boolean)) toast(msg('offline', { language: spoken().name })); });
  return ok;
}
/** Back to the start screen: what was written is kept, and nothing goes on running. */
export async function leave(): Promise<void> {
  stop();
  page?.stop(); looking = false;
  seen?.stop();
  await keep();
  engine.reset();
}
