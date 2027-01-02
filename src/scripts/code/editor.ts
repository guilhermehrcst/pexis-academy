// The editor: CodeMirror, with the languages asked for when a file of theirs opens. It knows files and positions, not projects: what
// was typed is told to whoever opened it. What it marks as wrong is what a grammar could not read, or what a run said.
import { autocompletion, closeBrackets, closeBracketsKeymap, completeAnyWord, completionKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentLess, indentMore, indentWithTab, redo, toggleComment, undo } from '@codemirror/commands';
import { bracketMatching, foldGutter, foldKeymap, HighlightStyle, indentOnInput, indentRange, indentUnit, StreamLanguage, syntaxHighlighting, syntaxTree } from '@codemirror/language';
import { forceLinting, linter, lintGutter, lintKeymap, type Diagnostic } from '@codemirror/lint';
import { highlightSelectionMatches, openSearchPanel, search, searchKeymap } from '@codemirror/search';
import { Annotation, Compartment, EditorSelection, EditorState, RangeSet, StateEffect, StateField, type Extension } from '@codemirror/state';
import { crosshairCursor, drawSelection, dropCursor, EditorView, gutter, GutterMarker, highlightActiveLine, highlightActiveLineGutter, highlightSpecialChars, keymap, lineNumbers, rectangularSelection } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { diff, marksOf } from '../../lib/code/history.ts';
import { syntaxOf, type Syntax } from '../../lib/code/languages.ts';
import type { Problem } from '../../lib/code/protocol.ts';
import { msg } from '../../i18n/words/code.ts';

const LUA = 'assert collectgarbage error getmetatable ipairs next pairs pcall print rawequal rawget rawlen rawset require select setmetatable tonumber tostring type xpcall coroutine.create coroutine.resume coroutine.status coroutine.wrap coroutine.yield io.lines io.read io.write math.abs math.ceil math.floor math.huge math.max math.min math.pi math.random math.sqrt math.type os.clock os.date os.time string.byte string.char string.find string.format string.gmatch string.gsub string.len string.lower string.match string.rep string.reverse string.sub string.upper table.concat table.insert table.pack table.remove table.sort table.unpack utf8.char utf8.codepoint utf8.len';
const names = (list: string): Extension => EditorState.languageData.of(() => [{ autocomplete: (c: { pos: number; matchBefore(e: RegExp): { from: number; to: number } | null; explicit: boolean }) => { const w = c.matchBefore(/[\w.]+/); return w || c.explicit ? { from: w?.from ?? c.pos, options: list.split(' ').map((label) => ({ label, type: 'function' })), validFor: /^[\w.]*$/ } : null; } }]);
const old = async (load: Promise<Record<string, unknown>>, name: string, more: Extension[] = []): Promise<Extension> => [StreamLanguage.define((await load)[name] as Parameters<typeof StreamLanguage.define>[0]), ...more];
const SPEAK: Readonly<Record<Syntax, () => Promise<Extension>>> = {
  python: async () => (await import('@codemirror/lang-python')).python(),
  javascript: async () => (await import('@codemirror/lang-javascript')).javascript(),
  typescript: async () => (await import('@codemirror/lang-javascript')).javascript({ typescript: true }),
  html: async () => (await import('@codemirror/lang-html')).html(),
  css: async () => (await import('@codemirror/lang-css')).css(),
  sql: async () => { const m = await import('@codemirror/lang-sql'); return m.sql({ dialect: m.SQLite }); },
  rust: async () => (await import('@codemirror/lang-rust')).rust(),
  go: async () => (await import('@codemirror/lang-go')).go(),
  c: async () => (await import('@codemirror/lang-cpp')).cpp(),
  cpp: async () => (await import('@codemirror/lang-cpp')).cpp(),
  json: async () => (await import('@codemirror/lang-json')).json(),
  lua: () => old(import('@codemirror/legacy-modes/mode/lua') as Promise<Record<string, unknown>>, 'lua', [names(LUA)]),
  julia: () => old(import('@codemirror/legacy-modes/mode/julia') as Promise<Record<string, unknown>>, 'julia'),
  markdown: async () => [],
};
const spoken = new Map<Syntax, Promise<Extension>>();
const speak = (s: Syntax | null): Promise<Extension> => { if (!s) return Promise.resolve([]); let e = spoken.get(s); if (!e) { e = SPEAK[s]().catch(() => []); spoken.set(s, e); } return e; };
/** Whose grammar says where it could not go on, and is not known for saying so of what is right. */
const EXACT: readonly (Syntax | null)[] = ['python', 'javascript', 'typescript', 'json', 'css'];

