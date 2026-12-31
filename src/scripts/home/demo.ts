// Plays the Home's demonstration (src/components/home/Demo.astro). Every moving part is one Web Animation as long as
// the whole story, so pausing, opening a scene and starting over only set one time. Transforms and opacity run on the
// compositor; nothing here draws frame by frame. It stands still off screen, in a hidden tab, when paused, and for whoever asks
// for less motion, who opens the scenes one by one. It reads and writes no storage.
import { gesture, px, py, READINGS, SCENES, sceneAt, STAGE, TOTAL } from '../../lib/home/demo.ts';
import { msg } from '../../i18n/words/home.ts';

type Frame = Keyframe & { at: number };
const MOVE = 'cubic-bezier(0.4, 0, 0.1, 1)';
const ENTER = 'cubic-bezier(0.16, 1, 0.3, 1)';

const root = document.querySelector<HTMLElement>('[data-demo]')!;
const part = <T extends Element = HTMLElement>(name: string): T => root.querySelector<T>(`[data-d="${name}"]`)!;
const view = (name: string) => root.querySelector<HTMLElement>(`[data-view="${name}"]`)!;
const frame = part('window');
const still = matchMedia('(prefers-reduced-motion: reduce)');
let playing: Animation[] = [];

function track(el: Element, frames: Frame[]): void {
  const list = frames.map(({ at, ...k }) => ({ ...k, offset: at / TOTAL }) as Keyframe);
  if (frames[0]!.at > 0) list.unshift({ ...list[0], offset: 0, easing: 'linear' });
  if (frames.at(-1)!.at < TOTAL) list.push({ ...list.at(-1), offset: 1 });
  const a = el.animate(list, { duration: TOTAL, fill: 'both' });
  a.pause();
  playing.push(a);
}
/** From one value to another at a moment, and held. */
const change = (at: number, lasts: number, from: Keyframe, to: Keyframe, easing = ENTER): Frame[] => [{ ...from, at, easing }, { ...to, at: at + lasts }];

/** The first of the places with this name that is on screen: the sidebar's, or a phone's tab. */
const place = (name: string): HTMLElement => [...root.querySelectorAll<HTMLElement>(`[data-at="${name}"]`)].find((el) => el.offsetParent)!;
const scale = () => { const w = frame.getBoundingClientRect().width; return w ? w / frame.offsetWidth : 1; };
function within(el: Element, x = 0.5, y = 0.5): [number, number] {
  const [a, b, z] = [el.getBoundingClientRect(), frame.getBoundingClientRect(), scale()];
  return [(a.left - b.left + a.width * x) / z - frame.clientLeft, (a.top - b.top + a.height * y) / z - frame.clientTop];
}

