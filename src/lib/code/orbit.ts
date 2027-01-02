// Orbit, the small robot of PCode: a drawing, and the one list of what can change its face. It is a character of the interface, not an assistant:
// it says nothing, suggests nothing and reads nothing of what is written. Each face answers something that really happened in PCode, and always
// the same way. The body and the six pairs of eyes are the owner's, as they were approved (80 by 80, in whole squares).
export const BODY = 'M35 8H45V20H60V28H68V54H58V65H22V54H12V28H20V20H35Z';
/** x, y, width, height. */
export const VISOR = [22, 31, 36, 20] as const;
/** Left and right. */
export const FACES = {
  idle: ['M28 37H35V44H28Z', 'M45 37H52V44H45Z'],
  blink: ['M28 40H35V41H28Z', 'M45 40H52V41H45Z'],
  running: ['M26 38H36V42H26Z', 'M44 38H54V42H44Z'],
  success: ['M26 44V39H30V35H34V39H38V44H34V40H30V44Z', 'M42 44V39H46V35H50V39H54V44H50V40H46V44Z'],
  curious: ['M28 35H35V46H28Z', 'M45 38H52V43H45Z'],
  sleep: ['M26 41H36V43H26Z', 'M44 41H54V43H44Z'],
} as const;
export type Face = keyof typeof FACES;

/** What it can be in, and the face of each. A greeting and a stop have the face of rest: the glad one is only for what really went well. */
export const MOODS = { idle: 'idle', welcome: 'idle', blink: 'blink', curious: 'curious', loading: 'idle', running: 'running', success: 'success', error: 'curious', interrupted: 'idle', sleep: 'sleep' } as const satisfies Record<string, Face>;
export type Mood = keyof typeof MOODS;
/** The head leans and the eyes are amber only where something failed: what happened here? Neither a frown nor a reproach. */
export const LEAN = -7;
export const warns = (mood: Mood): boolean => mood === 'error';

/** What happens in PCode. `look`: a way in is being pointed at. `clear`: another project, or another language, for which nothing has happened yet.
 *  `settle`: the time of a passing face is over. `rest`: nothing happened for a while. */
export type Event = 'greet' | 'look' | 'blink' | 'load' | 'run' | 'pass' | 'fail' | 'stop' | 'clear' | 'settle' | 'rest' | 'wake';
/** How long a passing face stays, in milliseconds; how long its movement takes is in src/styles/orbit.css. The others stay until something happens. */
export const LASTS: Readonly<Partial<Record<Mood, number>>> = { welcome: 600, blink: 140, curious: 1200, success: 2600, interrupted: 200, error: 6000 };
const busy = (mood: Mood): boolean => mood === 'loading' || mood === 'running';
/** The face after an event. There is joy only at the end of something that was running; a failure is said whenever it comes, even after that joy. */
export function next(mood: Mood, event: Event): Mood {
  switch (event) {
    case 'load': return 'loading';
    case 'run': return 'running';
    case 'pass': return busy(mood) ? 'success' : mood;
    case 'fail': return 'error';
    case 'stop': return busy(mood) ? 'interrupted' : mood;
    case 'clear': return 'idle';
    case 'greet': return mood === 'idle' || mood === 'sleep' ? 'welcome' : mood;
    case 'look': return mood === 'idle' || mood === 'sleep' || mood === 'blink' ? 'curious' : mood;
    case 'blink': return mood === 'idle' ? 'blink' : mood;
    case 'rest': return mood === 'idle' ? 'sleep' : mood;
    case 'wake': return mood === 'sleep' ? 'idle' : mood;
    case 'settle': return mood in LASTS ? 'idle' : mood;
  }
}
/** Between one blink and the next, in milliseconds, in this order and again; after the last one it rests. Written, not drawn by lot. */
export const BLINKS = [5200, 3800, 7400, 4600, 9000, 6200, 8200, 5400] as const;
/** How far the eyes go towards something, in whole squares: they never leave the visor. */
export const gaze = (dx: number, dy: number): readonly [number, number] => { const far = Math.hypot(dx, dy) || 1; return [Math.round((3 * dx) / far), Math.round((2 * dy) / far)]; };

/** A face as a file of its own (src/assets/brand/orbit, made by scripts/orbit.mjs); `error` is the curious one, as it is when something failed. */
export const FILES = [...(Object.keys(FACES) as Face[]), 'error'] as const;
export const svgOf = (name: Face | 'error'): string => {
  const failed = name === 'error';
  const eye = failed ? 'var(--orbit-eye-warn, #FFB000)' : 'var(--orbit-eye, #33FF66)';
  const [left, right] = FACES[failed ? 'curious' : name];
  const [x, y, width, height] = VISOR;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" shape-rendering="${failed ? 'geometricPrecision' : 'crispEdges'}">
  <g${failed ? ` transform="rotate(${LEAN} 40 65)"` : ''}>
    <g class="orbit-body"><path d="${BODY}" fill="var(--orbit-body, #DADADA)"/></g>
    <rect class="orbit-visor" x="${x}" y="${y}" width="${width}" height="${height}" fill="var(--orbit-visor, #080808)"/>
    <g class="orbit-eyes">
      <path class="orbit-eye-left" d="${left}" fill="${eye}"/>
      <path class="orbit-eye-right" d="${right}" fill="${eye}"/>
    </g>
  </g>
</svg>
`;
};
