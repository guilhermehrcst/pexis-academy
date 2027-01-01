// The editorial state of what Paulex Edu writes: a fact kept beside the content, from which every page that shows it takes the same
// words. It is never a promise: `reviewed` needs the name of who reviewed it, what they teach and the day, and without them the build stops.
export interface Reviewer { name: string; /** What makes them the one to review it: what they teach, and where. */ role: string; on: string }
export interface Source { title: string; url: string }
interface Common {
  /** The last day its text changed (YYYY-MM-DD), which tests/editorial-status.test.ts compares with the history of `files`. */
  updated: string;
  files: readonly string[];
  /** Written with the help of AI. */
  assisted: boolean;
  /** What is checked by a program each time the site is built: the answers, and never how well something is taught. */
  tested: boolean;
  /** What the text cites. Nothing, when it cites nothing: then the page says so. */
  sources: readonly Source[];
}
export type Editorial = Common & ({ state: 'preparing' } | { state: 'unreviewed' } | { state: 'reviewed'; by: Reviewer });
export type State = Editorial['state'];

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (d: string): boolean => DAY.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
/** What is wrong with a record, in words. */
export function editorialProblems(name: string, e: Editorial): string[] {
  const wrong: string[] = [];
  if (!isDay(e.updated)) wrong.push(`${name}: no day of its last change`);
  if (!e.files.length) wrong.push(`${name}: says nothing of where its text is`);
  for (const s of e.sources) if (!s.title.trim() || !/^https:\/\//.test(s.url)) wrong.push(`${name}: a source without a title or an address`);
  if (e.state === 'reviewed') {
    if (!e.by?.name?.trim() || !e.by.role?.trim() || !isDay(e.by.on ?? '')) wrong.push(`${name}: reviewed by nobody in particular`);
    // What changed after it was reviewed was not reviewed.
    else if (e.by.on < e.updated) wrong.push(`${name}: changed after its review`);
  }
  return wrong;
}

const ORDER: readonly State[] = ['preparing', 'unreviewed', 'reviewed'];
/** Several contents shown as one (an exam of many subjects): as little as the least of them, and as recent as the last that changed. */
export function together(all: readonly Editorial[]): Editorial {
  const least = [...all].sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state))[0];
  if (!least) throw new Error('editorial: nothing to join');
  return {
    ...least, updated: all.map((e) => e.updated).sort().at(-1)!, files: [...new Set(all.flatMap((e) => e.files))], assisted: all.some((e) => e.assisted), tested: all.every((e) => e.tested),
    sources: [...new Map(all.flatMap((e) => e.sources).map((s) => [s.url, s])).values()],
  };
}
