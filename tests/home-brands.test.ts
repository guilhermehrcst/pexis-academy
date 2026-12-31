import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// The marks of six technology companies, which the Home no longer shows: none of them has a published course, and a mark beside
// content still being checked says more than is true. The owner's files stay as they were supplied, held to their hashes, and
// nothing of the site uses them until someone decides where, with a course published.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));
const IDS = ['anthropic', 'google', 'openai', 'nvidia', 'apple', 'meta'];

test('the marks are the supplied files, untouched, with what is not known recorded as not known', () => {
  const manifest = JSON.parse(read('src/assets/providers/brands.json').toString()) as {
    provenance: { status: string; guidelinesChecked: boolean; ownerConfirmed: boolean };
    files: Record<string, { sha256: string; width: number; height: number; bbox: number[] }>;
  };
  assert.deepEqual(Object.keys(manifest.files), IDS);
  for (const id of IDS) assert.equal(createHash('sha256').update(read(`src/assets/providers/${id}.png`)).digest('hex'), manifest.files[id]!.sha256, `${id}.png is the file as supplied`);
  assert.equal(manifest.provenance.status, 'owner-supplied-origin-unverified');
  assert.equal(manifest.provenance.guidelinesChecked, false);
  assert.equal(manifest.provenance.ownerConfirmed, false);
});

test('no page, card or avatar shows them', () => {
  const providers = read('src/lib/providers.ts').toString();
  assert.ok(providers.includes("'Harvard University': [marks.harvard]"), 'the file under test is the one with the marks in use');
  for (const id of IDS) assert.doesNotMatch(providers, new RegExp(`providers/${id}\\.png|marks\\.${id}\\b`), id);
  assert.doesNotMatch(read('src/pages/index.astro').toString(), /ProviderMark|brands/);
});
