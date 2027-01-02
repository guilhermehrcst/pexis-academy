// Orbit on the page: the drawing and the faces are in src/lib/code/orbit.ts, and how one becomes another in src/styles/orbit.css. Whoever puts it
// somewhere tells it what happened there. It is a drawing beside words that already say the same, so it is silent for who does not see it.
import { BLINKS, BODY, FACES, gaze, LASTS, MOODS, next, VISOR, type Event, type Mood } from '../../lib/code/orbit.ts';
import { reduced } from '../notes/motion.ts';
import { s } from '../notes/dom.ts';
import { h } from '../study/app.ts';
import { prefs } from './prefs.ts';

export interface Orbit {
  el: HTMLElement;
  tell(event: Event): void;
  /** The eyes go to what is being pointed at, for a moment. */
  look(at: Element): void;
}
/** Whether it is on the page is a choice of this device. */
export const dressOrbit = (): void => { document.documentElement.toggleAttribute('data-no-orbit', !prefs.orbit); };

export function orbit(size: number): Orbit {
  const [left, right] = [s('path', { class: 'orbit-eye-left' }), s('path', { class: 'orbit-eye-right' })];
  const [x, y, width, height] = VISOR;
  const el = h('span', { class: 'orbit', style: `--orbit-size:${size}px`, 'aria-hidden': 'true' }, s('svg', { viewBox: '0 0 80 80', focusable: 'false' }, s('g', { class: 'orbit-all' }, s('g', { class: 'orbit-body' }, s('path', { d: BODY })), s('rect', { class: 'orbit-visor', x, y, width, height }), s('g', { class: 'orbit-eyes' }, left, right))));
  let mood: Mood = 'idle';
  let timer = 0;
  let blinks = 0;
  const draw = (): void => {
    el.dataset['mood'] = mood;
    const face = FACES[MOODS[mood]];
    left.setAttribute('d', face[0]); right.setAttribute('d', face[1]);
    if (mood !== 'curious') for (const name of ['--orbit-x', '--orbit-y']) el.style.removeProperty(name);
  };
  /** One timer at a time, and none while the page is not seen. */
  const plan = (): void => {
    clearTimeout(timer);
    if (document.hidden) return;
    const lasts = LASTS[mood];
    if (lasts !== undefined) { timer = window.setTimeout(() => tell('settle'), lasts); return; }
    if (mood !== 'idle' || reduced()) return;
    timer = window.setTimeout(() => {
      if (!el.isConnected || !el.offsetWidth) return;
      if (blinks >= BLINKS.length) { tell('rest'); return; }
      blinks++;
      tell('blink');
    }, BLINKS[blinks] ?? 6000);
  };
  const tell = (event: Event): void => {
    if (event !== 'blink' && event !== 'settle' && event !== 'rest') blinks = 0;
    const now = next(mood, event);
    if (now !== mood) { mood = now; draw(); }
    plan();
  };
  el.addEventListener('pointerenter', () => tell('wake'));
  // What happens while nobody looks is still told to it; only the timers wait.
  document.addEventListener('visibilitychange', plan);
  draw();
  return {
    el, tell,
    look(at) {
      tell('look');
      if (mood !== 'curious') return;
      const [a, b] = [el.getBoundingClientRect(), at.getBoundingClientRect()];
      const [dx, dy] = gaze(b.x + b.width / 2 - a.x - a.width / 2, b.y + b.height / 2 - a.y - a.height / 2);
      el.style.setProperty('--orbit-x', `${dx}px`); el.style.setProperty('--orbit-y', `${dy}px`);
    },
  };
}
