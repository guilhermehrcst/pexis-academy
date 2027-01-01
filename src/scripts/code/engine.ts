// Runs programs. One contract for every language: a box (a frame of an opaque origin with one worker inside) is opened, loads its
// runtime, is told to run, and says what happened. This side keeps the clock and the count of what was written: a box that goes over,
// or is told to stop, is thrown away whole, which is the only sure way to end a loop.
import { SANDBOX, workerPage } from '../../lib/code/frame.ts';
import { languageOf, type LanguageId, type RuntimeId } from '../../lib/code/languages.ts';
import { flawsOf, link, LinkError } from '../../lib/code/link.ts';
import type { CodeFile } from '../../lib/code/project.ts';
import { MOST, read, weight, type Fault, type Problem, type Said } from '../../lib/code/protocol.ts';
import { originalLine } from '../../lib/code/sourcemap.ts';
import { filesOf, sizeOf, type LoadError } from './files.ts';

export type State = 'unloaded' | 'loading' | 'ready' | 'running' | 'stopping' | 'done' | 'stopped' | 'error' | 'limit';
export type Why = 'time' | 'output' | 'compile' | 'link' | 'broken' | LoadError['why'];
export interface Job { language: LanguageId; owner: string; files: readonly CodeFile[]; main: string; input: string; seconds: number; db: ArrayBuffer | null }
export interface Outcome { state: Exclude<State, 'unloaded' | 'loading' | 'ready' | 'running' | 'stopping'>; why: Why | null; error: Fault | null; link: LinkError | null; problems: Problem[]; ms: number; /** JavaScript the browser could not read: the error has no place of its own. */ unread: boolean; /** What a runtime that broke said, in its own words. */ detail: string; db: ArrayBuffer | null }
const LOADING_MS = 90_000;
const OUTPUT = 400_000;
const REST = 3000;

