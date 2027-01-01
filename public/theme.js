// Before the first paint: the theme (light, dark or the system's), so that no page flashes or changes under the reader. Keeps only
// that choice (and the Notes+ sidebar's), in this browser. No network.
(function () {
  var root = document.documentElement;
  var read = function (key) { try { return localStorage.getItem(key); } catch (e) { return null; } };

  // The interface had other languages until January of 2027: what was chosen then means nothing now.
  try { localStorage.removeItem('paulex.lang'); } catch (e) { /* no storage, nothing kept */ }

  // A page that shows a part of itself by its address says so with data-filters: what the address must hold for it to wait (nothing: anything).
  // It is seen filtered, and not whole and then less; until then it says that it is opening (learn.css, museum.css, pcode.css, notes.css). Who
  // filters ends the wait as soon as it is done; when it fails or never comes, DOMContentLoaded does, below. No clock takes part in it, and
  // a page that filters nothing never waits.
  var asks = root.getAttribute('data-filters');
  if (asks !== null && (asks ? new RegExp('[?&]' + asks + '=').test(location.search) : location.search || location.hash)) root.setAttribute('data-wait', '');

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
  // A picture that only decorates and does not come (YouTube closed at a school) leaves what is drawn behind it, and not the sign of a broken one.
  document.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.getAttribute('alt') === '') t.hidden = true; }, true);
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
    // Every script of the page ran by now, or failed: what could not be filtered is shown whole.
    root.removeAttribute('data-wait');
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
