// The paper of a sheet as SVG, for what leaves the notebook. On screen it is a background (editor.css).
import type { Paper } from '../model.ts';
import type { Box } from './types.ts';

export function paperSvg(paper: Paper, gap: number, [l, t, r, b]: Box, color: { sheet: string; rule: string; dot: string }): string {
  const area = `x="${l}" y="${t}" width="${r - l}" height="${b - t}"`;
  const sheet = `<rect ${area} fill="${color.sheet}"/>`;
  if (paper === 'plain') return sheet;
  const cell = paper === 'dots' ? `<circle cx="${gap / 2}" cy="${gap / 2}" r="1" fill="${color.dot}"/>` : `<path d="M0 ${gap - 0.5}H${gap}${paper === 'grid' ? `M${gap - 0.5} 0V${gap}` : ''}" stroke="${color.rule}" stroke-width="1"/>`;
  return `<defs><pattern id="p" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse">${cell}</pattern></defs>${sheet}<rect ${area} fill="url(#p)"/>`;
}
