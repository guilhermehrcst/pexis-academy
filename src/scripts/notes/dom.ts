// SVG, icons and mathematics as nodes. Text goes in as text; nothing here parses markup.
import { ICONS, type IconId } from '../../lib/notes/icons.ts';
import type { MathNode } from '../../lib/notes/math.ts';

const SVG = 'http://www.w3.org/2000/svg';
const MATHML = 'http://www.w3.org/1998/Math/MathML';
type Child = Node | string | number | null | false;

export function s<K extends keyof SVGElementTagNameMap>(tag: K, props: Record<string, string | number> = {}, ...children: Child[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, String(v));
  for (const c of children) if (c !== null && c !== false) el.append(typeof c === 'number' ? String(c) : c);
  return el;
}
export const icon = (name: IconId): SVGSVGElement => s('svg', { class: 'ico', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, s('path', { d: ICONS[name] }));

export function mathElement(node: MathNode): Element {
  const el = document.createElementNS(MATHML, node.tag);
  for (const [k, v] of Object.entries(node.attrs ?? {})) if (k !== 'data-group') el.setAttribute(k, v);
  if (node.text !== undefined) el.textContent = node.text;
  else for (const child of node.children ?? []) el.append(mathElement(child));
  return el;
}