/** The colours are tokens (code.css, --pcode-syntax-*): one style for both themes. */
const ink = (name: string): string => `var(--pcode-syntax-${name})`;
const look = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier, t.controlKeyword, t.moduleKeyword], color: ink('keyword') },
  { tag: [t.string, t.special(t.string), t.regexp, t.attributeValue], color: ink('string') },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit, t.color], color: ink('number') },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.function(t.variableName)), t.labelName, t.standard(t.name), t.standard(t.variableName)], color: ink('function') },
  { tag: [t.typeName, t.className, t.namespace, t.tagName, t.definition(t.typeName)], color: ink('type') },
  { tag: [t.variableName, t.propertyName, t.attributeName, t.definition(t.propertyName), t.definition(t.variableName)], color: ink('variable') },
  { tag: [t.comment, t.meta, t.documentMeta], color: ink('comment'), fontStyle: 'italic' },
  { tag: t.invalid, color: 'var(--error)' },
  { tag: t.heading, fontWeight: '650' }, { tag: t.emphasis, fontStyle: 'italic' }, { tag: t.strong, fontWeight: '650' },
]);
const dress = EditorView.theme({
  '&': { height: '100%', color: ink('variable'), backgroundColor: 'var(--pcode-editor)', fontSize: 'var(--cl-size, 13px)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--font-code)', lineHeight: 'var(--cl-line, 1.65)', overscrollBehavior: 'contain' },
  '.cm-content': { caretColor: 'var(--pcode-text)', paddingBlock: '8px 40vh', fontVariantLigatures: 'var(--cl-ligatures, contextual)' },
  '.cm-gutters': { backgroundColor: 'var(--pcode-editor)', color: 'var(--pcode-text-secondary)', border: 'none' },
  '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--pcode-text) 4%, transparent)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--pcode-text)' },
  '.cm-lineNumbers .cm-gutterElement': { paddingInline: '8px 6px', minWidth: '34px' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'var(--pcode-marked)' },
  '.cm-content ::selection, .cm-content::selection': { backgroundColor: 'var(--pcode-marked)' },
  '.cm-cursor': { borderLeftColor: 'var(--pcode-text)', borderLeftWidth: '2px' },
  '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': { backgroundColor: 'transparent', outline: '1px solid var(--interactive-border)', borderRadius: '2px' },
  '.cm-nonmatchingBracket, &.cm-focused .cm-nonmatchingBracket': { backgroundColor: 'transparent', outline: '1px solid var(--error)', borderRadius: '2px' },
  '.cm-selectionMatch': { backgroundColor: 'color-mix(in srgb, var(--pcode-text) 12%, transparent)' },
  '.cm-searchMatch': { backgroundColor: 'transparent', outline: '1px solid var(--pcode-amber)' }, '.cm-searchMatch-selected': { outline: '2px solid var(--pcode-amber)' },
  '.cm-foldPlaceholder': { backgroundColor: 'var(--surface)', color: 'var(--text-secondary)', border: '1px solid var(--border)' },
  '.cm-tooltip': { backgroundColor: 'var(--surface-elevated)', color: 'var(--text-primary)', border: '1px solid var(--interactive-border)', borderRadius: '6px', overflow: 'hidden' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--font-code)', fontSize: '12px' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '4px 8px' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'var(--pcode-selection)', color: 'var(--pcode-text)', boxShadow: 'inset 2px 0 var(--pcode-accent)' },
  '.cm-panels': { backgroundColor: 'var(--pcode-sidebar)', color: 'var(--text-primary)', borderColor: 'var(--border)' },
  '.cm-panel.cm-search': { fontFamily: 'var(--font-ui)', padding: '8px 40px 8px 10px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' },
  '.cm-panel.cm-search br': { flexBasis: '100%', height: '0' },
  '.cm-panel.cm-search :is(input[type=text], .cm-textfield)': { minHeight: '30px', fontSize: '13px', padding: '3px 8px', color: 'inherit', background: 'var(--pcode-editor)', border: '1px solid var(--interactive-border)', borderRadius: '5px', margin: '0' },
  '.cm-panel.cm-search .cm-button': { minHeight: '30px', padding: '3px 9px', fontSize: '13px', color: 'inherit', background: 'transparent', border: '1px solid var(--border)', borderRadius: '5px', margin: '0' },
  '.cm-panel.cm-search label': { fontSize: '13px', display: 'inline-flex', gap: '6px', alignItems: 'center' },
  '.cm-panel.cm-search [name=close]': { width: '32px', height: '32px', color: 'inherit', fontSize: '20px' },
  // An error is marked in the colours of PCode, and by shape: a wavy line under the text, a square for an error, a ring for a warning.
  '.cm-lintRange-error, .cm-lintRange-warning': { backgroundImage: 'none', paddingBottom: '0', textDecoration: 'underline wavy var(--error) 1px', textUnderlineOffset: '4px', textDecorationSkipInk: 'none' },
  '.cm-lintRange-warning': { textDecorationColor: 'var(--warning)' },
  '.cm-lintRange-active': { backgroundColor: 'var(--pcode-selection)' },
  '.cm-lint-marker': { boxSizing: 'border-box', width: '8px', height: '8px', marginBlockStart: '.5em', marginInline: 'auto' },
  '.cm-lint-marker-error': { content: 'none', background: 'var(--error)' },
  '.cm-lint-marker-warning': { content: 'none', border: '2px solid var(--warning)', borderRadius: '50%' },
  '.cm-diagnostic': { fontFamily: 'var(--font-ui)', padding: '7px 11px', borderInlineStart: 'none' },
  // What is new has a whole line beside it, what changed a broken one, and where something was taken out, a notch.
  '.cm-changes': { width: '3px' },
  '.cm-changes .cm-gutterElement': { position: 'relative' },
  '.cm-changes [data-change]': { position: 'absolute', inset: '0', width: '3px' },
  '.cm-changes [data-change=in]': { backgroundColor: 'var(--pcode-green)' },
  '.cm-changes [data-change=edit]': { background: 'repeating-linear-gradient(var(--pcode-amber) 0 3px, transparent 3px 5px)' },
  '.cm-changes [data-change=out]': { inset: '-1px auto auto 0', width: '8px', height: '2px', backgroundColor: 'var(--error)' },
  '.cm-minimap-gutter': { backgroundColor: 'var(--pcode-editor)' },
});
/** The whole file in small, at the side. Its code comes the first time it is wanted. */
let map: Promise<Extension> | null = null;
const small = (): Promise<Extension> => (map ??= import('@replit/codemirror-minimap').then(({ showMinimap }) => showMinimap.compute([], () => ({ create: () => { const dom = document.createElement('div'); dom.setAttribute('aria-hidden', 'true'); return { dom }; }, displayText: 'blocks', showOverlay: 'always' })), () => []));
const PHRASES = () => EditorState.phrases.of({
  Find: msg('cm.find'), Replace: msg('cm.replaceBy'), next: msg('cm.next'), previous: msg('cm.previous'), all: msg('cm.all'), 'match case': msg('cm.case'), 'by word': msg('cm.word'), regexp: msg('cm.regexp'), replace: msg('cm.replace'), 'replace all': msg('cm.replaceAll'), close: msg('bar.close'),
  'current match': msg('cm.current'), 'on line': msg('cm.onLine'), 'replaced $ matches': msg('cm.replaced'), 'replaced match on line $': msg('cm.replacedLine'), 'Go to line': msg('cm.goLine'), go: msg('cm.go'), 'Fold line': msg('cm.fold'), 'Unfold line': msg('cm.unfold'), 'folded code': msg('cm.folded'), unfold: msg('cm.unfold'), Completions: msg('cm.completions'), Diagnostics: msg('cm.problems'), 'No diagnostics': msg('cm.noProblems'), 'Selection deleted': msg('cm.selection'),
});

