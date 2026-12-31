// The museum draws things in their own colours, the same in either theme (src/styles/museum.css): what is written over them is measured here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast } from '../../src/lib/contrast.ts';

const block = /:root\[data-museum\] \{([\s\S]*?)\n\}/.exec(readFileSync('src/styles/museum.css', 'utf8'))![1]!;
const six = (hex: string): string => (hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex);
const of = Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9a-f]{3,6});/g)].map((m) => [m[1]!, six(m[2]!)]));

test('names over space and figures over ivory are read; a planet is told from space', () => {
  assert.ok(contrast(of['faint-star']!, of['space']!) >= 7);
  assert.ok(contrast(of['star']!, of['space']!) >= 7);
  for (const wheel of ['ivory', 'ivory-light']) assert.ok(contrast(of['engraved']!, of[wheel]!) >= 7, wheel);
  const planets = Object.keys(of).filter((name) => name.startsWith('of-') || name === 'rock');
  assert.equal(planets.length, 8);
  for (const name of planets) assert.ok(contrast(of[name]!, of['space']!) >= 3, name);
});
