// The race against the wind (src/components/museum/volume/Wind.astro): what two speeds give, on a ruler of an hour with the limit in the middle.
import { needed, trip } from '../../lib/museum/wind.ts';
import { reduced } from '../notes/motion.ts';
import { msg } from '../../i18n/words/museum.ts';
import { intl } from '../../i18n/core.ts';
import type { Model } from './rooms.ts';
/** Where the ship is at each end of the drawing, in its units; and what an hour of the prize lasts here. */
const [HERE, TOWER, AN_HOUR] = [150, 940, 9000];
export function start(page: HTMLElement): Model {
  const root = page.querySelector<HTMLElement>('[data-wind]')!;
  const input = (name: string): HTMLInputElement => root.querySelector<HTMLInputElement>(`[data-in="${name}"]`)!;
  const [air, wind] = [input('air'), input('wind')];
  const says = (name: string): HTMLElement => root.querySelector<HTMLElement>(`[data-tells="${name}"]`)!;
  const ship = root.querySelector<SVGGElement>('[data-ship]')!;
  const blade = root.querySelector<SVGPathElement>('[data-blade]')!;
  const speed = (v: number): string => msg('unit.speed', { value: intl.number(v, { maximumFractionDigits: 1 }) });
  const minutes = (v: number): string => (Number.isFinite(v) ? msg('unit.minutes', { value: intl.number(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }) : '–');
  let flight: Animation[] = [];
  const land = (): void => { for (const a of flight) a.cancel(); flight = []; };
  function draw(): void {
    land();
    const now = trip(air.valueAsNumber, wind.valueAsNumber);
    says('air').textContent = speed(air.valueAsNumber);
    says('wind').textContent = speed(wind.valueAsNumber);
    for (const k of ['out', 'back', 'total'] as const) says(k).textContent = minutes(now[k]);
    says('needed').textContent = speed(needed(wind.valueAsNumber));
    const fate = msg(!Number.isFinite(now.back) ? 'wind.never' : now.inTime ? 'wind.yes' : 'wind.no');
    if (says('fate').textContent !== fate) says('fate').textContent = fate;
    root.style.setProperty('--out', String(Math.min(1, now.out / 60)));
    root.style.setProperty('--back', String(Math.max(0, Math.min(1 - now.out / 60, now.back / 60))));
    root.style.setProperty('--wind', String(wind.valueAsNumber / 40));
    root.dataset['fate'] = now.inTime ? 'yes' : 'no';
  }
  /** Out and back, each in its own time. A ship that the wind holds is seen held, and the flight ends at the hour. */
  function fly(): void {
    land();
    if (reduced()) return;
    const now = trip(air.valueAsNumber, wind.valueAsNumber);
    const [out, back] = [(now.out / 60) * AN_HOUR, (Math.min(now.back, 60) / 60) * AN_HOUR];
    const whole = out + back;
    const reached = Number.isFinite(now.back) ? TOWER - (TOWER - HERE) * Math.min(1, 60 / now.back) : TOWER;
    flight = [
      ship.animate([{ transform: `translateX(${HERE}px)` }, { transform: `translateX(${TOWER}px)`, offset: out / whole }, { transform: `translateX(${reached}px)` }], { duration: whole }),
      blade.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.1)' }, { transform: 'scaleY(1)' }], { duration: 220, iterations: whole / 220 }),
    ];
  }
  root.addEventListener('input', draw);
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-fly], [data-wind-of]');
    if (!b) return;
    if (b.matches('[data-fly]')) { fly(); return; }
    wind.value = b.dataset['windOf']!;
    draw();
  });
  for (const el of root.querySelectorAll<HTMLElement>('[data-desk], [data-rail]')) el.hidden = false;
  draw();
  return { seen: (on) => { if (!on) land(); } };
}
