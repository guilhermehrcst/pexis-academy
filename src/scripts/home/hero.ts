// Plays the Home's title (src/components/home/HeroTitle.astro), one word at a time. Each word is a handful of short animations that
// end; between them nothing runs. It stands still off screen, in a hidden tab, when paused, and for whoever asks for less motion.
import { penOf, TURN, WORDS } from '../../lib/home/hero.ts';
import { language, ready } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/home.ts';

// The letters are taken apart only once the page is in its reader's language.
await ready;
const root = document.querySelector<HTMLElement>('[data-hero]')!;
const button = document.querySelector<HTMLButtonElement>('[data-hero-play]')!;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Letters as they are read. In Arabic and Hindi they are joined to each other, so the word is one piece. */
const whole = ['ar', 'hi'].includes(language);
const pieces = (text: string): string[] => (whole ? [text] : typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter(language, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment) : [...text]);

const words = WORDS.map((word) => {
  const el = root.querySelector<HTMLElement>(`[data-word="${word.id}"]`)!;
  const box = el.querySelector<HTMLElement>('[data-letters]')!;
  const letters = pieces(box.textContent.trim()).map((letter) => Object.assign(document.createElement('span'), { textContent: letter }));
  box.replaceChildren(...letters);
  return { word, el, letters, line: el.querySelector('path')! };
});

let on: Animation[] = [];
let wanted = !still.matches;
let seen = false;
let begun = false;

function turn(i: number, first = false): void {
  const { word, el, letters, line } = words[i]!;
  // A word that is already there does not arrive again.
  const skip = first ? TURN.arrives : 0;
  const play = (target: Element, frames: Keyframe[], at: number, duration: number, easing = OUT) => { const a = target.animate(frames, { delay: at - skip, duration, easing, fill: 'both' }); on.push(a); return a; };
  const old = on;
  on = [];
  play(el, first ? [{ opacity: 1 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(0.16em)' }, { opacity: 1, transform: 'none' }], 0, TURN.arrives);
  letters.forEach((letter, n) => {
    const colour = `var(--pen-${penOf(word, n, letters.length)})`;
    const start = TURN.colours + n * TURN.letter;
    const back = TURN.rests + n * 30;
    const long = back + 380 - start;
    play(letter, [{ color: 'inherit', easing: 'ease-out' }, { color: colour, offset: TURN.lasts / long }, { color: colour, offset: (back - start) / long, easing: 'ease-in-out' }, { color: 'inherit' }], start, long, 'linear');
  });
  play(line, [{ opacity: 0, strokeDashoffset: 1 }, { opacity: 1, offset: 0.02 }, { opacity: 1, strokeDashoffset: 0 }], TURN.colours, TURN.line, 'cubic-bezier(0.6, 0, 0.2, 1)');
  play(line, [{ opacity: 1 }, { opacity: 0 }], TURN.rests + 120, 360, 'ease-out').effect!.updateTiming({ fill: 'forwards' });
  const leave = play(el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-0.12em)' }], TURN.leaves, TURN.ends - TURN.leaves, 'ease-in');
  leave.effect!.updateTiming({ fill: 'forwards' });
  leave.onfinish = () => turn((i + 1) % words.length);
  // What the last word left behind goes once this one has begun.
  for (const a of old) a.cancel();
  run();
}

function run(): void {
  const go = wanted && seen && !document.hidden;
  if (go && !begun) { begun = true; root.toggleAttribute('data-live', true); turn(0, true); return; }
  for (const a of on) if (a.playState !== 'finished') { if (go) a.play(); else a.pause(); }
}
function want(yes: boolean): void {
  wanted = yes;
  button.setAttribute('aria-label', yes ? msg('page.pausarAAnimacao') : msg('page.reproduzirAAnimacao'));
  button.toggleAttribute('data-paused', !yes);
  run();
}
/** With less motion: the first sentence, still, and nothing to pause. */
function settle(): void {
  button.hidden = still.matches;
  if (still.matches) { for (const a of on) { a.onfinish = null; a.cancel(); } on = []; begun = false; root.removeAttribute('data-live'); }
  want(!still.matches);
}

button.addEventListener('click', () => want(!wanted));
still.addEventListener('change', settle);
document.addEventListener('visibilitychange', run);
void document.fonts.ready.then(() => { settle(); new IntersectionObserver(([entry]) => { seen = entry!.isIntersecting; run(); }, { threshold: 0.4 }).observe(root); });
