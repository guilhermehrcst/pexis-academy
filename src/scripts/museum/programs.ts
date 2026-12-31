// A step chosen is seen in the four programs at once.
import type { Model } from './rooms.ts';
export function start(room: HTMLElement): Model {
  const root = room.querySelector<HTMLElement>('[data-programs]')!;
  const steps = root.querySelector<HTMLElement>('[data-desk]')!;
  steps.hidden = false;
  steps.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-step]');
    if (!b) return;
    const on = b.getAttribute('aria-pressed') !== 'true';
    for (const x of steps.querySelectorAll('[data-step]')) x.setAttribute('aria-pressed', String(on && x === b));
    for (const l of root.querySelectorAll<HTMLElement>('[data-line]')) l.toggleAttribute('data-lit', on && l.dataset['line'] === b.dataset['step']);
  });
  return { seen: () => {} };
}
