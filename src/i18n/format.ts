// Text with values in it, and what Intl knows of each language. No other file names a language when it writes a number or a date.
export type Value = string | number | undefined;
export type Texts = Readonly<Record<string, string>>;
const CATEGORY = /_(zero|one|two|few|many|other)$/;
/** The key as code writes it: `pages.count` for `pages.count_one` and `pages.count_other`. */
export type KeyOf<T> = { [K in keyof T & string]: K extends `${infer Base}_${'one' | 'other'}` ? Base : K }[keyof T & string];

export interface Speaker {
  /** The text of a key. `count` chooses the plural; numbers are written as the language writes them. */
  text(texts: Texts, key: string, values?: Readonly<Record<string, Value>>): string | null;
  number(value: number, options?: Intl.NumberFormatOptions): string;
  date(value: number | Date, options: Intl.DateTimeFormatOptions): string;
  list(items: readonly string[]): string;
  compare(a: string, b: string): number;
  /** What stands before the tenths: "," or ".". */
  decimal: string;
  /** A number as someone types it: no grouping, every digit. */
  typed(value: number): string;
  /** Monday first, as the plan is. */
  weekdays: readonly string[];
}

export function speaker(code: string): Speaker {
  // Formulas, code and graphs use 0-9 in every language, so the numbers around them do too.
  const locale = new Intl.Locale(code, { numberingSystem: 'latn' });
  const plural = new Intl.PluralRules(locale);
  // Read from right to left, the + of a name would jump to its other side: a mark holds it.
  const held = code === 'ar' ? (text: string) => text.replaceAll('Notes+', 'Notes+\u200E') : (text: string) => text;
  const number = (value: number, options?: Intl.NumberFormatOptions) => value.toLocaleString(locale, options);
  const date = (value: number | Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, options).format(value);
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  const decimal = new Intl.NumberFormat(locale).formatToParts(0.5).find((part) => part.type === 'decimal')!.value;
  const names = Array.from({ length: 7 }, (_, i) => date(Date.UTC(2024, 0, 1 + i), { weekday: 'long', timeZone: 'UTC' }).replace(/-feira$/, ''));
  return {
    decimal, typed: (value) => String(value).replace('.', decimal),
    number, date, list: (items) => new Intl.ListFormat(locale, { type: 'conjunction' }).format(items), compare: collator.compare,
    weekdays: names.map((name) => name.charAt(0).toLocaleUpperCase(code) + name.slice(1)),
    text(texts, key, values = {}) {
      const count = values['count'];
      const found = texts[key] ?? (typeof count === 'number' ? texts[`${key}_${plural.select(count)}`] ?? texts[`${key}_other`] : undefined);
      // Values go in as text, never as markup: whoever writes them on the page uses textContent and attributes.
      return found === undefined ? null : held(found.replace(/\{(\w+)\}/g, (whole, name: string) => { const v = values[name]; return v === undefined ? whole : typeof v === 'number' ? number(v) : v; }));
    },
  };
}
/** The plural forms a language has: what its files must bring. */
export const pluralForms = (code: string): string[] => [...new Intl.PluralRules(code).resolvedOptions().pluralCategories].sort();
export const baseOf = (key: string): string => key.replace(CATEGORY, '');
