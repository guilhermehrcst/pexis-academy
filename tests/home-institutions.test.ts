import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pt } from '../src/i18n/pt.ts';

// "Nossos compromissos", in the institutional page: three open promises and the date the catalogue was verified. And what no text of
// the Home may do: present a company as a partner, or announce content that is still being checked.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const about = read('src/pages/sobre/index.astro');
const c = pt.home.curation;

test('no copy presents a company as a partner, sponsor or endorser, nor announces what is not published', () => {
  const said = JSON.stringify([pt.home, pt.pages.home, pt.pages.ajuda]).replace(/A curadoria não depende de parcerias comerciais ou de links de afiliados\./g, '');
  assert.doesNotMatch(said, /parceir|patroc[ií]n|apoiad|endoss|confia\b|oficiais? da|leva à página oficial/i);
  assert.doesNotMatch(said, /estamos conferindo|estamos avaliando|em breve/i);
});

test('the three commitments, whole, with the verification date', () => {
  assert.deepEqual(c.commitments, [
    { title: 'Acesso transparente', body: 'Indicamos se o curso é gratuito, pago, por assinatura ou tem condições. A Paulex Edu não cobra pelo acesso ao catálogo.' },
    { title: 'Conteúdo conferido na fonte', body: 'Os materiais passam por verificação na página original do responsável pela publicação.' },
    { title: 'Independência', body: 'A curadoria não depende de parcerias comerciais ou de links de afiliados.' },
  ]);
  assert.match(c.verified('11 de outubro de 2026'), /^Catálogo verificado em /);
  assert.match(about, /<section class="wrap promises" id="compromissos" aria-labelledby="compromissos-title">/);
  assert.match(about, /\{promises\.commitments\.map\(\(item, i\) => \(\s*<li>\s*<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false"><path d=\{COMMITMENT_DRAWINGS\[drawings\[i\]!\]\} \/><\/svg>\s*<h3>\{item\.title\}<\/h3>\s*<p>\{item\.body\}<\/p>/);
  assert.match(about, /<time datetime=\{VERIFIED_ON\}>\{promises\.verified\(formatDate\(VERIFIED_ON\)\)\}<\/time>/);
  const rules = about.match(/\.promises[^{]*\{[^}]*\}/g)?.join('\n') ?? '';
  assert.ok(rules.length > 0);
  assert.doesNotMatch(rules, /border|box-shadow|::before/, 'the promises are not boxed or ruled');
});
