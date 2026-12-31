import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answered, dueCards, isCard, mergedCard, newCard, SIDE, type Card } from '../../src/lib/notes/cards.ts';
import { backup, readBackup, restore, type Read } from '../../src/lib/notes/backup.ts';
import { createLibrary, memoryBacking } from '../../src/lib/notes/db.ts';
import { questionStates } from '../../src/lib/study/review.ts';
import { dayNumber } from '../../src/lib/study/calendar.ts';
import { VIEWS, viewOf } from '../../src/lib/notes/views.ts';
import { canonicalPaths } from '../../src/lib/routes.ts';

const DAY = 86_400_000;
const T0 = new Date(2026, 2, 10, 12).getTime();
const card = (over: Partial<Card> = {}): Card => ({ ...newCard('Delta?', 'b² − 4ac', 'matematica', T0), ...over });

test('a new card is due at once; what is missed returns in a day and what is known goes 3, 7, 14, 30', () => {
  let c = card();
  assert.deepEqual(dueCards([c], T0), [c]);
  const days = [];
  for (let at = T0, i = 0; i < 5; i++) { c = answered(c, true, at); days.push(c.due - dayNumber(at)); at += days.at(-1)! * DAY; }
  assert.deepEqual(days, [3, 7, 14, 30, 30]);
  c = answered(c, false, T0 + 90 * DAY);
  assert.deepEqual([c.streak, c.due - dayNumber(T0 + 90 * DAY), c.seen, c.missed], [0, 1, 6, 1]);
});
test('the same day counts once, and it is the rule of the review of questions', () => {
  // Every order of right and wrong over a few days gives the same day for a card and for a question.
  for (let mask = 0; mask < 64; mask++) {
    let c = card();
    const attempts = [];
    for (let i = 0; i < 6; i++) {
      const at = T0 + Math.floor(i / 2) * 5 * DAY + i * 60_000;
      const right = Boolean(mask & (1 << i));
      c = answered(c, right, at);
      attempts.push({ q: 'q', at, correct: right });
    }
    const q = questionStates(attempts as never).get('q')!;
    assert.deepEqual([c.due, c.seen, c.missed], [q.due, q.attempts, q.wrong], mask.toString(2));
  }
});
test('the order of the day: the most missed, then the most late', () => {
  const today = dayNumber(T0);
  const list = [card({ id: 'a', due: today }), card({ id: 'b', due: today - 3 }), card({ id: 'c', due: today, seen: 2, missed: 2 }), card({ id: 'd', due: today + 1 })];
  assert.deepEqual(dueCards(list, T0).map((c) => c.id), ['c', 'b', 'a']);
});
test('a record that is not sound is not a card', () => {
  assert.ok(isCard(card()));
  for (const bad of [null, [], {}, card({ front: '  ' }), card({ back: 'x'.repeat(SIDE + 1) }), card({ subject: 'alquimia' as never }), card({ seen: 1, missed: 2 }), card({ due: -1 }), card({ streak: 1.5 }), card({ id: '../x' }), { ...card(), v: 2 }]) assert.ok(!isCard(bad), JSON.stringify(bad));
});

const library = () => createLibrary(memoryBacking());
test('the notebook keeps the cards beside the preferences, one breath at a time, and erases them with everything', async () => {
  const lib = library();
  await lib.setPref('order', 'name');
  await lib.setPref('card:estranho', { x: 1 });
  const c = card();
  await lib.changeCard(c.id, () => c);
  await Promise.all([lib.changeCard(c.id, (x) => answered(x!, true, T0)), lib.changeCard(c.id, (x) => ({ ...x!, front: 'Outra', updatedAt: T0 + 1 }))]);
  const [kept, ...none] = await lib.cards();
  assert.deepEqual([kept!.front, kept!.seen, none.length], ['Outra', 1, 0]);
  assert.deepEqual(await lib.items(), [], 'a card is not a video');
  await assert.rejects(lib.changeCard(c.id, (x) => ({ ...x!, id: 'outro' })));
  await assert.rejects(lib.changeCard(c.id, (x) => ({ ...x!, front: '' })));
  assert.equal((await lib.cards())[0]!.front, 'Outra', 'what was refused changed nothing');
  await lib.changeCard(c.id, () => null);
  assert.deepEqual(await lib.cards(), []);
  assert.equal(await lib.pref('order'), 'name');
  await lib.changeCard(c.id, () => c);
  await lib.eraseAll();
  assert.deepEqual(await lib.cards(), []);
});
test('a copy takes the cards and brings them back; twice changes nothing; one made before them is whole', async () => {
  const from = library();
  const c = answered(card(), true, T0);
  await from.changeCard(c.id, () => c);
  const file = [...backup(await from.everything())].join('');
  const read = readBackup(file) as Read;
  assert.equal(read.damaged, 0);
  const empty = library();
  assert.equal((await restore(empty, read)).cards, 1);
  assert.deepEqual(await empty.cards(), [c]);
  assert.equal((await restore(empty, read)).cards, 0);
  // Here the words changed since; the answers of the copy are later.
  const used = library();
  await used.changeCard(c.id, () => ({ ...c, front: 'Nova', updatedAt: T0 + DAY, seen: 0, answeredAt: 0, streak: 0, streakDay: -1 }));
  await restore(used, read);
  assert.deepEqual((await used.cards()).map((x) => [x.front, x.seen, x.streak]), [['Nova', 1, 1]]);
  const { cards: _none, ...before } = JSON.parse(file) as Record<string, unknown>;
  assert.equal((readBackup(JSON.stringify(before)) as Read).damaged, 0);
  assert.equal((readBackup(JSON.stringify({ ...before, cards: [{ v: 1 }, c] })) as Read).damaged, 1);
  assert.equal((readBackup(JSON.stringify({ ...before, cards: 'x' })) as Read).damaged, 1);
});
test('two records of one card: neither the words nor the answers are lost, whichever comes first', () => {
  const a = card({ id: 'x', front: 'velha', updatedAt: 1, seen: 9, answeredAt: 9 });
  const b = card({ id: 'x', front: 'nova', updatedAt: 5, seen: 2, answeredAt: 2 });
  for (const m of [mergedCard(a, b), mergedCard(b, a)]) assert.deepEqual([m.front, m.seen], ['nova', 9]);
});

test('each ?view= is a page of Notes+ that exists; anything else is the start', () => {
  const pages = new Set(canonicalPaths());
  for (const path of Object.values(VIEWS)) assert.ok(pages.has(path), path);
  assert.equal(viewOf('?view=anotacoes'), 'anotacoes');
  for (const bad of ['', '?view=', '?view=constructor', '?view=//fora.example', '?outra=1', '?view=Anotacoes']) assert.equal(viewOf(bad), null, bad);
});
