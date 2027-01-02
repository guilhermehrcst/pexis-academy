// The icons of PCode: the owner's set (PCode Icon System 1.0), path data as delivered, on a 24 grid with a line of 1.45. Only what PCode has a use
// for is here: an icon for what does not exist would promise it. The letters of a language say what a file is, not that it runs.
import { extensionOf } from './languages.ts';
import type { IconId } from '../notes/icons.ts';

const SET = {
  add: 'M12 4V20M4 12H20',
  algorithms: 'M9 2H15V6H9ZM12 6V9M12 9L16 12L12 15L8 12ZM8 12H3V18H7M16 12H21V18H17M3 18V22H7V18ZM17 18V22H21V18Z',
  close: 'M5 5L19 19M19 5L5 19',
  code: 'M8 5.5L2.5 12L8 18.5M16 5.5L21.5 12L16 18.5M14 3.5L10 20.5',
  collapse: 'M3 9H9V3M15 3V9H21M21 15H15V21M9 21V15H3',
  documentation: 'M4 4Q9 3 12 6Q15 3 20 4V19Q15 18 12 21Q9 18 4 19Z M12 6V21M7 9L9.5 10M14.5 10L17 9',
  exercises: 'M8 5H4V21H20V5H16M8 3H16V7H8ZM8 11H9M12 11H16M8 15H9M12 15H16M8 18H9',
  expand: 'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
  files: 'M3 5.5H10L12.5 8H21V19.5H3Z M3 10.5H21',
  format: 'M4 5H20M4 9H14M8 13H20M8 17H16M4 21H20M4 12V17',
  goal: 'M21 12A9 9 0 1 1 12 3M17 12A5 5 0 1 1 12 7M12 12L21 3M16 3H21V8',
  hint: 'M9 17V15Q5 13 5 9A7 7 0 0 1 19 9Q19 13 15 15V17ZM9 20H15M11 22H13M12 5V8M9 9L12 12L15 9',
  history: 'M4 10A8 8 0 1 1 5.5 17.5M4 4V10H10M12 7V12L16 14',
  lab: 'M9 3H15M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M7 15H17',
  more: 'M5 11A1 1 0 1 0 5 13A1 1 0 1 0 5 11M12 11A1 1 0 1 0 12 13A1 1 0 1 0 12 11M19 11A1 1 0 1 0 19 13A1 1 0 1 0 19 11',
  'new-file': 'M15 3H5V21H19V7L15 3V7H19M8 13H16M12 9V17',
  'new-folder': 'M3 6H9L12 9H21V20H3ZM8 14H16M12 10.5V17.5',
  packages: 'M3 7L12 3L21 7V17L12 21L3 17ZM3 7L12 11L21 7M12 11V21M7.5 5L16.5 9V13',
  panels: 'M3 4H21V20H3ZM9 4V20M5.5 8H6.5M5.5 12H6.5M12 8H18M12 12H16',
  preview: 'M3 5H21V19H3Z M3 9H21M6 7H7M10 7H11',
  problems: 'M12 3L22 20H2ZM12 9V14M12 17V17.2',
  projects: 'M12 3L21 8L12 13L3 8Z M3 12L12 17L21 12M3 16L12 21L21 16',
  redo: 'M16 4L21 9L16 14M21 9H9Q3 9 3 15Q3 20 9 20',
  rename: 'M3 6H16V10M3 6V18H16V14M8 9H19M14 9V19M11 19H17',
  restart: 'M19.5 9A8 8 0 1 0 19 16.5M19.5 3.5V9H14',
  run: 'M7 3.5L20 12L7 20.5Z',
  save: 'M4 3H17L21 7V21H3V3ZM8 3V9H16V3M7 21V13H17V21',
  search: 'M15.5 10A5.5 5.5 0 1 1 4.5 10A5.5 5.5 0 1 1 15.5 10M14 14L20.5 20.5',
  settings: 'M3 6H21M3 12H21M3 18H21M8 3V9M16 9V15M10 15V21',
  'split-editor': 'M3 4H21V20H3Z M12 4V20M6 8H9M15 8H18M6 12H9M15 12H18',
  stop: 'M6 6H18V18H6Z',
  terminal: 'M3 4.5H21V19.5H3Z M6 9L10 12L6 15M13 15H18',
  undo: 'M8 4L3 9L8 14M3 9H15Q21 9 21 15Q21 20 15 20',
  // The letters, with their places worked out.
  'lang-c': 'M16.73 6.6Q7.28 2.55 7.28 12T16.73 17.4',
  'lang-cpp': 'M7.82 8.96Q2.5 6.68 2.5 12T7.82 15.04M12 9.72V14.28M9.34 12H14.66M18.84 9.72V14.28M16.18 12H21.5',
  'lang-css': 'M9.98 5.25L8.36 18.75M15.38 5.25L13.76 18.75M7.28 9.3H16.73M7.28 14.7H16.73',
  'lang-go': 'M10.82 7.25Q2.5 3.69 2.5 12T10.82 16.75V12H7.25M17.35 6.06Q13.19 6.06 13.19 12T17.35 17.94T21.51 12T17.35 6.06',
  'lang-html': 'M10.82 6.06L2.5 12L10.82 17.94M13.19 6.06L21.51 12L13.19 17.94',
  'lang-javascript': 'M10.82 6.06V14.38Q10.82 17.94 6.66 17.94Q2.5 17.94 2.5 14.38M21.51 6.06H15.57Q13.19 6.06 13.19 9.03T15.57 12H19.13Q21.51 12 21.51 14.97T19.13 17.94H13.19',
  'lang-julia': 'M10.82 6.06V14.38Q10.82 17.94 6.66 17.94Q2.5 17.94 2.5 14.38M13.19 6.06V17.94H21.51',
  'lang-lua': 'M2.5 8.2V15.8H7.82M9.34 8.2V13.52Q9.34 15.8 12 15.8T14.66 13.52V8.2M16.18 15.8L18.84 8.2L21.5 15.8M17.32 12.76H20.36',
  'lang-python': 'M2.5 17.94V6.06H8.44Q10.82 6.06 10.82 9.63Q10.82 12 8.44 12H2.5M13.19 6.06L17.35 12L21.51 6.06M17.35 12V17.94',
  'lang-rust': 'M2.5 17.94V6.06H8.44Q10.82 6.06 10.82 9.03T8.44 12H2.5M6.06 12L10.82 17.94M21.51 6.06H15.57Q13.19 6.06 13.19 9.03T15.57 12H19.13Q21.51 12 21.51 14.97T19.13 17.94H13.19',
  'lang-sql': 'M7.82 8.2H4.02Q2.5 8.2 2.5 10.1T4.02 12H6.3Q7.82 12 7.82 13.9T6.3 15.8H2.5M12 8.2Q9.34 8.2 9.34 12T12 15.8T14.66 12T12 8.2M12.38 13.52L15.42 16.56M16.18 8.2V15.8H21.5',
  'lang-typescript': 'M2.5 6.06H10.82M6.66 6.06V17.94M21.51 6.06H15.57Q13.19 6.06 13.19 9.03T15.57 12H19.13Q21.51 12 21.51 14.97T19.13 17.94H13.19',
} as const;
/** What the set does not have and PCode needs, drawn on the same grid with the same line. */
const OURS = {
  aside: 'M3 4H21V20H3ZM15 4V20M17.5 8H18.5M17.5 12H18.5',
  back: 'M10 5L3 12L10 19M3 12H21',
  check: 'M4 12.5L9.5 18L20 6.5',
  comment: 'M10 4L5 20M19 4L14 20',
  copy: 'M8 8H20V21H8ZM16 8V3H4V16H8',
  down: 'M5 9L12 16L19 9',
  export: 'M12 15V3M7 8L12 3L17 8M4 15V21H20V15',
  file: 'M15 3H5V21H19V7L15 3V7H19',
  focus: 'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M8.5 8.5H15.5V15.5H8.5Z',
  image: 'M3 4H21V20H3ZM3 17L9 11L14 16L17 13L21 17M15 8.5A1 1 0 1 0 17 8.5A1 1 0 1 0 15 8.5',
  link: 'M10 7H7A5 5 0 0 0 7 17H10M14 7H17A5 5 0 0 1 17 17H14M8 12H16',
  moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4A7 7 0 0 0 20 14.5Z',
  next: 'M14 5L21 12L14 19M21 12H3',
  notes: 'M5 3H19V21H5ZM9 8H15M9 12H15M9 16H12',
  'panel-bottom': 'M3 4H21V20H3ZM3 14.5H21M6 17.5H8',
  'split-down': 'M3 4H21V20H3ZM3 12H21M6 8H9M6 16H9',
  sun: 'M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12M12 2V5M12 19V22M2 12H5M19 12H22M5 5L7 7M17 17L19 19M19 5L17 7M7 17L5 19',
  trash: 'M4 6H20M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17',
} as const;
export const GLYPHS = { ...SET, ...OURS } as const;
export type GlyphId = keyof typeof GLYPHS;

