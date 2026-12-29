// What every Notes+ script shares: the store, internal links that survive the GitHub Pages base path, a tiny
// DOM builder (text is always text, never HTML) and the storage warnings.
import { BACKUP_KEY, createStore, DATA_KEY, type StorageLike } from '../../lib/study/store.ts';

const storage = ((): StorageLike | null => {
  try {
    const s = window.localStorage;
    s.setItem('paulex.probe', '1');
    s.removeItem('paulex.probe');
    return s;
  } catch {
    // Full storage can still be read: losing the history view would be worse than failing a write.
    try { return window.localStorage.getItem(DATA_KEY) !== null ? window.localStorage : null; } catch { return null; }
  }
})();

export const store = createStore(storage);

/** The home link is rewritten at build time with the site's base path: every other link starts from it. */
const base = (document.querySelector('a[data-brand]')?.getAttribute('href') ?? '/').replace(/\/$/, '');
export const url = (path: string): string => base + path;

type Child = Node | string | number | false | null | undefined;
type Props = Record<string, unknown>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value as EventListener);
    else if (key === 'class') el.className = String(value);
    else if (key in el && typeof value !== 'string') (el as unknown as Props)[key] = value;
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat()) if (child !== false && child !== null && child !== undefined) el.append(typeof child === 'number' ? String(child) : child);
  return el;
}

export const meter = (label: string, value: number, max: number): HTMLElement =>
  h('div', { class: 'st-meter', role: 'meter', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(Math.min(value, max)) },
    h('i', { style: `width:${max > 0 ? Math.min(100, (value / max) * 100) : 0}%` }));

export const dateTime = (at: number): string => new Date(at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function banner(): void {
  const el = document.querySelector<HTMLElement>('[data-st-banner]');
  if (!el) return;
  const text = {
    ok: '',
    recovered: 'Parte dos dados salvos estava corrompida. Guardamos uma cópia do original neste navegador e seguimos com o que estava íntegro.',
    unavailable: 'Este navegador não está permitindo salvar (modo privado, bloqueio ou falta de espaço). O que você fizer agora será perdido ao sair da página.',
    future: 'Os dados salvos vieram de uma versão mais nova da Paulex Edu. Para não apagá-los, nada será gravado: recarregue a página.',
  }[store.status()];
  el.textContent = text;
  el.hidden = !text;
}

/** Draws now, and again when another tab changes the record or the student comes back to this one. */
export function mount(render: () => void): void {
  const draw = () => { render(); banner(); };
  draw();
  window.addEventListener('storage', (e) => { if (e.key === DATA_KEY || e.key === BACKUP_KEY || e.key === null) draw(); });
}

export const saveWarning = (saved: boolean): void => { if (!saved) banner(); };
