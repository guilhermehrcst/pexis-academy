// Plays the Home's demonstration (src/components/home/Demo.astro). Every moving part is one Web Animation as long as
// the whole story, so pausing, opening a scene and starting over only set one time. Transforms and opacity run on the
// compositor; nothing here draws frame by frame. It stands still off screen, in a hidden tab, when paused, and for whoever asks
// for less motion, who opens the scenes one by one. It reads and writes no storage.
import { from, gesture, INK, LEGS, px, py, READINGS, SCENES, sceneAt, tilted, TOTAL, TRIANGLE } from '../../lib/home/demo.ts';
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
const place = (name: string): HTMLElement => [...root.querySelectorAll<HTMLElement>(`[data-at~="${name}"]`)].find((el) => el.offsetParent)!;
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

  // Which page is open, and what it is called in the sidebar. A page belongs to a scene, but the lesson, where three happen.
  const pages: [string, number][] = [['planejamento', 0], ['aula', from('aulas')], ['desafios', from('desafios')], ['laboratorio', from('laboratorio')], ['revisao', from('revisao')], ['progresso', from('progresso')]];
  const until = (i: number) => pages[i + 1]?.[1] ?? TOTAL;
  pages.forEach(([name, at], i) => {
    const open: Frame[] = i ? [{ opacity: 0, transform: 'translateY(10px)', at, easing: ENTER }, { opacity: 1, transform: 'none', at: at + 420 }] : [{ opacity: 1, transform: 'none', at }];
    if (until(i) < TOTAL) open.push({ opacity: 1, transform: 'none', at: until(i), easing: 'ease-out' }, { opacity: 0, transform: 'none', at: until(i) + 140 });
    track(view(name), open);
  });
  // The place of the page in the sidebar; a phone has its tabs instead.
  const list = root.querySelector<HTMLElement>('.demo-places')!;
  const pill = part('pill');
  if (list.offsetParent) {
    const top = (name: string) => ({ transform: `translateY(${(place(name).getBoundingClientRect().top - list.getBoundingClientRect().top) / scale()}px)` });
    pill.style.height = `${place('aula').offsetHeight}px`;
    track(pill, [{ ...top(pages[0]![0]), at: 0 }, ...pages.slice(1).flatMap(([name, at], i) => change(at - 100, 300, top(pages[i]![0]), top(name)))]);
  }
  for (const tab of root.querySelectorAll<HTMLElement>('.nt-tabs [data-at]')) {
    const mine = (i: number) => (tab.dataset['at']!.split(' ').includes(pages[i]![0]) ? 1 : 0.66);
    track(tab, pages.flatMap(([, at], i): Frame[] => [{ opacity: mine(i), at }, { opacity: mine(i), at: until(i) - 1 }]));
  }

  // The wall: the colour of a tool opens both ways from its place in the row.
  const wide = wall.getBoundingClientRect();
  floods.forEach((flood, i) => {
    const box = scenes[i]!.getBoundingClientRect();
    flood.style.transformOrigin = `${((box.left + box.width / 2 - wide.left) / wide.width) * 100}% 50%`;
    if (i) track(flood, change(SCENES[i]!.at, 700, { transform: 'scaleX(0)' }, { transform: 'none' }, MOVE));
  });

  // The week fills itself, one day after the other, when it is asked to.
  root.querySelectorAll('[data-task]').forEach((task, i) => track(task, change(1700 + i * 170, 380, { opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'none' })));
  track(part('goal-a'), change(1700, 160, { opacity: 1 }, { opacity: 0 }));
  track(part('goal-b'), change(1700, 160, { opacity: 0 }, { opacity: 1 }));

  // The lesson: read, aside for the notes, and down to the model.
  const [column, text, lab, panel, stage] = [part('column'), part('text'), part('lab'), part('panel'), part<SVGSVGElement>('stage')];
  const main = root.querySelector<HTMLElement>('.nt-main')!;
  const middle = (el: HTMLElement) => -Math.max(0, within(el)[1] - within(main)[1] - 28);
  const [read, down] = [middle(text), middle(lab)];
  const sheet = getComputedStyle(panel).getPropertyValue('--sheet').trim() === '1';
  const room = main.offsetWidth - panel.offsetWidth;
  const aside = sheet ? 0 : Math.min(0, Math.max(20, (room - column.offsetWidth) / 2) - (within(column)[0] - column.offsetWidth / 2 - within(main)[0] + main.offsetWidth / 2));
  const to = (x: number, y: number) => ({ transform: `translate(${x}px, ${y}px)` });
  const [notes, chart] = [from('anotacoes'), from('graficos')];
  track(part('lesson'), [
    { ...to(0, 0), at: 6900, easing: MOVE }, { ...to(0, read), at: 8100 },
    { ...to(0, read), at: notes, easing: ENTER }, { ...to(aside, read), at: notes + 500 },
    { ...to(aside, read), at: chart, easing: MOVE }, { ...to(0, down), at: chart + 1100 },
  ]);
  track(root.querySelector('.demo-chapters')!, [{ opacity: 1, at: notes - 100 }, { opacity: 0, at: notes + 100 }, { opacity: 0, at: chart + 500 }, { opacity: 1, at: chart + 900 }]);
  const away = { transform: sheet ? 'translateY(104%)' : 'translateX(104%)' };
  track(panel, [...change(notes, 560, away, { transform: 'none' }), ...change(chart, 420, { transform: 'none' }, away, 'ease-in')]);

  // Typed: each line is uncovered in as many steps as it has characters.
  let at = notes + 700;
  for (const el of root.querySelectorAll<HTMLElement>('[data-type]')) {
    const steps = Math.min(40, Math.max(6, el.textContent.trim().length));
    const lasts = steps * 34;
    track(el, change(at, lasts, { clipPath: 'inset(-6px 100% -6px 0)' }, { clipPath: 'inset(-6px 0% -6px 0)' }, `steps(${steps})`));
    at += lasts + 80;
  }
  // Then written: each stroke is as long as 1, and the hand goes along it.
  const strokes = [...root.querySelectorAll<SVGPathElement>('[data-stroke]')];
  const paper = part<SVGSVGElement>('paper');
  const sheetUnit = paper.getBoundingClientRect().width / scale() / paper.viewBox.baseVal.width;
  const [kx, ky] = within(paper, 0, 0);
  const shut = new DOMMatrix(getComputedStyle(panel).transform);
  const written: { at: number; where: [number, number] }[] = [];
  at += 420;
  strokes.forEach((stroke, i) => {
    const { lasts } = INK[i]!;
    const long = stroke.getTotalLength();
    track(stroke, [{ opacity: 0, strokeDasharray: '1 1', strokeDashoffset: 1, at: at - 1 }, { opacity: 1, strokeDasharray: '1 1', strokeDashoffset: 1, at }, { opacity: 1, strokeDasharray: '1 1', strokeDashoffset: 0, at: at + lasts }]);
    for (let n = 0; n <= 10; n++) { const p = stroke.getPointAtLength((long * n) / 10); written.push({ at: at + (lasts * n) / 10, where: [kx - shut.e + p.x * sheetUnit, ky - shut.f + p.y * sheetUnit] }); }
    at += lasts + 130;
  });
  track(part('saved'), change(at, 200, { opacity: 0 }, { opacity: 1 }));

  // The gesture. The curve is moved, never redrawn; past zero the roots are gone.
  const moments = gesture();
  const grabbed = moments[0]!.at;
  track(part('vertex'), moments.map((m) => ({ transform: `translate(${px(m.x)}px, ${py(m.y)}px)`, at: m.at })));
  for (const [name, i] of [['root-a', 0], ['root-b', 1]] as const) {
    track(part(name), moments.map((m) => ({ transform: `translate(${px(m.roots[i] ?? m.roots[0] ?? m.x)}px, ${py(0)}px)`, opacity: m.roots.length ? 1 : 0, at: m.at })));
  }
  const loose = moments.at(-1)!.at + 150;
  track(part('halo'), [{ opacity: 0, at: grabbed - 150 }, { opacity: 0.35, at: grabbed }, { opacity: 0.35, at: loose }, { opacity: 0, at: loose + 200 }]);
  /** One text after another in the same place. */
  const turns = (name: string, starts: readonly number[]) => starts.forEach((start, i) => {
    const end = starts[i + 1];
    track(part(`${name}-${i}`), [...(i ? change(start, 160, { opacity: 0 }, { opacity: 1 }) : [{ opacity: 1, at: 0 }]), ...(end ? change(end - 160, 160, { opacity: 1 }, { opacity: 0 }) : [])]);
  });
  turns('reading', READINGS.map((r) => r.from));
  track(part('goal'), change(loose, 260, { opacity: 0 }, { opacity: 1 }));

  // A question answered: the choice, the line under it, and the verdict.
  const answer = (chosen: number, told: number, suffix = '') => {
    track(part(`radio${suffix}`), change(chosen, 160, { transform: 'scale(0)' }, { transform: 'none' }));
    track(part(`ink${suffix}`), change(told, 420, { opacity: 1, clipPath: 'inset(-10px 100% -10px 0)' }, { opacity: 1, clipPath: 'inset(-10px -10px -10px 0)' }));
    track(part(`verdict${suffix}`), change(told + 50, 320, { opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }));
  };
  answer(24400, 25700);
  track(part('ask'), change(25650, 120, { opacity: 1 }, { opacity: 0 }, 'ease-out'));

  // The laboratory: one step of a leg at a time, and the three squares with it.
  const { unit: u, x: ox, y: oy } = TRIANGLE;
  const STEP = 420;
  const shapes: [string, (a: number, b: number) => string][] = [
    ['square-a', (a) => `translate(${ox}px, ${oy}px) scale(${a})`], ['square-b', (_a, b) => `translate(${ox}px, ${oy}px) scale(${b})`],
    ['square-c', tilted], ['triangle', (a, b) => `translate(${ox}px, ${oy}px) scale(${a}, ${b})`],
    ['leg-a', (a) => `translate(${ox + a * u}px, ${oy}px)`], ['leg-b', (_a, b) => `translate(${ox}px, ${oy - b * u}px)`],
  ];
  for (const [name, shape] of shapes) {
    const frames: Frame[] = [{ transform: shape(LEGS[0].a, LEGS[0].b), at: 0 }];
    for (let i = 1; i < LEGS.length; i++) for (let n = 0; n <= 10; n++) {
      const [a, b] = [LEGS[i - 1]!, LEGS[i]!];
      const t = 1 - (1 - n / 10) ** 3;
      frames.push({ transform: shape(a.a + (b.a - a.a) * t, a.b + (b.b - a.b) * t), at: b.at + (STEP * n) / 10 });
    }
    track(part(name), frames);
  }
  turns('areas', LEGS.map((l) => l.at + STEP / 2));
  turns('says', LEGS.map((l) => l.at + STEP / 2));
  track(part('mission'), change(LEGS.at(-1)!.at + STEP, 260, { opacity: 0 }, { opacity: 1 }));

  // The review: what is due is asked again, and the page goes to it.
  const due = middle(part('due'));
  track(part('review'), change(35000, 600, to(0, 0), to(0, due), MOVE));
  track(part('due'), change(35000, 380, { opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }));
  answer(36300, 36450, '-b');

  // What the week shows of all this.
  track(part('strike'), change(38900, 420, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }, 'linear'));
  track(part('bar'), change(39500, 900, { transform: 'scaleX(0.25)' }, { transform: 'scaleX(0.375)' }));
  track(part('count-a'), change(39900, 120, { opacity: 1 }, { opacity: 0 }));
  track(part('count-b'), change(39900, 120, { opacity: 0 }, { opacity: 1 }));

  // The hand goes where a person would, and presses.
  const spot = (name: string, x = 0.5, y = 0.6) => within(place(name), x, y);
  /** Where a point of a drawing is in the window. */
  const on = (svg: SVGSVGElement, dy = 0) => { const [x, y] = within(svg, 0, 0); const box = svg.viewBox.baseVal; const z = svg.getBoundingClientRect().width / scale() / box.width; return (a: number, b: number): [number, number] => [x + (a - box.x) * z, y + dy + (b - box.y) * z]; };
  const held = on(stage, down);
  const bench = on(part<SVGSVGElement>('bench'));
  const start: [number, number] = [frame.offsetWidth * 0.62, frame.offsetHeight * 0.86];
  const legA = (i: number) => bench(ox + LEGS[i]!.a * u, oy);
  const legB = (i: number) => bench(ox, oy - LEGS[i]!.b * u);
  const stops: [number, number, [number, number]][] = [ // leaves, arrives, where
    [500, 1400, spot('gerar')], [4100, 5100, spot('tarefa')], [6200, 6900, start], [8200, 8950, spot('anotar')], [9700, 10400, start],
    [written[0]!.at - 400, written[0]!.at - 20, written[0]!.where], [written.at(-1)!.at + 200, written.at(-1)!.at + 800, start],
    [chart + 900, grabbed - 160, held(px(moments[0]!.x), py(moments[0]!.y))], [21950, 22420, spot('desafios')], [23400, 24300, spot('opcao', 0.12)], [24700, 25500, spot('responder')],
    [27000, 27800, spot('laboratorio')], [28500, 29400, legA(0)], [LEGS[1].at, LEGS[1].at + 160, legA(1)], [30300, 31000, legB(1)], [LEGS[2].at, LEGS[2].at + 160, legB(2)],
    [32400, 33200, spot('revisao')], [34000, 34750, spot('vencidas')], [35350, 36200, [spot('opcao-b', 0.12)[0], spot('opcao-b')[1] + due]], [37000, 37800, spot('progresso')], [38300, 39100, start],
  ];
  const way: Frame[] = [{ ...to(...start), at: 0 }];
  let last = start;
  const along = (points: { at: number; where: [number, number] }[]) => { for (const p of points) way.push({ ...to(...p.where), at: p.at }); last = points.at(-1)!.where; };
  stops.forEach(([leaves, arrives, where], i) => {
    way.push({ ...to(...last), at: leaves, easing: MOVE }, { ...to(...where), at: arrives });
    last = where;
    if (i === 5) along(written);
    if (i === 7) along(moments.map((m) => ({ at: m.at, where: held(px(m.x), py(m.y)) })));
  });
  track(part('hand'), way);
  const press: Frame[] = [{ transform: 'none', at: 0 }];
  for (const t of [1560, 5400, 9080, 22520, 24380, 25600, 27900, LEGS[1].at - 60, LEGS[2].at - 60, 33290, 34860, 36290, 37890]) press.push({ transform: 'none', at: t - 120 }, { transform: 'scale(0.78)', at: t }, { transform: 'none', at: t + 160 });
  track(part('hand').firstElementChild!, press);

  root.toggleAttribute('data-ready', true);
  bars.forEach((bar, i) => track(bar, change(SCENES[i]!.at, (SCENES[i + 1]?.at ?? TOTAL) - SCENES[i]!.at, { transform: 'scaleX(0)' }, { transform: 'none' }, 'linear')));
  seek(now);
}

const controls = root.querySelector<HTMLElement>('[data-demo-controls]')!;
const button = root.querySelector<HTMLButtonElement>('[data-demo-play]')!;
const scenes = [...controls.querySelectorAll<HTMLButtonElement>('[data-demo-scene]')];
const bars = scenes.map((s) => s.querySelector('i')!);
const wall = root.querySelector<HTMLElement>('[data-demo-wall]')!;
const floods = [...root.querySelectorAll<HTMLElement>('[data-flood]')];
const says = [...root.querySelectorAll<HTMLElement>('[data-demo-says]')];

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
  says.forEach((line, n) => { line.hidden = n !== i; });
  wall.dataset['hue'] = SCENES[i]!.hue;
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
button.hidden = false;
let width = 0;
// The text's own width decides where things are: measured after the fonts, and again whenever the window's changes.
void document.fonts.ready.then(() => {
  want(wanted);
  new ResizeObserver(() => { if (frame.offsetWidth !== width) { const first = !width; width = frame.offsetWidth; build(); if (first && still.matches) seek(told(0)); } }).observe(frame);
});
