// The motion system, to touch: the line that becomes another, and the three springs side by side.
import { SPRINGS } from '../../lib/notes/spring.ts';
import type { TracoId } from '../../lib/notes/traco.ts';
import { springs } from './motion.ts';
import { liveTraco } from './traco.ts';

const art = liveTraco(document.querySelector<SVGSVGElement>('[data-traco]')!);
const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-shape]')];
for (const b of buttons) b.addEventListener('click', () => { art.to(b.dataset['shape'] as TracoId); for (const o of buttons) o.setAttribute('aria-pressed', String(o === b)); });

const tracks = [...document.querySelectorAll<HTMLElement>('[data-spring]')].map((dot) => springs([0], SPRINGS[dot.dataset['spring'] as keyof typeof SPRINGS], ([x]) => { dot.style.transform = `translateX(${x! * (dot.parentElement!.clientWidth - dot.offsetWidth)}px)`; }, undefined, 0.001));
let there = false;
const push = document.querySelector<HTMLButtonElement>('[data-push]')!;
push.hidden = false;
push.addEventListener('click', () => { there = !there; for (const t of tracks) t.to([there ? 1 : 0]); });
