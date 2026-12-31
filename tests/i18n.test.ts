// The languages of the interface: every file complete, every key used, and the two places that list the languages in agreement.
// Whether a text of a page has a key is checked on the built pages, by scripts/verify-i18n.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { baseOf, pluralForms, speaker, type Texts } from '../src/i18n/format.ts';
import { LANGUAGES, PARTS, SOURCE } from '../src/i18n/languages.ts';
import { catalogue, mark } from '../src/i18n/mark.ts';

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const locale = (code: string, part: string) => JSON.parse(read(`src/locales/${code}/${part}.json`)) as Texts;
const holes = (text: string) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();
const source = Object.fromEntries(PARTS.map((part) => [part, locale(SOURCE, part)])) as Record<(typeof PARTS)[number], Texts>;

test('fifteen languages, the same in the first-paint script and in the files', () => {
  const codes = LANGUAGES.map((l) => l.code);
  assert.equal(codes.length, 15);
  assert.equal(/var CODES = \[([^\]]+)\]/.exec(read('public/theme.js'))![1]!.replace(/['\s]/g, ''), codes.join(','));
  assert.deepEqual(readdirSync(new URL('src/locales/', root)).sort(), [...codes].sort());
});

for (const { code } of LANGUAGES) if (code !== SOURCE) test(`${code}: every key, every plural form and every value of the source, and nothing else`, () => {
  const forms = pluralForms(code);
  for (const part of PARTS) {
    const own = locale(code, part);
    const wanted = new Map<string, string>();
    for (const [key, text] of Object.entries(source[part])) {
      if (/_(one|other)$/.test(key) && `${baseOf(key)}_other` in source[part]) for (const form of forms) wanted.set(`${baseOf(key)}_${form}`, source[part][`${baseOf(key)}_other`]!);
      else wanted.set(key, text);
    }
    assert.deepEqual(Object.keys(own).sort(), [...wanted.keys()].sort(), part);
    for (const [key, text] of wanted) {
      assert.ok(own[key]!.trim(), `${part}: ${key} is empty`);
      // "One page" may be said without the number.
      const loose = /_(zero|one|two)$/.test(key) ? (names: (string | undefined)[]) => names.filter((n) => n !== 'count') : (names: (string | undefined)[]) => names;
      assert.deepEqual(loose(holes(own[key]!)), loose(holes(text)), `${part}: ${key}`);
      assert.doesNotMatch(own[key]!, /<\/?[a-z]/i, `${part}: ${key} holds markup`);
      for (const name of ['Notes+', 'Paulex Edu', 'ENEM', 'UERJ', 'INEP']) if (text.includes(name)) assert.ok(own[key]!.includes(name), `${part}: ${key} lost ${name}`);
    }
  }
});

test('a script is brought only by who reads it', () => {
  const files = read('src/i18n/files.ts');
  for (const code of ['ar', 'hi', 'ja', 'ko', 'zh-Hans', 'zh-Hant']) {
    assert.match(files, new RegExp(`['"]?${code}['"]?: \\(\\) => import\\(`), code);
    assert.ok(read('src/styles/global.css').includes(`[data-face='${code}']`), code);
  }
  assert.doesNotMatch(files, /^import .*noto/m);
});

test('every key of the source is used', () => {
  const walk = (dir: URL, type: RegExp): URL[] => readdirSync(dir).flatMap((name) => (type.test(name) ? [new URL(name, dir)] : name.includes('.') ? [] : walk(new URL(`${name}/`, dir), type)));
  const code = walk(new URL('src/', root), /\.(ts|astro)$/).map((file) => readFileSync(file, 'utf8')).join('\n');
  // What pages write in full is matched by its text: on the built pages, when there are any.
  const dist = new URL('dist/', root);
  const pages = existsSync(dist) ? walk(dist, /\.html$/).map((file) => readFileSync(file, 'utf8')).join('\n') : null;
  if (!pages?.includes('<!--t:')) return;
  // A key put together, as `why.${reason}`, is used when each thing put into it is itself written in the source: a reason nobody gives is not.
  const composed = [...code.matchAll(/\b(?:msg|say)\(`((?:[\w.-]|\$\{[^`{}]*\})*)`/g)].map(([, t]) => new RegExp(`^${t!.split(/\$\{[^}]*\}/).map((s) => s.replace(/\./g, '\\.')).join('(.+?)')}$`));
  const written = (name: string): boolean => code.includes(`'${name}'`) || new RegExp(`[{,]\\s*${name}:`).test(code) || (/^hint[1-3]$/.test(name) && code.includes('`hint${'));
  const built = (key: string): boolean => composed.some((t) => { const m = t.exec(key); return m !== null && m.slice(1).every(written); });
  for (const part of PARTS) for (const key of new Set(Object.keys(source[part]).map(baseOf))) assert.ok(code.includes(`'${key}'`) || pages.includes(`"${part}:${key}"`) || built(key), `${part}: ${key}`);
});

test('plurals and numbers follow the language; digits stay 0-9; what is missing says so', () => {
  const texts = { 'n_one': '{count} страница', 'n_few': '{count} страницы', 'n_many': '{count} страниц', 'n_other': '{count} страницы' };
  const ru = speaker('ru');
  assert.deepEqual([1, 3, 5, 21].map((count) => ru.text(texts, 'n', { count })), ['1 страница', '3 страницы', '5 страниц', '21 страница']);
  assert.equal(speaker('pt-BR').number(1234.5), '1.234,5');
  assert.match(speaker('ar').number(1234), /^1.?234$/);
  assert.equal(ru.text(texts, 'nothing'), null);
  assert.equal(speaker('pt-BR').text({ a: 'Olá, {name}' }, 'a', { name: '<b>x</b>' }), 'Olá, <b>x</b>', 'a value is text, and is written as text');
});

test('marking a page: the interface gets its keys; Portuguese content, names, formulas and code do not', () => {
  const texts = catalogue({ common: { hello: 'Olá', 'pages_one': '{count} página', 'pages_other': '{count} páginas', from: 'De {who}' } }, new Set(['Kultivi']));
  const done = mark('<html lang="pt-BR"><title>Olá</title><p title="Olá">Olá</p><p>3 páginas</p><p>De Kultivi</p><p lang="pt-BR">A aula</p><p translate="no">Nome</p><code>let</code><p>Sem chave</p></html>', '/', texts);
  assert.deepEqual(done.missing.map((m) => m.text), ['Sem chave']);
  assert.ok(done.html.includes('<!--t:["common:hello"]-->Olá'));
  assert.ok(done.html.includes('<!--t:["common:pages",{"count":3}]-->3 páginas'));
  assert.ok(done.html.includes('"who":"Kultivi"'));
  assert.ok(done.html.includes(`title="Olá" data-t='{"title":[["common:hello"]]}'`));
  // A text of a page can neither end the comment nor the attribute.
  const hard = mark('<p>De x</p>', '/', catalogue({ common: { from: 'De {title}' } }, new Set()));
  assert.ok(!/<!--t:.*--.*-->/.test(hard.html));
});