/** Measures the window as it stands and lays the story over it. Called again when its size changes. */
function build(): void {
  const now = time();
  for (const a of playing) a.cancel();
  playing = [];

  // Which page is open. The last one is the first again, with what was done on it.
  const pages: [string, number, number][] = [['inicio', -1, 2600], ['cursos', 2600, 4900], ['aula', 4900, 18800], ['desafio', 18800, 25200], ['progresso', 25200, TOTAL + 1]];
  for (const [name, from, to] of pages) {
    const open: Frame[] = from < 0 ? [{ opacity: 1, transform: 'none', at: 0 }] : [{ opacity: 0, transform: 'translateY(10px)', at: from, easing: ENTER }, { opacity: 1, transform: 'none', at: from + 420 }];
    if (to < TOTAL) open.push({ opacity: 1, transform: 'none', at: to, easing: 'ease-out' }, { opacity: 0, transform: 'none', at: to + 140 });
    track(view(name), open);
  }
  const top = (name: string) => { const el = place(name); return el.closest('.nt-side') ? el.offsetTop : 0; };
  const pill = (name: string) => `translateY(${top(name)}px)`;
  track(part('pill'), [
    { transform: pill('inicio'), at: 2500, easing: ENTER }, { transform: pill('cursos'), at: 2780 },
    { transform: pill('cursos'), at: 18700, easing: ENTER }, { transform: pill('desafios'), at: 18980 },
    { transform: pill('desafios'), at: 25100, easing: ENTER }, { transform: pill('inicio'), at: 25380 },
  ]);
  part('pill').style.height = `${place('inicio').offsetHeight}px`;
  for (const tab of root.querySelectorAll<HTMLElement>('.nt-tabs [data-at]')) {
    const spans = { inicio: [[0, 2500], [25100, TOTAL]], cursos: [[2500, 18700]], desafios: [[18700, 25100]] }[tab.dataset['at']!]!;
    const list: Frame[] = [{ opacity: 0.66, at: 0 }];
    for (const [a, b] of spans) list.push({ opacity: 0.66, at: Math.max(0, a! - 1) }, { opacity: 1, at: a! }, { opacity: 1, at: b! }, ...(b! < TOTAL ? [{ opacity: 0.66, at: b! + 1 }] : []));
    track(tab, list);
  }

  // The wall: the blue of Matemática grows from its own place when its course is opened, and goes back when it is left.
  const [mine, all] = [{ transform: `scaleX(${1 / 6})` }, { transform: 'none' }];
  track(part('flood'), [...change(3500, 1100, mine, all, MOVE), ...change(25200, 900, all, mine, MOVE)]);

  // The line on the first page draws itself, once.
  const pen = part('sketch').querySelector<SVGPathElement>('path')!;
  const long = pen.getTotalLength();
  track(pen, change(150, 1300, { strokeDasharray: `${long}`, strokeDashoffset: `${long}` }, { strokeDasharray: `${long}`, strokeDashoffset: '0' }, 'cubic-bezier(0.6, 0, 0.2, 1)'));

  // The lesson: read, down to the model, aside for the notes.
  const [column, lab, panel, stage] = [part('column'), part('lab'), part('panel'), part<SVGSVGElement>('stage')];
  const main = root.querySelector<HTMLElement>('.nt-main')!;
  const down = -Math.max(0, within(lab)[1] - lab.offsetHeight / 2 - within(main)[1] + main.offsetHeight / 2 - 76);
  const sheet = getComputedStyle(panel).getPropertyValue('--sheet').trim() === '1';
  const room = main.offsetWidth - panel.offsetWidth;
  const aside = sheet ? 0 : Math.min(0, Math.max(20, (room - column.offsetWidth) / 2) - (within(column)[0] - column.offsetWidth / 2 - within(main)[0] + main.offsetWidth / 2));
  const to = (x: number, y: number) => ({ transform: `translate(${x}px, ${y}px)` });
  track(part('lesson'), [
    { ...to(0, 0), at: 6500, easing: MOVE }, { ...to(0, down), at: 7900 },
    { ...to(0, down), at: 12500, easing: ENTER }, { ...to(aside, down), at: 13000 },
  ]);
  track(root.querySelector('.demo-chapters')!, change(12400, 200, { opacity: 1 }, { opacity: 0 }, 'ease-out'));
  track(panel, change(12500, 560, { transform: sheet ? 'translateY(104%)' : 'translateX(104%)' }, { transform: 'none' }));

  // The gesture. The curve is moved, never redrawn; past zero the roots are gone.
  const moments = gesture();
  track(part('vertex'), moments.map((m) => ({ transform: `translate(${px(m.x)}px, ${py(m.y)}px)`, at: m.at })));
  for (const [name, i] of [['root-a', 0], ['root-b', 1]] as const) {
    track(part(name), moments.map((m) => ({ transform: `translate(${px(m.roots[i] ?? m.roots[0] ?? m.x)}px, ${py(0)}px)`, opacity: m.roots.length ? 1 : 0, at: m.at })));
  }
  track(part('halo'), [{ opacity: 0, at: 8850 }, { opacity: 0.35, at: 9000 }, { opacity: 0.35, at: 11900 }, { opacity: 0, at: 12100 }]);
  READINGS.forEach((r, i) => {
    const end = READINGS[i + 1]?.from;
    const list: Frame[] = [{ opacity: i ? 0 : 1, at: r.from }, { opacity: 1, at: r.from + (i ? 160 : 0) }];
    if (end) list.push({ opacity: 1, at: end - 160 }, { opacity: 0, at: end });
    track(part(`reading-${i}`), i ? list : list.slice(1));
  });
  track(part('goal'), change(11900, 260, { opacity: 0 }, { opacity: 1 }));

  // Writing: each line is uncovered in as many steps as it has characters.
  let at = 14300;
  for (const el of root.querySelectorAll<HTMLElement>('[data-type]')) {
    const steps = Math.min(40, Math.max(6, el.textContent.trim().length));
    const lasts = steps * 36;
    track(el, change(at, lasts, { clipPath: 'inset(-6px 100% -6px 0)' }, { clipPath: 'inset(-6px 0% -6px 0)' }, `steps(${steps})`));
    at += lasts + 90;
  }
  track(part('saved'), change(at + 100, 200, { opacity: 0 }, { opacity: 1 }));

  // The challenge, and what it leaves behind.
  track(part('radio'), change(20600, 160, { transform: 'scale(0)' }, { transform: 'none' }));
  track(part('ask'), change(22000, 120, { opacity: 1 }, { opacity: 0 }, 'ease-out'));
  track(part('ink'), change(22050, 420, { opacity: 1, clipPath: 'inset(-10px 100% -10px 0)' }, { opacity: 1, clipPath: 'inset(-10px -10px -10px 0)' }));
  track(part('verdict'), change(22100, 320, { opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }));
  track(part('strike'), change(26200, 420, { transform: 'scaleX(0)' }, { transform: 'none' }));
  track(part('bar'), change(26800, 900, { transform: 'scaleX(0.25)' }, { transform: 'scaleX(0.375)' }));
  track(part('count-a'), change(27200, 120, { opacity: 1 }, { opacity: 0 }));
  track(part('count-b'), change(27200, 120, { opacity: 0 }, { opacity: 1 }));

  // The hand goes where a person would, and presses.
  const spot = (name: string, x = 0.5, y = 0.6) => within(place(name), x, y);
  const [sx, sy] = within(stage, 0, 0);
  const unit = stage.getBoundingClientRect().width / scale() / STAGE.width;
  const held = (m: { x: number; y: number }): [number, number] => [sx + px(m.x) * unit, sy + down + py(m.y) * unit];
  const start: [number, number] = [frame.offsetWidth * 0.62, frame.offsetHeight * 0.8];
  const stops: [number, number, [number, number]][] = [ // leaves, arrives, where
    [1300, 2300, spot('cursos')], [2750, 3350, spot('matematica', 0.3)], [3750, 4500, spot('funcoes', 0.3)], [7900, 8800, held(moments[0]!)],
    [11950, 12250, spot('anotar')], [13100, 14000, start], [17800, 18500, spot('desafios')], [19600, 20500, spot('opcao', 0.12)], [21100, 21850, spot('responder')], [24200, 24950, spot('inicio')], [25600, 26500, start],
  ];
  const way: Frame[] = [{ ...to(...start), at: 0 }];
  let last = start;
  for (const [leaves, arrives, where] of stops) {
    way.push({ ...to(...last), at: leaves, easing: MOVE }, { ...to(...where), at: arrives });
    last = where;
    if (leaves === 7900) { for (const m of moments) way.push({ ...to(...held(m)), at: m.at }); last = held(moments.at(-1)!); }
  }
  track(part('hand'), way);
  const press: Frame[] = [{ transform: 'none', at: 0 }];
  for (const t of [2450, 3450, 4680, 12380, 18650, 20560, 21950, 25050]) press.push({ transform: 'none', at: t - 120 }, { transform: 'scale(0.78)', at: t }, { transform: 'none', at: t + 160 });
  track(part('hand').firstElementChild!, press);

  bars.forEach((bar, i) => track(bar, change(SCENES[i]!.at, (SCENES[i + 1]?.at ?? TOTAL) - SCENES[i]!.at, { transform: 'scaleX(0)' }, { transform: 'none' }, 'linear')));
  seek(now);
}

