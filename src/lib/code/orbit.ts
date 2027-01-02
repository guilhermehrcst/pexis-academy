// Orbit, the small robot of PCode: a drawing, and the one list of what can change its face. It is a character of the interface, not an assistant:
// it says nothing, suggests nothing and reads nothing of what is written. Each face answers something that really happened in PCode, and always
// the same way. The drawing is the owner's (80 by 80, in whole squares); only the eyes and a lean of the head are of each state.
export const MOODS = ['idle', 'welcome', 'blink', 'loading', 'running', 'success', 'error', 'interrupted', 'sleep'] as const;
export type Mood = (typeof MOODS)[number];
/** x, y, width, height. */
export type Square = readonly [number, number, number, number];
export const BODY = 'M35 8H45V20H60V28H68V54H58V65H22V54H12V28H20V20H35Z';
export const VISOR: Square = [22, 31, 36, 20];
const pair = (...left: Square[]): { left: readonly Square[]; right: readonly Square[] } => ({ left, right: left.map(([x, y, w, h]) => [x + 17, y, w, h] as const) });
/** A smile of the eyes, in three squares. */
const GLAD = pair([27, 41, 3, 3], [30, 38, 3, 3], [33, 41, 3, 3]);
export const EYES: Readonly<Record<Mood, { left: readonly Square[]; right: readonly Square[] }>> = {
  idle: pair([28, 37, 7, 7]), welcome: GLAD, blink: pair([28, 40, 7, 2]),
  // They look to one side; where there is movement, they go to the other and back (src/styles/orbit.css).
  loading: pair([25, 37, 7, 7]),
  // Half shut: something is being done.
  running: pair([28, 39, 7, 4]), success: GLAD,
  // One higher than the other, and the head leans: what happened here?
  error: { left: [[28, 35, 7, 7]], right: [[45, 39, 7, 7]] },
  interrupted: pair([28, 39, 7, 5]), sleep: pair([28, 43, 7, 2]),
};
/** Amber for a warning, green for what runs and what went well; asleep, the grey of what is off. */
export const LIGHT: Readonly<Record<Mood, 'on' | 'warn' | 'off'>> = { idle: 'on', welcome: 'on', blink: 'on', loading: 'on', running: 'on', success: 'on', error: 'warn', interrupted: 'on', sleep: 'off' };
export const LEAN = -7;

/** What happens in PCode. `settle`: the time of a passing face is over. `rest`: nothing happened for a while. */
export type Event = 'greet' | 'blink' | 'load' | 'run' | 'pass' | 'fail' | 'stop' | 'settle' | 'rest' | 'wake';
/** How long a passing face stays, in milliseconds. The others stay until something happens. */
export const LASTS: Readonly<Partial<Record<Mood, number>>> = { welcome: 1400, blink: 140, success: 2600, interrupted: 900, error: 6000 };
const BUSY: readonly Mood[] = ['loading', 'running'];
/** The face after an event. A result without a run before it changes nothing: there is no joy, and no doubt, about what did not happen. */
export function next(mood: Mood, event: Event): Mood {
  switch (event) {
    case 'load': return 'loading';
    case 'run': return 'running';
    case 'pass': return BUSY.includes(mood) ? 'success' : mood;
    case 'fail': return BUSY.includes(mood) ? 'error' : mood;
    case 'stop': return BUSY.includes(mood) ? 'interrupted' : mood;
    case 'greet': return mood === 'idle' || mood === 'sleep' ? 'welcome' : mood;
    case 'blink': return mood === 'idle' ? 'blink' : mood;
    case 'rest': return mood === 'idle' ? 'sleep' : mood;
    case 'wake': return mood === 'sleep' ? 'idle' : mood;
    case 'settle': return mood in LASTS ? 'idle' : mood;
  }
}
/** Between one blink and the next, in milliseconds, in this order and again; after the last one it rests. Written, not drawn by lot. */
export const BLINKS = [5200, 3800, 7400, 4600, 9000, 6200, 8200, 5400] as const;

const square = ([x, y, w, h]: Square, name: string, fill: string): string => `<rect class="${name}" x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const EYE = { on: 'var(--orbit-eye, #33FF66)', warn: 'var(--orbit-eye-warn, #FFB000)', off: 'var(--orbit-eye-off, #8A8A8A)' } as const;
/** A state as a file of its own (src/assets/brand/orbit, made by scripts/orbit.mjs). */
export const svgOf = (mood: Mood): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" shape-rendering="${mood === 'error' ? 'geometricPrecision' : 'crispEdges'}">
  <g${mood === 'error' ? ` transform="rotate(${LEAN} 40 65)"` : ''}>
    <g class="orbit-body"><path d="${BODY}" fill="var(--orbit-body, #DADADA)"/></g>
    ${square(VISOR, 'orbit-visor', 'var(--orbit-visor, #080808)')}
    <g class="orbit-eyes">
      ${[...EYES[mood].left.map((e) => square(e, 'orbit-eye-left', EYE[LIGHT[mood]])), ...EYES[mood].right.map((e) => square(e, 'orbit-eye-right', EYE[LIGHT[mood]]))].join('\n      ')}
    </g>
  </g>
</svg>
`;
