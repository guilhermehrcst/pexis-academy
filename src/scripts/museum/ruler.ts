import { msg } from '../../i18n/words/museum.ts';
import { intl } from '../../i18n/core.ts';
import type { Model } from './rooms.ts';
export function start(room: HTMLElement): Model {
  const root = room.querySelector<HTMLElement>('[data-ruler]')!;
  const tall = root.querySelector<HTMLInputElement>('[data-tall]')!;
  const draw = (): void => {
    const own = tall.valueAsNumber;
    root.querySelector('[data-height]')!.textContent = msg('unit.metres', { value: intl.number(own, { minimumFractionDigits: 2 }) });
    for (const li of root.querySelectorAll<HTMLElement>('li')) {
      const n = Number(li.dataset['metres']) / own;
      li.style.setProperty('--each', `${(100 / n).toFixed(3)}%`);
      li.querySelector('[data-people]')!.textContent = msg('ruler.people', { count: Math.round(n) });
    }
  };
  tall.addEventListener('input', draw);
  root.querySelector<HTMLElement>('[data-desk]')!.hidden = false;
  root.dataset['on'] = '';
  draw();
  return { seen: () => {} };
}
