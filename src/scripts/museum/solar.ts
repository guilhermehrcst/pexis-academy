// The planets in motion. One clock moves them all; the drawing only changes where each one is.
import { AU, dot, laps, orbit, PLANETS, SCALES, type Planet, type PlanetId, type Scale } from '../../lib/museum/solar.ts';
import { intl } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/museum.ts';
import { h } from '../study/app.ts';
import { pen, type IconId } from '../../lib/notes/icons.ts';
import type { Model } from './rooms.ts';

const NAME: Readonly<Record<PlanetId, string>> = {
  mercurio: msg('planet.mercurio'), venus: msg('planet.venus'), terra: msg('planet.terra'), marte: msg('planet.marte'), jupiter: msg('planet.jupiter'), saturno: msg('planet.saturno'), urano: msg('planet.urano'), netuno: msg('planet.netuno'),
};
const round = (value: number, digits = 0): string => intl.number(value, { maximumFractionDigits: digits });
const yearOf = (p: Planet): string => (p.year < 700 ? msg('unit.days', { value: round(p.year, 1) }) : msg('unit.years', { value: round(p.year / 365.25, 1) }));
function dayOf(p: Planet): string {
  const value = p.day > 99 ? msg('unit.days', { value: round(p.day / 24) }) : msg('unit.hours', { value: round(p.day, 1) });
  return p.backwards ? msg('unit.backwards', { value }) : value;
}

export function start(room: HTMLElement): Model {
  const root = room.querySelector<HTMLElement>('[data-solar]')!;
  const $ = <T extends Element>(s: string): T => root.querySelector<T>(s)!;
  const sky = $<SVGSVGElement>('[data-sky]');
  const parts = PLANETS.map((planet) => ({ planet, g: sky.querySelector<SVGGElement>(`[data-planet="${planet.id}"]`)!, path: sky.querySelector<SVGPathElement>(`[data-orbit="${planet.id}"]`)! }));
  for (const t of root.querySelectorAll<SVGTextElement>('svg [data-planet] text')) t.textContent = NAME[t.parentElement!.dataset['planet'] as PlanetId];
  let days = 0, speed = 10, scale: Scale = 'close', chosen: PlanetId = 'terra', playing = false, visible = false, last = 0, frame = 0, saidLaps = -1;
  const [out, facts, play] = [$<HTMLOutputElement>('[data-days]'), $<HTMLElement>('[data-facts]'), $<HTMLButtonElement>('[data-play]')];
  const picked = (): Planet => PLANETS.find((p) => p.id === chosen)!;

  function drawOrbits(): void { for (const { planet, path, g } of parts) { const d = orbit(planet, scale); path.setAttribute('d', d); g.toggleAttribute('data-away', !d); } sky.dataset['scale'] = scale; }
  function drawPlanets(): void {
    for (const { planet, g } of parts) { const at = dot(planet, days, scale); if (at) g.setAttribute('transform', `translate(${at.x.toFixed(2)} ${at.y.toFixed(2)})`); }
    out.textContent = msg('solar.days', { count: Math.floor(days) });
    const n = laps(picked(), days);
    if (n !== saidLaps) { saidLaps = n; facts.querySelector('[data-laps]')!.textContent = msg('solar.laps', { count: n }); }
  }
  function drawFacts(): void {
    const p = picked();
    const row = (name: string, value: string) => h('div', {}, h('dt', {}, name), h('dd', {}, value));
    const away = scale === 'near' && p.au > 1.8;
    facts.replaceChildren(
      h('div', { class: 'mu-name' }, h('dt', {}, NAME[p.id]), h('dd', {}, h('span', { 'data-laps': '' }), away ? ` (${msg('solar.outside')})` : '')),
      row(msg('solar.diameter'), msg('unit.km', { value: round(p.diameter) })), row(msg('solar.distance'), msg('unit.mkm', { value: round(p.au * AU) })),
      row(msg('solar.year'), yearOf(p)), row(msg('solar.day'), dayOf(p)), row(msg('solar.light'), msg('unit.minutes', { value: round(p.light, 1) })), row(msg('solar.mass'), round(p.mass, 3)));
    saidLaps = -1;
    for (const b of root.querySelectorAll<HTMLElement>('[data-pick]')) b.setAttribute('aria-pressed', String(b.dataset['pick'] === chosen));
    for (const { planet, g, path } of parts) { g.toggleAttribute('data-chosen', planet.id === chosen); path.toggleAttribute('data-chosen', planet.id === chosen); }
    drawPlanets();
  }
  function step(now: number): void {
    // A tab that was away comes back where it was, not years later.
    days += (Math.min(now - last, 100) / 1000) * speed;
    last = now;
    drawPlanets();
    frame = requestAnimationFrame(step);
  }
  function run(): void {
    cancelAnimationFrame(frame);
    if (playing && visible) { last = performance.now(); frame = requestAnimationFrame(step); }
  }
  function setPlaying(on: boolean): void {
    playing = on;
    const icon: IconId = on ? 'pause' : 'play';
    const path = play.querySelector('path')!;
    for (const name of path.getAttributeNames()) path.removeAttribute(name);
    for (const [k, v] of Object.entries(pen(icon))) if (v !== undefined) path.setAttribute(k, String(v));
    play.querySelector('span')!.textContent = msg(on ? 'solar.pause' : 'solar.play');
    run();
  }
  play.addEventListener('click', () => setPlaying(!playing));
  $('[data-restart]').addEventListener('click', () => { days = 0; drawPlanets(); });
  $('[data-speed]').addEventListener('change', (e) => { speed = Number((e.target as HTMLSelectElement).value); });
  $('[data-scale]').addEventListener('change', (e) => { const v = (e.target as HTMLSelectElement).value; scale = SCALES.find((s) => s === v) ?? 'close'; drawOrbits(); drawFacts(); });
  const pick = (id: string | undefined): void => { const p = PLANETS.find((x) => x.id === id); if (p) { chosen = p.id; drawFacts(); } };
  root.addEventListener('click', (e) => { const el = (e.target as Element).closest<HTMLElement | SVGElement>('[data-pick], [data-sky] [data-planet]'); if (el) pick(el.dataset['pick'] ?? el.dataset['planet']); });
  // Out of the screen, it rests.
  let onScreen = true, on = false;
  new IntersectionObserver(([e]) => { onScreen = e!.isIntersecting; visible = on && onScreen; run(); }).observe(sky);
  $<HTMLElement>('[data-desk]').hidden = false;
  drawFacts();
  return { seen: (v) => { on = v; visible = on && onScreen; run(); } };
}
