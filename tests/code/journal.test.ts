import { test } from 'node:test';
import assert from 'node:assert/strict';
import { journalOf, mendFrom, readJournal } from '../../src/lib/code/journal.ts';
import { addFile, fileAt, newProject } from '../../src/lib/code/project.ts';

const named = (n: string) => `${n} (cópia)`;
const made = () => { const p = newProject('python', 'P', [['a.py', 'um']]); p.rev = 3; return p; };

test('what was written comes back into its project, new files and input included; what is not text stays', () => {
  const there = made();
  addFile(there, { path: 'foto.png', text: '', bytes: new Uint8Array([1]) });
  const open = structuredClone(there);
  fileAt(open, 'a.py')!.text = 'dois'; open.input = '5'; addFile(open, { path: 'b.py', text: 'novo' });
  const { project, changed } = mendFrom(there, readJournal(journalOf(open))!, named);
  assert.ok(changed && project);
  assert.equal(project.id, there.id); assert.equal(project.rev, 3); assert.equal(project.input, '5');
  assert.deepEqual(project.files.map((f) => [f.path, f.text]), [['a.py', 'dois'], ['foto.png', ''], ['b.py', 'novo']]);
  assert.equal(fileAt(there, 'a.py')!.text, 'um', 'the one that was read is not touched');
});
test('a note of what is already kept changes nothing; over a project that went on, it is a project beside it', () => {
  const there = made();
  const note = readJournal(journalOf(there))!;
  there.rev = 4;
  assert.equal(mendFrom(there, note, named).changed, false);
  fileAt(there, 'a.py')!.text = 'outro';
  const { project } = mendFrom(there, note, named);
  assert.notEqual(project!.id, there.id); assert.equal(project!.rev, 0); assert.equal(project!.name, 'P (cópia)'); assert.equal(fileAt(project!, 'a.py')!.text, 'um');
});
test('a project that was never kept comes back whole; a note of the version before is read; a damaged one is not', () => {
  const p = made(); p.rev = 0;
  assert.equal(mendFrom(null, readJournal(journalOf(p))!, named).project!.files[0]!.text, 'um');
  const old = readJournal(JSON.stringify({ id: 'x', rev: 3, input: '', texts: { 'a.py': 'velho' }, project: null }))!;
  assert.equal(mendFrom(made(), old, named).project!.files[0]!.text, 'velho');
  assert.equal(mendFrom(null, old, named).project, null);
  for (const bad of [null, '', '{', '[]', '{"id":1}', '{"id":"x"}']) assert.equal(readJournal(bad), null);
});
