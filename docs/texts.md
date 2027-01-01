# The texts of the interface

Paulex Edu is in Brazilian Portuguese, and only in it: `<html lang="pt-BR">` on every page, nothing to choose and nothing brought. Until January of 2027 it had 14 other languages, written by machine; the owner took them out to keep one interface that can be checked whole.

| Text | Where it is |
| --- | --- |
| What a page says | Written in full in the page or in `src/i18n/pt.ts` |
| What a script writes, and what page and script both say | `src/locales/pt-BR/<part>.json`, by a key: `msg('labs.times', { count })` from `src/i18n/words/<part>.ts` |
| Titles of courses, videos and works | In the language their author wrote them, with `translate="no"` (and `lang`, where it is known) |
| What a student writes | Never touched, in any script |

- Dates, numbers, lists and order come from `Intl`, through `intl` in `src/i18n/core.ts`.
- Never join pieces of a sentence: give it values (`{count}`, `{title}`). Plurals are `key_one` and `key_other`.
- `tests/texts.test.ts` fails at a key nobody asks for; the types fail at a key that does not exist.
- `public/theme.js` forgets `paulex.lang`, where the choice of language was kept. No address ever had a language in it.

## Pages the footer waits for

They were asked for and do not exist. Each needs a text only the owner can give, so nothing links to them: Nossa missão, Central de ajuda, Acessibilidade, Termos de uso, Política de privacidade, Política de cookies, Contato, and the official social networks.
