// Algorithms, a step at a time. Each is run here in full and tells what it did: what is drawn (src/scripts/code/visual.ts) is the record
// of a real run over the values shown, not an animation of one. It follows only these algorithms: it is no debugger.
export type Role = 'rest' | 'look' | 'least' | 'found' | 'done' | 'out';
export interface Cell { id: number; text: string; role: Role }
export interface Dot { id: number; text: string; x: number; y: number; role: Role }
export interface Line { from: number; to: number; role: Role }
/** `say`: the key of a text (src/locales, tasks.json: `step.<key>`) and its values. */
export interface Step { cells?: Cell[]; /** Positions between which a search still looks. */ range?: [number, number]; dots?: Dot[]; lines?: Line[]; say: string; values: Record<string, string | number> }
export const ALGORITHMS = ['linear', 'binary', 'bubble', 'selection', 'stack', 'queue', 'list', 'tree', 'graph', 'recursion'] as const;
export type AlgorithmId = (typeof ALGORITHMS)[number];

const VALUES = [7, 3, 9, 1, 5, 8, 2];
const cells = (values: readonly { id: number; v: number }[], role: (i: number) => Role = () => 'rest'): Cell[] => values.map(({ id, v }, i) => ({ id, text: String(v), role: role(i) }));
const named = (values: readonly number[]) => values.map((v, id) => ({ id, v }));

export function linear(values: readonly number[] = VALUES, target = 5): Step[] {
  const all = named(values);
  const steps: Step[] = [{ cells: cells(all), say: 'start.search', values: { target } }];
  for (const [i, { v }] of all.entries()) {
    if (v === target) { steps.push({ cells: cells(all, (k) => (k === i ? 'found' : k < i ? 'out' : 'rest')), say: 'found', values: { target, at: i + 1 } }); return steps; }
    steps.push({ cells: cells(all, (k) => (k === i ? 'look' : k < i ? 'out' : 'rest')), say: 'linear.not', values: { value: v, target } });
  }
  steps.push({ cells: cells(all, () => 'out'), say: 'missing', values: { target } });
  return steps;
}
export function binary(values: readonly number[] = [1, 2, 3, 5, 7, 8, 9], target = 7): Step[] {
  const all = named([...values].sort((a, b) => a - b));
  let [from, to] = [0, all.length - 1];
  const role = (mid: number, r: Role) => (k: number): Role => (k === mid ? r : k < from || k > to ? 'out' : 'rest');
  const steps: Step[] = [{ cells: cells(all), range: [from, to], say: 'start.sorted', values: { target } }];
  while (from <= to) {
    const mid = (from + to) >> 1;
    const { v } = all[mid]!;
    if (v === target) { steps.push({ cells: cells(all, role(mid, 'found')), range: [mid, mid], say: 'found', values: { target, at: mid + 1 } }); return steps; }
    steps.push({ cells: cells(all, role(mid, 'look')), range: [from, to], say: v < target ? 'binary.right' : 'binary.left', values: { value: v, target } });
    if (v < target) from = mid + 1; else to = mid - 1;
  }
  steps.push({ cells: cells(all, () => 'out'), say: 'missing', values: { target } });
  return steps;
}
export function bubble(values: readonly number[] = VALUES): Step[] {
  const a = named(values);
  let end = a.length;
  const role = (i: number, r: Role) => (k: number): Role => (k >= end ? 'done' : k === i || k === i + 1 ? r : 'rest');
  const steps: Step[] = [{ cells: cells(a), say: 'start.sort', values: {} }];
  for (let moved = true; moved && end > 1; end--) {
    moved = false;
    for (let i = 0; i + 1 < end; i++) {
      const [x, y] = [a[i]!, a[i + 1]!];
      if (x.v > y.v) { a[i] = y; a[i + 1] = x; moved = true; steps.push({ cells: cells(a, role(i, 'look')), say: 'bubble.swap', values: { a: x.v, b: y.v } }); } else steps.push({ cells: cells(a, role(i, 'look')), say: 'bubble.keep', values: { a: x.v, b: y.v } });
    }
  }
  steps.push({ cells: cells(a, () => 'done'), say: 'sorted', values: {} });
  return steps;
}
export function selection(values: readonly number[] = VALUES): Step[] {
  const a = named(values);
  const steps: Step[] = [{ cells: cells(a), say: 'start.sort', values: {} }];
  for (let i = 0; i + 1 < a.length; i++) {
    let least = i;
    for (let k = i + 1; k < a.length; k++) {
      const less = a[k]!.v < a[least]!.v;
      steps.push({ cells: cells(a, (n) => (n < i ? 'done' : n === k ? 'look' : n === least ? 'least' : 'rest')), say: less ? 'selection.less' : 'selection.not', values: { a: a[k]!.v, b: a[least]!.v } });
      if (less) least = k;
    }
    const { v } = a[least]!;
    [a[i], a[least]] = [a[least]!, a[i]!];
    steps.push({ cells: cells(a, (n) => (n <= i ? 'done' : 'rest')), say: 'selection.put', values: { value: v, at: i + 1 } });
  }
  steps.push({ cells: cells(a, () => 'done'), say: 'sorted', values: {} });
  return steps;
}
/** Stacks and queues differ in one thing: which end leaves. */
function line(first: boolean): Step[] {
  const now: { id: number; v: number }[] = [];
  const steps: Step[] = [{ cells: [], say: first ? 'queue.start' : 'stack.start', values: {} }];
  let id = 0;
  for (const op of [4, 8, 6, null, 2, null, null] as const) {
    if (op !== null) { now.push({ id: id++, v: op }); steps.push({ cells: cells(now, (k) => (k === now.length - 1 ? 'look' : 'rest')), say: first ? 'queue.in' : 'stack.push', values: { value: op } }); continue; }
    const at = first ? 0 : now.length - 1;
    const { v } = now[at]!;
    steps.push({ cells: cells(now, (k) => (k === at ? 'out' : 'rest')), say: first ? 'queue.out' : 'stack.pop', values: { value: v } });
    now.splice(at, 1);
  }
  steps.push({ cells: cells(now), say: first ? 'queue.end' : 'stack.end', values: { value: now[first ? 0 : now.length - 1]!.v } });
  return steps;
}
export const stack = (): Step[] => line(false);
export const queue = (): Step[] => line(true);

