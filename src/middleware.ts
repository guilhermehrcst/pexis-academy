// While building: leaves on each page the keys of its interface texts (src/i18n/mark.ts). Nothing of this runs in a browser.
import { defineMiddleware } from 'astro:middleware';
import { catalogue, mark } from './i18n/mark.ts';
import { NAMES } from './i18n/names.ts';
import type { Part } from './i18n/languages.ts';
import type { Texts } from './i18n/format.ts';

const files = import.meta.glob<Texts>('./locales/pt-BR/*.json', { eager: true, import: 'default' });
const texts = catalogue(Object.fromEntries(Object.entries(files).map(([path, file]) => [path.slice(path.lastIndexOf('/') + 1, -5), file])) as Partial<Record<Part, Texts>>, NAMES);
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  if (!response.headers.get('content-type')?.includes('text/html')) return response;
  const { html } = mark(await response.text(), context.url.pathname.slice(base.length), texts);
  return new Response(html, { status: response.status, headers: response.headers });
});
