// The search of Notes+: everything in the workspace, ranked by where the words appear. Accents and case do
// not matter; every word must be found. Pure: the student's pages come in as entries like the rest.
export interface FindEntry { title: string; kind: string; href: string; more?: string }

export const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function find<T extends Omit<FindEntry, 'href'>>(entries: readonly T[], query: string, max = 12): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return entries.flatMap((entry, i) => {
    const title = fold(entry.title);
    const rest = fold(`${entry.kind} ${entry.more ?? ''}`);
    let score = 0;
    for (const w of words) {
      if (title.startsWith(w)) score += 6;
      else if (new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(title)) score += 4;
      else if (title.includes(w)) score += 2;
      else if (rest.includes(w)) score += 1;
      else return [];
    }
    return [{ entry, score, i }];
  }).sort((a, b) => b.score - a.score || a.i - b.i).slice(0, max).map((r) => r.entry);
}
