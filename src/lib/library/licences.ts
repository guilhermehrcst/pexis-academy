// On what terms a work is read, and where that is said. Apart from the collection: it goes to the browser. Its names are in
// src/locales/<code>/library.json. `open`: free to read at the source, with no licence to copy it.
const CC = 'https://creativecommons.org/';
export const LICENCE_URL = {
  'pd-us': 'https://www.gutenberg.org/policy/license.html', 'pd-sqlite': 'https://www.sqlite.org/copyright.html', law: 'https://www.planalto.gov.br/ccivil_03/leis/l9610.htm',
  'by-4': `${CC}licenses/by/4.0/`, by: `${CC}share-your-work/cclicenses/`, 'by-nc': `${CC}share-your-work/cclicenses/`, 'by-nc-nd': `${CC}share-your-work/cclicenses/`, 'by-nc-sa': `${CC}share-your-work/cclicenses/`, 'by-sa': `${CC}licenses/by-sa/2.5/`,
  psf: 'https://docs.python.org/pt-br/3/license.html', lua: 'https://www.lua.org/license.html', open: null,
} as const satisfies Record<string, string | null>;
export type LicenceId = keyof typeof LICENCE_URL;
