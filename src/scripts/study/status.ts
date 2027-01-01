// The editorial state of a content, where a script draws it: the same as src/components/EditorialStatus.astro.
import { together, type Editorial } from '../../lib/editorial/status.ts';
import { wordsOf } from '../../lib/editorial/words.ts';
import { msg } from '../../i18n/words/editorial.ts';
import { icon } from '../notes/dom.ts';
import { h } from './app.ts';

export function statusNote(...all: readonly Editorial[]): HTMLElement {
  const e = together(all);
  const { line, more } = wordsOf(e);
  return h('details', { class: 'rv', 'data-editorial': e.state }, h('summary', {}, icon('info'), line), h('p', {}, more.join(' ')),
    e.sources.length ? h('p', {}, msg('sources')) : null, e.sources.length ? h('ul', {}, ...e.sources.map((s) => h('li', {}, h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title)))) : null);
}
