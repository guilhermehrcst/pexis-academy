import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readAddress } from '../../src/lib/code/address.ts';
import { LANGUAGES } from '../../src/lib/code/languages.ts';
import { practiceAddress } from '../../src/lib/code/practice.ts';
import { CODE_OF } from '../../src/lib/library/ways.ts';
import { WORKS } from '../../src/lib/library/works.ts';

test('a work leads to a language that PCode runs, and the project knows the way back', () => {
  for (const [id, language] of Object.entries(CODE_OF)) {
    const work = WORKS.find((w) => w.id === id);
    assert.ok(work, id);
    assert.ok(LANGUAGES.find((l) => l.id === language)?.runs, `${id}: ${language} runs`);
    const path = `/biblioteca/?obra=${id}`;
    assert.deepEqual(readAddress(new URL(practiceAddress(language, { path, title: work.title }), 'https://x.test').hash), { kind: 'new', language, link: { path, title: work.title } });
  }
});

test('only a page of this site is a way back', () => {
  for (const path of ['/museu/?exposicao=linguagens', '/biblioteca/?obra=manual-lua-54', '/notes/aulas/funcoes/', '/cursos/assistir/#v=a']) assert.ok((readAddress(`#linguagem=lua&de=${encodeURIComponent(path)}`) as { link: unknown }).link, path);
  for (const path of ['//example.com', 'https://example.com', '/museu//example.com', 'javascript:1', '/dados/', '/museuX/', '/museu/<b>']) assert.equal((readAddress(`#linguagem=lua&de=${encodeURIComponent(path)}`) as { link: unknown }).link, null, path);
});
