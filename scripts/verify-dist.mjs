// Post-build invariants for dist/. Runs after `astro build`; any violation fails the build (and
// therefore the deploy). No dependencies.
//
// The lists below are written out by hand on purpose. They repeat what src/lib/routes.ts derives, so an
// accidental change there is caught here by an independent path (spec R10), not confirmed by it.
import { createHash } from 'node:crypto';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { EXAMPLES } from '../src/content/code/examples.ts';
import { TASKS } from '../src/content/code/tasks.ts';
import { TRAIL } from '../src/content/code/trail.ts';
import { LANGUAGES } from '../src/lib/code/languages.ts';

const DIST = new URL('../dist/', import.meta.url).pathname;
const SITE = 'https://guilhermehrcst.github.io';

/** The course filters (V0.7), in the owner's order, after "Tudo". A hand-written mirror of
 *  COURSE_FILTER_ORDER in src/lib/course-library.ts. */
const COURSE_FILTERS = ['ensino-fundamental', 'ensino-medio', 'vestibulares', 'ensino-superior', 'tecnologia', 'pre-militar'];
/** Course pages (V0.6): /cursos/<id>/ for each course with a presentation. A hand-written mirror of
 *  COURSE_PRESENTATIONS in src/lib/course-presentations.ts; empty until a presentation is approved. */
const COURSE_PAGES = [];

/** The indexable pages (V0.3: each ready path, Vestibular's exams after it). */
const CANONICAL = [
  '/', '/ensino-medio/', '/vestibulares/', '/enem/', '/uerj/', '/pre-militar/', '/ensino-superior/', '/tecnologia/', '/materias/',
  '/materias/matematica/', '/materias/portugues/', '/materias/redacao/',
  '/materias/fisica/', '/materias/quimica/', '/materias/biologia/',
  '/materias/historia/', '/materias/geografia/', '/materias/filosofia/', '/materias/sociologia/',
  '/materias/ingles/', '/materias/espanhol/',
  '/cursos/', ...COURSE_PAGES, '/cursos/assistir/', '/biblioteca/', '/museu/',
  '/buscar/', '/sobre/', '/ajuda/',
];

/** Notes+, written out by hand: the lessons are the nine topics of the pilot. */
const LESSON_PAGES = ['aritmetica', 'fracoes', 'razao-proporcao', 'porcentagem', 'equacoes', 'funcoes', 'geometria', 'probabilidade', 'estatistica']
  .map((id) => `/notes/aulas/${id}/`);
const NOTES_PAGES = ['/notes/', '/notes/comecar/', '/notes/cursos/', '/notes/cursos/matematica/', ...LESSON_PAGES, '/notes/desafios/',
  '/notes/anotacoes/', '/notes/planejamento/', '/notes/biblioteca/', '/notes/laboratorio/', '/notes/revisao/', '/notes/flashcards/', '/notes/foco/',
  '/notes/simulado/', '/notes/progresso/', '/notes/dados/', '/notes/sistema/'];
/** PCode: one page, with its own shell (src/pages/code/index.astro). */
const CODE_PAGE = '/code/';
CANONICAL.push(...NOTES_PAGES, CODE_PAGE);

/** The two pages of the courses and the library, in their own shell (src/layouts/Learn.astro). */
const LEARN_PAGES = ['/cursos/', '/cursos/assistir/', '/biblioteca/'];

/** The sidebar of Notes+, on each of its pages, in order. */
const NOTES_NAV = ['/notes/', '/notes/cursos/', '/notes/desafios/', '/notes/anotacoes/', '/cursos/?tipo=videoaula', '/notes/planejamento/', '/notes/biblioteca/', '/notes/laboratorio/'];
const NOTES_PRACTICE = ['/notes/revisao/', '/notes/flashcards/', '/notes/simulado/', '/notes/foco/', '/notes/progresso/'];
const NOTES_TABS = NOTES_NAV.slice(0, 4);

/** The six paths, in the approved order (V0.3), and the paths still in preparation: built and linked, but
 *  noindex, out of the sitemap, and listing no resource. */
const PATHS = ['/ensino-fundamental/', '/ensino-medio/', '/vestibulares/', '/pre-militar/', '/ensino-superior/', '/tecnologia/'];
const PREPARING = ['/ensino-fundamental/'];

/** The fields of Ensino Superior, in page order (V0.4 QA P1-RC2): Matemática and Computação since V0.3, then
 *  the fields planned for the Gate B university courses. A field is shown only with a published course. */
const SUPERIOR_FIELDS = ['matematica', 'computacao', 'fisica', 'biologia', 'psicologia', 'economia', 'meio-ambiente'];

/** Routes of the former personal site that keep a destination (spec §8.4), and pages that moved since. */
const REDIRECTS = {
  '/pt/': '/',
  '/courses/': '/materias/',
  '/pt/cursos/': '/materias/',
  '/courses/enem/': '/enem/',
  '/pt/cursos/enem/': '/enem/',
  '/courses/uerj/': '/uerj/',
  '/pt/cursos/uerj/': '/uerj/',
  '/notes/code/': '/code/',
  '/materiais/': '/biblioteca/',
};

/** Routes of the former personal site that are gone: they fall through to the 404 (spec §8.4, Q2). */
const GONE = ['/resume/', '/pt/curriculo/'];

/** The six paths, by the name each has. */
const NAV = [['ensino-fundamental', 'Ensino Fundamental'], ['ensino-medio', 'Ensino Médio'], ['pre-militar', 'Pré-Militar'], ['vestibulares', 'Vestibular'], ['ensino-superior', 'Ensino Superior'], ['tecnologia', 'Tecnologia']];
/** What the header leads to, on every page, in order: the four environments. */
const DOORS = [['courses', '/cursos/', 'Cursos'], ['library', '/biblioteca/', 'Biblioteca'], ['museum', '/museu/', 'Museu'], ['code', '/code/', 'PCode']];
/** The one each page belongs to: the paths, the exams and the subjects are guides to the courses. */
const DOOR_OF = (path) => (DOORS.find(([, href]) => path.startsWith(href))?.[0] ?? (['/enem/', '/uerj/'].includes(path) || path.startsWith('/materias/') || NAV.some(([id]) => path === `/${id}/`) ? 'courses' : null));
/** Where a path's courses are: the library, filtered by the address (the view is the fragment, for who has no script). */
const LEVEL = { 'ensino-fundamental': 'fundamental', 'ensino-medio': 'medio', vestibulares: 'vestibular', 'ensino-superior': 'superior', tecnologia: 'tecnologia', 'pre-militar': 'pre-militar' };
const VIEW_HREF = (path) => `/cursos/?nivel=${LEVEL[path]}#cursos-${path}`;

/** The order of the six path cards on the Home (V2.2): the header's line, not the taxonomy's. Written out by
 *  hand, independent of HOME_PATH_ORDER (src/lib/home-featured.ts), which it must equal. */
/** What /cursos/ lists: courses as its resources, and beside them the materials to practise with. Mirrors src/lib/libraries.ts. */
const LIBRARIES = { '/cursos/': ['course', 'track', 'playlist', 'lessons', 'lesson'] };
const MATERIAL_FORMATS = ['practice', 'simulator', 'past-exam', 'reference'];

/** Hosts a page may link out to: the providers of published resources and the official exam pages.
 *  Mirrors COURSE_HOSTS in src/lib/learning-resources.ts and OFFICIAL_HOSTS in src/lib/official-sources.ts
 *  (a unit test keeps the copies equal). */
const COURSE_HOSTS = [
  'cs50.harvard.edu',
  'ocw.mit.edu',
  'www.ev.org.br',
  'educacao-executiva.fgv.br',
  'www.netacad.com',
  'kultivi.com',
  'www.gov.br',
  'www.revista.vestibular.uerj.br',
  // L001: hosts reviewed in the lot manifest, each with its institution.
  'www.fuvest.br',
  'oyc.yale.edu',
  'www.theodinproject.com',
  'learn.microsoft.com',
  'vestibular.ita.br',
];
const OFFICIAL_HOSTS = ['www.gov.br', 'sistema.vestibular.uerj.br', 'www.revista.vestibular.uerj.br'];
const EXTERNAL_HOSTS = new Set([...COURSE_HOSTS, ...OFFICIAL_HOSTS]);
/** Where the works of the library and what the museum shows were read, each on its page and nowhere else. */
const READ_AT = {
  '/biblioteca/': new Set(['www.gutenberg.org', 'openstax.org', 'doaj.org', 'arxiv.org', 'docs.python.org', 'www.lua.org', 'developer.mozilla.org', 'www.sqlite.org', 'www.planalto.gov.br']),
  '/museu/': new Set(['www.gutenberg.org', 'openstax.org', 'doaj.org', 'science.nasa.gov', 'images.nasa.gov', 'docs.python.org', 'www.lua.org', 'developer.mozilla.org', 'www2.fab.mil.br']),
};

/** YouTube, the one service outside the site. Its links are these addresses, each on its page and nowhere else. */
/** The video pinned on the Home, read from its record. */
const PINNED = /id: '([\w-]{11})'.*?channel: '(https:\/\/www\.youtube\.com\/@[\w-]+)'/.exec(readFileSync(new URL('../src/lib/home/video.ts', import.meta.url), 'utf8'));
const VIDEO_LINKS = {
  '/': [`https://youtu.be/${PINNED[1]}`, PINNED[2]],
  '/cursos/': ['https://www.youtube.com/results?search_query=videoaula'],
  '/notes/dados/': ['https://www.youtube.com/t/terms', 'https://policies.google.com/privacy'],
  '/sobre/': ['https://www.youtube.com/t/terms', 'https://policies.google.com/privacy'],
  '/cursos/assistir/': ['https://www.youtube.com/t/terms', 'https://policies.google.com/privacy', 'https://www.youtube.com/'],
};
/** What the team chose, read from its record: the playlists that open here, and the videos whose picture stands for one. */
const TEAM_RECORD = readFileSync(new URL('../src/lib/video/team.ts', import.meta.url), 'utf8');
const TEAM_LISTS = new Set([...TEAM_RECORD.matchAll(/^ {2}list\(\{ id: '([\w-]{12,64})'/gm)].map((m) => m[1]));
const TEAM_COVERS = new Set([...TEAM_RECORD.matchAll(/\scover: '([\w-]{11})'/g)].map((m) => m[1]));
/** The one picture that may come from outside: the author's own for something the team chose, at two sizes, asked for only near the
 *  screen, without saying from which page, and with nothing to announce because the title is beside it. On these pages alone. */
const COVER_PAGES = new Set(['/', '/cursos/', '/cursos/assistir/']);
/** And the picture of the pinned video, on the Home. */
const isPinned = (url) => new RegExp(`^https://i\\.ytimg\\.com/vi/${PINNED[1]}/(?:sddefault|hq720)\\.jpg$`).test(url);
const isCover = (url) => { const m = /^https:\/\/i\.ytimg\.com\/vi\/([\w-]{11})\/(?:mqdefault|hqdefault|sddefault|hq720)\.jpg$/.exec(url); return m !== null && TEAM_COVERS.has(m[1]); };
const coversOf = (tag) => [/\ssrc="([^"]*)"/.exec(tag)?.[1] ?? '', ...(/\ssrcset="([^"]*)"/.exec(tag)?.[1] ?? '').split(',').map((c) => c.trim().split(/\s+/)[0]).filter(Boolean)];
/** Where a page of a video starts: the address after the # is a playlist of the team, not an element of the page. */
const opensHere = (href) => { const m = /^\/cursos\/assistir\/#lista=([\w-]+)$/.exec(href); return m !== null && TEAM_LISTS.has(m[1]); };
/** Where the PCode starts a project: the same, with one of its languages. */
const startsHere = (href) => /^\/code\/#linguagem=(python|lua|javascript|typescript|web|sql)$/.test(href);

/** Pages that may run JavaScript of their own, beside the header's (which every page of the catalogue
 *  carries). Every other page is complete, static HTML (spec §7). */
const SCRIPT_PAGES = new Set(['/', '/buscar/', '/museu/']);

/** The one classic script, in the head of every page: the theme, chosen before the first paint. */
const THEME_TAG = '<script src="/theme.js"></script>';
/** Written here on its own, not read from src/lib/policy.ts: a change of what a page may do is a change of both. */
const policy = (more = {}) => `<meta http-equiv="Content-Security-Policy" content="${Object.entries({
  'default-src': "'none'", 'script-src': "'self'", 'style-src': "'self' 'unsafe-inline'", 'img-src': "'self' data: blob:", 'font-src': "'self' data:", ...(more['media-src'] ? { 'media-src': '' } : {}),
  'connect-src': "'none'", 'worker-src': "'self'", 'manifest-src': "'self'", 'frame-src': "'none'", 'object-src': "'none'", 'base-uri': "'self'", 'form-action': "'self'", ...more,
}).map((r) => r.join(' ')).join('; ')}">`;
const CSP = policy();
const COVERS = "'self' data: blob: https://i.ytimg.com";
/** On the Home one video plays: the player that keeps no cookie before it, and nothing else of YouTube. */
const HOME_CSP = policy({ 'img-src': COVERS, 'frame-src': 'https://www.youtube-nocookie.com' });
/** The courses show covers. */
const COURSES_CSP = policy({ 'img-src': COVERS });
/** The page of a video also runs what opens YouTube's player, and frames it, and nothing else. */
const PLAYER_CSP = policy({ 'script-src': "'self' https://www.youtube.com", 'img-src': COVERS, 'frame-src': 'https://www.youtube-nocookie.com https://www.youtube.com' });
/** The PCode asks this site for its runtimes, and frames nothing that has an address: programs run in frames written in place
 *  (srcdoc), of an origin that is nobody's, with a stricter policy of their own (src/lib/code/frame.ts). Those frames are held by this
 *  policy too, so what they need is here; no other address is. */
const CODE_CSP = policy({ 'script-src': "'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:", 'media-src': 'data: blob:', 'connect-src': "'self'", 'worker-src': "'self' blob:" });
/** The library asks this site for the works kept here, and nobody else. */
const LIBRARY_CSP = policy({ 'connect-src': "'self'" });
/** What runs each language (scripts/runtimes.mjs): code of others that names the network, never read by a page as a script and only run
 *  inside those frames. Each file is the reviewed one, byte by byte. */
const RUNTIMES = new Map(Object.values(JSON.parse(readFileSync(new URL('../src/lib/code/runtimes.json', import.meta.url), 'utf8'))).flatMap((r) => r.files).map((f) => [`/code/runtimes/${f.path}`, f.sha256]));
/** Nothing the site ships may open a connection, set a cookie or load further code from elsewhere. */
const NETWORK = /\bfetch\s*\(|\b(XMLHttpRequest|sendBeacon|WebSocket|EventSource|RTCPeerConnection|importScripts)\b|document\.cookie/;

/** The former personal site must leave no trace (spec §3, §9.2). The site's own origin is allowed only
 *  inside canonical and og:url, which are stripped before this check runs. */
const DENY = [/Guilherme/, /guilhermehrcst/, /linkedin\.com\/in\//, /instagram\.com\//, /Pexiscale/, /pexiscale\.com/, /\bLume\b/, /Pexis Machine/,
  // The former brand (Paulex Edu replaces Pexis Academy): its name never reaches a built page. The base path
  // /pexis-academy/ is lowercase and is added after this check (rebase-dist).
  /\bPexis\b/];

const SECRET_PATTERNS = [/AKIA[0-9A-Z]{16}/, /sk_(live|test)_[0-9a-zA-Z]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /ghp_[0-9A-Za-z]{30,}/, /eyJhbGciOi/];

const errors = [];
const fail = (page, msg) => errors.push(`${page}: ${msg}`);
const fileFor = (p) => join(DIST, p.endsWith('/') ? p + 'index.html' : p);
const attrs = (html, re) => [...html.matchAll(re)].map((m) => m[1]);
/** The footer: six columns, every link a page or a section that exists. The repository is the one address outside. */
const REPOSITORY = 'https://github.com/guilhermehrcst/pexis-academy';
const FOOTER = [
  ['Explorar', ['/cursos/', '/biblioteca/', '/museu/', '/code/']],
  ['Notes+', ['/notes/anotacoes/', '/notes/planejamento/', '/notes/laboratorio/']],
  ['Institucional', ['/sobre/', '/sobre/#metodologia', '/sobre/#curadoria', '/sobre/#verificacao']],
  ['Suporte', ['/ajuda/', '/ajuda/#perguntas', '/notes/dados/']],
  ['Termos e políticas', ['/sobre/#privacidade', '/sobre/#dados', '/sobre/#licencas']],
  ['Conectar', [REPOSITORY]],
];
/** Where the Home's footer is not, the header's menu leads to the policies, the licences and what this browser keeps. */
const MENU = ['/sobre/', '/ajuda/', '/sobre/#privacidade', '/sobre/#dados', '/sobre/#licencas', '/notes/dados/'];
const MENU_BLOCK = /<details\b[^>]*\sdata-site-menu[\s\S]*?<\/details>/g;
const BRAND = 'Paulex Edu';
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const meta = (html, attr, name) => new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`).exec(html)?.[1];

/* Generic checks: they hold for any page this site builds. -------------------------------------- */

function checkLandmarks(path, html) {
  const ids = attrs(html, /\sid="([^"]+)"/g);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) fail(path, `duplicate id: ${[...new Set(dup)].join(', ')}`);
  if (!/<main id="main"/.test(html) || !/href="#main"/.test(html)) fail(path, 'skip link or main landmark missing');
  if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) fail(path, 'expected exactly one <h1>');
}

/** Every image says what it is (alt, empty only when decorative; Astro prints an empty alt as a bare
 *  `alt`) and reserves its box (width and height), so nothing shifts when it loads. */
function checkImages(path, html) {
  for (const tag of html.match(/<img\b[^>]*>/g) ?? []) {
    if (!/\salt(?=[\s=>])/.test(tag)) fail(path, `<img> without alt: ${tag.slice(0, 80)}`);
    if (!/\swidth="\d+"/.test(tag) || !/\sheight="\d+"/.test(tag)) fail(path, `<img> without width and height: ${tag.slice(0, 80)}`);
  }
}

/** Resources must be first-party: no third-party requests. One exception: the pictures of the team's playlists
 *  (TEAM_COVERS), which YouTube keeps; each is asked for only when its card comes near the screen, and without saying from where. */
function checkThirdParty(path, html) {
  for (const [tag, src] of html.matchAll(/<(?:script|img|source|video|iframe)[^>]*\ssrc="([^"]+)"[^>]*>/g)) {
    if (src.startsWith('/')) continue;
    if (!tag.startsWith('<img') || !COVER_PAGES.has(path) || !coversOf(tag).every((c) => isCover(c) || (path === '/' && isPinned(c)))) fail(path, `external resource ${src}`);
    // The pinned one is in the first screen: it is not lazy.
    else if ((!/\sloading="lazy"/.test(tag) && !isPinned(src)) || !/\sreferrerpolicy="no-referrer"/.test(tag) || !/\salt(?:=""|(?=[\s>]))/.test(tag)) fail(path, `the picture of a video is lazy, without a referrer and decorative: ${src}`);
  }
  for (const m of html.matchAll(/<link\b([^>]*)>/g)) {
    const rel = /rel="([^"]+)"/.exec(m[1])?.[1] ?? '';
    const href = /href="([^"]+)"/.exec(m[1])?.[1] ?? '';
    if (/stylesheet|preload|icon|modulepreload/.test(rel) && !href.startsWith('/')) fail(path, `external ${rel} ${href}`);
  }
}

/** Internal links resolve and anchors exist. Every external link goes to an allowed host over HTTPS, in
 *  a new tab, without handing the page a reference back (noopener noreferrer). */
/** What an address of PCode may name. */
const CODE_ASKS = { linguagem: LANGUAGES, exemplo: EXAMPLES, exercicio: TASKS, trilha: TRAIL };
/** The page has an element with this id: the attribute itself, never a suffix such as data-resource-id. */
const hasId = (html, id) => new RegExp(`\\sid="${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(html);
function checkLinks(path, html) {
  for (const m of html.matchAll(/<a\b([^>]*)>/g)) {
    const raw = /\shref="([^"]+)"/.exec(m[1])?.[1];
    if (raw === undefined) continue;
    const href = raw.replace(/&amp;/g, '&');
    if (href.startsWith('#')) {
      // In PCode, what comes after the # opens a project (src/lib/code/address.ts).
      const ask = path === CODE_PAGE ? /^#(linguagem|exemplo|exercicio|trilha)=([\w.-]+)$/.exec(href) : null;
      if (ask) { if (!CODE_ASKS[ask[1]].some((x) => x.id === ask[2])) fail(path, `PCode has nothing called ${href}`); continue; }
      if (!hasId(html, href.slice(1))) fail(path, `dangling anchor ${href}`);
      continue;
    }
    if (href.startsWith('/')) {
      const [beforeHash, hash] = href.split('#');
      const target = beforeHash.split('?')[0];
      if (!existsSync(fileFor(target))) fail(path, `broken internal link ${href}`);
      else if (hash && (opensHere(href) || startsHere(href))) continue;
      else if (hash && !hasId(readFileSync(fileFor(target), 'utf8'), hash)) fail(path, `dangling anchor ${href}`);
      continue;
    }
    let url;
    try { url = new URL(href); } catch { fail(path, `bad link ${href}`); continue; }
    if (href === REPOSITORY) { if (!/rel="noopener"/.test(m[1])) fail(path, 'the repository link is noopener'); continue; }
    if (url.protocol !== 'https:') fail(path, `external link not https: ${href}`);
    if (!EXTERNAL_HOSTS.has(url.hostname) && !READ_AT[path]?.has(url.hostname) && !VIDEO_LINKS[path]?.includes(href)) fail(path, `external link to a host that is not allowed: ${href}`);
    if (!/target="_blank"/.test(m[1])) fail(path, `external link must open in a new tab: ${href}`);
    const rel = /rel="([^"]+)"/.exec(m[1])?.[1] ?? '';
    if (!/\bnoopener\b/.test(rel) || !/\bnoreferrer\b/.test(rel)) fail(path, `external link without rel="noopener noreferrer": ${href}`);
  }
}

