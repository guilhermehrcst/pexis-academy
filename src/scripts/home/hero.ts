// Plays the Home's title (src/components/home/HeroTitle.astro): "Aprenda" takes its colours, gives its place to the two other words and
// comes back. At rest the title is the page as it was built, with its first word there: what plays is laid over it and nothing is
// left behind, so a pass that ends, is cut short or never begins leaves the sentence whole. (Before, a rule hid the three words and a
// chain of animations showed one: stopped between two, it left "sem limites." alone.) It plays once when it is first seen, and again
// when it is pointed at or come back to.
import { PASS, penOf, TURN, WORDS } from '../../lib/home/hero.ts';
import { still } from './chips.ts';

const root = document.querySelector<HTMLElement>('[data-hero]')!;
const OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** How long the first word is read before it moves. */
const HOLD = 500;

const words = WORDS.map((word) => {
  const el = root.querySelector<HTMLElement>(`[data-word="${word.id}"]`)!;
  const box = el.querySelector<HTMLElement>('[data-letters]')!;
  const letters = [...box.textContent.trim()].map((letter) => Object.assign(document.createElement('span'), { textContent: letter }));
  box.replaceChildren(...letters);
  return { word, el, letters, line: el.querySelector('path')! };
});

let on: Animation[] = [];
let timer = 0;
let seen = false;
/** One animation for each thing that moves, all as long as the whole, so that no two speak of the same thing. */
function track(el: Element, frames: (Keyframe & { at: number })[]): void {
  const list = frames.map(({ at, ...k }) => ({ ...k, offset: at / PASS }) as Keyframe);
  if (frames[0]!.at > 0) list.unshift({ ...list[0], offset: 0, easing: 'linear' });
  if (frames.at(-1)!.at < PASS) list.push({ ...list.at(-1), offset: 1 });
  on.push(el.animate(list, { duration: PASS }));
}
const here = { opacity: 1, transform: 'none' };
const below = { opacity: 0, transform: 'translateY(0.16em)' };
const above = { opacity: 0, transform: 'translateY(-0.12em)' };

function rest(): void { clearTimeout(timer); for (const a of on) a.cancel(); on = []; }
function play(): void {
  if (still.matches || document.hidden || on.some((a) => a.playState === 'running')) return;
  rest();
  const { turns } = TURN;
  words.forEach(({ word, el, letters, line }, i) => {
    // When this word is there: the first one twice, from the beginning and to the end.
    const stays = i ? [{ from: turns[i]!, to: turns[i + 1]! }] : [{ from: turns[0], to: turns[1] }, { from: turns[3], to: PASS }];
    track(el, stays.flatMap(({ from, to }) => [
      ...(from ? [{ ...below, at: from, easing: OUT }, { ...here, at: from + TURN.arrives }] : [{ ...here, at: 0 }]),
      ...(to < PASS ? [{ ...here, at: to, easing: 'ease-in' }, { ...above, at: to + TURN.leaves }] : []),
    ]));
    letters.forEach((letter, n) => track(letter, stays.flatMap(({ from, to }) => {
      const colour = `var(--pen-${penOf(word, n, letters.length)})`;
      const start = from + TURN.colours + n * TURN.letter;
      // A word leaves in its colours; only the one that stays goes back to ink.
      const back = to < PASS ? to + TURN.leaves : PASS - TURN.fades;
      return [{ color: 'inherit', at: start, easing: 'ease-out' }, { color: colour, at: start + TURN.lasts }, { color: colour, at: back, easing: 'ease-in-out' }, { color: 'inherit', at: Math.min(PASS, back + TURN.fades) }];
    })));
    // The line is there with the first word, and is drawn under each that arrives. A round end does not show before its line begins.
    track(line, stays.flatMap(({ from, to }) => [
      ...(from ? [{ opacity: 0, strokeDashoffset: 1, at: from + TURN.colours }, { opacity: 1, strokeDashoffset: 1, at: from + TURN.colours + 10, easing: 'cubic-bezier(0.6, 0, 0.2, 1)' }] : []),
      { opacity: 1, strokeDashoffset: 0, at: from ? from + TURN.colours + TURN.line : 0 },
      ...(to < PASS ? [{ opacity: 1, strokeDashoffset: 0, at: to + TURN.leaves }, { opacity: 0, strokeDashoffset: 1, at: to + TURN.leaves + 10 }] : []),
    ]));
  });
}

root.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') play(); });
/** Plays when it can be seen and motion is welcome; both can change with the page open. */
function begin(): void { rest(); if (seen && !still.matches) timer = window.setTimeout(play, HOLD); }
still.addEventListener('change', begin);
void document.fonts.ready.then(() => new IntersectionObserver((entries) => { seen = entries.at(-1)!.isIntersecting; begin(); }, { threshold: 0.4 }).observe(root));
