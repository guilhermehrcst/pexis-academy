// The menu of appearance and policies (src/components/SiteMenu.astro), on the pages that have it: it closes with Escape, with a press
// outside, when the focus leaves it and when one of its links is followed: a place of the same page would stay covered.
const menu = document.querySelector<HTMLDetailsElement>('[data-site-menu]');
if (menu) {
  document.addEventListener('pointerdown', (e) => { if (!menu.contains(e.target as Node)) menu.open = false; });
  menu.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) menu.open = false; });
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { e.preventDefault(); menu.open = false; menu.querySelector('summary')!.focus(); } });
  menu.addEventListener('focusout', (e) => { if (e.relatedTarget && !menu.contains(e.relatedTarget as Node)) menu.open = false; });
}
