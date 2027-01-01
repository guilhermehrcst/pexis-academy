// What may come out of a frame. Whoever wrote the program may also write these messages, so each is read field by field: what is not
// exactly one of them is dropped, and none can ask the page to do anything but show it.
export interface Fault { name: string; message: string; path: string | null; line: number | null; column: number | null }
export interface Chart { kind: 'line' | 'bars' | 'points'; x: (number | string)[]; /** Each as long as `x`. Only one may go without a name. */ series: { name: string; y: number[] }[]; title: string; /** What each axis measures, with its unit: across, and up. */ axes: [string, string] }
export type Cell = string | number | null;
export interface Problem extends Omit<Fault, 'name'> { code: string; error: boolean }
export type Said =
  | { is: 'ready'; version: string }
  | { is: 'out'; id: number; parts: ['out' | 'err', string][] }
  | { is: 'echo'; id: number; text: string }
  | { is: 'table'; id: number; columns: string[]; rows: Cell[][]; more: number }
  | { is: 'changed'; id: number; rows: number }
  | { is: 'chart'; id: number; chart: Chart }
  | { is: 'db'; id: number; bytes: ArrayBuffer }
  | { is: 'limit'; id: number }
  | { is: 'here'; id: number }
  | { is: 'end'; id: number; ok: boolean; error: Fault | null }
  | { is: 'fault'; error: Fault }
  | { is: 'shown' }
  | { is: 'go'; path: string }
  | { is: 'tested'; at: number; got: string; failed: boolean }
  | { is: 'compiled'; id: number; files: { path: string; text: string; mappings: string }[]; problems: Problem[] }
  | { is: 'broken'; text: string };

export const MOST = { text: 420_000, /** What a run may put on the page beside its text, in the measure of `weight`. */ drawn: 150_000, size: 1e300, rows: 500, columns: 200, cell: 2100, points: 5000, series: 6, db: 16 * 1024 * 1024, files: 200 } as const;
/** How much of the page a message takes, beside text: each block costs by itself, so a loop of small ones ends too. */
export function weight(m: Said): number {
  if (m.is === 'table') return 500 + m.rows.length * m.columns.length;
  if (m.is === 'chart') return 500 + m.chart.x.length * m.chart.series.length;
  if (m.is === 'fault') return 2000;
  return m.is === 'echo' ? 1 + m.text.length / 10 : m.is === 'changed' ? 5 : 0;
}
const isText = (v: unknown, most: number): v is string => typeof v === 'string' && v.length <= most;
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const count = (v: unknown): number | null => (isCount(v) ? v : null);
const list = (v: unknown, most: number): v is unknown[] => Array.isArray(v) && v.length <= most;

function fault(v: unknown): Fault | null | undefined {
  if (v === null) return null;
  if (typeof v !== 'object' || v === undefined) return undefined;
  const { name, message, path, line, column } = v as Record<string, unknown>;
  if (!isText(name, 200) || !isText(message, 2000) || (path !== null && !isText(path, 500))) return undefined;
  return { name, message, path, line: count(line), column: count(column) };
}
export function read(data: unknown): Said | null {
  if (typeof data !== 'object' || data === null) return null;
  const m = data as Record<string, unknown>;
  const { is, id } = m;
  if (is === 'ready') return isText(m['version'], 40) ? { is, version: m['version'] } : null;
  if (is === 'broken') return isText(m['text'], 500) ? { is, text: m['text'] } : null;
  if (is === 'shown') return { is };
  if (is === 'go') return isText(m['path'], 240) ? { is, path: m['path'] } : null;
  if (is === 'fault') { const error = fault(m['error']); return error ? { is, error } : null; }
  if (is === 'tested') return isCount(m['at']) && m['at'] < 100 && isText(m['got'], 2000) && typeof m['failed'] === 'boolean' ? { is, at: m['at'], got: m['got'], failed: m['failed'] } : null;
  if (!isCount(id)) return null;
  switch (is) {
    case 'out': {
      if (!list(m['parts'], 10_000) || !m['parts'].every((p) => Array.isArray(p) && p.length === 2 && (p[0] === 'out' || p[0] === 'err') && isText(p[1], MOST.text))) return null;
      return { is, id, parts: m['parts'].map((p) => [(p as ['out', string])[0], (p as ['out', string])[1]]) };
    }
    case 'echo': return isText(m['text'], 100_000) ? { is, id, text: m['text'] } : null;
    case 'limit': case 'here': return { is, id };
    case 'changed': return isCount(m['rows']) ? { is, id, rows: m['rows'] } : null;
    case 'db': return m['bytes'] instanceof ArrayBuffer && m['bytes'].byteLength <= MOST.db ? { is, id, bytes: m['bytes'] } : null;
    case 'end': { const error = fault(m['error']); return error === undefined || typeof m['ok'] !== 'boolean' ? null : { is, id, ok: m['ok'], error }; }
    case 'table': {
      const { columns, rows, more } = m;
      if (!list(columns, MOST.columns) || !columns.every((c) => isText(c, 1000)) || !list(rows, MOST.rows) || !isCount(more)) return null;
      if (!rows.every((r) => list(r, MOST.columns) && r.length === columns.length && r.every((c) => c === null || typeof c === 'number' || isText(c, MOST.cell)))) return null;
      return { is, id, columns: [...columns] as string[], rows: rows.map((r) => [...(r as Cell[])]), more };
    }
    case 'chart': {
      const c = m['chart'] as Record<string, unknown> | null;
      if (typeof c !== 'object' || c === null || (c['kind'] !== 'line' && c['kind'] !== 'bars' && c['kind'] !== 'points') || !isText(c['title'], 300)) return null;
      const { x, axes, series } = c;
      if (!list(x, MOST.points) || !x.every((v) => (typeof v === 'number' && Math.abs(v) <= MOST.size) || isText(v, 200))) return null;
      if (!list(axes, 2) || axes.length !== 2 || !axes.every((a) => isText(a, 80)) || !list(series, MOST.series) || !series.length || series.length * x.length > MOST.points) return null;
      const lines: Chart['series'] = [];
      for (const s of series) {
        const { name, y } = (s ?? {}) as Record<string, unknown>;
        if (!isText(name, 80) || !list(y, MOST.points) || y.length !== x.length || !y.every((v) => typeof v === 'number' && Math.abs(v) <= MOST.size)) return null;
        lines.push({ name, y: [...y] as number[] });
      }
      return { is, id, chart: { kind: c['kind'], x: [...x] as (number | string)[], series: lines, title: c['title'], axes: [...axes] as [string, string] } };
    }
    case 'compiled': {
      const { files, problems } = m;
      if (!list(files, MOST.files) || !list(problems, 100)) return null;
      if (!files.every((f) => { const x = f as Record<string, unknown> | null; return x && isText(x['path'], 500) && isText(x['text'], 4_000_000) && isText(x['mappings'], 4_000_000); })) return null;
      const said = problems.map((p) => { const f = fault({ name: '', ...(p as object) }); const { code, error } = p as Record<string, unknown>; return f && typeof code === 'number' && typeof error === 'boolean' ? { message: f.message, path: f.path, line: f.line, column: f.column, code: `TS${code}`, error } : null; });
      return said.includes(null) ? null : { is, id, files: files.map((f) => { const { path, text, mappings } = f as { path: string; text: string; mappings: string }; return { path, text, mappings }; }), problems: said as Problem[] };
    }
    default: return null;
  }
}
