// The gold foil: forty particles at a time go through an atom, each leaving its way. With less motion asked for, the ways are drawn at once.
import { aside, countOf, shoot, type Atom, type Count, type Shot } from '../../lib/museum/scatter.ts';
import { intl } from '../../i18n/core.ts';
import { reduced } from '../notes/motion.ts';
import type { Model } from './rooms.ts';
export function start(room: HTMLElement): Model {
  const root = room.querySelector<HTMLElement>('[data-atom]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-foil]')!;
  const ctx = canvas.getContext('2d')!;
  let atom: Atom = 'nucleus', fired = 0, flying: { shot: Shot; from: number; counted: boolean }[] = [], began = 0, frame = 0, seen = false, clock = 0;
  const count: Record<Count, number> = { through: 0, turned: 0, back: 0 };
  const say = (): void => { for (const k of ['through', 'turned', 'back'] as const) root.querySelector(`[data-counted="${k}"]`)!.textContent = intl.number(count[k]); };
  const SPEED = 170;
  function draw(): void {
    const { clientWidth: w, clientHeight: tall } = canvas;
    if (!w) return;
    const dpr = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(tall * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(tall * dpr); }
    const css = getComputedStyle(root);
    const ink = (name: string): string => css.getPropertyValue(name).trim();
    const unit = tall / 2.5;
    ctx.setTransform(dpr * unit, 0, 0, dpr * unit, (w * dpr) / 2, (tall * dpr) / 2);
    ctx.clearRect(-20, -20, 40, 40);
    ctx.lineWidth = 1.4 / unit;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7);
    if (atom === 'spread') { ctx.fillStyle = ink('--wash-carmine'); ctx.fill(); }
    ctx.strokeStyle = ink('--interactive-border'); ctx.stroke();
    if (atom === 'nucleus') { ctx.fillStyle = ink('--brand-red'); ctx.beginPath(); ctx.arc(0, 0, 0.035, 0, 7); ctx.fill(); }
    const colour = { through: ink('--text-muted'), turned: ink('--pen-royal'), back: ink('--pen-carmine') };
    for (const f of flying) {
      const at = Math.min(f.shot.path.length - 1, Math.floor((clock - f.from) * SPEED));
      if (at < 1) continue;
      const kind = countOf(f.shot.angle);
      ctx.strokeStyle = colour[kind];
      ctx.globalAlpha = kind === 'through' ? 0.45 : 0.9;
      ctx.beginPath();
      for (let i = 0; i <= at; i += 2) { const p = f.shot.path[i]!; if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (at < f.shot.path.length - 1) { const p = f.shot.path[at]!; ctx.fillStyle = colour[kind]; ctx.beginPath(); ctx.arc(p.x, p.y, 3 / unit, 0, 7); ctx.fill(); }
      else if (!f.counted) { f.counted = true; count[kind]++; }
    }
  }
  function step(now: number): void {
    clock += Math.min(now - began, 100) / 1000;
    began = now;
    draw(); say();
    frame = flying.some((f) => !f.counted) && seen ? requestAnimationFrame(step) : 0;
  }
  const run = (): void => { cancelAnimationFrame(frame); if (seen && flying.some((f) => !f.counted)) { began = performance.now(); frame = requestAnimationFrame(step); } else draw(); };
  function clear(): void { flying = []; fired = 0; count.through = count.turned = count.back = 0; say(); run(); }
  root.querySelector('[data-fire]')!.addEventListener('click', () => {
    // More than a few hundred ways would be one blot.
    if (flying.length >= 240) clear();
    const still = reduced();
    for (let i = 0; i < 40; i++) flying.push({ shot: shoot(aside(fired++), atom), from: still ? -1e6 : clock + i * 0.05, counted: false });
    run();
  });
  root.querySelector('[data-clear]')!.addEventListener('click', clear);
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-kind]');
    if (!b) return;
    atom = b.dataset['kind'] === 'spread' ? 'spread' : 'nucleus';
    for (const x of root.querySelectorAll('[data-kind]')) x.setAttribute('aria-pressed', String(x === b));
    clear();
  });
  root.querySelector<HTMLElement>('[data-desk]')!.hidden = false;
  new ResizeObserver(() => draw()).observe(canvas);
  new MutationObserver(() => draw()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return { seen: (on) => { seen = on; run(); } };
}
