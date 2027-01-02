// Writes each state of Orbit as a file of its own, from the one drawing (src/lib/code/orbit.ts): node --experimental-strip-types scripts/orbit.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { MOODS, svgOf } from '../src/lib/code/orbit.ts';

const at = new URL('../src/assets/brand/orbit/', import.meta.url);
mkdirSync(at, { recursive: true });
for (const mood of MOODS) writeFileSync(new URL(`orbit-${mood}.svg`, at), svgOf(mood));