/** What is different from the last version that was kept, beside its lines. */
class Mark extends GutterMarker {
  constructor(readonly kind: string) { super(); }
  override eq(other: Mark): boolean { return other.kind === this.kind; }
  override toDOM(): Node { const el = document.createElement('i'); el.dataset['change'] = this.kind; return el; }
}
const MARKS = { in: new Mark('in'), edit: new Mark('edit'), out: new Mark('out') } as const;
const marked = StateEffect.define<RangeSet<GutterMarker>>();
/** What a run said is another reason to read the text again: without it, the lines of an error would only be marked at the next key. */
const again = StateEffect.define<null>();
const changed = StateField.define<RangeSet<GutterMarker>>({ create: () => RangeSet.empty, update(was, tr) { for (const e of tr.effects) if (e.is(marked)) return e.value; return tr.docChanged ? was.map(tr.changes) : was; } });
const changes: Extension = [changed, gutter({ class: 'cm-changes', markers: (v) => v.state.field(changed) })];

const same = Annotation.define<boolean>();
export interface Hears { typed(path: string, text: string): void; moved(pane: Pane, line: number, column: number): void; focused(pane: Pane): void; run(): void; find(): void; flaws(path: string, list: Problem[]): void; /** The text of the last version that was kept, for what changed since. */ before(path: string): string | null }
export interface Editors { /** Where files are open now. */ panes: Pane[]; forget(path: string): void; renamed(from: string, to: string): void; mark(problems: readonly Problem[]): void; /** Another version was kept. */ compare(): void; /** Lines that do not fit go on below; the file in small; and the letters may have changed. */ dress(wrap: boolean, map: boolean): void; add(parent: HTMLElement): Pane; clear(): void }
export interface Pane { parent: HTMLElement; path: string | null; view: EditorView; show(path: string, text: string): Promise<void>; go(line: number, column?: number): void; put(text: string): void; focus(): void; undo(): void; redo(): void; find(): void; comment(): void; indent(more: boolean): void; tidy(): void; type(text: string): void; empty(): void; close(): void }

