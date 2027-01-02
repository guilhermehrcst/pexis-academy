// Orbit on the page: the drawing and the faces are in src/lib/code/orbit.ts, and how one becomes another in src/styles/orbit.css. Whoever puts it
// somewhere tells it what happened there. It is a drawing beside words that already say the same, so it is silent for who does not see it.
import { BLINKS, BODY, EYES, LASTS, LIGHT, next, VISOR, type Event, type Mood, type Square } from '../../lib/code/orbit.ts';
import { reduced } from '../notes/motion.ts';
import { s } from '../notes/dom.ts';
import { h } from '../study/app.ts';
import { prefs } from './prefs.ts';

export interface Orbit { el: HTMLElement; tell(event: Event): void; readonly mood: Mood }
/** Whether it is on the page is a choice of this device. */
export const dressOrbit = (): void => { document.documentElement.toggleAttribute('data-no-orbit', !prefs.orbit); };

const box = ([x, y, width, height]: Square, name: string): SVGRectElement => s('rect', { class: name, x, y, width, height });
export function orbit(size: 40 | 80 = 40): Orbit {
  const eyes = s('g', { class: 'orbit-eyes' });
  const el = h('span', { class: 'orbit', style: `--orbit-size:${size}px`, 'aria-hidden': 'true' }, s('svg', { viewBox: '0 0 80 80', focusable: 'false' }, s('g', { class: 'orbit-all' }, s('g', { class: 'orbit-body' }, s('path', { d: BODY })), box(VISOR, 'orbit-visor'), eyes)));
  let mood: Mood = 'idle';
  let timer = 0;
  let blinks = 0;
  const draw = (): void => { el.dataset['mood'] = mood; el.dataset['light'] = LIGHT[mood]; eyes.replaceChildren(...EYES[mood].left.map((e) => box(e, 'orbit-eye-left')), ...EYES[mood].right.map((e) => box(e, 'orbit-eye-right'))); };
  /** One timer at a time, and none while nobody can see it: it starts again when it is told something. */
  const plan = (): void => {
    clearTimeout(timer);
    const lasts = LASTS[mood];
    if (lasts !== undefined) { timer = window.setTimeout(() => tell('settle'), lasts); return; }
    if (mood !== 'idle' || reduced()) return;
    timer = window.setTimeout(() => {
      if (!el.isConnected || document.hidden || !el.offsetWidth) return;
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
  draw();
  return { el, tell, get mood() { return mood; } };
}
