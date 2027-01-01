// Before the first paint: the theme (light, dark or the system's), so that no page flashes or changes under the reader. Keeps only
// that choice (and the Notes+ sidebar's), in this browser. No network.
(function () {
  var root = document.documentElement;
  var read = function (key) { try { return localStorage.getItem(key); } catch (e) { return null; } };

  // The interface had other languages until January of 2027: what was chosen then means nothing now.
  try { localStorage.removeItem('paulex.lang'); } catch (e) { /* no storage, nothing kept */ }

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
    // Whoever had something to filter did it by now. A page with an address of its own and nothing to filter (a video) tells nobody: it must not
    // stay hidden. Only PCode goes on, while it brings its editor.
    if (!root.hasAttribute('data-pcode')) root.removeAttribute('data-wait');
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