/** What the parts shared with Notes+ (menus, buttons, windows) call each thing, and what it wears in PCode. */
export const WEARS: Partial<Record<IconId, GlyphId>> = {
  sheets: 'files', search: 'search', list: 'projects', task: 'exercises', library: 'documentation', lab: 'lab', tune: 'settings', play: 'run', stop: 'stop', check: 'check', warn: 'problems',
  text: 'format', graph: 'algorithms', hint: 'hint', history: 'history', file: 'file', folder: 'files', plus: 'add', close: 'close', dots: 'more', undo: 'undo', redo: 'redo', split: 'split-editor', under: 'terminal',
  aside: 'aside', side: 'panels', pencil: 'rename', full: 'expand', code: 'code', data: 'save', monitor: 'preview', archive: 'packages', route: 'goal', review: 'restart', back: 'back', next: 'next', down: 'down', open: 'down',
  copy: 'copy', trash: 'trash', export: 'export', link: 'link', comment: 'comment', notes: 'notes', image: 'image', sun: 'sun', moon: 'moon',
};
const LETTERS: Readonly<Record<string, GlyphId>> = { py: 'lang-python', lua: 'lang-lua', js: 'lang-javascript', mjs: 'lang-javascript', ts: 'lang-typescript', html: 'lang-html', css: 'lang-css', sql: 'lang-sql', rs: 'lang-rust', go: 'lang-go', c: 'lang-c', h: 'lang-c', cpp: 'lang-cpp', jl: 'lang-julia' };
export const glyphOf = (path: string, image = false): GlyphId => (image ? 'image' : LETTERS[extensionOf(path)] ?? 'file');
