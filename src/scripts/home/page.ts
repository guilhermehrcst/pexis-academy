// What answers on the Home besides the title, the demonstration and the disciplines: the courses that come in, PCode, the three routes,
// and the network of the end. Each is optional: without script everything is in its place, still. Nothing is stored here and nothing
// is sent.
import { first, still } from './seen.ts';

// The courses come in one after the other. How long and how far apart is said where they are laid out (src/styles/home.css).
const row = document.querySelector<HTMLElement>('[data-courses]')!;
const cards = [...row.children] as HTMLElement[];
cards.forEach((card, i) => card.style.setProperty('--i', String(i)));
first(row, cards, () => row.toggleAttribute('data-enter', true));

// PCode: the first time it is seen, its button is pressed and the console answers, line after line.
const pcode = document.querySelector<HTMLElement>('[data-pcode-panel]')!;
const said = [...pcode.querySelectorAll<HTMLElement>('[data-out]')];
first(pcode.querySelector('.console')!, said, () => {
  pcode.querySelector('[data-run]')!.animate([{ transform: 'none' }, { transform: 'scale(0.94)' }, { transform: 'none' }], { delay: 350, duration: 260, easing: 'ease-out' });
  said.forEach((line, i) => line.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 720 + i * 110, duration: 140, easing: 'ease-out', fill: 'backwards' }));
});

// The routes: the line is drawn from stop to stop the first time it is seen, and the details of the stops open where they are.
const ready = document.querySelector<HTMLElement>('.ready')!;
for (const route of ready.querySelectorAll<HTMLElement>('.route')) {
  const more = route.querySelector<HTMLButtonElement>('[data-route-more]')!;
  more.hidden = false;
  more.addEventListener('click', () => { const open = more.getAttribute('aria-expanded') !== 'true'; more.setAttribute('aria-expanded', String(open)); route.toggleAttribute('data-open', open); });
  const line = route.querySelector<SVGSVGElement>('.line')!;
  const stops = [...route.querySelectorAll<HTMLElement>('.n')];
  const DRAWS = 1000;
  first(route, [line, ...stops], () => {
    line.animate([{ clipPath: 'inset(-10px 100% -10px 0)' }, { clipPath: 'inset(-10px 0 -10px 0)' }], { duration: DRAWS, easing: 'linear' });
    stops.forEach((stop, i) => stop.animate([{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'none' }], { delay: (DRAWS * (i + 0.5)) / stops.length - 60, duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }));
  });
}

// The network of the end is drawn by a script of its own, which comes when its place is near. Until then, and wherever it cannot be drawn,
// there is the still that came with the page. Only what is below the window waits to be played, so nothing already seen disappears.
const neural = document.querySelector<HTMLElement>('[data-neural]')!;
const drawing = neural.querySelector('svg')!;
const show = (): void => { drawing.style.visibility = ''; };
if (!still.matches && neural.getBoundingClientRect().top >= innerHeight) drawing.style.visibility = 'hidden';
const near = new IntersectionObserver((entries) => {
  if (!entries.at(-1)!.isIntersecting) return;
  near.disconnect();
  // A slow connection does not leave the place empty.
  const late = setTimeout(show, 4000);
  import('./neural.ts').then(({ start }) => start(neural, drawing.style.visibility === 'hidden')).catch(show).finally(() => clearTimeout(late));
}, { rootMargin: '100% 0px' });
near.observe(neural);
