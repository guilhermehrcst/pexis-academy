// The texts scripts and pages ask for by a key: one language, every key used, and a count, a number and a value written as Portuguese
// writes them. Until January of 2027 the interface had other languages: what was chosen then must neither work nor break anything.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { intl, words } from '../src/i18n/core.ts';

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const walk = (dir: URL, type: RegExp): URL[] => readdirSync(dir).flatMap((name) => (type.test(name) ? [new URL(name, dir)] : name.includes('.') ? [] : walk(new URL(`${name}/`, dir), type)));
const PARTS = readdirSync(new URL('src/locales/pt-BR/', root)).map((name) => name.replace('.json', ''));
const texts = (part: string) => JSON.parse(read(`src/locales/pt-BR/${part}.json`)) as Record<string, string>;
const code = walk(new URL('src/', root), /\.(ts|astro)$/).map((file) => readFileSync(file, 'utf8'));

test('one language, and nothing left of the others', () => {
  assert.deepEqual(readdirSync(new URL('src/locales/', root)), ['pt-BR']);
  assert.doesNotMatch(read('package.json'), /noto-sans|i18n/);
  const all = [...code, ...walk(new URL('src/styles/', root), /\.css$/).map((file) => readFileSync(file, 'utf8'))].join('\n');
  for (const gone of [/\[dir='rtl'\]/, /--way\b/, /:lang\(/, /navigator\.languages?\b/, /noto-sans/, /LangPicker/, /hreflang/]) assert.ok(!gone.test(all), String(gone));
});

test('no text is empty or holds markup, and both forms of a plural are there', () => {
  for (const part of PARTS) for (const [key, text] of Object.entries(texts(part))) {
    assert.ok(text.trim(), `${part}: ${key} is empty`);
    assert.doesNotMatch(text, /<\/?[a-z]+[\s>]/i, `${part}: ${key} holds markup`);
    if (key.endsWith('_one')) assert.ok(`${key.slice(0, -4)}_other` in texts(part), `${part}: ${key}`);
  }
});

test('every key is asked for by someone', () => {
  const everything = code.join('\n');
  const written = (name: string) => everything.includes(`'${name}'`) || new RegExp(`[{,]\\s*'?${name}'?:`).test(everything) || /^hint[1-3]$/.test(name);
  for (const part of PARTS) {
    // `said.*` of the library is named by the reader and written by the shelves.
    const own = code.filter((file) => file.includes(`pt-BR/${part}.json`) || file.includes(`words/${part}.ts`) || (part === 'library' && file.includes("'said.failed'"))).join('\n');
    // A key put together, as `why.${reason}`, is used when each thing put into it is itself written in the source.
    const built = [...own.matchAll(/[([ ]`((?:[\w.-]|\$\{[^`{}]*\})*)`/g)].filter(([, t]) => t!.includes('${')).map(([, t]) => new RegExp(`^${t!.split(/\$\{[^}]*\}/).map((s) => s.replace(/\./g, '\\.')).join('(.+?)')}$`));
    for (const key of new Set(Object.keys(texts(part)).map((k) => k.replace(/_(one|other)$/, '')))) {
      const made = built.some((t) => { const m = t.exec(key); return m !== null && m.slice(1).every(written); });
      assert.ok(own.includes(`'${key}'`) || own.includes(`'${key}_other'`) || (!key.includes('.') && new RegExp(`\\b\\w\\.${key}\\b`).test(own)) || made, `${part}: ${key}`);
    }
  }
});

test('a count chooses its form, a number is written in Portuguese, a value is text, and what is missing says its name', () => {
  const say = words({ 'page_one': '{count} página', 'page_other': '{count} páginas', hi: 'Olá, {name}', zero: 'Nada' });
  assert.deepEqual([0, 1, 2, 1234].map((count) => say('page', { count })), ['0 página', '1 página', '2 páginas', '1.234 páginas']);
  assert.equal(say('hi', { name: '<b>x</b>' }), 'Olá, <b>x</b>');
  assert.equal(say('hi'), 'Olá, {name}');
  assert.equal((say as (key: string) => string)('nothing'), 'nothing');
  assert.equal(intl.number(1234.5), '1.234,5');
  assert.equal(intl.typed(1234.5), '1234,5');
  assert.equal(intl.list(['a', 'b', 'c']), 'a, b e c');
  assert.deepEqual(['ímã', 'zebra', 'abelha'].sort(intl.compare), ['abelha', 'ímã', 'zebra']);
});

test('before the first paint: an old choice of language is forgotten, the theme is kept, and a browser without storage still opens', () => {
  const open = (stored: Record<string, string> | null) => {
    const set: Record<string, string> = {};
    const html = { lang: 'pt-BR', dataset: {} as Record<string, string>, style: {}, setAttribute: (k: string, v: string) => { set[k] = v; }, removeAttribute: () => {}, hasAttribute: () => false, getAttribute: () => null, classList: { add: () => {}, remove: () => {}, toggle: () => {} } };
    const refuse = () => { throw new Error('no storage'); };
    const localStorage = stored ? { getItem: (k: string) => stored[k] ?? null, setItem: (k: string, v: string) => { stored[k] = v; }, removeItem: (k: string) => { delete stored[k]; } } : { getItem: refuse, setItem: refuse, removeItem: refuse };
    const nothing = () => {};
    const window = { matchMedia: () => ({ matches: false, addEventListener: nothing, addListener: nothing }), addEventListener: nothing };
    const document = { documentElement: html, addEventListener: nothing, querySelector: () => null, querySelectorAll: () => [], currentScript: null };
    runInNewContext(read('public/theme.js'), { ...window, window, document, localStorage, navigator: { languages: ['ar', 'ja'], language: 'ar' }, location: { pathname: '/', search: '', hash: '', href: 'https://x/' }, setTimeout: nothing, requestAnimationFrame: nothing, URLSearchParams });
    return { html, set, stored };
  };
  const old = open({ 'paulex.lang': 'ar', 'paulex.theme': 'dark' });
  assert.equal(old.html.lang, 'pt-BR');
  assert.ok(!('lang' in old.set) && !('dir' in old.set));
  assert.deepEqual(Object.keys(old.stored!), ['paulex.theme']);
  assert.equal(open(null).html.lang, 'pt-BR');
});
