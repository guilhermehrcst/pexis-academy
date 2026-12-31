// The balloon: its size follows its volume, and it stands where its weight leaves it.
import { fate, LIFT, type Gas } from '../../lib/museum/buoyancy.ts';
import { msg } from '../../i18n/words/museum.ts';
import { intl } from '../../i18n/core.ts';
import type { Model } from './rooms.ts';
export function start(room: HTMLElement): Model {
  const root = room.querySelector<HTMLElement>('[data-balloon]')!;
  const input = <T extends HTMLInputElement | HTMLSelectElement>(name: string): T => root.querySelector<T>(`[data-in="${name}"]`)!;
  const [volume, load, gas] = [input<HTMLInputElement>('volume'), input<HTMLInputElement>('load'), input<HTMLSelectElement>('gas')];
  const says = (name: string): HTMLElement => root.querySelector<HTMLElement>(`[data-says="${name}"]`)!;
  const kilos = (v: number): string => msg('unit.kilos', { value: intl.number(Math.abs(v), { maximumFractionDigits: 0 }) });
  const [craft, envelope, rope] = [root.querySelector<SVGGElement>('[data-craft]')!, root.querySelector<SVGGElement>('[data-envelope]')!, root.querySelector<SVGPathElement>('[data-rope]')!];
  const names = { up: msg('balloon.up'), level: msg('balloon.level'), down: msg('balloon.down') };
  function draw(): void {
    const kind = (Object.hasOwn(LIFT, gas.value) ? gas.value : 'hydrogen') as Gas;
    const now = fate(volume.valueAsNumber, load.valueAsNumber, kind);
    says('volume').textContent = msg('unit.volume', { value: intl.number(volume.valueAsNumber) });
    says('load').textContent = kilos(load.valueAsNumber);
    says('lift').textContent = kilos(now.lift);
    says('spare').textContent = kilos(now.spare);
    root.querySelector('[data-spare-name]')!.textContent = msg(now.spare < 0 ? 'balloon.missing' : 'balloon.spare');
    // Said once it changes, not at each kilogram.
    if (says('fate').textContent !== names[now.fate]) says('fate').textContent = names[now.fate];
    const size = 0.95 * Math.cbrt(volume.valueAsNumber / 700);
    const bottom = -40 - 70 * size;
    envelope.setAttribute('transform', `translate(0 ${bottom.toFixed(1)}) scale(${size.toFixed(3)})`);
    const neck = (bottom + 70 * size).toFixed(1);
    rope.setAttribute('d', `M-9-22 ${(-16 * size).toFixed(1)} ${neck}M9-22 ${(16 * size).toFixed(1)} ${neck}`);
    const height = now.fate === 'down' ? 0 : now.fate === 'level' ? 14 : Math.min(200 - 132 * size - 40, 22 + now.spare * 0.9);
    craft.style.transform = `translate(120px, ${(246 - Math.max(0, height)).toFixed(1)}px)`;
    root.dataset['fate'] = now.fate;
  }
  root.addEventListener('input', draw);
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-craft-of]');
    if (!b) return;
    volume.value = b.dataset['volume']!; load.value = b.dataset['load']!; gas.value = b.dataset['gas']!;
    draw();
  });
  root.querySelector<HTMLElement>('[data-desk]')!.hidden = false;
  draw();
  return { seen: () => {} };
}