export function list(): Step[] {
  const nodes = [{ id: 0, v: 2 }, { id: 1, v: 5 }, { id: 2, v: 9 }];
  const draw = (role: (id: number) => Role, say: string, values: Step['values']): Step => ({ dots: nodes.map(({ id, v }, i) => ({ id, text: String(v), x: i, y: 0, role: role(id) })), lines: nodes.slice(1).map((n, i) => ({ from: nodes[i]!.id, to: n.id, role: 'rest' as const })), say, values });
  const steps = [draw(() => 'rest', 'list.start', {})];
  const value = 7;
  let at = 0;
  while (at < nodes.length && nodes[at]!.v < value) { const { id, v } = nodes[at]!; steps.push(draw((k) => (k === id ? 'look' : 'rest'), 'list.walk', { value: v, new: value })); at++; }
  nodes.splice(at, 0, { id: 3, v: value });
  steps.push(draw((k) => (k === 3 ? 'found' : 'rest'), 'list.insert', { value, before: nodes[at - 1]!.v, after: nodes[at + 1]!.v }));
  steps.push(draw((k) => (k === 1 ? 'out' : 'rest'), 'list.remove', { value: 5 }));
  nodes.splice(1, 1);
  steps.push(draw(() => 'rest', 'list.end', {}));
  return steps;
}
export function tree(values: readonly number[] = [6, 3, 8, 1, 4, 9]): Step[] {
  interface Node { id: number; v: number; x: number; y: number; left?: Node; right?: Node; up?: Node }
  const all: Node[] = [];
  const draw = (role: (n: Node) => Role, say: string, v: Step['values']): Step => ({ dots: all.map((n) => ({ id: n.id, text: String(n.v), x: n.x, y: n.y, role: role(n) })), lines: all.filter((n) => n.up).map((n) => ({ from: n.up!.id, to: n.id, role: 'rest' as const })), say, values: v });
  const steps: Step[] = [];
  for (const [id, v] of values.entries()) {
    let up = all[0];
    if (!up) { all.push({ id, v, x: 0, y: 0 }); steps.push(draw(() => 'found', 'tree.root', { value: v })); continue; }
    for (;;) {
      const side: 'left' | 'right' = v < up.v ? 'left' : 'right';
      const here: Node = up;
      steps.push(draw((n) => (n === here ? 'look' : 'rest'), side === 'left' ? 'tree.left' : 'tree.right', { value: v, node: here.v }));
      if (here[side]) { up = here[side]!; continue; }
      const made: Node = { id, v, x: here.x + (side === 'left' ? -1 : 1) / 2 ** (here.y + 1), y: here.y + 1, up: here };
      here[side] = made;
      all.push(made);
      steps.push(draw((n) => (n === made ? 'found' : 'rest'), 'tree.put', { value: v }));
      break;
    }
  }
  const seen: Node[] = [];
  const walk = (n: Node | undefined): void => { if (!n) return; walk(n.left); seen.push(n); steps.push(draw((k) => (k === n ? 'look' : seen.includes(k) ? 'done' : 'rest'), 'tree.walk', { value: n.v, so: seen.map((s) => s.v).join(', ') })); walk(n.right); };
  walk(all[0]);
  steps.push(draw(() => 'done', 'tree.end', {}));
  return steps;
}
export function graph(): Step[] {
  const at: [string, number, number][] = [['A', 0, 1], ['B', 1, 0], ['C', 1, 2], ['D', 2, 0], ['E', 2, 2], ['F', 3, 1]];
  const ways: [number, number][] = [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5]];
  const seen = [0];
  const done: number[] = [];
  const used: [number, number][] = [];
  const draw = (now: number | null, say: string, values: Step['values']): Step => ({ dots: at.map(([text, x, y], id) => ({ id, text, x, y, role: id === now ? 'look' : done.includes(id) ? 'done' : seen.includes(id) ? 'least' : 'rest' })), lines: ways.map(([from, to]) => ({ from, to, role: used.some(([a, b]) => a === from && b === to) ? 'done' : 'rest' })), say, values });
  const name = (id: number) => at[id]![0];
  const steps = [draw(null, 'graph.start', { node: 'A' })];
  const line = [0];
  while (line.length) {
    const now = line.shift()!;
    const next: number[] = [];
    for (const [a, b] of ways) for (const [x, y] of [[a, b], [b, a]] as const) if (x === now && !seen.includes(y)) { seen.push(y); line.push(y); next.push(y); used.push([a, b]); }
    steps.push(draw(now, next.length ? 'graph.next' : 'graph.none', { node: name(now), next: next.map(name).join(', '), line: line.map(name).join(', ') || '–' }));
    done.push(now);
  }
  steps.push(draw(null, 'graph.end', { so: done.map(name).join(', ') }));
  return steps;
}
/** Every call of fibonacci(n), and what each gives back to the one that made it. */
export function recursion(n = 4): Step[] {
  interface Call { id: number; n: number; x: number; y: number; up: Call | null; gave: number | null }
  const all: Call[] = [];
  let column = 0;
  const lay = (k: number, y: number, up: Call | null): void => { const me: Call = { id: all.length, n: k, x: 0, y, up, gave: null }; all.push(me); if (k > 1) lay(k - 1, y + 1, me); me.x = column++; if (k > 1) lay(k - 2, y + 1, me); };
  lay(n, 0, null);
  const made: Call[] = [];
  const steps: Step[] = [];
  const draw = (now: Call | null, say: string, values: Step['values']): void => { steps.push({ dots: made.map((c) => ({ id: c.id, text: c.gave === null ? `f(${c.n})` : String(c.gave), x: c.x, y: c.y, role: c === now ? 'look' : c.gave === null ? 'least' : 'done' })), lines: made.filter((c) => c.up).map((c) => ({ from: c.up!.id, to: c.id, role: c.gave === null ? 'rest' as const : 'done' as const })), say, values }); };
  const run = (me: Call): number => {
    made.push(me);
    if (me.n < 2) { me.gave = me.n; draw(me, 'recursion.base', { n: me.n }); return me.n; }
    draw(me, 'recursion.call', { n: me.n, a: me.n - 1, b: me.n - 2 });
    const [a, b] = all.filter((c) => c.up === me).map(run) as [number, number];
    me.gave = a + b;
    draw(me, 'recursion.back', { n: me.n, a, b, value: me.gave });
    return me.gave;
  };
  const value = run(all[0]!);
  draw(null, 'recursion.end', { n, value, count: all.length });
  return steps;
}
export const RUN: Readonly<Record<AlgorithmId, () => Step[]>> = { linear, binary, bubble, selection, stack, queue, list, tree, graph, recursion };