function checkScripts(path, document) {
  const head = document.slice(0, document.indexOf('</head>'));
  if (head.split(THEME_TAG).length !== 2 || document.split(THEME_TAG).length !== 2) fail(path, 'the theme script is in the head, once');
  if (!head.includes({ '/': HOME_CSP, '/cursos/': COURSES_CSP, '/cursos/assistir/': PLAYER_CSP, [CODE_PAGE]: CODE_CSP, '/biblioteca/': LIBRARY_CSP }[path] ?? CSP)) fail(path, 'the page says what it may load and talk to (Content-Security-Policy)');
  // A policy in a <meta> holds only what comes after it.
  if (head.search(/<(?:script|link|style)\b(?![^>]*rel="canonical")/) < head.indexOf('http-equiv="Content-Security-Policy"')) fail(path, 'something is asked for before the policy');
  const html = document.replace(THEME_TAG, '');
  // Every script is a first-party module (inlined or from /_astro/). A page may run the header's placement
  // script (Global Navigation hotfix) on every page, and the search page its own: nothing else.
  const tags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  const scripts = tags.map(([, attributes, inline]) => {
    const src = /\ssrc="([^"]+)"/.exec(attributes)?.[1];
    if (!/type="module"/.test(attributes)) fail(path, 'a script is a module');
    if (src && !src.startsWith('/_astro/')) fail(path, `script from outside the site: ${src}`);
    return src ? (existsSync(fileFor(src)) ? readFileSync(fileFor(src), 'utf8') : '') : inline;
  });
  if (scripts.length !== (html.match(/<script\b/g) ?? []).length) fail(path, 'a script tag is not closed');
  // Notes+: the shell, and at most one of the page.
  if (NOTES_PAGES.includes(path)) {
    if (scripts.length < 1 || scripts.length > 2) fail(path, `expected the shell and at most one module of the page, found ${scripts.length}`);
    return;
  }
  // PCode: the header, and the door to the workspace, which brings the rest when a project is asked for.
  if (path === CODE_PAGE) {
    if (scripts.length !== 2) fail(path, `expected the header and the module of the page, found ${scripts.length}`);
    return;
  }
  // The courses area: the module of the page with its shell. What they keep, they keep in this browser (Notes+'s own
  // store); that none reaches for the network is asked of every file of dist, at the end.
  if (LEARN_PAGES.includes(path)) {
    if (scripts.length !== 1) fail(path, `expected the module of the page, found ${scripts.length}`);
    // What brings the player is in the module of the page that plays, and in no other script of the site.
    if (scripts.some((code) => /youtube\.com\/iframe_api/.test(code)) !== (path === '/cursos/assistir/')) fail(path, 'the player belongs to the page of a video');
    return;
  }
  // Everywhere else: the header, and only on the Home and the search one of the page. They keep nothing and reach nowhere.
  const ofHeader = scripts.filter((code) => /data-scrolled/.test(code));
  if (ofHeader.length !== 1) fail(path, `expected one header script, found ${ofHeader.length}`);
  for (const code of ofHeader) {
    if (/\b(localStorage|sessionStorage|indexedDB)\b|\bimport\s*\(/.test(code) || NETWORK.test(code)) fail(path, 'the header script reaches for storage, the network or another script');
    if (code.length > 3072) fail(path, `the header script is ${code.length} bytes`);
  }
  // The Home may ask whether this browser has a library, once, and nothing else of it.
  const asked = (code) => (path === '/' ? code.replace(/\bindexedDB\.databases\(\)/, '') : code);
  for (const code of scripts.map(asked)) if (NETWORK.test(code) || /\b(sessionStorage|indexedDB)\b/.test(code)) fail(path, 'a script of the catalogue reaches for the network or for storage');
  const others = scripts.length - 1;
  if (others !== (SCRIPT_PAGES.has(path) ? 1 : 0)) fail(path, `expected ${SCRIPT_PAGES.has(path) ? 'one module' : 'no module'} of the page beside the header's, found ${others}`);
}

/* Accessibility, structurally (spec §7): what can be read from the HTML without a browser. */
const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
/** A link's accessible name: aria-label, else its text without what is hidden from assistive tech. */
const nameOf = (attributes, inner) => {
  const label = /\saria-label="([^"]*)"/.exec(attributes)?.[1];
  if (label !== undefined) return decode(label).trim();
  // As a browser computes it: an image counts by its alt, an element with role="img" by its label.
  const named = inner
    .replace(/<([a-z]+)\b[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/\1>/g, '')
    .replace(/<[a-z]+\b[^>]*\srole="img"[^>]*\saria-label="([^"]*)"[^>]*>/g, ' $1 ')
    .replace(/<img\b[^>]*\salt="([^"]*)"[^>]*>/g, ' $1 ');
  return decode(named.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
};

function checkAccessibility(path, html) {
  const main = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');
  // Headings never skip a level on the way down.
  let previous = 0;
  for (const m of main.matchAll(/<h([1-6])[\s>]/g)) {
    const level = Number(m[1]);
    if (previous && level > previous + 1) fail(path, `heading skips from h${previous} to h${level}`);
    previous = level;
  }
  // Every link has a name, and one name never leads to two different places.
  const names = new Map();
  for (const m of main.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
    const href = /\shref="([^"]*)"/.exec(m[1])?.[1] ?? '';
    const name = nameOf(m[1], m[2]);
    if (!name) { fail(path, `link without an accessible name: ${href}`); continue; }
    if (names.has(name) && names.get(name) !== href) fail(path, `"${name}" leads to ${names.get(name)} and ${href}`);
    names.set(name, href);
    if (/target="_blank"/.test(m[1]) && !/class="sr-only"[^>]*>[^<]*nova aba/.test(m[2])) fail(path, `new-tab link does not say so: ${href}`);
  }
  // Navigation landmarks are told apart.
  const navs = [...main.matchAll(/<nav\b([^>]*)>/g)].map((m) => /aria-label(?:ledby)?="([^"]+)"/.exec(m[1])?.[1] ?? '');
  if (navs.some((n) => !n)) fail(path, 'every nav has a label');
  if (new Set(navs).size !== navs.length) fail(path, `nav labels repeat: ${navs.join(', ')}`);
  if (/\stabindex="[1-9]/.test(main)) fail(path, 'no positive tabindex');
}

/* Canonical pages. --------------------------------------------------------------------------------- */

function checkHead(path, html) {
  if (!html.includes('<html lang="pt-BR"')) fail(path, 'expected <html lang="pt-BR">');
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
  if (title.length < 5) fail(path, 'missing <title>');
  if (path === '/' ? !title.startsWith(BRAND) : !title.endsWith(`| ${BRAND}`)) fail(path, `title pattern: ${title}`);
  const description = meta(html, 'name', 'description') ?? '';
  if (description.length < 70 || description.length > 160) fail(path, `description must be 70-160 characters (${description.length})`);
  if (!html.includes(`<link rel="canonical" href="${SITE}${path}"`)) fail(path, 'canonical mismatch');
  if (meta(html, 'property', 'og:site_name') !== BRAND) fail(path, `og:site_name must be ${BRAND}`);
  if (meta(html, 'property', 'og:locale') !== 'pt_BR') fail(path, 'og:locale must be pt_BR');
  if (/hreflang=/.test(html)) fail(path, 'V0.1 is Portuguese only: no hreflang');
  if (/<meta name="robots" content="[^"]*noindex/.test(html)) fail(path, 'must be indexable');
  // "About 60 characters" (spec §8.1), held to 65 so a long subject name still fits.
  if (title.length > 65) fail(path, `title longer than 65 characters (${title.length})`);
  if (meta(html, 'property', 'og:title') !== title) fail(path, 'og:title must equal the title');
  if (meta(html, 'property', 'og:description') !== description) fail(path, 'og:description must equal the description');
  if (meta(html, 'property', 'og:url') !== `${SITE}${path}`) fail(path, 'og:url must equal the canonical');
  if (meta(html, 'name', 'twitter:card') !== 'summary') fail(path, 'twitter:card must be summary');
  if (/og:image/.test(html)) fail(path, 'no og:image in V0.1');
  seenTitles.push([path, title]);
  seenDescriptions.push([path, description]);
}
/** What a page waits for before it paints: its stylesheets, as they travel. 186 KB of faces nobody asked for once held
 *  back the first word of every page. */
const SHEETS_KB = 40;
/** The page with the editor and formulas beside a video. */
const WATCH_KB = 50;
const sheetWeight = new Map();
function checkSheets(path, html) {
  let total = 0;
  for (const [, href] of html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)) {
    const css = readFileSync(join(DIST, href), 'utf8');
    if (!sheetWeight.has(href)) sheetWeight.set(href, gzipSync(css).length);
    total += sheetWeight.get(href);
  }
  if (!total) fail(path, 'no stylesheet');
  const most = path === '/cursos/assistir/' ? WATCH_KB : SHEETS_KB;
  if (total > most * 1024) fail(path, `stylesheets weigh ${Math.round(total / 1024)} KB, over ${most} KB`);
}
const seenTitles = [];
const seenDescriptions = [];
function checkUnique(list, what) {
  const byValue = new Map();
  for (const [path, value] of list) byValue.set(value, [...(byValue.get(value) ?? []), path]);
  for (const [value, paths] of byValue) if (paths.length > 1) fail(paths.join(', '), `share the same ${what}: ${value}`);
}