class Box {
  readonly runtime: RuntimeId;
  readonly version: string;
  #frame: HTMLIFrameElement; #port: MessagePort; #hear: (m: Said) => void = () => {}; #asked = 0; #watch = 0; dead = false;
  private constructor(runtime: RuntimeId, version: string, frame: HTMLIFrameElement, port: MessagePort) { this.runtime = runtime; this.version = version; this.#frame = frame; this.#port = port; }
  hear(run: (m: Said) => void): void { this.#hear = run; }
  tell(message: object, move: Transferable[] = []): void { this.#port.postMessage(message, move); }
  /** Between one run and the next, a box that is kept says now and then that it is there: a program may have left something behind that does not
   *  end, and no clock is running any more. One that does not answer is thrown away. */
  rest(): void {
    clearInterval(this.#watch);
    this.#hear = () => {};
    this.#asked = 0;
    this.#watch = window.setInterval(() => { if (this.#asked) this.kill(); else this.tell({ do: 'here', id: this.#asked = 1 }); }, REST);
  }
  wake(): void { clearInterval(this.#watch); }
  kill(): void { if (this.dead) return; clearInterval(this.#watch); this.dead = true; this.#port.close(); this.#frame.remove(); }

  static async open(runtime: RuntimeId, loaded: (bytes: number) => void, signal: AbortSignal): Promise<Box> {
    const { [Object.keys(BOX_FILE).includes(runtime) ? BOX_FILE[runtime]! : '']: code, ...files } = await filesOf(runtime, loaded);
    if (!code || signal.aborted) throw new Error('stopped');
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', SANDBOX);
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.className = 'cl-box';
    frame.srcdoc = workerPage();
    const { port1, port2 } = new MessageChannel();
    const alarm = new MessageChannel();
    let box: Box | null = null;
    try {
      await new Promise<void>((done, fail) => { frame.addEventListener('load', () => done(), { once: true }); signal.addEventListener('abort', () => fail(new Error('stopped')), { once: true }); document.body.append(frame); });
      const version = await new Promise<string>((done, fail) => {
        const timer = setTimeout(() => fail(new Error('broken')), LOADING_MS);
        signal.addEventListener('abort', () => { clearTimeout(timer); fail(new Error('stopped')); }, { once: true });
        const said = (e: MessageEvent) => {
          const m = read(e.data);
          if (!m) return;
          if (box) { if (m.is === 'here') box.#asked = 0; else if (!box.dead) box.#hear(m); return; }
          if (m.is === 'ready') { clearTimeout(timer); done(m.version); } else if (m.is === 'broken') { clearTimeout(timer); fail(new Error(m.text)); }
        };
        port1.onmessage = said;
        alarm.port1.onmessage = said;
        frame.contentWindow!.postMessage({ code: new TextDecoder().decode(code), port: port2, alarm: alarm.port2 }, '*', [port2, alarm.port2]);
        port1.postMessage({ do: 'load', files }, Object.values(files));
      });
      box = new Box(runtime, version, frame, port1);
      return box;
    } catch (e) { port1.close(); frame.remove(); throw e; }
  }
}
const BOX_FILE: Partial<Record<RuntimeId, string>> = { python: 'python.js', lua: 'lua.js', javascript: 'javascript.js', typescript: 'compiler.js', sql: 'sqlite.js' };
/** These start slowly and serve many runs; the others are new for each. */
const LASTS: readonly RuntimeId[] = ['python', 'typescript'];

export interface Hears { state?(state: State): void; loading?(share: number): void; said?(m: Said): void; /** What the compiler found, before the program runs. */ checked?(problems: readonly Problem[]): void }
export const versions = new Map<RuntimeId, string>();

export class Engine {
  state: State = 'unloaded';
  #hears: Hears; #kept = new Map<RuntimeId, Box>(); #owner = ''; #now: { stop(state: 'stopped' | 'limit', why: Why | null): void } | null = null; #count = 0;
  constructor(hears: Hears) { this.#hears = hears; }
  #to(state: State): void { this.state = state; this.#hears.state?.(state); }
  get busy(): boolean { return this.#now !== null; }

  async #box(runtime: RuntimeId, signal: AbortSignal, share: (bytes: number) => void): Promise<Box> {
    const kept = this.#kept.get(runtime);
    if (kept && !kept.dead) return kept;
    const box = await Box.open(runtime, share, signal);
    if (box.version) versions.set(runtime, box.version);
    if (LASTS.includes(runtime)) this.#kept.set(runtime, box);
    return box;
  }
  /** Throws away what is loaded: the next run starts from nothing. */
  reset(): void { this.stop(); for (const b of this.#kept.values()) b.kill(); this.#kept.clear(); this.#to('unloaded'); }
  /** What a program left in Python's memory is not for the next project to find. */
  own(owner: string): void { if (owner === this.#owner) return; this.#owner = owner; this.stop(); this.#kept.get('python')?.kill(); this.#kept.delete('python'); this.#to('unloaded'); }
  stop(): void { if (!this.#now) return; this.#to('stopping'); this.#now.stop('stopped', null); }

  /** One at a time: another run before the end is refused by whoever asks (the button is another button meanwhile). */
  async run(job: Job): Promise<Outcome> {
    if (this.#now) throw new Error('busy');
    this.own(job.owner);
    const id = ++this.#count;
    const gone = new AbortController();
    const open: Box[] = [];
    let began = 0;
    let written = 0;
    let drawn = 0;
    let db: ArrayBuffer | null = null;
    let problems: Problem[] = [];
    let detail = '';
    let settle!: (o: Pick<Outcome, 'state' | 'why' | 'error'>) => void;
    const ended = new Promise<Pick<Outcome, 'state' | 'why' | 'error'>>((done) => { settle = done; });
    let timer = 0;
    const halt = (state: 'stopped' | 'limit' | 'error', why: Why | null) => { gone.abort(); for (const b of open) { b.kill(); this.#kept.forEach((k, r) => { if (k === b) this.#kept.delete(r); }); } settle({ state, why, error: null }); };
    this.#now = { stop: halt };
    const maps = new Map<string, string>();
    const right = (f: Fault | null): Fault | null => (f?.path && f.line && maps.has(f.path) ? { ...f, line: originalLine(maps.get(f.path)!, f.line, f.column ?? 1) ?? f.line, column: null } : f);
    const work = async (): Promise<void> => {
      const { runtimes } = languageOf(job.language);
      this.#to('loading');
      const total = runtimes.reduce((n, r) => n + sizeOf(r), 0);
      let before = 0;
      const boxes: Box[] = [];
      for (const r of runtimes) {
        const had = this.#kept.has(r);
        const box = await this.#box(r, gone.signal, (n) => this.#hears.loading?.((before + n) / total));
        if (!had || LASTS.includes(r)) open.push(box);
        before += sizeOf(r);
        boxes.push(box);
      }
      if (gone.signal.aborted) return;
      const box = boxes.at(-1)!;
      let texts = job.files.filter((f) => !f.bytes).map((f) => ({ path: f.path, text: f.text }));
      if (job.language === 'typescript') {
        const made = await compile(boxes[0]!, id, texts.filter((f) => /\.(ts|js)$/.test(f.path)), false);
        if (gone.signal.aborted) return;
        if (!made) { halt('error', 'broken'); return; }
        ({ problems } = made);
        this.#hears.checked?.(problems);
        for (const f of made.files) maps.set(f.path, f.mappings);
        const by = new Map(made.files.map((f) => [f.path, f.text]));
        texts = texts.map((f) => ({ path: f.path, text: by.get(f.path) ?? f.text }));
        if (problems.some((p) => p.error && /^TS1\d{3}$/.test(p.code))) { settle({ state: 'error', why: 'compile', error: null }); return; }
      }
      const files = job.language === 'javascript' || job.language === 'typescript' ? link(new Map(texts.map((f) => [f.path, f.text])), [job.main]) : texts;
      const over = () => halt('limit', 'time');
      box.wake();
      box.hear((m) => {
        if (m.is === 'broken') { detail = m.text; halt('error', 'broken'); return; }
        if (!('id' in m) || m.id !== id) return;
        if (m.is === 'end') { settle({ state: m.ok ? 'done' : 'error', why: null, error: right(m.error) }); return; }
        if (m.is === 'limit') { halt('limit', 'output'); return; }
        if (m.is === 'db') { db = m.bytes; return; }
        if (m.is === 'out') { written += m.parts.reduce((n, [, t]) => n + t.length, 0); if (written > MOST.text) { halt('limit', 'output'); return; } }
        if ((drawn += weight(m)) > MOST.drawn) { halt('limit', 'output'); return; }
        // The compiler took lines away: the ones a program tells are the ones that were written.
        if (m.is === 'out' && maps.size) for (const p of m.parts) if (p[0] === 'err') p[1] = p[1].replace(/^( {4})(.+?):(\d+)(?::(\d+))?$/gm, (all, pad: string, path: string, line: string, column?: string) => { const l = maps.has(path) ? originalLine(maps.get(path)!, Number(line), Number(column ?? 1)) : null; return l ? `${pad}${path}:${l}` : all; });
        this.#hears.said?.(m);
      });
      this.#to('running');
      began = performance.now();
      timer = window.setTimeout(over, job.seconds * 1000);
      box.tell({ do: 'run', id, files, main: job.main, input: job.input, limit: OUTPUT, db: job.db });
    };
    let links: LinkError | null = null;
    work().catch((e: unknown) => {
      if (gone.signal.aborted) return;
      if (e instanceof LinkError) { links = e; settle({ state: 'error', why: 'link', error: { name: 'Import', message: e.what, path: e.path, line: e.line, column: null } }); return; }
      const why = (e as LoadError).why;
      detail = e instanceof Error ? e.message : '';
      halt('error', why ?? 'broken');
    });
    const end = await ended;
    clearTimeout(timer);
    const ms = began ? performance.now() - began : 0;
    for (const b of open) if (b.runtime === 'python') b.rest(); else if (!LASTS.includes(b.runtime)) b.kill();
    this.#now = null;
    // Where JavaScript could not be read, browsers do not say the line; the grammar does.
    let { error } = end;
    const unread = error?.name === 'SyntaxError' && !error.path && (job.language === 'javascript' || job.language === 'typescript');
    if (error?.name === 'SyntaxError' && !error.path) { const f = job.files.filter((x) => /\.(js|mjs|ts)$/.test(x.path)).flatMap((x) => flawsOf(x.path, x.text, x.path.endsWith('.ts'), 1))[0]; if (f) error = { ...error, path: f.path, line: f.line, column: f.column }; }
    this.#to(end.state);
    return { ...end, error, unread, link: links, problems, ms, detail, db };
  }
  /** The TypeScript of a page: the same compiler, and what the browser offers. */
  async page(files: { path: string; text: string }[]): Promise<Extract<Said, { is: 'compiled' }> | null> {
    const box = await this.#box('typescript', new AbortController().signal, () => {});
    const dom = await filesOf('browser');
    return compile(box, ++this.#count, files, true, dom);
  }
}
function compile(box: Box, id: number, files: { path: string; text: string }[], dom: boolean, more: Record<string, ArrayBuffer> = {}): Promise<Extract<Said, { is: 'compiled' }> | null> {
  return new Promise((done) => {
    const timer = setTimeout(() => { box.kill(); done(null); }, 60_000);
    box.hear((m) => { if (m.is === 'compiled' && m.id === id) { clearTimeout(timer); done(m); } else if (m.is === 'broken') { clearTimeout(timer); box.kill(); done(null); } });
    box.tell({ do: 'compile', id, files, dom, more });
  });
}
