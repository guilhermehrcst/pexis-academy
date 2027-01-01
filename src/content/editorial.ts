// The editorial record of each thing written here (src/lib/editorial/status.ts). When a professor reviews one, its `state` changes here, and
// every lesson, challenge, exam and result says so.
import { editorialProblems, type Editorial } from '../lib/editorial/status.ts';
import { TOPIC_IDS, type TopicId } from '../lib/study/types.ts';

const lesson = (id: TopicId): Editorial => ({ state: 'unreviewed', updated: '2026-12-29', files: [`src/content/study/${id}.ts`, 'src/content/study/hints.ts'], assisted: true, tested: true, sources: [] });
/** A lesson, its challenges and its summary are one content. */
export const LESSON_STATUS = Object.fromEntries(TOPIC_IDS.map((id) => [id, lesson(id)])) as Readonly<Record<TopicId, Editorial>>;
/** The exercises, the examples and the way through Lua, in PCode. */
export const PCODE_STATUS: Editorial = { state: 'unreviewed', updated: '2027-01-01', files: ['src/content/code/tasks.ts', 'src/content/code/trail.ts', 'src/content/code/examples.ts', 'src/locales/pt-BR/tasks.json'], assisted: true, tested: true, sources: [] };

const wrong = [...Object.entries(LESSON_STATUS), ['pcode', PCODE_STATUS] as const].flatMap(([name, e]) => editorialProblems(name, e));
if (wrong.length) throw new Error(`editorial:\n${wrong.join('\n')}`);
