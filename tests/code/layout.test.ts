import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beside, carry, here, join, prune, readLayout, renamed, SHARE, show, shut, single, split, union, type Layout } from '../../src/lib/code/layout.ts';

const seen = (l: Layout): string => `${l.groups.map((g) => g.files.map((f) => (f === g.active ? `*${f}` : f)).join(' ')).join(' | ')} @${l.at}`;
/** What is true whatever was asked. */
const sound = (l: Layout, why: string): void => {
  assert.ok(l.groups.length === 1 || l.groups.length === 2, why); assert.ok(l.groups[l.at], why); assert.ok(l.share >= SHARE.least && l.share <= SHARE.most, why);
  for (const g of l.groups) { assert.equal(new Set(g.files).size, g.files.length, why); assert.ok(g.files.length ? g.files.includes(g.active!) : g.active === null, why); if (l.groups.length > 1) assert.ok(g.files.length, why); }
};
test('a file opens beside the one in front; closing it shows its neighbour', () => {
  const l = single(['a', 'b', 'c'], 'a');
  show(l, 'x'); assert.equal(seen(l), 'a *x b c @0');
  show(l, 'c'); shut(l, 'c'); assert.equal(seen(l), 'a x *b @0');
  shut(l, 'a'); assert.equal(seen(l), 'x *b @0', 'one that was not in front changes nothing else');
  shut(l, 'x'); shut(l, 'b'); assert.equal(seen(l), ' @0'); sound(l, 'empty');
});
test('a split shows the file in both groups, and the last tab that leaves takes its group away', () => {
  const l = single(['a', 'b'], 'b');
  assert.ok(split(l, 'column')); assert.equal(seen(l), 'a *b | *b @1'); assert.equal(l.way, 'column');
  show(l, 'a', 1); assert.equal(seen(l), 'a *b | b *a @1'); assert.deepEqual(union(l), ['a', 'b']);
  assert.ok(split(l, 'row')); assert.equal(l.groups.length, 2, 'never three'); assert.equal(l.way, 'row');
  shut(l, 'a', 1); shut(l, 'b', 1); assert.equal(seen(l), 'a *b @0');
  assert.equal(split(single([], null), 'row'), false, 'nothing to show in a second one');
});
test('a tab is carried to another place, to the other group and to a new one', () => {
  const l = single(['a', 'b', 'c'], 'a');
  carry(l, 'a', 0, 0, 3); assert.equal(seen(l), 'b c *a @0'); carry(l, 'a', 0, 0, 0); assert.equal(seen(l), '*a b c @0'); carry(l, 'a', 0, 0, 1); assert.equal(seen(l), '*a b c @0');
  assert.ok(carry(l, 'b', 0, 1)); assert.equal(seen(l), '*a c | *b @1');
  assert.ok(carry(l, 'c', 0, 1, 0)); assert.equal(seen(l), '*a | *c b @1');
  assert.ok(carry(l, 'a', 0, 1, 1)); assert.equal(seen(l), 'c *a b @0', 'the group it left is gone');
  assert.equal(carry(single(['a'], 'a'), 'a', 0, 1), false, 'the only file has no other group to go to'); assert.equal(carry(l, 'nada', 0, 1), false); assert.equal(carry(l, 'a', 0, 2), false);
});
test('groups joined lose no tab, and what was being written stays in front', () => {
  const l = single(['a', 'b'], 'a'); split(l, 'row', 'b'); show(l, 'c'); join(l); assert.equal(seen(l), 'a b *c @0');
});
test('renamed and deleted files take their tabs with them, in both groups', () => {
  const l = single(['src/a', 'src/b', 'c'], 'src/a'); split(l, 'row');
  renamed(l, (p) => p.replace(/^src\//, 'lib/')); assert.equal(seen(l), '*lib/a lib/b c | *lib/a @1');
  prune(l, (p) => p !== 'lib/a'); assert.equal(seen(l), '*lib/b c @0');
  prune(l, () => false); sound(l, 'all gone');
});
test('the next tab, and round', () => { const l = single(['a', 'b', 'c'], 'c'); assert.equal(beside(l, 1), 'a'); assert.equal(beside(l, -1), 'b'); assert.equal(beside(single([], null), 1), null); });
test('what was kept is used only where it is still true', () => {
  const has = (p: string): boolean => ['a', 'b', 'c'].includes(p);
  const back = (raw: unknown): string => { const l = readLayout(raw, has, ['a', 'gone'], 'a'); sound(l, JSON.stringify(raw)); return seen(l); };
  assert.equal(back({ groups: [{ files: ['a', 'b'], active: 'b' }, { files: ['c'], active: 'c' }], at: 1, way: 'column', share: 0.3 }), 'a *b | *c @1');
  assert.equal(back({ groups: [{ files: ['a', 'gone'], active: 'gone' }, { files: ['b', 'b', 7], active: 'x' }], at: 9, share: 'x' }), '*a | *b @0');
  for (const bad of [null, undefined, 7, 'x', [], {}, { groups: 3 }, { groups: [] }, { groups: [null, null] }, { groups: [{ files: ['a'] }] }, { groups: [{ files: ['gone'] }, { files: ['a'] }] }, { groups: [{ files: ['a'] }, { files: ['b'] }, { files: ['c'] }] }]) assert.equal(back(bad), '*a @0', JSON.stringify(bad));
});
test('whatever is asked, in any order, the groups stay sound', () => {
  let seed = 7; const pick = (n: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const names = ['a', 'b', 'c', 'd', 'e'];
  const l = single(['a'], 'a');
  for (let i = 0; i < 20_000; i++) {
    const [name, other, g, k] = [names[pick(5)]!, names[pick(5)]!, pick(2), pick(7)];
    if (k === 0) show(l, name, g, pick(2) ? undefined : Math.min(pick(6), l.groups[g]?.files.length ?? 0)); else if (k === 1) shut(l, name, g); else if (k === 2) split(l, pick(2) ? 'row' : 'column'); else if (k === 3) carry(l, name, g, pick(2), pick(6)); else if (k === 4 && !pick(4)) join(l); else if (k === 5) prune(l, (p) => p !== name || pick(3) > 0); else renamed(l, (p) => (p === name ? other : p));
    sound(l, `${i}: ${k} ${name} ${g}`); assert.ok(here(l));
  }
});