/** The shell of Notes+: what checkShell asks of the catalogue, asked of a workspace that has no institutional
 *  header or footer. The icons, the theme, the way back to Paulex Edu and the honest note on where the data
 *  lives are on every page. */
function checkNotesShell(path, html) {
  if (!/<html\b[^>]*\sdata-notes[\s>=]/.test(html)) fail(path, 'a Notes+ page declares its theme scope');
  if (/<html\b[^>]*\sdata-theme=/.test(html)) fail(path, 'the theme is the reader\'s, never the page\'s');
  if (/<header class="edu-header"/.test(html) || /<footer class="edu-footer"/.test(html)) fail(path, 'Notes+ does not carry the catalogue\'s header or footer');
  const side = /<div\b[^>]*\sdata-sidebar[^>]*>[\s\S]*?<div\b[^>]*data-page/.exec(html)?.[0] ?? html.slice(html.indexOf('data-sidebar'), html.indexOf('<main'));
  const navOf = (label) => new RegExp(`<nav\\b[^>]*aria-label="${label}"[^>]*>([\\s\\S]*?)</nav>`).exec(html)?.[1] ?? '';
  for (const [label, links] of [['Notes\\+', NOTES_NAV], ['Praticar', NOTES_PRACTICE], ['Atalhos', NOTES_TABS]]) {
    const nav = navOf(label);
    if (JSON.stringify(hrefsIn(nav)) !== JSON.stringify(links)) fail(path, `navigation ${label}: ${hrefsIn(nav).join(',')}`);
    for (const m of nav.matchAll(/<a\b([^>]*)>/g)) {
      const href = /href="([^"]+)"/.exec(m[1])?.[1] ?? '';
      if (/aria-current="page"/.test(m[1]) !== (href === path)) fail(path, `aria-current on ${href}`);
    }
  }
  if (!hrefsIn(side).includes('/') || !hrefsIn(side).includes('/notes/dados/')) fail(path, 'the sidebar leads back to Paulex Edu and to the reader\'s data');
  checkChoices(path, html);
  for (const icon of ICON_FILES) {
    if (!html.includes(`href="${icon}"`)) fail(path, `the page links ${icon}`);
    else if (!existsSync(fileFor(icon))) fail(path, `${icon} is missing from dist`);
  }
  const footer = /<footer\b[\s\S]*?<\/footer>/.exec(html)?.[0] ?? '';
  if (!/só neste navegador/.test(footer) || !/apaga tudo/.test(footer)) fail(path, 'the footer says where what is written lives, and how it is lost');
  if (!/<noscript>/.test(html)) fail(path, 'the page says what needs JavaScript');
  // A button that only a script can answer is hidden until that script runs.
  for (const m of html.matchAll(/<button\b[^>]*\sdata-find-open\b[^>]*>/g)) if (!/\shidden[\s>=]/.test(m[0])) fail(path, 'the search button waits for its script');
}

/** PCode: the start screen is a whole page before any script, with the header of Paulex Edu; the workspace waits, empty and hidden, for
 *  a project to be asked for. Its icons are its own. */
const CODE_LANGUAGES = [['python', 'runs'], ['lua', 'runs'], ['javascript', 'runs'], ['typescript', 'runs'], ['sql', 'runs'], ['web', 'preview'], ['rust', 'edit'], ['go', 'edit'], ['c', 'edit'], ['cpp', 'edit'], ['julia', 'edit']];
function checkCodeShell(path, html) {
  if (!/<html\b[^>]*\sdata-pcode[\s>=]/.test(html) || /<html\b[^>]*\sdata-theme=/.test(html)) fail(path, 'PCode declares its colours, and leaves the theme to the reader');
  checkChoices(path, html);
  checkHeader(path, html);
  for (const icon of ICON_FILES) {
    if (!html.includes(`href="/code${icon}"`)) fail(path, `the page links its own ${icon}`);
    else if (!existsSync(fileFor(`/code${icon}`))) fail(path, `/code${icon} is missing from dist`);
  }
  if (!/<div\b[^>]*\sdata-code-root[^>]*\shidden[\s>]/.test(html) || !/<main\b[^>]*\sdata-code-body[^>]*>\s*<\/main>/.test(html)) fail(path, 'the workspace waits, hidden, for a project');
  const list = /<section class="pc-languages"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
  const shown = [...list.matchAll(/href="#linguagem=([^"]+)"[\s\S]*?data-kind="([^"]+)"/g)].map((m) => [m[1], m[2]]);
  if (JSON.stringify(shown) !== JSON.stringify(CODE_LANGUAGES)) fail(path, `what each language does here: ${JSON.stringify(shown)}`);
  for (const m of html.matchAll(/<button\b[^>]*\sdata-start-[^>]*>/g)) if (!/\sdisabled[\s>=]/.test(m[0])) fail(path, 'a button of the start screen waits for its script');
  if (!/<noscript>/.test(html) || !/só neste navegador/.test(html) || !/apaga todos/.test(html)) fail(path, 'the page says what needs JavaScript, where projects live and how they are lost');
}

/** The shell of the courses: what checkShell asks of the catalogue, asked of an area whose header has the search and whose places are
 *  in a sidebar. The places are written out by hand; the institutions are the ones the page itself offers. */
const LEARN_PLACES = [
  ['Navegação principal', ['/cursos/', '/cursos/?tipo=curso', '/cursos/?tipo=videoaula', '/cursos/?tipo=playlist', '/cursos/?tipo=trilha']],
  ['Seu aprendizado', ['/cursos/?ver=continuar', '/cursos/?ver=historico', '/cursos/?ver=biblioteca', '/cursos/?ver=favoritos', '/cursos/?ver=depois', '/notes/anotacoes/']],
  ['Disciplinas', ['matematica', 'linguagens', 'natureza', 'humanas', 'tecnologia', 'idiomas'].map((id) => `/cursos/?disciplina=${id}`)],
];
/** The library's, by format, what is the reader's, the disciplines and the sources. */
const LIBRARY_PLACES = [
  ['/biblioteca/', ...['livro', 'artigo', 'apostila', 'documentacao', 'prova', 'exercicio', 'historico', 'universitario'].map((id) => `/biblioteca/?tipo=${id}`)],
  ['salvos', 'favoritos', 'historico'].map((id) => `/biblioteca/?ver=${id}`),
  ['matematica', 'fisica', 'quimica', 'biologia', 'computacao', 'engenharia', 'historia', 'filosofia', 'literatura', 'sociais', 'idiomas', 'economia'].map((id) => `/biblioteca/?disciplina=${id}`),
];
function checkLearnShell(path, html) {
  if (!/<html\b[^>]*\sdata-learn[\s>=]/.test(html) || /<html\b[^>]*\sdata-theme=/.test(html)) fail(path, 'the courses declare their shell, and never the theme');
  if (/<header class="edu-header"/.test(html)) fail(path, 'one header');
  checkChoices(path, html);
  for (const icon of ICON_FILES) if (!html.includes(`href="${icon}"`)) fail(path, `the page links ${icon}`);
  const header = checkMenu(path, /<header class="lh"[\s\S]*?<\/header>/.exec(html)?.[0] ?? '');
  const brand = /<a\b[^>]*\sdata-brand[^>]*>([\s\S]*?)<\/a>/.exec(header);
  if (!brand || !/href="\/"/.test(brand[0]) || !/aria-label="Paulex Edu, página inicial"/.test(brand[0]) || !showsSymbol(brand[1]) || !/>Paulex Edu<\/span>/.test(brand[1])) fail(path, 'the header shows the symbol and the name, linked home');
  if ((header.match(/<form\b[^>]*action="\/buscar\/"[^>]*method="get"[^>]*role="search"/g) ?? []).length !== 1) fail(path, 'the search works by the search page\'s address');
  if (JSON.stringify(hrefsIn(header.replace(/<template\b[\s\S]*?<\/template>/g, ''))) !== JSON.stringify(['/', ...DOORS.map(([, href]) => href), '/notes/']) || !/>Abrir Notes\+</.test(header)) fail(path, 'the header leads home, to the four environments and to Notes+');
  if (attrs(header, /<a\b[^>]*\sdata-door="([^"]+)"[^>]*\sdata-here/g).join() !== DOOR_OF(path)) fail(path, 'the header marks where one is');
  // A button that only a script can answer is hidden until that script runs.
  for (const [button] of header.matchAll(/<button\b[^>]*>/g)) if (!/\sdata-theme-set=/.test(button) && !/\shidden[\s>]/.test(button)) fail(path, `the button waits for its script: ${button.slice(0, 120)}`);
  const side = html.slice(html.search(/<div\b[^>]*\sdata-sidebar/), html.indexOf('<main'));
  const navs = [...side.matchAll(/<nav\b[^>]*aria-labelledby="([^"]+)"[^>]*>([\s\S]*?)<\/nav>/g)].map(([, id, body]) => [new RegExp(`<p\\b[^>]*\\sid="${id}"[^>]*>([^<]*)<`).exec(body)?.[1], hrefsIn(body)]);
  const library = path === '/biblioteca/';
  const places = library ? navs.slice(0, 3).map(([, links]) => links) : navs.slice(0, 3);
  if (JSON.stringify(places) !== JSON.stringify(library ? LIBRARY_PLACES : LEARN_PLACES)) fail(path, `the sidebar ${JSON.stringify(places)}`);
  const by = library ? /^\/biblioteca\/\?fonte=[a-z0-9-]+$/ : /^\/cursos\/\?instituicao=[a-z0-9-]+$/;
  if (navs.length !== 5 || navs[3][0] !== (library ? 'Fontes' : 'Instituições') || navs[3][1].length < 10 || !navs[3][1].every((href) => by.test(href))) fail(path, 'the sidebar has the institutions');
  if (JSON.stringify(navs[4]?.[1]) !== JSON.stringify(DOORS.filter(([id]) => id !== DOOR_OF(path)).map(([, href]) => href))) fail(path, 'the sidebar ends with the other environments');
  if (!/<nav\b[^>]*data-breadcrumb/.test(html)) fail(path, 'the page has its trail');
  if (!/<noscript>/.test(html)) fail(path, 'the page says what needs JavaScript');
  // Every suggestion goes to a page of the site, or to a playlist of the team.
  const suggested = attrs(/<template data-suggest>[\s\S]*?<\/template>/.exec(html)?.[0] ?? '', /\sdata-go="([^"]+)"/g).map(decode);
  if (library) {
    if (suggested.length < 90) fail(path, `the search suggests the works (${suggested.length})`);
    for (const go of suggested) if (!/^\/biblioteca\/\?(obra|disciplina|fonte|tipo)=[a-z0-9-]+$/.test(go)) fail(path, `a suggestion leads to ${go}`);
    return;
  }
  if (suggested.length < 80) fail(path, `the search suggests the catalogue (${suggested.length})`);
  for (const go of suggested) if (!opensHere(go) && !/^\/cursos\/\?(disciplina|q|instituicao)=\S+$/.test(go) && !/^\/tecnologia\/#[a-z-]+$/.test(go)) fail(path, `a suggestion leads to ${go}`);
}

const ICON_FILES = ['/favicon.svg', '/favicon-32.png', '/icon-192.png', '/apple-touch-icon.png'];
/** The appearance can be chosen by a control that waits for its script: in the header of every page, in the footer of the Home and in the
 *  settings of PCode's workspace. */
function checkChoices(path, html) {
  const themes = [...html.matchAll(/<button\b[^>]*\sdata-theme-set="([^"]+)"/g)].map((m) => m[1]);
  const times = path === '/' || path === CODE_PAGE ? 2 : 1;
  if (themes.join() !== Array(times).fill('auto,light,dark').join()) fail(path, `the theme is the system's, light or dark: ${themes}`);
  if (!/<div\b[^>]*\sdata-theme-pill[^>]*\shidden[\s>]/.test(html)) fail(path, 'the theme waits for its script');
  // The interface is in Portuguese and only in Portuguese: nothing on a page offers, brings or remembers another language.
  if (/\sdata-lang[\s>=]|\shreflang=|\sdir="rtl"|<!--t:|\sdata-t='/.test(html)) fail(path, 'something of the other languages is left');
}
const SYMBOL = readFileSync(new URL('../src/assets/brand/paulex-edu.svg', import.meta.url), 'utf8').match(/\sd="[^"]+"/g);
const showsSymbol = (html) => { const svg = /<svg class="neural"[\s\S]*?<\/svg>/.exec(html)?.[0] ?? ''; return JSON.stringify(svg.match(/\sd="[^"]+"/g)) === JSON.stringify(SYMBOL); };

/** What every page of the catalogue and the Home share: unique ids, the icons; on the Home alone, the footer. */
function checkIdentity(path, html) {
  checkChoices(path, html);
  if (!/<header\b/.test(html)) fail(path, 'header landmark missing');
  // An id names one element: a second one makes anchors and aria references ambiguous.
  const ids = attrs(html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ''), /<[a-z][^>]*\sid="([^"]+)"/g);
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) fail(path, `duplicate id "${id}"`);
  for (const icon of ICON_FILES) {
    if (!html.includes(`href="${icon}"`)) fail(path, `the page links ${icon}`);
    else if (!existsSync(fileFor(icon))) fail(path, `${icon} is missing from dist`);
  }
  if (path === '/') checkFooter(path, html);
}
/** The menu stands once, in every header. Returns the header without it, for the checks of the rest. */
function checkMenu(path, header) {
  const menus = header.match(MENU_BLOCK) ?? [];
  if (menus.length !== 1) fail(path, 'the header holds the appearance and the policies');
  else if (JSON.stringify(hrefsIn(menus[0])) !== JSON.stringify(MENU)) fail(path, `the menu leads to ${hrefsIn(menus[0]).join()}`);
  return header.replace(MENU_BLOCK, '');
}
function checkFooter(path, html) {
  const footer = /<footer\b[\s\S]*<\/footer>/.exec(html)?.[0] ?? '';
  const columns = [...footer.matchAll(/<nav\b[^>]*aria-labelledby="([^"]+)"[^>]*>([\s\S]*?)<\/nav>/g)].map(([, id, body]) => [new RegExp(`<h2\\b[^>]*\\sid="${id}"[^>]*>(?:<!--[^>]*-->)?([^<]*)<`).exec(body)?.[1], hrefsIn(body)]);
  if (JSON.stringify(columns) !== JSON.stringify(FOOTER)) fail(path, `footer ${JSON.stringify(columns)}`);
  if (!showsSymbol(footer)) fail(path, 'the footer shows the symbol of Paulex Edu');
  if (!new RegExp(`©[\\s\\S]{0,40}<span data-year[^>]*>20\\d\\d</span>`).test(footer)) fail(path, 'the footer has the year');
}

