// The languages of the interface. To add one: a line here, a line in public/theme.js, and its files in src/locales/<code>/
// (tests/i18n.test.ts says what is missing). pt-BR is the source and what everything falls back to.

/** `reviewed`: a person who reads the language natively has checked the texts. Until then the interface is offered, and nothing
 *  of it is presented to search engines (docs/i18n.md). */
export const LANGUAGES = [
  { code: 'pt-BR', name: 'Português', also: 'Portuguese Brasil', reviewed: true },
  { code: 'en', name: 'English', also: 'Inglês', reviewed: false },
  { code: 'es', name: 'Español', also: 'Espanhol Spanish', reviewed: false },
  { code: 'zh-Hans', name: '简体中文', also: 'Chinês simplificado Simplified Chinese', reviewed: false },
  { code: 'zh-Hant', name: '繁體中文', also: 'Chinês tradicional Traditional Chinese', reviewed: false },
  { code: 'hi', name: 'हिन्दी', also: 'Hindi', reviewed: false },
  { code: 'ar', name: 'العربية', also: 'Árabe Arabic', reviewed: false },
  { code: 'fr', name: 'Français', also: 'Francês French', reviewed: false },
  { code: 'de', name: 'Deutsch', also: 'Alemão German', reviewed: false },
  { code: 'it', name: 'Italiano', also: 'Italian', reviewed: false },
  { code: 'ja', name: '日本語', also: 'Japonês Japanese', reviewed: false },
  { code: 'ko', name: '한국어', also: 'Coreano Korean', reviewed: false },
  { code: 'ru', name: 'Русский', also: 'Russo Russian', reviewed: false },
  { code: 'id', name: 'Bahasa Indonesia', also: 'Indonésio Indonesian', reviewed: false },
  { code: 'tr', name: 'Türkçe', also: 'Turco Turkish', reviewed: false },
] as const;
export type LanguageCode = (typeof LANGUAGES)[number]['code'];
export const SOURCE: LanguageCode = 'pt-BR';
/** One file per part of the product, so a page loads only what it shows. */
export const PARTS = ['common', 'home', 'footer', 'courses', 'learn', 'library', 'museum', 'notes', 'editor', 'settings', 'code', 'tasks'] as const;
export type Part = (typeof PARTS)[number];
