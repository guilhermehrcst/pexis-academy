// O Traço: the drawing language of Notes+. Every subject is one continuous line that never leaves the paper,
// computed, not traced. All shapes have the same number of points, evenly spaced along the line, so any one
// can turn into any other. Pure: the page renders it at build time, the script moves it.

export type Point = readonly [number, number];
export const POINTS = 180;
/** Every shape lives in this square, with a margin for the pen's width. */
export const SIZE = 200;

const arc = (cx: number, cy: number, rx: number, from: number, to: number, ry = rx, n = 40): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as const;
  });
const curve = (f: (t: number) => Point, n = 160): Point[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));

const hop = (from: number, to: number, y: number): Point[] => arc((from + to) / 2, y, (to - from) / 2, 180, 360, (to - from) / 0.9);

const PARABOLA: Point[] = curve((t) => { const x = 168 - 136 * t; return [x, 168 - 138 * ((x - 100) / 68) ** 2] as const; }, 60);

const RAW = {
  // The nine lessons: each line is the idea of the lesson.
  /** Equal jumps along the number line. */
  aritmetica: [...hop(20, 60, 126), ...hop(60, 100, 126), ...hop(100, 140, 126), ...hop(140, 180, 126), [180, 136], [20, 136], [20, 126]],
  /** A whole, and the slice taken from it. */
  fracoes: [...arc(100, 100, 74, -90, 270, 74, 90), [100, 100], ...arc(100, 100, 74, 0, 0, 74, 1)],
  /** Two rectangles with the same shape: one diagonal serves both. */
  'razao-proporcao': [[24, 158], [24, 52], [176, 52], [176, 158], [24, 158], [24, 105], [100, 105], [100, 158], [24, 158], [176, 52]],
  /** Growth over growth. */
  porcentagem: [[22, 162], [22, 132], [54, 132], [54, 162], [66, 162], [66, 112], [98, 112], [98, 162], [110, 162], [110, 82], [142, 82], [142, 162], [154, 162], [154, 36], [182, 36], [182, 162], [22, 162]],
  /** A balance with both sides level. */
  equacoes: [[70, 172], [130, 172], [100, 172], [100, 52], [44, 52], [20, 112], ...arc(44, 112, 24, 180, 0, -20, 24).map(([x, y]) => [x, 224 - y] as const), [68, 112], [44, 52], [156, 52], [132, 112], ...arc(156, 112, 24, 180, 0, -20, 24).map(([x, y]) => [x, 224 - y] as const), [180, 112], [156, 52]],
  /** An axis, and the parabola that crosses it. */
  funcoes: [[18, 138], [182, 138], ...PARABOLA.filter(([x, y]) => x > 100 && y <= 138).reverse(), ...PARABOLA],
  /** A right triangle and the square on one of its sides. */
  geometria: [[82, 142], [182, 142], [82, 66], [82, 142], [14, 142], [14, 66], [82, 66], [82, 132], [92, 132], [92, 142]],
  /** One choice, then another. */
  probabilidade: [[100, 28], [56, 92], [32, 164], [56, 92], [84, 164], [56, 92], [100, 28], [144, 92], [116, 164], [144, 92], [168, 164]],
  /** Where the values gather. */
  estatistica: [...curve((t) => { const x = 16 + 168 * t; return [x, 158 - 118 * Math.exp(-(((x - 100) / 32) ** 2))] as const; }), [184, 158], [100, 158], [100, 40]],

  // The six areas of knowledge.
  matematica: curve((t) => { const a = t * 2 * Math.PI + Math.PI / 2; const d = 1 + Math.sin(a) ** 2; return [100 + (84 * Math.cos(a)) / d, 100 + (110 * Math.sin(a) * Math.cos(a)) / d] as const; }),
  linguagens: curve((t) => { const a = t * 8 * Math.PI; return [22 + 156 * t - 17 * Math.sin(a), 104 + 40 * Math.cos(a) * (0.75 + 0.45 * Math.sin(t * Math.PI))] as const; }, 240),
  natureza: [[38, 172], ...curve((t) => [38 + 128 * t - 52 * Math.sin(Math.PI * t), 172 - 140 * t - 12 * Math.sin(Math.PI * t)] as const, 40), ...curve((t) => [166 - 128 * t + 46 * Math.sin(Math.PI * t), 32 + 140 * t + 14 * Math.sin(Math.PI * t)] as const, 40), [70, 137], [66, 100], [70, 137], [102, 102], [98, 66], [102, 102], [140, 102], [102, 102], [166, 32]],
  humanas: [[24, 168], [24, 92], ...arc(100, 92, 76, 180, 360, 62), [176, 168], [148, 168], [148, 96], ...arc(100, 96, 48, 360, 180, 42), [52, 168], [24, 168], [176, 168]],
  idiomas: [...arc(76, 82, 54, 130, 460, 42, 60), [44, 142], [48, 116], ...arc(76, 82, 54, 125, 0, 42, 30), ...arc(130, 112, 48, 270, 420, 36, 40), [160, 170], [130, 148], ...arc(130, 112, 48, 90, 270, 36, 40)],
  tecnologia: [[62, 52], [20, 100], [62, 148], [82, 166], [118, 34], [138, 52], [180, 100], [138, 148]],

  // The places of the workspace.
  /** An open notebook. */
  caderno: [[100, 58], ...curve((t) => [100 - 80 * t, 58 - 16 * Math.sin(Math.PI * t)] as const, 24), [20, 150], ...curve((t) => [20 + 80 * t, 150 - 16 * Math.sin(Math.PI * t)] as const, 24), ...curve((t) => [100 + 80 * t, 150 - 16 * Math.sin(Math.PI * t)] as const, 24), [180, 58], ...curve((t) => [180 - 80 * t, 58 - 16 * Math.sin(Math.PI * t)] as const, 24), [100, 150]],
  /** Thinking: a spiral that finds its centre. */
  desafio: curve((t) => { const a = t * 6.5 * Math.PI - Math.PI / 2; const r = 80 * (1 - t) ** 0.8 + 2; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)] as const; }, 240),
  /** Books on a shelf. */
  biblioteca: [[18, 164], [182, 164], [170, 164], [142, 60], [118, 66], [144, 164], [112, 164], [112, 40], [84, 40], [84, 164], [76, 164], [76, 58], [54, 58], [54, 164], [46, 164], [46, 74], [28, 74], [28, 164]],
} as const satisfies Record<string, readonly Point[]>;