function checkShell(path, html) {
  if (/<footer\b[^>]*\sclass="edu-footer"/.test(html) !== (path === '/')) fail(path, 'the institutional footer stands on the Home alone');
  if (NOTES_PAGES.includes(path)) { checkNotesShell(path, html); return; }
  if (path === CODE_PAGE) { checkCodeShell(path, html); return; }
  if (LEARN_PAGES.includes(path)) {
    checkLearnShell(path, html);
    return;
  }
  if (/<html\b[^>]*\sdata-home[\s>=]/.test(html) !== (path === '/')) fail(path, 'the Home shell belongs to / alone');
  if (/<html\b[^>]*\sdata-theme=/.test(html)) fail(path, 'the theme is the reader\'s, never the page\'s');
  if (/<html\b[^>]*\sdata-(?:wide|learn)[\s>=]/.test(html)) fail(path, 'the full-width layout belongs to the courses alone');
  checkIdentity(path, html);
  checkHeader(path, html);
}
function checkHeader(path, html) {
  // One header on every page: the brand, the four environments, the search, and the way into Notes+.
  const header = checkMenu(path, /<header class="edu-header"[\s\S]*?<\/header>/.exec(html)?.[0] ?? '');
  const brand = /<a\b[^>]*\sdata-brand[^>]*>([\s\S]*?)<\/a>/.exec(header);
  if (!brand || !/href="\/"/.test(brand[0]) || !/aria-label="Paulex Edu, página inicial"/.test(brand[0]) || !showsSymbol(brand[1]) || !/>Paulex Edu<\/span>/.test(brand[1])) fail(path, 'the header shows the symbol and the name, linked home');
  const nav = /<nav\b[^>]*aria-label="Principal"[^>]*>([\s\S]*?)<\/nav>/.exec(header)?.[1];
  if (!nav) { fail(path, 'main navigation (aria-label="Principal") missing'); return; }
  const doors = [...nav.matchAll(/<a\b([^>]*)\sdata-door="([^"]+)"([^>]*)>[\s\S]*?class="name"[^>]*>([^<]*)</g)];
  if (JSON.stringify(doors.map((m) => [m[2], /href="([^"]+)"/.exec(m[1] + m[3])?.[1], m[4]])) !== JSON.stringify(DOORS)) fail(path, `the header leads to ${doors.map((m) => m[2]).join() || 'nowhere'}`);
  const here = doors.filter((m) => /\sdata-here/.test(m[3])).map((m) => m[2]);
  if (here.join() !== (DOOR_OF(path) ?? '')) fail(path, `the header marks ${here.join() || 'no place'}`);
  if (/<details\b/.test(nav)) fail(path, 'an environment is one link, not a menu');
  const actions = header.slice(header.indexOf('class="actions'));
  if (!/<summary\b[^>]*aria-label="Buscar"[^>]*data-search-link/.test(actions) || (header.match(/<form\b[^>]*action="\/buscar\/"[^>]*method="get"/g) ?? []).length !== 2) fail(path, 'the search is in the bar and in the menu, by the search page\'s address');
  if (JSON.stringify(hrefsIn(actions)) !== '["/notes/"]' || !/aria-label="Abrir Notes\+"/.test(actions)) fail(path, 'the one button leads to Notes+');
  if (!/<button\b[^>]*data-burger[^>]*\shidden[\s>]/.test(actions)) fail(path, 'the menu button waits for its script');
  for (const m of header.matchAll(/<a\b([^>]*)>/g)) {
    const href = /href="([^"]+)"/.exec(m[1])?.[1] ?? '';
    if (/aria-current="page"/.test(m[1]) !== (href === path)) fail(path, `aria-current on ${href} should be ${href === path}`);
  }
}

/* Product rules: what each page promises. --------------------------------------------------------- */

/** Every rendered resource: an item of a resource list, named in its own language (translate="no"),
 *  with exactly one link out, which says it opens in a new tab. Returns the resource items. */
