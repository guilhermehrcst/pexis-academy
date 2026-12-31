// The method of the Difference Engine: once the first differences are known, every next number of the table comes from additions alone. The
// tables are the ones Charles Babbage explains it with (Passages from the Life of a Philosopher, 1864, chapter V): the price of meat, marbles
// in triangles, cannon balls in pyramids; and the squares.
export const TABLES = {
  price: { start: [5, 5], of: (n: number) => 5 * n },
  squares: { start: [1, 3, 2], of: (n: number) => n * n },
  triangles: { start: [1, 2, 1], of: (n: number) => (n * (n + 1)) / 2 },
  cannonballs: { start: [1, 3, 3, 1], of: (n: number) => (n * (n + 1) * (n + 2)) / 6 },
} as const satisfies Record<string, { start: readonly number[]; of: (n: number) => number }>;
export type TableId = keyof typeof TABLES;
/** One turn of the handle: each column takes the one after it, as it was. The last never changes. */
export const turn = (columns: readonly number[]): number[] => columns.map((v, i) => v + (columns[i + 1] ?? 0));
/** The value of each column of a table, from its first lines. */
export function differences(values: readonly number[]): number[] {
  const out: number[] = [];
  for (let row = [...values]; row.length; row = row.slice(1).map((v, i) => v - row[i]!)) out.push(row[0]!);
  return out;
}