export function editors(hears: Hears, wrapped: boolean, mapped: boolean): Editors {
  const states = new Map<string, EditorState>();
  const panes: Pane[] = [];
  let wrong: readonly Problem[] = [];
  let wrap = wrapped;
  let mapOn = mapped;
  const wrapping = new Compartment();
  const mapping = new Compartment();
  const suit = (view: EditorView): void => {
    view.dispatch({ effects: [wrapping.reconfigure(wrap ? EditorView.lineWrapping : []), ...(mapOn ? [] : [mapping.reconfigure([])])] });
    if (mapOn) { const { path } = panes.find((p) => p.view === view)!; void small().then((e) => { if (mapOn && panes.some((p) => p.view === view && p.path === path)) view.dispatch({ effects: mapping.reconfigure(e) }); }); }
    view.requestMeasure();
  };
  const touch = matchMedia('(pointer: coarse)').matches;

  const read = (path: string, state: EditorState): Diagnostic[] => {
    const out: Diagnostic[] = [];
    if (EXACT.includes(syntaxOf(path)) && state.doc.length < 200_000) syntaxTree(state).iterate({ enter: (n) => {
      if (!n.type.isError || out.length >= 20) return;
      const line = state.doc.lineAt(n.from);
      if (out.at(-1) && state.doc.lineAt(out.at(-1)!.from).number === line.number) return;
      out.push({ from: n.from, to: Math.max(n.to, Math.min(n.from + 1, line.to)), severity: 'warning', message: msg('editor.flaw') });
    } });
    return out;
  };
  const checks = (path: string): Extension => linter((view) => {
    const { doc } = view.state;
    const found = read(path, view.state);
    hears.flaws(path, found.map((d) => { const l = doc.lineAt(d.from); return { path, line: l.number, column: d.from - l.from + 1, message: d.message, code: '', error: false }; }));
    for (const p of wrong) if (p.path === path && p.line && p.line <= doc.lines) { const l = doc.line(p.line); const from = Math.min(l.to, l.from + Math.max(0, (p.column ?? 1) - 1)); found.push({ from, to: Math.max(from, l.to), severity: p.error ? 'error' : 'warning', message: p.message, ...(p.code ? { source: p.code } : {}) }); }
    return found;
  }, { delay: 500, needsRefresh: (u) => u.transactions.some((tr) => tr.effects.some((e) => e.is(again))) });

  const fresh = (path: string, text: string, language: Extension): EditorState => EditorState.create({ doc: text, extensions: [
    lineNumbers(), changes, highlightActiveLineGutter(), highlightSpecialChars(), history(), foldGutter({ markerDOM: (isOpen) => { const m = document.createElement('span'); m.className = 'cl-fold'; m.dataset['open'] = String(isOpen); return m; } }), dropCursor(),
    // Where fingers select, the handles are the ones of the device.
    touch ? [] : [drawSelection(), rectangularSelection(), crosshairCursor()],
    EditorState.allowMultipleSelections.of(true), indentOnInput(), indentUnit.of({ py: '    ', rs: '    ', c: '    ', h: '    ', cpp: '    ', jl: '    ', go: '\t' }[path.split('.').pop()!] ?? '  '), EditorState.tabSize.of(4),
    syntaxHighlighting(look), bracketMatching(), closeBrackets(), autocompletion({ activateOnTyping: true }), EditorState.languageData.of(() => [{ autocomplete: completeAnyWord }]),
    highlightActiveLine(), highlightSelectionMatches(), search({ top: true }), lintGutter(), language, checks(path), dress, PHRASES(),
    wrapping.of(wrap ? EditorView.lineWrapping : []), mapping.of([]),
    EditorView.contentAttributes.of({ tabindex: '0', 'aria-label': msg('editor.label', { path }), spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off', translate: 'no' }),
    keymap.of([
      { key: 'Mod-Enter', run: () => { hears.run(); return true; } }, { key: 'Mod-Shift-f', run: () => { hears.find(); return true; } },
      ...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...foldKeymap, ...completionKeymap, ...lintKeymap, indentWithTab,
    ]),
  ] });

  /** Compared a moment after the last key: a big text would be compared at each one. */
  const compare = ({ path, view }: Pane): void => {
    const was = path === null ? null : hears.before(path);
    const { doc } = view.state;
    if (path === null || !view.state.field(changed, false)) return;
    const found = was === null || doc.length > 200_000 || was.length > 200_000 ? [] : marksOf(diff(was, doc.toString()));
    view.dispatch({ effects: marked.of(RangeSet.of(found.map(({ line, kind }) => MARKS[kind].range(doc.line(Math.min(line, doc.lines)).from)), true)) });
  };
  const add = (parent: HTMLElement): Pane => {
    const view: EditorView = new EditorView({ parent, dispatchTransactions(trs, v) {
      v.update(trs);
      const { path } = pane;
      if (!path) return;
      states.set(path, v.state);
      for (const tr of trs) if (tr.docChanged && !tr.annotation(same)) {
        for (const other of panes) if (other !== pane && other.path === path) other.view.dispatch({ changes: tr.changes, annotations: same.of(true) });
        hears.typed(path, v.state.doc.toString());
      }
      if (trs.some((tr) => tr.docChanged)) { clearTimeout(soon); soon = window.setTimeout(() => compare(pane), 250); }
      if (trs.some((tr) => tr.selection || tr.docChanged)) moved();
    } });
    view.contentDOM.addEventListener('focus', () => { hears.focused(pane); moved(); });
    const moved = () => { const { head } = view.state.selection.main; const l = view.state.doc.lineAt(head); hears.moved(pane, l.number, head - l.from + 1); };
    let turn = 0;
    let soon = 0;
    const pane: Pane = {
      parent, view, path: null,
      async show(path, text) {
        const mine = ++turn;
        // Already there: an editor that is given its text again loses the place it was in.
        if (pane.path === path && view.state.doc.toString() === text) return;
        let state = states.get(path);
        if (!state || state.doc.toString() !== text) { const language = await speak(syntaxOf(path)); if (mine !== turn) return; state = fresh(path, text, language); states.set(path, state); }
        pane.path = path;
        view.setState(state);
        suit(view);
        compare(pane);
        forceLinting(view);
        moved();
      },
      go(line, column = 1) { const l = view.state.doc.line(Math.max(1, Math.min(line, view.state.doc.lines))); const at = Math.min(l.to, l.from + Math.max(0, column - 1)); view.dispatch({ selection: EditorSelection.cursor(at), effects: EditorView.scrollIntoView(at, { y: 'center' }) }); view.focus(); },
      put(text) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }); },
      focus: () => view.focus(),
      undo: () => { undo(view); view.focus(); }, redo: () => { redo(view); view.focus(); }, find: () => { openSearchPanel(view); }, comment: () => { toggleComment(view); view.focus(); },
      indent: (more) => { (more ? indentMore : indentLess)(view); view.focus(); },
      tidy() { const changes = indentRange(view.state, 0, view.state.doc.length); if (!changes.empty) view.dispatch({ changes }); view.focus(); },
      type(text) { const pair = { '(': ')', '[': ']', '{': '}' }[text]; view.dispatch(view.state.changeByRange((r) => ({ changes: pair ? [{ from: r.from, insert: text }, { from: r.to, insert: pair }] : { from: r.from, to: r.to, insert: text }, range: EditorSelection.range(r.from + text.length, pair ? r.to + text.length : r.from + text.length) }))); view.focus(); },
      empty() { turn++; clearTimeout(soon); pane.path = null; view.setState(EditorState.create({ doc: '' })); },
      close() { turn++; clearTimeout(soon); view.destroy(); panes.splice(panes.indexOf(pane), 1); },
    };
    panes.push(pane);
    return pane;
  };
  return {
    panes, add,
    forget: (path) => { states.delete(path); },
    renamed: (from, to) => { states.delete(from); states.delete(to); },
    compare: () => { for (const p of panes) compare(p); },
    mark: (problems) => { wrong = problems; for (const p of panes) if (p.path) { p.view.dispatch({ effects: again.of(null) }); forceLinting(p.view); } },
    dress: (on, small) => { wrap = on; mapOn = small; for (const p of panes) if (p.path) suit(p.view); },
    clear: () => { states.clear(); wrong = []; for (const p of panes) p.empty(); },
  };
}