function checkResources(path, html) {
  const items = [...html.matchAll(/<li\b([^>]*\sdata-resource-id="[^"]+"[^>]*)>([\s\S]*?)<\/li>/g)];
  const inLists = [...html.matchAll(/<ul\b[^>]*\sdata-resource-list[\s>=][\s\S]*?<\/ul>/g)]
    .reduce((n, m) => n + (m[0].match(/\sdata-resource-id="/g) ?? []).length, 0);
  if (inLists !== items.length) fail(path, `every resource must be an item of a resource list (${inLists}/${items.length})`);
  for (const [, attributes, body] of items) {
    const id = /data-resource-id="([^"]+)"/.exec(attributes)?.[1] ?? '?';
    const links = [...body.matchAll(/<a\b([^>]*)>/g)];
    // One link: out to the source in a new tab, or (V0.6) to the course's own page when it has one.
    const ownPage = links.length === 1 && /\shref="([^"]+)"/.exec(links[0][1])?.[1] === `/cursos/${id}/` && COURSE_PAGES.includes(`/cursos/${id}/`);
    if (links.length !== 1 || (!ownPage && !/target="_blank"/.test(links[0][1]))) fail(path, `resource ${id} needs exactly one outbound link`);
    if (!/translate="no"/.test(body)) fail(path, `resource ${id}: the official title must carry translate="no"`);
    if (!ownPage && !/class="sr-only"[^>]*>[^<]*nova aba/.test(body)) fail(path, `resource ${id}: the link must say it opens in a new tab`);
  }
  return items;
}

/** What each chip of /cursos/ is, in order: "Tudo", the paths with the exams after Vestibular, then the themes. */
const COURSE_CHIPS = ['/cursos/', ...COURSE_FILTERS.flatMap((p) => [VIEW_HREF(p), ...(p === 'vestibulares' ? ['/cursos/?trilha=enem', '/cursos/?trilha=uerj'] : [])]),
  ...['matematica', 'programacao', 'ia', 'natureza', 'idiomas'].map((id) => `/cursos/?disciplina=${id}`)];
/** /cursos/ (V0.6): one grid of course cards, each with its 16:9 thumbnail (a local image or the Academy's
 *  frame), and path filters that are native radios: "Todos" first and checked, then only paths that hold a
 *  course, in the approved order, each counting what it shows. A card links to its source or, with a
 *  presentation, to its own page. */
function checkCourseLibrary(path, html, resources) {
  const grids = html.match(/<ul\b[^>]*\sdata-course-grid[\s>]/g) ?? [];
  if (grids.length !== 1) fail(path, `one course grid (${grids.length})`);
  for (const [, attributes, body] of resources) {
    const id = /data-resource-id="([^"]+)"/.exec(attributes)?.[1];
    if (!/\sdata-thumb="(image|frame)"/.test(body)) fail(path, `course ${id} has no thumbnail`);
    const href = /<a\b[^>]*\shref="([^"]+)"/.exec(body)?.[1] ?? '';
    if (href.startsWith('/') ? !COURSE_PAGES.includes(href) || href !== `/cursos/${id}/` : !/target="_blank"/.test(body)) fail(path, `course ${id} links ${href}`);
  }
  for (const id of COURSE_PAGES.map((page) => page.split('/')[2])) {
    if (!resources.some(([, attributes, body]) => attributes.includes(`data-resource-id="${id}"`) && body.includes(`href="/cursos/${id}/"`))) fail(path, `the card of ${id} leads to its page`);
  }
  // The filters are links (Global Navigation V1): "Tudo" to the whole library, then each path's view, the
  // URL the header uses. No form state: a filter is a shareable address.
  const filters = /<nav\b[^>]*\sdata-course-filters[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';
  if (/<input\b/.test(filters)) fail(path, 'the course filters are links, not form controls');
  const chips = hrefsIn(filters).map(decode);
  if (JSON.stringify(chips) !== JSON.stringify(COURSE_CHIPS)) fail(path, `course filters ${chips.join(',')}`);
  if (/class="n"/.test(filters)) fail(path, 'the course filters carry no counts (V0.7)');
  // Each path has its view; a path with no course answers with its empty state there; one with courses never does.
  for (const value of COURSE_FILTERS) {
    const view = new RegExp(`<div\\b[^>]*\\sid="cursos-${value}"[^>]*>([\\s\\S]*?)</div>`).exec(html);
    if (!view || !new RegExp(`data-view-path="${value}"`).test(view[0])) { fail(path, `no view for ${value}`); continue; }
    const shown = resources.filter((item) => resourceAttr(item, 'data-paths').split(' ').includes(value)).length;
    const hasEmpty = new RegExp(`\\sdata-empty-for="${value}"`).test(view[1]);
    if (shown === 0 && !hasEmpty) fail(path, `filter ${value} has no course and no empty state`);
    if (shown > 0 && hasEmpty) fail(path, `filter ${value} has courses and an empty state`);
  }
  // Each playlist of the team, once, opening here; each material, once, with one way out to its source; and no fact that nobody checked.
  const videos = [...html.matchAll(/<li\b[^>]*\sdata-item="playlist:([\w-]+)"[^>]*>([\s\S]*?)<\/li>/g)];
  if (videos.length !== TEAM_LISTS.size || new Set(videos.map((m) => m[1])).size !== videos.length) fail(path, `the ${TEAM_LISTS.size} playlists of the team, once each (${videos.length})`);
  for (const [, id, body] of videos) if (JSON.stringify(hrefsIn(body)) !== JSON.stringify([`/cursos/assistir/#lista=${id}`]) || !/translate="no"/.test(body)) fail(path, `playlist ${id} opens here, with its own title`);
  const materials = [...html.matchAll(/<li\b[^>]*\sdata-material="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)];
  if (materials.length === 0 || new Set(materials.map((m) => m[1])).size !== materials.length) fail(path, 'each material once');
  for (const m of materials) MATERIALS.add(m[1]);
  for (const [, id, body] of materials) if ((body.match(/<a\b/g) ?? []).length !== 1 || !/target="_blank"/.test(body) || !/translate="no"/.test(body)) fail(path, `material ${id} has one way out`);
  for (const [, body] of [...videos.map((m) => [0, m[2]]), ...resources.map((m) => [0, m[2]])]) if (/\d+\s*(?:aulas|vídeos|visualizações|alunos)|★|⭐/i.test(body)) fail(path, 'a card says a number nobody checked');
}

/** The library: each work once, with who made it, its terms and the way to its source; a copy is kept here only where the licence says so. */
function checkWorks(path, html) {
  const works = [...html.matchAll(/<li\b[^>]*\sdata-work="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)];
  // What can be read here is also on a shelf of its own, first of all.
  const copies = works.filter((m) => /\sdata-copy-of="/.test(m[0]));
  const once = works.filter((m) => !copies.includes(m));
  if (once.length < 90 || new Set(once.map((m) => m[1])).size !== once.length) fail(path, `each work once (${once.length})`);
  const here = once.filter((m) => /^<li\b[^>]*\sdata-file="/.test(m[0])).map((m) => m[1]).sort().join();
  if (!here || copies.map((m) => m[1]).sort().join() !== here) fail(path, 'the shelf of what is read here has the works kept here, and no other');
  for (const [, id, body] of works) if (!/translate="no"/.test(body) || !/\shref="(https:\/\/|\/biblioteca\/\?obra=)/.test(body)) fail(path, `work ${id} has its own title and a way to it`);
}

/** The museum: six rooms whole in the page, every picture with its label, every room with its sources, and no control that would do nothing. */
const ROOMS = ['sistema-solar', 'historia-computacao', 'linguagens', 'aviacao-brasileira', 'dinossauros', 'atomo'];
function checkMuseum(path, html) {
  const rooms = [...html.matchAll(/<article\b[^>]*\sdata-room="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
  if (rooms.map((m) => m[1]).join() !== ROOMS.join()) fail(path, `rooms ${rooms.map((m) => m[1])}`);
  const plan = /<ul class="mu-plan"[\s\S]*?<\/ul>/.exec(html)?.[0] ?? '';
  if (JSON.stringify(hrefsIn(plan)) !== JSON.stringify(ROOMS.map((id) => `/museu/?exposicao=${id}#${id}`))) fail(path, `the plan leads to ${hrefsIn(plan)}`);
  for (const [, id, body] of rooms) {
    if (!/<a\b[^>]*href="\/museu\/"[^>]*\sdata-back/.test(body)) fail(path, `${id} leads back to the plan`);
    if (!/class="mu-limits"[^>]*>[^<]{40}/.test(body)) fail(path, `${id} says what its model leaves out`);
    const sources = attrs(body, /<li\b[^>]*\sid="[a-z-]+-fonte-([\w-]+)"/g);
    if (sources.length < 2 || !/não são parceiras/.test(body)) fail(path, `${id} names its sources, and that they are not partners`);
    for (const [, object, label] of body.matchAll(/<figure\b[^>]*\sdata-object="([^"]+)"[^>]*>([\s\S]*?)<\/figure>/g)) {
      if ((label.match(/<dt\b/g) ?? []).length !== 7 || /<dd\b[^>]*>\s*<\/dd>/.test(label) || !/<img\b[^>]*\salt="[^"]{10}/.test(label)) fail(path, `${id}: the label of ${object} is whole`);
    }
    for (const [part] of body.matchAll(/<\w+\b[^>]*\sdata-(?:desk|doing)\b[^>]*>/g)) if (!/\shidden[\s>]/.test(part)) fail(path, `${id}: a control waits for its script`);
  }
}

/** The volumes: pages in order, each with the way to the one before and after, its own title and, where it teaches, its sources. */
const VOLUMES = { mentes: 5 };
function checkVolumes(path, html) {
  for (const [id, count] of Object.entries(VOLUMES)) {
    const to = (n) => `/museu/?volume=${id}${n > 1 ? `&amp;pagina=${n}` : ''}#${id}-${n}`;
    const pages = [...html.matchAll(/<article\b[^>]*\sdata-page="(\d+)" data-kind="([a-z]+)"[^>]*>([\s\S]*?)<\/article>/g)];
    if (pages.map((m) => Number(m[1])).join() !== Array.from({ length: count }, (_, i) => i + 1).join()) fail(path, `${id}: pages ${pages.map((m) => m[1])}`);
    if (!html.includes(`<a href="${to(1)}"`)) fail(path, `${id}: the hall leads to its cover`);
    for (const [, at, kind, body] of pages) {
      const n = Number(at);
      const turn = hrefsIn(/<nav class="vo-turn"[\s\S]*?<\/nav>/.exec(body)?.[0] ?? '');
      if (JSON.stringify(turn) !== JSON.stringify([n > 1 ? to(n - 1) : '/museu/', to(2), n < count ? to(n + 1) : '/museu/'])) fail(path, `${id} ${n} leads to ${turn}`);
      if ((body.match(/<h2\b/g) ?? []).length !== 1 || !body.includes(`id="${id}-${n}-titulo"`)) fail(path, `${id} ${n} has one title`);
      if (!['cover', 'index'].includes(kind)) {
        const sources = attrs(body, new RegExp(`<li\\b[^>]*\\sid="${id}-${n}-fonte-([\\w-]+)"`, 'g'));
        if (!sources.length || !/não são parceiras/.test(body)) fail(path, `${id} ${n} names its sources`);
        for (const [, s] of body.matchAll(new RegExp(`href="#${id}-${n}-fonte-([\\w-]+)"`, 'g'))) if (!sources.includes(s)) fail(path, `${id} ${n}: ${s} is not among its sources`);
      }
      for (const [part] of body.matchAll(/<\w+\b[^>]*\sdata-(?:desk|doing|rail)\b[^>]*>/g)) if (!/\shidden[\s>]/.test(part)) fail(path, `${id} ${n}: a control waits for its script`);
    }
  }
}

/** /cursos/assistir/: nothing of YouTube before the student asks, what happens then is said beside the button, and every button that
 *  only the script can answer waits for it. */
function checkWatch(path, html) {
  const main = /<main\b[\s\S]*<\/main>/.exec(html)?.[0] ?? '';
  if (/<(?:iframe|video|script|link)\b[^>]*youtube|ytimg\.com/.test(html.replace(PLAYER_CSP, ''))) fail(path, 'nothing of YouTube is asked for by the page itself');
  if (!/data-notice[^>]*>[\s\S]{0,200}recebe dados do seu aparelho/.test(main)) fail(path, 'what YouTube receives is said before it is asked for');
  if (!/só neste navegador/i.test(main)) fail(path, 'the page says where what is kept lives');
  for (const name of ['data-start', 'data-again', 'data-done', 'data-share', 'data-notes-toggle', 'data-done-list']) if (!new RegExp(`<button\\b[^>]*\\s${name}\\b[^>]*\\shidden[\\s>]`).test(main)) fail(path, `${name} waits for its script`);
  for (const part of ['data-controls', 'data-trouble', 'data-lessons']) if (!new RegExp(`<\\w+\\b[^>]*\\s${part}\\b[^>]*\\shidden[\\s>]`).test(main)) fail(path, `${part} is hidden until there is something in it`);
  if (/certificad|\d+ aulas/i.test(main)) fail(path, 'the page promises neither certificates nor a number of lessons');
}

/** The hrefs of the links inside the first element matching `open`, up to its closing `tag`. */
function sectionOf(html, open, tag = 'section') {
  const start = html.search(open);
  if (start < 0) return null;
  const end = html.indexOf(`</${tag}>`, start);
  return html.slice(start, end < 0 ? undefined : end);
}
const hrefsIn = (fragment) => attrs(fragment, /<a\b[^>]*\shref="([^"]+)"/g);

/** Resource ids that decorative product demos show: each must be a real, published resource (checked
 *  against every page's resource lists once all pages are read). */
const PUBLISHED_RESOURCE_IDS = new Set();
/** Each search result for a resource, and the page#anchor it opens (V0.4 M4). */
const SEARCH_RESOURCE_TARGETS = new Map();
/** The distinct resources each page renders. */
const PAGE_RESOURCE_IDS = new Map();
/** What /cursos/ lists beside the courses. */
const MATERIALS = new Set();

/** The Home (Home V1) answers three questions fast: what can I learn here, where is the content, how do I start.
 *  It orients; it lists courses only in #cursos, a small editorial sample of the published library. */
function checkHome(path, html, resources) {
  const main = /<main\b[\s\S]*<\/main>/.exec(html)?.[0] ?? '';
  const hero = main.slice(0, Math.max(0, main.search(/<section\b/)));
  if (!hero.includes('href="/notes/"') || !hero.includes('href="/cursos/"')) fail(path, 'the hero offers Notes+ and the course library');
  // The demonstration: the product drawn in its own parts, for sight only (a sentence says it for assistive tech), with
  // nothing in it that can be focused or read as this page's headings, and said to hold example data.
  const demo = /<figure\b[^>]*\sdata-demo[\s>=][\s\S]*?<\/figure>/.exec(sectionOf(html, /<section\b[^>]*\sid="notas"/) ?? '')?.[0] ?? '';
  const drawn = /<div\b[^>]*class="demo-window[^"]*"[^>]*>[\s\S]*?(?=<div\b[^>]*class="demo-foot)/.exec(demo)?.[0] ?? '';
  if (!/^<div\b[^>]*\saria-hidden="true"/.test(drawn) || /<(a|button|input|textarea|select|video|iframe)\b|tabindex=|contenteditable|<h[1-6][\s>]/.test(drawn)) fail(path, 'the demonstration is decorative: hidden, nothing focusable, no heading');
  if (!/<figcaption\b/.test(demo) || !/Dados de exemplo/.test(demo)) fail(path, 'the demonstration is described, and says that its data is an example');
  if ((demo.match(/<button\b[^>]*\sdata-demo-scene/g) ?? []).length !== 8) fail(path, 'the eight scenes of the demonstration can be opened');
  if (/data-(?:hero|demo)-play|Pausar a/.test(html)) fail(path, 'what is decorative is brief and has no controls of media');
  // The pinned video: its picture, its name and the way to where it is. Its player comes only when it is asked for.
  const video = sectionOf(html, /<section\b[^>]*\sid="video"/) ?? '';
  if (hrefsIn(video).join() !== [`https://youtu.be/${PINNED[1]}`, PINNED[2], `https://youtu.be/${PINNED[1]}`].join()) fail(path, `the pinned video leads to ${hrefsIn(video).join(',')}`);
  if (!video.includes(`data-pinned="${PINNED[1]}"`) || (video.match(/<img\b/g) ?? []).length !== 1) fail(path, 'the pinned video is one picture, which its script opens');
  // PCode is shown, not run: a picture with one of its examples, the way to it, and nothing of its runtimes or of its editor.
  const pcode = sectionOf(html, /<section\b[^>]*\sid="pcode"/) ?? '';
  if (hrefsIn(pcode).join() !== '/code/' || !/\srole="img" aria-label="[^"]{40,}"/.test(pcode)) fail(path, 'PCode is described, and its one link opens it');
  if (/notes\/code\/|pyodide|wasm|codemirror/i.test(html)) fail(path, 'no runtime of PCode is asked for by the Home');
  // Featured courses and lessons: three or four published courses of the library, as its own cards, playlists of the team beside
  // them, and the way to all. A playlist opens on this site, beside the notes; its page checks that it is one the team chose.
  const courses = sectionOf(html, /<section\b[^>]*\sid="cursos"/) ?? '';
  const featured = [...courses.matchAll(/<li\b([^>]*\sdata-resource-id="[^"]+"[^>]*)>/g)];
  if (featured.length < 3 || featured.length > 4) fail(path, `#cursos shows ${featured.length} courses (3 to 4)`);
  for (const item of featured) if (!LIBRARIES['/cursos/'].includes(resourceAttr(item, 'data-format'))) fail(path, `#cursos ${resourceAttr(item, 'data-resource-id')} is not a course`);
  if (!hrefsIn(courses).includes('/cursos/')) fail(path, '#cursos leads to the course library');
  if (resources.length !== featured.length) fail(path, `the Home lists courses only in #cursos (found ${resources.length})`);
  const videos = [...courses.matchAll(/<li\b[^>]*\sdata-kind="playlists"[^>]*>[\s\S]*?<\/li>/g)].map((m) => m[0]);
  if (videos.length < 4 || videos.length > 8) fail(path, `#cursos shows ${videos.length} playlists (4 to 8)`);
  for (const video of videos) if (!/^\/cursos\/assistir\/#lista=[\w-]+$/.test(hrefsIn(video).join())) fail(path, `a playlist of the Home leads to ${hrefsIn(video).join(',') || 'nowhere'}`);
  if (/<(iframe|video)\b|autoplay/.test(main)) fail(path, 'nothing plays by itself on the Home');
  // Searching and filtering are the work of /cursos/: here a few cards and one way to all of them.
  if (/<(?:form|input|select|button\b(?![^>]*\sdata-save=))/.test(courses)) fail(path, '#cursos has a control that belongs to the catalogue');
  // Featured paths: at most three, each a real guide or track. Its name and its button lead to its page here; each step to its own place.
  const paths = sectionOf(html, /<section\b[^>]*\sid="trilhas"/);
  if (!paths) fail(path, 'section#trilhas missing');
  else {
    const cards = [...paths.matchAll(/<article\b[^>]*\sdata-featured="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
    if (cards.length < 1 || cards.length > 3) fail(path, `#trilhas shows ${cards.length} paths (1 to 3)`);
    for (const [, id, body] of cards) {
      const own = hrefsIn(/<header\b[\s\S]*?<\/header>/.exec(body)?.[0] ?? '');
      if (own.length !== 2 || own[0] !== own[1] || !own[0].startsWith('/')) fail(path, `#trilhas ${id} links ${own.join(',') || 'nowhere'}`);
      const steps = [...body.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((m) => hrefsIn(m[1]));
      if (steps.length < 2) fail(path, `#trilhas ${id} lists fewer than two steps`);
      // A step is a section of the guide itself, or a course at its provider (checkLinks holds both to exist or to be allowed).
      for (const step of steps) if (step.length !== 1 || !(step[0].startsWith(`${own[0]}#`) || step[0].startsWith('https://'))) fail(path, `#trilhas ${id}: a step leads to ${step.join(',') || 'nowhere'}`);
      // Nothing here knows the student: no progress is written into the page.
      if (/<progress\b|role="progressbar"|aria-valuenow/.test(body)) fail(path, `#trilhas ${id} shows a progress nobody made`);
    }
  }
  // A small shelf and a few rooms, each the page of a work or of a room that exists, and the way to the whole.
  const shelf = hrefsIn(sectionOf(html, /<section\b[^>]*\sid="biblioteca"/) ?? '');
  const library = readFileSync(fileFor('/biblioteca/'), 'utf8');
  if (shelf[0] !== '/biblioteca/' || shelf.length < 4 || shelf.length > 9 || new Set(shelf).size !== shelf.length) fail(path, `#biblioteca shows ${shelf.length - 1} works (3 to 8), after the way to all`);
  for (const href of shelf.slice(1)) { const id = /^\/biblioteca\/\?obra=([a-z0-9-]+)$/.exec(href)?.[1]; if (!id || !library.includes(`data-work="${id}"`)) fail(path, `#biblioteca: ${href} is not a work of the library`); }
  const rooms = hrefsIn(sectionOf(html, /<section\b[^>]*\sid="museu"/) ?? '');
  const museum = readFileSync(fileFor('/museu/'), 'utf8');
  if (rooms[0] !== '/museu/' || rooms.length !== 4) fail(path, `#museu shows ${rooms.length - 1} rooms (3), after the way to all`);
  for (const href of rooms.slice(1)) { const [, id, hash] = /^\/museu\/\?exposicao=([a-z-]+)#([a-z-]+)$/.exec(href) ?? []; if (!id || id !== hash || !museum.includes(`id="${id}"`)) fail(path, `#museu: ${href} is not a room`); }
  const areas = sectionOf(html, /<section\b[^>]*\sid="areas"/);
  if (!areas) fail(path, 'section#areas missing');
  else checkHomeAreaCards(path, areas);
  // The network of the end comes with the page as a still, in the six colours, and is not read aloud; its script is asked for later.
  const end = sectionOf(html, /<section\b[^>]*\sid="comecar"/) ?? '';
  if (!/<div class="neural-flow" data-neural aria-hidden="true">/.test(end) || new Set(attrs(end, /<path data-hue="([^"]+)"/g)).size !== HOME_AREAS.length) fail(path, '#comecar: the still of the network is missing');
  if (/_astro\/neural\.[^"]*\.js/.test(html)) fail(path, 'the network is asked for before it is near');
  const plain = main.replace(/<[^>]+>/g, ' ');
  // Nor a feature the product does not have (V0.2 brief): no tutor, no saved progress, no Academy certificate.
  const claim = /parceir|patroc[ií]n|apoiad|endoss|oficial da pexis|tutor|progresso salvo|salvamos|certificado da (pexis|academy)/i.exec(plain);
  if (claim) fail(path, `the Home claims an association ("${claim[0]}")`);
  // Nor a promise the catalogue does not keep: not every course is in Portuguese, not every source is official.
  const overclaim = /em português · fontes oficiais|todos os cursos (são|estão) em português|apenas fontes oficiais|cada indicação leva à página oficial/i.exec(plain);
  if (overclaim) fail(path, `the Home overclaims ("${overclaim[0]}")`);
  // Nor a metric the Academy does not have (V2: the ART Course reference shows listeners and progress).
  const metric = /ouvintes|inscritos|matriculad|visualizaç|avaliaç|estrelas|aulas? concluíd|\d+\s*%/i.exec(plain);
  if (metric) fail(path, `the Home shows a metric the Academy does not have ("${metric[0]}")`);

  // The order is fixed and closed: no section joins without a written reason (Home V1).
  const sections = attrs(main, /<section\b[^>]*\sid="([^"]+)"/g);
  if (JSON.stringify(sections) !== JSON.stringify(['video', 'notas', 'cursos', 'biblioteca', 'museu', 'pcode', 'areas', 'trilhas', 'comecar'])) fail(path, `Home sections ${sections.join(',')}`);
  if (main.search(/<h1[\s>]/) > main.search(/<section\b/)) fail(path, 'the hero (with the h1) comes first');
  if ((main.match(/<section\b/g) ?? []).length !== sections.length) fail(path, 'every Home section has an id');
}

/** The six areas, in order. The /materias/ index retains each subject link. */
const AREA_GROUPS = [
  ['matematica', ['/materias/matematica/']],
  ['linguagens', ['/materias/portugues/', '/materias/redacao/']],
  ['natureza', ['/materias/fisica/', '/materias/quimica/', '/materias/biologia/']],
  ['humanas', ['/materias/historia/', '/materias/geografia/', '/materias/filosofia/', '/materias/sociologia/']],
  ['idiomas', ['/materias/ingles/', '/materias/espanhol/']],
  ['tecnologia', ['/tecnologia/']],
];
function checkAreaGroups(path, fragment) {
  const groups = [...fragment.matchAll(/<(\w+)\b[^>]*\sdata-area="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => [m[2], hrefsIn(m[3])]);
  if (JSON.stringify(groups) !== JSON.stringify(AREA_GROUPS)) fail(path, `area groups ${JSON.stringify(groups)}`);
}

/** /ajuda/: the questions asked most, open to whoever has no script. */
function checkHelp(path, html) {
  // Questions as native disclosure (no JavaScript): each a <details> with its <summary>.
  const faq = sectionOf(html, /<section\b[^>]*\sid="perguntas"/);
  if (!faq) fail(path, 'section#perguntas missing');
  else {
    const items = faq.match(/<details\b[\s\S]*?<\/details>/g) ?? [];
    if (items.length < 4) fail(path, `#perguntas has ${items.length} questions`);
    for (const item of items) if (!/<summary\b[^>]*>[\s\S]*?\?[\s\S]*?<\/summary>/.test(item)) fail(path, 'a question is a <summary> ending in "?"');
  }
  // And each part of the product, which its own list leads to.
  for (const id of ['cursos', 'notes', 'anotacoes', 'copias', 'armazenamento', 'biblioteca', 'museu', 'pcode', 'offline', 'privacidade']) {
    if (!/<details\b/.test(sectionOf(html, new RegExp(`<section\\b[^>]*\\sid="${id}"`)) ?? '')) fail(path, `no answer about ${id}`);
    if (!html.includes(`href="#${id}"`)) fail(path, `nothing leads to #${id}`);
  }
}

/** What is taught here says in what editorial state it is, and where privacy is spoken of, what comes from other companies is said. */
function checkSaid(path, html) {
  const taught = LESSON_PAGES.includes(path) || ['/notes/cursos/matematica/', '/notes/desafios/', '/notes/revisao/', '/notes/progresso/', '/notes/biblioteca/'].includes(path);
  const states = [...html.matchAll(/\sdata-editorial="([a-z]+)"/g)].map(([, state]) => state);
  if (taught && states.length !== 1) fail(path, `says its editorial state ${states.length} times`);
  if (['/sobre/', '/notes/dados/'].includes(path) && (!html.includes('data-outside') || !/Capas das videoaulas: vêm do YouTube/.test(html))) fail(path, 'does not say what comes from YouTube');
}

/** "O que você quer aprender?": the six disciplines, each one link to the catalogue with its area chosen, and its original drawing. The
 *  order is the Home's own (the /materias/ index keeps the taxonomy's). */
const HOME_AREAS = ['matematica', 'linguagens', 'natureza', 'humanas', 'tecnologia', 'idiomas'];
function checkHomeAreaCards(path, fragment) {
  const cards = [...fragment.matchAll(/<li\b[^>]*\sclass="discipline[^"]*"[^>]*\sdata-area="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)];
  const shown = cards.map(([, id, body]) => [id, hrefsIn(body)]);
  if (JSON.stringify(shown) !== JSON.stringify(HOME_AREAS.map((id) => [id, [`/cursos/?disciplina=${id}`]]))) fail(path, `area card destinations ${JSON.stringify(shown)}`);
  const arts = fragment.match(/<svg\b[^>]*viewBox="0 0 200 200"[^>]*>/g) ?? [];
  if (arts.length !== HOME_AREAS.length || arts.some((svg) => !/aria-hidden="true"/.test(svg) || !/focusable="false"/.test(svg))) fail(path, `#areas has ${arts.length} decorative drawings`);
  // Each finds something there, and the catalogue offers what an area is made of: the subjects the site has pages for.
  const catalogue = readFileSync(fileFor('/cursos/'), 'utf8');
  const themes = new Set([...catalogue.matchAll(/<li\b[^>]*\sdata-themes="([^"]*)"/g)].flatMap((m) => m[1].split(' ')));
  for (const id of HOME_AREAS) {
    if (!themes.has(id)) fail('/cursos/', `the discipline ${id} leaves nothing`);
    const parts = hrefsIn(new RegExp(`<ul\\b[^>]*\\sdata-parts="${id}"[^>]*>([\\s\\S]*?)</ul>`).exec(catalogue)?.[1] ?? '').map((h) => h.split('=').at(-1));
    for (const part of parts) if (!themes.has(part)) fail('/cursos/', `${part}, offered inside ${id}, leaves nothing`);
    const subjects = AREA_GROUPS.find(([area]) => area === id)[1].map((h) => h.split('/').at(-2));
    if (subjects.length > 1 && JSON.stringify(parts) !== JSON.stringify(subjects.filter((x) => themes.has(x)))) fail('/cursos/', `${id} is made of ${subjects.join(',')}; the catalogue offers ${parts.join(',')}`);
  }
}

/** /sobre/: the curation policy, how verification works (with the same date as the footer), and
 *  independence from the institutions cited (spec §6.3). */
function checkAbout(path, html) {
  for (const id of ['compromissos', 'curadoria', 'verificacao', 'afiliacao', 'licencas']) {
    if (!new RegExp(`<section\\b[^>]*\\sid="${id}"`).test(html)) fail(path, `section#${id} missing`);
  }
  // What the site promises, with the date the catalogue was last verified on.
  const promises = sectionOf(html, /<section\b[^>]*\sid="compromissos"/) ?? '';
  if ((promises.match(/<h3\b/g) ?? []).length !== 3 || !/<time datetime="\d{4}-\d{2}-\d{2}"/.test(promises)) fail(path, '#compromissos states the three commitments and the verification date');
  const verification = sectionOf(html, /<section\b[^>]*\sid="verificacao"/) ?? '';
  if (!/<time datetime="\d{4}-\d\d-\d\d"/.test(verification)) fail(path, 'the page says when the catalogue was last verified');
  const main = /<main\b[\s\S]*<\/main>/.exec(html)?.[0] ?? '';
  if (!/plataforma gratuita de curadoria educacional da Paulex, empresa fundada em 1984 no Rio de Janeiro/.test(main)) fail(path, 'the about page says that Paulex Edu is a free-to-use curation service');
  const independence = sectionOf(html, /<section\b[^>]*\sid="afiliacao"/) ?? '';
  if (!/pertencem aos seus titulares/.test(independence) || !/não tem vínculo/.test(independence)) fail(path, 'the about page says that names and marks are their owners\', and that there is no tie');
  const licences = hrefsIn(sectionOf(html, /<section\b[^>]*\sid="licencas"/) ?? '').map((href) => href.split('/').pop()).sort();
  if (licences.join() !== readdirSync(join(DIST, 'licenses')).sort().join()) fail(path, `the licences listed are the files published: ${licences}`);
}

const OBJECTIVE_PATHS = ['/enem/', '/uerj/', '/ensino-medio/', '/vestibulares/', '/ensino-superior/', '/tecnologia/'];
/** The formats a student practises with (V0.4 §4.3). Mirrors PRACTICE_FORMATS; a test keeps them equal. */
const PRACTICE_FORMATS = ['practice', 'past-exam', 'simulator'];
const PRACTICE_ATTR = new RegExp(`data-format="(?:${PRACTICE_FORMATS.join('|')})"`);
const NON_PRACTICE_ATTR = new RegExp(`data-format="(?!(?:${PRACTICE_FORMATS.join('|')})")`);
const resourceAttr = (item, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(item[1])?.[1] ?? '';

/** A subject page: content, then practice, then the objectives it serves (spec §6.3). An empty
 *  subject is never published. */
function checkSubject(path, html, resources) {
  const subject = path.split('/')[2];
  if (resources.length === 0) fail(path, 'a subject page shows at least one resource');
  for (const item of resources) {
    if (resourceAttr(item, 'data-subject') !== subject) fail(path, `resource ${resourceAttr(item, 'data-resource-id')} is not ${subject}`);
  }
  const content = sectionOf(html, /<section\b[^>]*\sid="conteudo"/);
  const practice = sectionOf(html, /<section\b[^>]*\sid="pratique"/);
  const objectives = sectionOf(html, /<section\b[^>]*\sid="objetivos"/);
  if (content && PRACTICE_ATTR.test(content)) fail(path, '#conteudo holds no practice');
  if (practice && NON_PRACTICE_ATTR.test(practice)) fail(path, '#pratique holds practice only');
  if (!content && !practice) fail(path, 'neither #conteudo nor #pratique');
  // A learning map, when present, is an ordered list of plain items that names its source; V0.1 topics have no pages.
  const map = sectionOf(html, /<section\b[^>]*\sdata-learning-map[\s>=]/);
  if (map) {
    if (!/<ol\b/.test(map) || !/data-source-note/.test(map)) fail(path, 'a learning map is an <ol> that cites its source');
    const items = /<ol\b[\s\S]*?<\/ol>/.exec(map)?.[0] ?? '';
    if (/<a\b/.test(items)) fail(path, 'learning-map topics have no pages in V0.1');
  }
  if (!objectives) fail(path, 'section#objetivos missing');
  else for (const href of hrefsIn(objectives)) if (!OBJECTIVE_PATHS.includes(href)) fail(path, `#objetivos links ${href}`);
}

const sectionIds = (html) => attrs(/<main\b[\s\S]*<\/main>/.exec(html)?.[0] ?? '', /<section\b[^>]*\sid="([^"]+)"/g);

/** An official source cited on the page: a note with a link to an official host and the verification date. */
function checkSourceNote(path, fragment, where) {
  const note = /<[a-z]+\b[^>]*\sdata-source-note[\s\S]*?<\/(p|div)>/.exec(fragment)?.[0];
  if (!note) { fail(path, `${where}: official source note missing`); return; }
  // The official page itself, or (V0.4 QA P2-RC5) the resource on this section that is that page: an
  // element #recurso-<id> in the same section, whose own link is on an official host.
  const target = (href) => {
    const local = /^#(recurso-[\w-]+)$/.exec(href);
    if (!local) return href;
    const item = new RegExp(`<([a-z]+)\\b[^>]*\\sid="${local[1]}"[^>]*>[\\s\\S]*?<\\/\\1>`).exec(fragment)?.[0] ?? '';
    return hrefsIn(item).find((h) => /^https:/.test(h)) ?? '';
  };
  const hosts = hrefsIn(note).map((h) => { try { return new URL(target(h)).hostname; } catch { return ''; } });
  if (!hosts.some((h) => OFFICIAL_HOSTS.includes(h))) fail(path, `${where}: source note must link an official page`);
  if (!/<time datetime="\d{4}-\d{2}-\d{2}"/.test(note)) fail(path, `${where}: source note must date its verification`);
}

/** The ENEM as INEP organises it: four areas and the essay, each linking its subjects. */
const ENEM_GROUPS = [
  ['linguagens', ['/materias/portugues/', '/materias/ingles/', '/materias/espanhol/']],
  ['humanas', ['/materias/historia/', '/materias/geografia/', '/materias/filosofia/', '/materias/sociologia/']],
  ['natureza', ['/materias/fisica/', '/materias/quimica/', '/materias/biologia/']],
  ['matematica', ['/materias/matematica/']],
  ['redacao', ['/materias/redacao/']],
];

/** /enem/: a preparation hub, not a list of courses (spec §6.3). */
function checkEnem(path, html) {
  const ids = sectionIds(html);
  if (JSON.stringify(ids) !== JSON.stringify(['entenda', 'areas', 'pratique', 'aprofunde'])) fail(path, `ENEM sections ${ids.join(',')}`);
  checkSourceNote(path, sectionOf(html, /<section\b[^>]*\sid="entenda"/) ?? '', '#entenda');
  checkSourceNote(path, sectionOf(html, /<section\b[^>]*\sid="pratique"/) ?? '', '#pratique');
  const areas = sectionOf(html, /<section\b[^>]*\sid="areas"/) ?? '';
  const groups = [...areas.matchAll(/<(\w+)\b[^>]*\sdata-exam-area="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => [m[2], hrefsIn(m[3])]);
  if (JSON.stringify(groups) !== JSON.stringify(ENEM_GROUPS)) fail(path, `ENEM area groups ${JSON.stringify(groups)}`);
  const deepen = sectionOf(html, /<section\b[^>]*\sid="aprofunde"/) ?? '';
  if (!/\sdata-resource-id="/.test(deepen)) fail(path, '#aprofunde shows at least one resource');
  if (PRACTICE_ATTR.test(deepen)) fail(path, '#aprofunde holds no practice');
}

/** /uerj/: its own personality, with past exams as the spine (spec §6.3). */
const UERJ_PRACTICE = ['uerj-math-practice', 'uerj-portuguese-practice', 'uerj-writing-practice', 'uerj-physics-practice', 'uerj-history-practice', 'uerj-geography-practice', 'uerj-spanish-practice'];
function checkUerj(path, html) {
  const ids = sectionIds(html);
  if (JSON.stringify(ids) !== JSON.stringify(['entenda', 'prepare', 'materias', 'provas'])) fail(path, `UERJ sections ${ids.join(',')}`);
  checkSourceNote(path, sectionOf(html, /<section\b[^>]*\sid="entenda"/) ?? '', '#entenda');
  const prepare = sectionOf(html, /<section\b[^>]*\sid="prepare"/) ?? '';
  checkSourceNote(path, prepare, '#prepare');
  if (/<table\b/.test(prepare)) fail(path, '#prepare points to the official rules; it copies no table');
  const exams = sectionOf(html, /<section\b[^>]*\sid="provas"/) ?? '';
  const found = attrs(exams, /\sdata-resource-id="([^"]+)"/g).sort();
  if (JSON.stringify(found) !== JSON.stringify([...UERJ_PRACTICE].sort())) fail(path, `#provas must hold the seven UERJ collections (${found.join(',')})`);
  const subjects = hrefsIn(sectionOf(html, /<section\b[^>]*\sid="materias"/) ?? '');
  const expected = ['/materias/matematica/', '/materias/portugues/', '/materias/redacao/', '/materias/fisica/', '/materias/historia/', '/materias/geografia/', '/materias/espanhol/'];
  if (JSON.stringify(subjects) !== JSON.stringify(expected)) fail(path, `#materias links ${subjects.join(',')}`);
}

/** A path page that maps subjects by area: only resources that declare the path (spec §6.3, V0.4 §5.1). */
function checkObjectiveMap(path, html, resources, pathId) {
  if (resources.length === 0) fail(path, 'shows at least one resource');
  for (const item of resources) {
    if (!resourceAttr(item, 'data-paths').split(' ').includes(pathId)) fail(path, `resource ${resourceAttr(item, 'data-resource-id')} does not declare ${pathId}`);
  }
}

function checkProduct(path, html) {
  const resources = checkResources(path, html);
  for (const item of resources) PUBLISHED_RESOURCE_IDS.add(resourceAttr(item, 'data-resource-id'));
  PAGE_RESOURCE_IDS.set(path, new Set(resources.map((item) => resourceAttr(item, 'data-resource-id'))));
  if (path === '/') checkHome(path, html, resources);
  if (path === '/sobre/') checkAbout(path, html);
  if (path === '/ajuda/') checkHelp(path, html);
  checkSaid(path, html);
  // Every internal page says where it sits (V0.3): a breadcrumb from Início, through its section. The PCode and the museum are places of
  // the header, which marks them; and each room of the museum has its way back to the plan (checkMuseum).
  if (path !== CODE_PAGE && path !== '/' && path !== '/museu/') {
    const crumbs = /<nav\b[^>]*\sdata-breadcrumb[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1];
    if (!crumbs) fail(path, 'an internal page carries a breadcrumb');
    else {
      const trail = hrefsIn(crumbs);
      if (trail[0] !== '/') fail(path, 'the breadcrumb starts at Início');
      if (/^\/materias\/[a-z-]+\/$/.test(path) && JSON.stringify(trail) !== JSON.stringify(['/', '/materias/'])) fail(path, `a subject's breadcrumb goes through Explorar (${trail.join(',')})`);
    }
  }
  if (path === '/materias/') {
    const paths = hrefsIn(sectionOf(html, /<section\b[^>]*\sid="caminhos"/) ?? '');
    if (JSON.stringify(paths) !== JSON.stringify(PATHS)) fail(path, `Explorar lists the six paths in order (${paths.join(',')})`);
  }
  // An exam lives inside Vestibular: its breadcrumb leads back there (V0.3).
  if (path === '/enem/' || path === '/uerj/') {
    const crumbs = /<nav\b[^>]*\sdata-breadcrumb[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1] ?? '';
    if (JSON.stringify(hrefsIn(crumbs)) !== JSON.stringify(['/', '/vestibulares/'])) fail(path, `breadcrumb ${hrefsIn(crumbs).join(',') || 'missing'}`);
    if (!/aria-current="page"/.test(crumbs)) fail(path, 'the breadcrumb marks the current page');
  }
  if (path === '/enem/') checkEnem(path, html);
  if (path === '/uerj/') checkUerj(path, html);
  if (path === '/vestibulares/') {
    checkObjectiveMap(path, html, resources, 'vestibulares');
    // Vestibular is the hub of its exams (V0.3): it opens with them, ENEM then UERJ, then the editorial note.
    // Released highlights (#destaques, checked on their own) may come first, and only first (V0.4 QA P2-RC3).
    const all = sectionIds(html);
    if (all.indexOf('destaques') > 0) fail(path, `#destaques must lead the page (${all.join(',')})`);
    const ids = all.filter((id) => id !== 'destaques');
    if (ids[0] !== 'provas' || ids[1] !== 'nota-editorial') fail(path, `Vestibular opens with its exams, then the editorial note (${ids.join(',')})`);
    const exams = hrefsIn(sectionOf(html, /<section\b[^>]*\sid="provas"/) ?? '');
    if (JSON.stringify(exams) !== JSON.stringify(['/enem/', '/uerj/'])) fail(path, `#provas links ${exams.join(',')}`);
    if (!/<h1[^>]*>Vestibular<\/h1>/.test(html)) fail(path, 'the page is titled "Vestibular"');
  }
  if (path === '/buscar/') {
    // The directory: without JavaScript it links every content page (Home, Buscar, Sobre and Ajuda are in the
    // shell of every page); with it, a hidden search form filters the same entries.
    const main = /<main\b[\s\S]*<\/main>/.exec(html)?.[0] ?? '';
    const linked = new Set(hrefsIn(main).map((h) => h.split('#')[0]));
    // A course's own page is reached from its card on /cursos/; the directory lists the course itself. The page that plays a video is
    // nothing without one: it is reached from the videos, which the directory lists.
    for (const page of [...CANONICAL.filter((p) => !['/', '/buscar/', '/sobre/', '/ajuda/', '/cursos/assistir/', ...COURSE_PAGES].includes(p)), '/cursos/?tipo=videoaula']) {
      if (!linked.has(page)) fail(path, `the directory does not reach ${page}`);
    }
    const entries = main.match(/<li\b[^>]*\sdata-search-entry[\s>=][^>]*>/g) ?? [];
    if (entries.length < 60) fail(path, `expected the full index, found ${entries.length} entries`);
    for (const li of entries) {
      const terms = /\sdata-terms="([^"]+)"/.exec(li)?.[1] ?? '';
      if (!terms || terms !== terms.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()) fail(path, `entry without normalized terms: ${li.slice(0, 80)}`);
    }
    if (!/<form\b[^>]*role="search"[^>]*\shidden[\s>=]/.test(main)) fail(path, 'the search form starts hidden (revealed by JavaScript)');
    // V0.4 M4: a resource result opens its page at the resource itself, and carries its facets; the form
    // filters by the five facets, in this order (it stays hidden without JavaScript).
    for (const li of main.match(/<li\b[^>]*\sdata-entry-id="recurso:[^"]+"[^>]*>[\s\S]*?<\/li>/g) ?? []) {
      const id = /data-entry-id="recurso:([^"]+)"/.exec(li)[1];
      const href = hrefsIn(li)[0] ?? '';
      if (!href.endsWith(`#recurso-${id}`)) fail(path, `result ${id} must open its page at #recurso-${id} (${href})`);
      SEARCH_RESOURCE_TARGETS.set(id, href);
      if (!/\sdata-facet-caminho="[^"]+"/.test(li) || !/\sdata-facet-formato="[^"]+"/.test(li)) fail(path, `result ${id} carries no facets`);
    }
    const facets = attrs(/<form\b[\s\S]*?<\/form>/.exec(main)?.[0] ?? '', /<fieldset\b[^>]*\sdata-facet="([^"]+)"/g);
    if (JSON.stringify(facets) !== JSON.stringify(['caminho', 'materia', 'instituicao', 'idioma', 'formato'])) fail(path, `search facets ${facets.join(',')}`);
  }
  if (path === '/tecnologia/') {
    const tracks = [...html.matchAll(/<section\b[^>]*\sdata-track="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
    const order = ['comecar-a-programar', 'ciencia-da-computacao', 'desenvolvimento-web', 'python', 'inteligencia-artificial', 'dados', 'seguranca-e-privacidade', 'computacao-em-nuvem'];
    if (JSON.stringify(tracks.map((m) => m[1])) !== JSON.stringify(order)) fail(path, `tracks ${tracks.map((m) => m[1]).join(',')}`);
    for (const [, id, body] of tracks) if (!/\sdata-resource-id="/.test(body)) fail(path, `track ${id} is empty`);
  }
  if (path === '/ensino-medio/') {
    checkObjectiveMap(path, html, resources, 'ensino-medio');
    // The editorial highlights (#destaques) may lead the map once complete; they are checked on their own.
    const ids = sectionIds(html).filter((id) => id !== 'destaques');
    if (JSON.stringify(ids) !== JSON.stringify(['matematica', 'linguagens', 'natureza', 'humanas', 'idiomas', 'tecnologia'])) fail(path, `Ensino Médio sections ${ids.join(',')}`);
    if (!hrefsIn(sectionOf(html, /<section\b[^>]*\sid="tecnologia"/) ?? '').includes('/tecnologia/')) fail(path, '#tecnologia leads to /tecnologia/');
  }
  if (path === '/ensino-superior/') {
    // University courses only, by field (V0.4 QA P1-RC2). The fields, in order, written out by hand: the two of
    // V0.3 always, first, each with at least two courses; a later field only when it holds a published course.
    // A field never appears empty, out of order, twice, or under a name not listed here.
    const groups = [...html.matchAll(/<section\b[^>]*\sid="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)].filter((m) => m[1] !== 'destaques').map((m) => [m[1], (m[2].match(/\sdata-resource-id="/g) ?? []).length]);
    const ids = groups.map((g) => g[0]);
    const known = ids.filter((id) => SUPERIOR_FIELDS.includes(id));
    const inOrder = known.length === ids.length && new Set(ids).size === ids.length && ids.every((id, i) => i === 0 || SUPERIOR_FIELDS.indexOf(id) > SUPERIOR_FIELDS.indexOf(ids[i - 1]));
    if (!inOrder || ids[0] !== 'matematica' || ids[1] !== 'computacao') fail(path, `Ensino Superior groups ${ids.join(',')}`);
    for (const [id, n] of groups) if (n < (['matematica', 'computacao'].includes(id) ? 2 : 1)) fail(path, `group ${id} lists ${n} courses`);
  }
  if (path in LIBRARIES) {
    // A library is a view: each resource once, of one of its formats, grouped by format in order, and
    // never the anchor a search result opens (that stays on the resource's own page).
    const ids = resources.map((item) => resourceAttr(item, 'data-resource-id'));
    if (new Set(ids).size !== ids.length) fail(path, 'a library lists each resource once');
    if (ids.length === 0) fail(path, 'a library is never empty');
    for (const item of resources) if (!LIBRARIES[path].includes(resourceAttr(item, 'data-format'))) fail(path, `resource ${resourceAttr(item, 'data-resource-id')} is not of this library`);
    if (/\sid="recurso-/.test(html)) fail(path, 'a library carries no resource anchor');
    checkCourseLibrary(path, html, resources);
  }
  if (path === '/biblioteca/') checkWorks(path, html);
  if (path === '/museu/') { checkMuseum(path, html); checkVolumes(path, html); }
  if (path === '/cursos/assistir/') checkWatch(path, html);
  if (COURSE_PAGES.includes(path)) {
    // A course's own page: the breadcrumb goes through Cursos, one action out to the course's source, and the
    // presentation's date; the course itself is never listed as one of its related courses.
    const id = path.split('/')[2];
    const crumbs = /<nav\b[^>]*\sdata-breadcrumb[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1] ?? '';
    if (JSON.stringify(hrefsIn(crumbs)) !== JSON.stringify(['/', '/cursos/'])) fail(path, `breadcrumb ${hrefsIn(crumbs).join(',')}`);
    const article = /<article\b[^>]*\sdata-course-page="([^"]+)"[\s\S]*?<\/article>/.exec(html);
    if (!article || article[1] !== id) fail(path, 'the page presents its own course');
    else if ((article[0].match(/<a\b[^>]*target="_blank"/g) ?? []).length !== 1) fail(path, 'one action to the source');
    if (resources.some((item) => resourceAttr(item, 'data-resource-id') === id)) fail(path, 'a course is not related to itself');
  }
  if (/^\/materias\/[a-z-]+\/$/.test(path)) checkSubject(path, html, resources);
  if (path === '/materias/') checkAreaGroups(path, /<main\b[\s\S]*<\/main>/.exec(html)?.[0] ?? '');
}

for (const path of CANONICAL) {
  const file = fileFor(path);
  if (!existsSync(file)) { fail(path, 'missing'); continue; }
  const html = readFileSync(file, 'utf8');
  checkHead(path, html);
  checkShell(path, html);
  checkLandmarks(path, html);
  checkProduct(path, html);
  checkImages(path, html);
  checkThirdParty(path, html);
  checkLinks(path, html);
  checkScripts(path, html);
  checkAccessibility(path, html);
  checkSheets(path, html);
}

/* An active path page never says it is in preparation (V0.4 Gate B, P2): its state and its page agree. */
for (const path of PATHS.filter((p) => !PREPARING.includes(p))) {
  const html = existsSync(fileFor(path)) ? readFileSync(fileFor(path), 'utf8') : '';
  if (/\sdata-preparing[\s>=]/.test(html)) fail(path, 'an active path does not say it is in preparation');
  if (/<meta name="robots" content="[^"]*noindex/.test(html)) fail(path, 'an active path is indexable');
  const description = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '';
  if (/prepara[çc][ãa]o|ainda n[ãa]o/i.test(description)) fail(path, 'an active path\'s description does not speak of preparation');
}
/* …and a path in preparation says so in its description too. */
for (const path of PREPARING) {
  const html = existsSync(fileFor(path)) ? readFileSync(fileFor(path), 'utf8') : '';
  if (!/<meta name="description" content="[^"]*prepara[çc][ãa]o/i.test(html)) fail(path, 'a path in preparation says so in its description');
}

/* Paths in preparation: real pages, linked from the Home, the header and the footer, that say what
   they are and list nothing. Not canonical, not in the sitemap. */
for (const path of PREPARING) {
  const file = fileFor(path);
  if (!existsSync(file)) { fail(path, 'missing'); continue; }
  const html = readFileSync(file, 'utf8');
  if (!/<meta name="robots" content="[^"]*noindex/.test(html)) fail(path, 'a path in preparation is noindex');
  if (/<link rel="canonical"/.test(html)) fail(path, 'a path in preparation has no canonical');
  if (!/\sdata-preparing[\s>=]/.test(html)) fail(path, 'a path in preparation says so ([data-preparing])');
  if (/\sdata-resource-id="/.test(html)) fail(path, 'a path in preparation lists no resource');
  if (!html.includes('<html lang="pt-BR"')) fail(path, 'expected <html lang="pt-BR">');
  if (!new RegExp(`<title>[^<]*\\| ${BRAND}</title>`).test(html)) fail(path, 'title pattern');
  checkShell(path, html);
  checkLandmarks(path, html);
  checkImages(path, html);
  checkThirdParty(path, html);
  checkLinks(path, html);
  checkScripts(path, html);
  checkAccessibility(path, html);
  checkSheets(path, html);
}

/* In-page navigation (V0.4 M3): a long path page opens with a nav[data-section-nav] that leads, in order,
   to every section of the page, and to nothing else. */
const SECTION_NAV_PAGES = ['/ensino-medio/', '/vestibulares/', '/tecnologia/'];
for (const path of SECTION_NAV_PAGES) {
  const html = existsSync(fileFor(path)) ? readFileSync(fileFor(path), 'utf8') : '';
  const nav = /<nav\b[^>]*\sdata-section-nav[\s\S]*?<\/nav>/.exec(html)?.[0];
  if (!nav) { fail(path, 'a long path page opens with nav[data-section-nav]'); continue; }
  const targets = hrefsIn(nav).map((href) => href.replace(/^#/, ''));
  if (JSON.stringify(targets) !== JSON.stringify(sectionIds(html))) fail(path, `section nav ${targets.join(',')} ≠ sections ${sectionIds(html).join(',')}`);
}

/* Editorial highlights (V0.4 §5.2): a section[data-featured] appears only complete: ten distinct resources,
   each declaring the page's path, none featured on two pages, none on a path in preparation. */
{
  const FEATURED_PAGES = { '/ensino-fundamental/': 'ensino-fundamental', '/ensino-medio/': 'ensino-medio', '/vestibulares/': 'vestibulares', '/pre-militar/': 'pre-militar', '/ensino-superior/': 'ensino-superior', '/tecnologia/': 'tecnologia' };
  const seen = new Map();
  for (const [path, pathId] of Object.entries(FEATURED_PAGES)) {
    const html = existsSync(fileFor(path)) ? readFileSync(fileFor(path), 'utf8') : '';
    const sections = [...html.matchAll(/<section\b[^>]*\sdata-featured[\s>=][\s\S]*?<\/section>/g)].map((m) => m[0]);
    if (sections.length > 1) fail(path, 'one featured section at most');
    if (!sections.length) continue;
    if (PREPARING.includes(path)) fail(path, 'a path in preparation features nothing');
    const items = [...sections[0].matchAll(/<li\b([^>]*\sdata-resource-id="[^"]+"[^>]*)>/g)];
    const ids = items.map((item) => resourceAttr(item, 'data-resource-id'));
    if (ids.length !== 10 || new Set(ids).size !== 10) fail(path, `featured holds ${ids.length} (${new Set(ids).size} distinct), not ten`);
    for (const item of items) {
      const id = resourceAttr(item, 'data-resource-id');
      if (!resourceAttr(item, 'data-paths').split(' ').includes(pathId)) fail(path, `featured ${id} does not declare ${pathId}`);
      if (seen.has(id)) fail(path, `${id} is also featured on ${seen.get(id)}`);
      seen.set(id, path);
    }
  }
}

/* The levels are chosen in the catalogue, where the Home leads: what each leaves there is exactly what that level's pages render, and
   Vestibular holds its exams' pages too (V0.4 §5.3). Counted from the DOM, never from the data module. */
const HOME_PATH_COUNTS = new Map();
{
  const ids = new Map();
  for (const [, attrs, id] of readFileSync(fileFor('/cursos/'), 'utf8').matchAll(/<li\b([^>]*\sdata-(?:resource-id|material)="([^"]+)"[^>]*)>/g)) {
    for (const level of (/\sdata-paths="([^"]*)"/.exec(attrs)?.[1] ?? '').split(' ').filter(Boolean)) ids.set(level, (ids.get(level) ?? new Set()).add(id));
  }
  for (const [level, held] of ids) HOME_PATH_COUNTS.set(`/${level}/`, held.size);
}
{
  const PATH_PAGES = {
    '/ensino-medio/': ['/ensino-medio/'],
    '/vestibulares/': ['/vestibulares/', '/enem/', '/uerj/'],
    '/pre-militar/': ['/pre-militar/'],
    '/ensino-superior/': ['/ensino-superior/'],
    '/tecnologia/': ['/tecnologia/'],
  };
  const counted = [...HOME_PATH_COUNTS.keys()].sort();
  if (JSON.stringify(counted) !== JSON.stringify(Object.keys(PATH_PAGES).sort())) fail('/cursos/', `levels ${counted.join(',')}`);
  for (const [href, pages] of Object.entries(PATH_PAGES)) {
    const rendered = new Set(pages.flatMap((page) => [...(PAGE_RESOURCE_IDS.get(page) ?? [])]));
    if (HOME_PATH_COUNTS.get(href) !== rendered.size) fail('/cursos/', `${HOME_PATH_COUNTS.get(href)} for ${href}; its pages render ${rendered.size}`);
  }
}

/* /cursos/ lists exactly the resources the rest of the site renders, each once, as a course or as a material: nothing more (no
   resource without a home), nothing less (V0.5). The kind is read where the resource is rendered. */
{
  const elsewhere = new Set([...PAGE_RESOURCE_IDS].filter(([page]) => !(page in LIBRARIES)).flatMap(([, ids]) => [...ids]));
  const courses = [...(PAGE_RESOURCE_IDS.get('/cursos/') ?? [])];
  if (courses.some((id) => MATERIALS.has(id))) fail('/cursos/', 'a resource is a course or a material');
  if (JSON.stringify([...courses, ...MATERIALS].sort()) !== JSON.stringify([...elsewhere].sort())) fail('/cursos/', `lists ${courses.length} and ${MATERIALS.size}, the site renders ${elsewhere.size}`);
  const formats = new Map(CANONICAL.flatMap((page) => [...readFileSync(fileFor(page), 'utf8').matchAll(/<li\b([^>]*\sdata-resource-id="[^"]+"[^>]*)>/g)].map((m) => [resourceAttr(m, 'data-resource-id'), resourceAttr(m, 'data-format')])));
  for (const id of MATERIALS) if (!MATERIAL_FORMATS.includes(formats.get(id))) fail('/cursos/', `${id} is a ${formats.get(id)}, not a material`);
  // A path in preparation holds nothing anywhere.
  for (const page of PREPARING) if (new RegExp(`\\sdata-paths="[^"]*\\b${page.slice(1, -1)}\\b`).test(readFileSync(fileFor('/cursos/'), 'utf8'))) fail(page, 'a path in preparation is served by a library item');
}

/* Resource anchors (V0.4 §5.4): every published resource has a search result, which opens the page that
   shows it at an element that is that resource; an anchor is never on anything else, and never twice. */
for (const id of PUBLISHED_RESOURCE_IDS) if (!SEARCH_RESOURCE_TARGETS.has(id)) fail('/buscar/', `no result for the published resource ${id}`);
for (const [id, href] of SEARCH_RESOURCE_TARGETS) {
  const [page] = href.split('#');
  const html = existsSync(fileFor(page)) ? readFileSync(fileFor(page), 'utf8') : '';
  const at = html.match(new RegExp(`<[a-z]+\\b[^>]*\\sid="recurso-${id}"[^>]*>`, 'g')) ?? [];
  if (at.length !== 1 || !at[0].includes(`data-resource-id="${id}"`)) fail(page, `#recurso-${id} must be the resource itself, once (${at.length})`);
}
for (const path of CANONICAL) {
  const html = existsSync(fileFor(path)) ? readFileSync(fileFor(path), 'utf8') : '';
  for (const m of html.matchAll(/<[a-z]+\b([^>]*)\sid="recurso-([^"]+)"([^>]*)>/g)) {
    if (!`${m[1]}${m[3]}`.includes(`data-resource-id="${m[2]}"`)) fail(path, `#recurso-${m[2]} is not that resource`);
  }
}

checkUnique(seenTitles, 'title');
checkUnique(seenDescriptions, 'description');

/* Redirects, gone routes and the 404. ------------------------------------------------------------- */

for (const [from, to] of Object.entries(REDIRECTS)) {
  const file = fileFor(from);
  if (!existsSync(file)) { fail(from, 'redirect page missing'); continue; }
  const html = readFileSync(file, 'utf8');
  if (!/<meta name="robots" content="[^"]*noindex/.test(html)) fail(from, 'redirect must be noindex');
  if (!new RegExp(`<meta http-equiv="refresh" content="0;\\s*url=${to.replace(/\//g, '\\/')}"`).test(html)) fail(from, `redirect must refresh to ${to}`);
  if (!CANONICAL.includes(to) || !existsSync(fileFor(to))) fail(from, `redirect target ${to} is not a canonical page`);
  if (!html.includes(`<link rel="canonical" href="${SITE}${to}">`)) fail(from, `redirect must name ${to} as canonical`);
  // It may carry on what was asked in the address, and nothing else.
  const inline = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  if (inline.length > 1 || inline.some((code) => code !== "location.replace(document.querySelector('a').href + location.search);")) fail(from, 'a redirect runs only its own line');
}
for (const path of GONE) {
  if (existsSync(join(DIST, path))) fail(path, 'must be gone (404)');
}
{
  const file = join(DIST, '404.html');
  if (!existsSync(file)) fail('/404.html', 'missing');
  else {
    const html = readFileSync(file, 'utf8');
    if (!/<meta name="robots" content="[^"]*noindex/.test(html)) fail('/404.html', 'must be noindex');
    if (!html.includes('<html lang="pt-BR"')) fail('/404.html', 'expected <html lang="pt-BR">');
    checkLandmarks('/404.html', html);
    checkLinks('/404.html', html);
    checkScripts('/404.html', html);
    checkAccessibility('/404.html', html);
    for (const href of ['/', '/materias/', '/buscar/']) {
      if (!new RegExp(`<main[\\s\\S]*href="${href}"[\\s\\S]*</main>`).test(html)) fail('/404.html', `must offer a way to ${href}`);
    }
  }
}

const files = walk(DIST);

/* The stylesheet keeps a visible focus and honours reduced motion (spec §7). */
{
  const css = files.filter((f) => f.endsWith('.css')).map((f) => readFileSync(f, 'utf8')).join('\n');
  if (!/:focus-visible\s*\{[^}]*outline:\s*2px/.test(css)) fail('css', 'a visible :focus-visible outline is required');
  // The header and the footer are white (Paulex Edu): never a coloured band.
  if (!/\.edu-header\[[^\]]+\]\s*\{[^}]*background:\s*var\(--background\)|\.edu-header\s*\{[^}]*background:\s*var\(--background\)/.test(css)) fail('css', 'the header is white');
  if (!/\.edu-footer\[[^\]]+\]\s*\{[^}]*background:\s*var\(--background\)|\.edu-footer\s*\{[^}]*background:\s*var\(--background\)/.test(css)) fail('css', 'the footer is white');
  if (!/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*transition:\s*none/.test(css)) fail('css', 'reduced motion must switch transitions off');
}

/* Sitemap and robots (spec §8.2): the sitemap lists exactly the canonical pages, absolute; no redirect,
   no 404. Compared with the hand-written list above: two independent sources must agree (spec R10). */
{
  const sitemap = join(DIST, 'sitemap.xml');
  if (!existsSync(sitemap)) fail('/sitemap.xml', 'missing');
  else {
    const xml = readFileSync(sitemap, 'utf8');
    if (!/^<\?xml version="1.0" encoding="UTF-8"\?>\s*<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/.test(xml)) fail('/sitemap.xml', 'not a sitemap urlset');
    const locs = attrs(xml, /<loc>([^<]+)<\/loc>/g);
    const expected = CANONICAL.map((p) => SITE + p);
    if (JSON.stringify([...locs].sort()) !== JSON.stringify([...expected].sort())) fail('/sitemap.xml', `locations differ from the canonical pages: ${locs.length} vs ${expected.length}`);
  }
  const robots = join(DIST, 'robots.txt');
  if (!existsSync(robots)) fail('/robots.txt', 'missing');
  else if (!readFileSync(robots, 'utf8').includes(`Sitemap: ${SITE}/sitemap.xml`)) fail('/robots.txt', 'must point to the sitemap');
}

/* The whole of dist/. ----------------------------------------------------------------------------- */

const known = new Set([...CANONICAL, ...PREPARING, ...Object.keys(REDIRECTS)].map((p) => fileFor(p)).concat(join(DIST, '404.html')));
for (const f of files.filter((f) => f.endsWith('.html'))) {
  if (!known.has(f)) fail('/' + relative(DIST, f).split(sep).join('/'), 'page not in the canonical inventory');
}

for (const f of files.filter((f) => /\.(html|css|js)$/.test(f))) {
  const text = readFileSync(f, 'utf8');
  const refs = [...text.matchAll(/(?:src|href)="(\/_astro\/[^"]+)"|url\((\/_astro\/[^)]+)\)/g)].map((m) => m[1] ?? m[2]);
  // Every candidate of a srcset (the responsive images) must exist too.
  for (const m of text.matchAll(/<[a-z]+\b[^>]*\ssrcset="([^"]+)"[^>]*>/g)) {
    for (const cand of m[1].split(',')) {
      const url = cand.trim().split(/\s+/)[0];
      if (url.startsWith('/_astro/')) refs.push(url);
      else if (url && !(f.endsWith('.html') && (isCover(url) || (f === fileFor('/') && isPinned(url))))) fail(f, `srcset candidate outside /_astro/: ${url}`);
    }
  }
  for (const ref of refs) {
    if (!existsSync(join(DIST, ref))) fail(f, `missing asset ${ref}`);
  }
  for (const re of SECRET_PATTERNS) if (re.test(text)) fail(f, `matches secret pattern ${re}`);

  const visible = text.replaceAll(REPOSITORY, '')
    .replace(/<link rel="canonical" href="[^"]*">/g, '')
    .replace(/<meta property="og:url" content="[^"]*">/g, '');
  for (const re of DENY) if (re.test(visible)) fail('/' + relative(DIST, f).split(sep).join('/'), `trace of the former personal site: ${re}`);
}

/* The release inventory (Academy incremental release). An independent reading of the same manifests the
 * build projects from: the resources dist shows are exactly the ones release.json declares, and no id an
 * applied lot suspended survives anywhere in dist (page, anchor, search data, asset name). A release
 * manifest in simulation mode never passes here unless the simulation itself asks for it. */
{
  const RELEASE_DIR = new URL('../src/data/academy-release/', import.meta.url).pathname;
  const release = JSON.parse(readFileSync(join(RELEASE_DIR, 'release.json'), 'utf8'));
  if (release.mode !== 'production' && process.env.ACADEMY_RELEASE_SIMULATION !== '1') {
    fail('release.json', `mode ${release.mode}: a simulated release is never published`);
  }
  const shown = new Set();
  for (const f of files.filter((f) => f.endsWith('.html'))) {
    for (const m of readFileSync(f, 'utf8').matchAll(/\sdata-resource-id="([^"]+)"/g)) shown.add(m[1]);
  }
  const declared = new Set(release.inventory);
  for (const id of declared) if (!shown.has(id)) fail('release.json', `inventory: ${id} is declared but no page shows it`);
  for (const id of shown) if (!declared.has(id)) fail('release.json', `inventory: ${id} is shown but not declared`);
  const suspended = [];
  for (const { lot } of release.applied) {
    const file = join(RELEASE_DIR, 'lots', `${lot}.json`);
    if (!existsSync(file)) { fail('release.json', `${lot} is applied but has no manifest`); continue; }
    for (const s of JSON.parse(readFileSync(file, 'utf8')).suspensions ?? []) suspended.push(s.id);
  }
  // A later lot may re-approve a suspended id; only ids still out of the inventory must be absent.
  const absent = suspended.filter((id) => !declared.has(id));
  for (const f of files.filter((f) => /\.(html|js|json|xml|txt)$/.test(f) || f.includes('/_astro/'))) {
    const name = relative(DIST, f).split(sep).join('/');
    const text = /\.(html|js|json|xml|txt|css|svg)$/.test(f) ? readFileSync(f, 'utf8') : '';
    for (const id of absent) {
      // The id as a token of its own, or after the generated `recurso-` prefix (anchors and their links);
      // never as part of a longer id.
      const re = new RegExp(`(?:(?<![\\w-])|(?<=recurso-))${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`);
      if (re.test(text) || re.test(name)) fail('/' + name, `the suspended resource ${id} is still in dist`);
    }
  }
}

/** The one script that may ask the network, and only for this site's own files: it is what opens Notes+ without a
 *  connection. Its lists are data, each file in dist; its code is the reviewed one, letter by letter. A change
 *  to src/offline/sw.js is read again, against the points below, before its fingerprint is replaced here. */
const OFFLINE_CODE = '6e7cf4bb5f1c7e2ab79f77e219ef105476d972998ffac774bbef43ffc45a1457';
function checkOffline(name, text, scope, pages) {
  const lists = {};
  const code = text.replace(`const PREFIX = 'paulex-${scope}-';`, 'const PREFIX = _;').replace(/^const (VERSION|PAGES|CORE|LATER|RUNTIMES) = (.*);$/gm, (_m, key, value) => { lists[key] = JSON.parse(value.replace(/^'(.*)'$/, '"$1"')); return `const ${key} = _;`; });
  const print = createHash('sha256').update(code).digest('hex');
  if (print !== OFFLINE_CODE) fail(name, `the code is not the reviewed one: ${print}`);
  // What the review looked for, so that a careless replacement of the fingerprint is still caught.
  if (/\b(XMLHttpRequest|WebSocket|EventSource|importScripts|indexedDB|postMessage|sendBeacon|eval|Function)\b|https?:/.test(code)) fail(name, 'it does more than serve files');
  if ((code.match(/\bfetch\s*\(/g) ?? []).length !== 3 || !code.includes("if (request.method !== 'GET' || url.origin !== self.location.origin) return;")) fail(name, 'it asks only for what this site asked of itself');
  if (!/^[0-9a-f]{12}$/.test(lists.VERSION)) fail(name, 'its version');
  for (const path of [...lists.PAGES, ...lists.CORE, ...lists.LATER, ...lists.RUNTIMES.flat()]) {
    const at = new URL(path, `https://x/${scope}/`).pathname;
    if (!/^\.\.?\//.test(path) || !existsSync(fileFor(at))) fail(name, `${path} is not in dist`);
  }
  for (const path of pages) if (!lists.PAGES.includes(`./${path.slice(scope.length + 2)}`)) fail(name, `${path} does not open without a connection`);
  // Each keeps to its own: a runtime of PCode is not brought by Notes+, nor a page of one by the other.
  if (lists.RUNTIMES.length !== (scope === 'code' ? 7 : 0) || lists.PAGES.some((p) => p.startsWith('./') && !p.includes('.', 2) && !pages.includes(new URL(p, `https://x/${scope}/`).pathname))) fail(name, 'it keeps what is of another environment');
}

/* The runtimes: all of them, only them, and as reviewed. */
for (const [path, sha256] of RUNTIMES) {
  if (!existsSync(join(DIST, path))) fail(path, 'a runtime of the PCode is missing');
  else if (createHash('sha256').update(readFileSync(join(DIST, path))).digest('hex') !== sha256) fail(path, 'not the runtime that was reviewed');
}
for (const f of files) { const name = '/' + relative(DIST, f).split(sep).join('/'); if (name.startsWith('/code/runtimes/') && !RUNTIMES.has(name)) fail(name, 'a file among the runtimes that nobody reviewed'); }

/* Privacy, over every script shipped (the pages' inline ones included). */
/** What brings a runtime (src/scripts/code/files.ts) asks this site, without credentials, following no redirection: one call, in one file. */
const ASKS = /\bfetch\([\w$]+\([\w$]+\.path\),\{credentials:[`"']omit[`"'],redirect:[`"']error[`"']\}\)/;
/** And what the PCode teaches about reading a file of one's own project, which is text. */
const TAUGHT = "await (await fetch('dados.json')).json()";
/** The reader asks this site for a work kept here (src/scripts/library/reader.ts), the same way: one call, in one file. */
const READS = /\bfetch\([\w$]+\.path,\{credentials:[`"']omit[`"'],redirect:[`"']error[`"']\}\)/;
let asking = 0, reading = 0;
for (const f of files.filter((f) => /\.(js|html)$/.test(f))) {
  const name = '/' + relative(DIST, f).split(sep).join('/');
  const text = readFileSync(f, 'utf8');
  if (name === '/notes/sw.js') { checkOffline(name, text, 'notes', NOTES_PAGES); continue; }
  if (name === '/code/sw.js') { checkOffline(name, text, 'code', [CODE_PAGE]); continue; }
  if (RUNTIMES.has(name)) continue;
  const code = f.endsWith('.js') ? [text] : [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  if (ASKS.test(code[0] ?? '')) { asking++; code[0] = code[0].replace(ASKS, ''); }
  if (READS.test(code[0] ?? '')) { reading++; code[0] = code[0].replace(READS, ''); }
  for (const source of code.map((c) => c.replace(TAUGHT, ''))) if (NETWORK.test(source)) fail(name, `a script reaches for the network or a cookie: ${NETWORK.exec(source)[0]}`);
}
if (asking !== 1 || reading !== 1) fail('/_astro/', `one script asks for the runtimes and one for the works, found ${asking} and ${reading}`);

if (errors.length) {
  console.error(`verify-dist: ${errors.length} problem(s)\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log(`verify-dist: ${CANONICAL.length} pages, ${PREPARING.length} in preparation, ${Object.keys(REDIRECTS).length} redirects, 404, ${files.length} files — all invariants hold.`);
