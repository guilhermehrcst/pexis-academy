// The projects of this browser, opened once for the start screen and the workspace.
import { memory, shelf as make, stored, type Shelf } from '../../lib/code/shelf.ts';
export const shelf: Shelf = make((await stored(globalThis.indexedDB)) ?? memory());
