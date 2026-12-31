// Before the first paint: the theme (light, dark or the system's) and the language of the interface, so that no page flashes or
// changes under the reader. Keeps only those choices (and the Notes+ sidebar's), in this browser. No network.
(function () {
  var root = document.documentElement;
  var read = function (key) { try { return localStorage.getItem(key); } catch (e) { return null; } };

  // ---- Language: the one chosen, else the first the browser asks for that exists, else pt-BR. The same list as
  // src/i18n/languages.ts. Search engines get the page as it is published.
  var CODES = ['pt-BR', 'en', 'es', 'zh-Hans', 'zh-Hant', 'hi', 'ar', 'fr', 'de', 'it', 'ja', 'ko', 'ru', 'id', 'tr'];
  var match = function (tag) {
    tag = String(tag).toLowerCase();
    if (/^zh\b/.test(tag)) return /hant|-(tw|hk|mo)\b/.test(tag) ? 'zh-Hant' : 'zh-Hans';
    var short = tag.split('-')[0];
    if (short === 'pt') return 'pt-BR';
    if (short === 'in') return 'id';
    return CODES.indexOf(short) > 0 ? short : null;
  };
  var language = read('paulex.lang');
  if (CODES.indexOf(language) < 0) {
    language = null;
    if (!/bot|crawl|spider/i.test(navigator.userAgent)) for (var i = 0, asked = navigator.languages || [navigator.language]; i < asked.length && !language; i++) language = match(asked[i]);
    language = language || 'pt-BR';
  }
  root.lang = language;
  root.dir = language === 'ar' ? 'rtl' : 'ltr';
  // The page is built in pt-BR: another language is put in place before it is seen (src/i18n/core.ts), or soon given up.
  if (language !== 'pt-BR') { root.setAttribute('data-words', ''); setTimeout(function () { root.removeAttribute('data-words'); }, 3000); }

  // A page of the courses or of the museum asked for with a filter is seen filtered, not whole and then less (src/scripts/learn/discover.ts), and a
  // project of PCode without its start screen first (src/scripts/code/start.ts).
  // One of the places of Notes+ asked for by name is taken to its page (src/scripts/notes/view.ts).
  if ((root.hasAttribute('data-notes') && /[?&]view=/.test(location.search)) || ((root.hasAttribute('data-learn') || root.hasAttribute('data-pcode') || root.hasAttribute('data-museum')) && (location.search || location.hash))) { root.setAttribute('data-wait', ''); setTimeout(function () { root.removeAttribute('data-wait'); }, 3000); }

  // ---- Theme.
  var KEY = 'paulex.theme';
  var dark = window.matchMedia('(prefers-color-scheme: dark)');
  var choice = 'auto';
  var take = function () { var saved = read(KEY); choice = saved === 'light' || saved === 'dark' ? saved : 'auto'; };
  function apply() {
    root.setAttribute('data-theme', choice === 'auto' ? (dark.matches ? 'dark' : 'light') : choice);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', getComputedStyle(root).getPropertyValue('--background').trim() || meta.getAttribute('content'));
    var buttons = document.querySelectorAll('[data-theme-set]');
    for (var i = 0; i < buttons.length; i++) buttons[i].setAttribute('aria-pressed', String(buttons[i].getAttribute('data-theme-set') === choice));
  }
  take();
  // Notes+ keeps its sidebar as the student left it; without this the page would jump after loading.
  var side = read('paulex.side');
  if (side === 'rail' || side === 'open') root.setAttribute('data-side', side);
  // Pages of Notes+ made of this browser's own records are shown once they are drawn, not before and again after.
  // DOMContentLoaded comes after every module script, also after one that failed.
  root.setAttribute('data-drawing', '');
  apply();
  dark.addEventListener('change', apply);
  // Chosen in another tab, in Paulex Edu or in Notes+: they are one place.
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) { take(); apply(); } });
  document.addEventListener('DOMContentLoaded', function () {
    root.removeAttribute('data-drawing');
    var groups = document.querySelectorAll('[data-theme-pill]');
    for (var i = 0; i < groups.length; i++) groups[i].hidden = false;
    apply();
  });
  document.addEventListener('click', function (e) {
    var button = e.target.closest && e.target.closest('[data-theme-set]');
    if (!button || button.getAttribute('data-theme-set') === choice) return;
    var change = function () {
      choice = button.getAttribute('data-theme-set');
      try { if (choice === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, choice); } catch (e) { /* kept for this page only */ }
      apply();
    };
    // Notes+ takes the change to show it in its own way (src/scripts/notes/shell.ts).
    if (document.dispatchEvent(new CustomEvent('paulex:theme', { cancelable: true, detail: { change: change, button: button } }))) change();
  });
})();
