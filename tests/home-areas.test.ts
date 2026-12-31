import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { AREA_ORDER } from '../src/lib/taxonomy.ts';

// The six areas on the Home are cards of their own colour with an original drawing (src/lib/home/disciplines.ts). The owner's pictures
// (src/assets/areas/manifest.json) are no longer shown, but the files stay as they were supplied: held to their hashes.
const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root));
const manifest = JSON.parse(read('src/assets/areas/manifest.json').toString()) as {
  provenance: { status: string; c2pa: { generator: string; digitalSourceType: string } };
  files: Record<string, { source: string; sha256: string; width: number; height: number; ground?: { value: string } }>;
};
const component = read('src/components/home/Disciplines.astro').toString();
/** Width and height of a PNG, read from its IHDR chunk. */
const pngSize = (bytes: Uint8Array): [number, number] => {
  const u32 = (at: number): number => bytes[at]! * 16777216 + bytes[at + 1]! * 65536 + bytes[at + 2]! * 256 + bytes[at + 3]!;
  assert.equal(u32(0), 0x89504e47, 'a PNG');
  return [u32(16), u32(20)];
};

test('every area has its picture: the owner\'s file, untouched, as the manifest records it', () => {
  assert.deepEqual(Object.keys(manifest.files), [...AREA_ORDER]);
  for (const area of AREA_ORDER) {
    const bytes = read(`src/assets/areas/${area}.png`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), manifest.files[area]!.sha256, `${area} is the file as supplied`);
    assert.deepEqual(pngSize(bytes), [manifest.files[area]!.width, manifest.files[area]!.height], `${area} keeps its own proportions`);
  }
  // They are AI-generated, and their Content Credentials (a C2PA manifest in the PNG) say so: the manifest records
  // what the files declare, and the owner's decision to publish them (a statement, not a licence document).
  assert.equal(manifest.provenance.status, 'ai-generated-rights-confirmed-by-owner');
  assert.match(manifest.provenance.c2pa.generator, /gpt-image/);
  assert.match(manifest.provenance.c2pa.digitalSourceType, /trainedAlgorithmicMedia$/);
  for (const area of AREA_ORDER) {
    const text = read(`src/assets/areas/${area}.png`).toString();
    assert.ok(text.includes('caBX') && text.includes('trainedAlgorithmicMedia') && text.includes('gpt-image'), `${area} carries the credentials the manifest records`);
  }
});

test('each area leads to its place and to each of its subjects, with a decorative drawing', () => {
  assert.match(component, /const own = subjects\.length === 1 \? routes\.subject\(subjects\[0\]!\) : `\$\{routes\.subjectIndex\}#area-\$\{id\}`/);
  assert.match(component, /<h3><a href=\{own\} data-area-link>\{AREAS\[id\]\.label\}<\/a><\/h3>/);
  assert.match(component, /subjects\.map\(\(s\) => <a href=\{routes\.subject\(s\)\}>/, 'no destination was lost');
  assert.match(component, /<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">/, 'the drawing is decorative');
  const order = /const ORDER: readonly AreaId\[\] = \[([^\]]+)\]/.exec(component)![1]!.match(/[a-z]+/g)!;
  assert.deepEqual(order, ['matematica', 'linguagens', 'natureza', 'humanas', 'tecnologia', 'idiomas'], 'the order of the brief');
  assert.deepEqual([...order].sort(), [...AREA_ORDER].sort(), 'every area once');
});

test('an area is drawn on its own colour, which comes from the palette, and has no picture', () => {
  const style = component.slice(component.indexOf('<style>'));
  assert.doesNotMatch(component, /areaImages|<Image\b|<img\b/);
  assert.doesNotMatch(style, /#[0-9a-f]{3,8}\b|rgb\(|filter\s*:|gradient/i);
  assert.match(style, /\.discipline \{[^}]*color: var\(--hue-on\); background: var\(--hue\);/, 'the colour of the area, and the ink that reads on it');
  assert.doesNotMatch(style, /animation:|@keyframes/, 'nothing repeats by itself: a drawing is made when it is seen or pointed at');
});
