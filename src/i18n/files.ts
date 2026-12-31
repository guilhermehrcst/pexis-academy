// Where the texts of each language are. Loaded only when the interface is not in pt-BR; each file only when it is asked for.
import type { Texts } from './format.ts';
const files = import.meta.glob<Texts>(['../locales/*/*.json', '!../locales/pt-BR/*'], { import: 'default' });
export async function open(language: string, part: string): Promise<Texts> {
  // The script faces come with the language that needs them, and with no other.
  void faces[language]?.().then(() => { document.documentElement.setAttribute('data-face', language); }).catch(() => { /* the system's own */ });
  return files[`../locales/${language}/${part}.json`]!();
}
const faces: Readonly<Record<string, () => Promise<unknown>>> = {
  ar: () => import('@fontsource-variable/noto-sans-arabic/wght.css'),
  hi: () => import('@fontsource-variable/noto-sans-devanagari/wght.css'),
  ja: () => import('@fontsource-variable/noto-sans-jp/wght.css'),
  ko: () => import('@fontsource-variable/noto-sans-kr/wght.css'),
  'zh-Hans': () => import('@fontsource-variable/noto-sans-sc/wght.css'),
  'zh-Hant': () => import('@fontsource-variable/noto-sans-tc/wght.css'),
};
