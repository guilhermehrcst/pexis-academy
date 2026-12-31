// What a colour token is worth in each theme, following var(): tokens.css declares, global.css and notes.css name.
import { readFileSync } from 'node:fs';

const read = (path: string): string => readFileSync(new URL(`../src/styles/${path}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const sheets = [read('tokens.css'), read('global.css'), read('notes.css')];
const declared = (dark: boolean): Map<string, string> => {
  const out = new Map<string, string>();
  for (const css of sheets) for (const [, selector, body] of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    if (!/:root/.test(selector!) || selector!.includes("data-theme='dark'") !== dark) continue;
    for (const [, name, value] of body!.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) out.set(name!, value!.trim());
  }
  return out;
};
const [light, night] = [declared(false), declared(true)];
export type Theme = 'light' | 'dark';
export function token(name: string, theme: Theme = 'light'): string {
  const value = (theme === 'dark' ? night.get(name) : undefined) ?? light.get(name);
  const to = /^var\(--([a-z0-9-]+)\)$/.exec(value ?? '')?.[1];
  if (to) return token(to, theme);
  if (!value || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`--${name} is not a colour: ${value}`);
  return value.toLowerCase();
}
