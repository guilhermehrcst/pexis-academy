// From a line of the JavaScript TypeScript wrote to the line the student wrote.
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function originalLine(mappings: string, line: number, column = 1): number | null {
  let source = 0;
  let best: number | null = null;
  for (const [i, row] of mappings.split(';').entries()) {
    let made = 0;
    if (i >= line) break;
    for (const piece of row.split(',')) {
      const v: number[] = [];
      let shift = 0;
      let value = 0;
      for (const c of piece) { const d = DIGITS.indexOf(c); value += (d & 31) << shift; if (d & 32) shift += 5; else { v.push(value & 1 ? -(value >> 1) : value >> 1); value = 0; shift = 0; } }
      if (!v.length) continue;
      made += v[0]!;
      if (v.length > 2) source += v[2]!;
      if (i === line - 1 && (best === null || made <= column - 1)) best = source + 1;
    }
  }
  return best;
}
