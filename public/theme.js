// Theme: light, dark or automatic. Runs before the first paint so the page never flashes, and keeps only the
// choice itself, in this browser. No network, no other storage.
(function () {
  var KEY = 'paulex.theme';
  var root = document.documentElement;
  var dark = window.matchMedia('(prefers-color-scheme: dark)');
  var choice = 'auto';
  try { var saved = localStorage.getItem(KEY); if (saved === 'light' || saved === 'dark') choice = saved; } catch (e) {}
  function apply() {
    root.setAttribute('data-theme', choice === 'auto' ? (dark.matches ? 'dark' : 'light') : choice);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', getComputedStyle(root).getPropertyValue('--paper').trim() || meta.getAttribute('content'));
  }
  apply();
  dark.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', function () {
    apply();
    var controls = document.querySelectorAll('[data-theme-select]');
    for (var i = 0; i < controls.length; i++) {
      controls[i].value = choice;
      controls[i].closest('[data-theme-control]').hidden = false;
      controls[i].addEventListener('change', function (event) {
        choice = event.target.value;
        try { if (choice === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, choice); } catch (e) {}
        apply();
      });
    }
  });
})();