export type TracoId = keyof typeof RAW;
export const TRACO_IDS = Object.keys(RAW) as TracoId[];

/** Points evenly spaced along the line, with the slight sway of a hand. */
function resample(points: readonly Point[], count: number, seed: number): Point[] {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1]! + Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]));
  const total = lengths.at(-1)!;
  let at = 1;
  return Array.from({ length: count }, (_, i) => {
    const want = (total * i) / (count - 1);
    while (at < points.length - 1 && lengths[at]! < want) at++;
    const span = lengths[at]! - lengths[at - 1]!;
    const t = span ? (want - lengths[at - 1]!) / span : 0;
    const [ax, ay] = points[at - 1]!;
    const [bx, by] = points[at]!;
    // The sway depends on the place, not on the step: a stretch walked twice stays one line.
    const x = ax + (bx - ax) * t;
    const y = ay + (by - ay) * t;
    return [x + 1.5 * Math.sin(y / 17 + seed), y + 1.5 * Math.sin(x / 21 + seed * 2)] as const;
  });
}

const cache = new Map<TracoId, Point[]>();
export function traco(id: TracoId): readonly Point[] {
  let points = cache.get(id);
  if (!points) { points = resample(RAW[id], POINTS, TRACO_IDS.indexOf(id)); cache.set(id, points); }
  return points;
}

/** The soft ground behind a line: a closed organic form, one per subject, always the same for the same subject. */
export function ground(id: TracoId, count = 60): Point[] {
  const s = TRACO_IDS.indexOf(id) * 1.7 + 0.6;
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * 2 * Math.PI;
    const r = 72 * (1 + 0.13 * Math.sin(2 * a + s) + 0.09 * Math.sin(3 * a + s * 2.3) + 0.04 * Math.cos(5 * a - s));
    return [100 + r * Math.cos(a), 100 + r * Math.sin(a)] as const;
  });
}

const r = (n: number): number => Math.round(n * 10) / 10;
export function pathOf(points: ArrayLike<Point>, closed = false): string {
  let d = '';
  for (let i = 0; i < points.length; i++) d += `${i ? 'L' : 'M'}${r(points[i]![0])} ${r(points[i]![1])}`;
  return closed ? `${d}Z` : d;
}
