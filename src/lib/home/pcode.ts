// What the picture of PCode on the Home shows: an example of PCode itself (src/content/code/examples.ts) and what its console answers.
// tests/e2e/notes.mjs runs that example there and holds the two to be the same.
import { EXAMPLES } from '../../content/code/examples.ts';
export const SHOWN = 'lua.conditions';
export const EXAMPLE = EXAMPLES.find((e) => e.id === SHOWN)!;
export const [FILE, TEXT] = EXAMPLE.files[0]!;
export const ANSWER: readonly (readonly [string, string])[] = [['9.5', 'excelente'], ['7', 'bom'], ['5.5', 'em progresso'], ['3', 'vale rever']];
