// Writes each face of Orbit as a file of its own, from the one drawing (src/lib/code/orbit.ts): node --experimental-strip-types scripts/orbit.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { FILES, svgOf } from '../src/lib/code/orbit.ts';

const at = new URL('../src/assets/brand/orbit/', import.meta.url);
mkdirSync(at, { recursive: true });
for (const name of FILES) writeFileSync(new URL(`orbit-${name}.svg`, at), svgOf(name));
