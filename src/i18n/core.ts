// The texts of the interface, and how it writes numbers, dates and lists. Paulex Edu speaks Brazilian Portuguese and nothing else:
// the texts are in src/locales/pt-BR/, one file for each part of the product, and a script asks for one by its key, through
// src/i18n/words/. Pages are written in full, in Portuguese, where they are read.
export type Value = string | number | undefined;
export type Texts = Readonly<Record<string, string>>;
/** The key as code writes it: `pages.count` for `pages.count_one` and `pages.count_other`. */
export type KeyOf<T> = { [K in keyof T & string]: K extends `${infer Base}_${'one' | 'other'}` ? Base : K }[keyof T & string];
export type Words<T> = (key: KeyOf<T>, values?: Readonly<Record<string, Value>>) => string;

const LANGUAGE = 'pt-BR';
const plural = new Intl.PluralRules(LANGUAGE);
const collator = new Intl.Collator(LANGUAGE, { numeric: true, sensitivity: 'base' });
const number = (value: number, options?: Intl.NumberFormatOptions): string => value.toLocaleString(LANGUAGE, options);
const date = (value: number | Date, options: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat(LANGUAGE, options).format(value);
export const intl = {
  number, date,
  list: (items: readonly string[]): string => new Intl.ListFormat(LANGUAGE, { type: 'conjunction' }).format(items),
  compare: collator.compare,
  /** What stands before the tenths. */
  decimal: ',',
  /** A number as someone types it: no grouping, every digit. */
  typed: (value: number): string => String(value).replace('.', ','),
  /** Monday first, as the plan is. */
  weekdays: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as readonly string[],
};

/** The texts of one part. `count` chooses the plural; a value goes in as text, never as markup: whoever writes it on the page uses
 *  textContent and attributes. A key that is not there says its own name, and tests/texts.test.ts fails. */
export const words = <T extends Texts>(texts: T): Words<T> => (key, values = {}) => {
  const count = values['count'];
  const all: Texts = texts;
  const found = all[key] ?? (typeof count === 'number' ? all[`${key}_${plural.select(count)}`] ?? all[`${key}_other`] : undefined);
  return found?.replace(/\{(\w+)\}/g, (whole, name: string) => { const v = values[name]; return v === undefined ? whole : typeof v === 'number' ? number(v) : v; }) ?? key;
};
