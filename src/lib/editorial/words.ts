// What a page says of the editorial state of a content: one line, and under it, for who asks, what the line means.
import { intl } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/editorial.ts';
import type { Editorial } from './status.ts';

const day = (d: string): string => intl.date(new Date(`${d}T00:00:00Z`), { dateStyle: 'long', timeZone: 'UTC' });
export function wordsOf(e: Editorial): { line: string; more: string[] } {
  return {
    line: msg(`state.${e.state}`, { name: e.state === 'reviewed' ? e.by.name : undefined }),
    more: [
      ...(e.state === 'reviewed' ? [msg('reviewedMore', { ...e.by, date: day(e.by.on) })] : []),
      ...(e.assisted ? [msg('assisted')] : []), ...(e.tested ? [msg('tested')] : []), ...(e.state === 'reviewed' ? [] : [msg('doubt')]),
      ...(e.sources.length ? [] : [msg('noSources')]), msg('updated', { date: day(e.updated) }),
    ],
  };
}
