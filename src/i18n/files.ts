// Where the texts of each language are. Loaded only when the interface is not in pt-BR; each file only when it is asked for.
import type { Texts } from './format.ts';
const files = import.meta.glob<Texts>(['../locales/*/*.json', '!../locales/pt-BR/*'], { import: 'default' });
export async function open(language: string, part: string): Promise<Texts> {
  // The script faces come with the language that needs them, and with no other.
  void faces[language]?.().then(({ default: href }) => {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href });
    link.addEventListener('load', () => document.documentElement.setAttribute('data-face', language));
    if (!document.querySelector(`link[href="${href}"]`)) document.head.append(link);
  }).catch(() => { /* the system's own */ });
  return files[`../locales/${language}/${part}.json`]!();
}
// By address, never `import('…css')`: what a script imports as a style goes to the head of every page (half a megabyte before the
// first word is painted, also in Portuguese).
const faces: Readonly<Record<string, () => Promise<{ default: string }>>> = {
  ar: () => import('@fontsource-variable/noto-sans-arabic/wght.css?url'),
  hi: () => import('@fontsource-variable/noto-sans-devanagari/wght.css?url'),
  ja: () => import('@fontsource-variable/noto-sans-jp/wght.css?url'),
  ko: () => import('@fontsource-variable/noto-sans-kr/wght.css?url'),
  'zh-Hans': () => import('@fontsource-variable/noto-sans-sc/wght.css?url'),
  'zh-Hant': () => import('@fontsource-variable/noto-sans-tc/wght.css?url'),
};