const controls = root.querySelector<HTMLElement>('[data-demo-controls]')!;
const button = controls.querySelector<HTMLButtonElement>('[data-demo-play]')!;
const scenes = [...controls.querySelectorAll<HTMLButtonElement>('[data-demo-scene]')];
const bars = scenes.map((s) => s.querySelector('i')!);
const says = root.querySelector<HTMLElement>('[data-demo-says]')!;

let wanted = !still.matches;
let seen = false;
let shown = -1;
let timer = 0;
const time = (): number => Number(playing[0]?.currentTime ?? 0);
/** Where a scene has everything in it: what is shown to whoever asked for no motion. */
const told = (i: number): number => (SCENES[i + 1]?.at ?? TOTAL) - 400;

function show(): void {
  const i = sceneAt(time());
  if (i === shown) return;
  shown = i;
  scenes.forEach((s, n) => { if (n === i) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current'); });
  says.textContent = SCENES[i]!.says;
}
function seek(ms: number): void { for (const a of playing) a.currentTime = ms; show(); run(); }
/** Runs only when it is wanted and can be seen. */
function run(): void {
  const on = wanted && seen && !document.hidden;
  root.toggleAttribute('data-playing', on);
  for (const a of playing) if (on) a.play(); else a.pause();
  // Played to the end, an animation would go back to its own start by itself: all of them are taken there together.
  window.clearInterval(timer);
  if (on) timer = window.setInterval(() => { if (time() >= TOTAL - 1) seek(0); else show(); }, 120);
}
function want(on: boolean): void {
  wanted = on;
  button.setAttribute('aria-label', on ? msg('demo.pausarADemonstracao') : msg('demo.reproduzirADemonstracao'));
  root.toggleAttribute('data-paused', !on);
  run();
}

button.addEventListener('click', () => want(!wanted));
// Opened by hand, a scene is shown at its most telling moment to whoever asked for no motion, from its start otherwise.
scenes.forEach((s, i) => s.addEventListener('click', () => {
  if (still.matches) { want(false); seek(told(i)); } else { seek(SCENES[i]!.at); want(true); }
}));
still.addEventListener('change', () => want(!still.matches));
document.addEventListener('visibilitychange', run);
new IntersectionObserver(([entry]) => { seen = entry!.isIntersecting; run(); }, { threshold: 0.25 }).observe(frame);

controls.hidden = false;
let width = 0;
// The text's own width decides where things are: measured after the fonts, and again whenever the window's changes.
void document.fonts.ready.then(() => {
  want(wanted);
  new ResizeObserver(() => { if (frame.offsetWidth !== width) { const first = !width; width = frame.offsetWidth; build(); if (first && still.matches) seek(told(0)); } }).observe(frame);
});
