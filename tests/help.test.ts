import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HELP } from '../src/content/help.ts';
import { LANGUAGES } from '../src/lib/code/languages.ts';

const all = HELP.flatMap((t) => t.items);
test('Ajuda speaks of every part of the product, in questions, each answered', () => {
  assert.equal(new Set(HELP.map((t) => t.id)).size, HELP.length);
  for (const i of all) { assert.match(i.q, /\?$|\?\s.+\?$|faço\?$/); assert.ok(i.a.length && i.a.every((p) => p.trim().length > 20), i.q); }
  assert.equal(new Set(all.map((i) => i.q)).size, all.length);
});
test('what Ajuda says of the languages is what PCode does', () => {
  const [runs, writes] = HELP.find((t) => t.id === 'pcode')!.items[0]!.a[0]!.split('. Em ');
  for (const l of LANGUAGES) { assert.ok((l.runs ? runs : writes)!.includes(l.name), l.name); }
  assert.doesNotMatch(runs!, /Rust|Julia/);
});
test('nothing says that no other company is asked for anything', () => {
  const said = [readFileSync(new URL('../src/i18n/pt.ts', import.meta.url), 'utf8'), readFileSync(new URL('../README.md', import.meta.url), 'utf8'), JSON.stringify(HELP)].join('\n');
  for (const untrue of [/só é carregado quando você pede/, /no third-party requests/, /nenhum(a)? (conexão|pedido|dado).{0,20}(terceiros|outr)/i]) assert.doesNotMatch(said, untrue);
});
