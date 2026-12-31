// The header (src/components/SiteHeader.astro). Its menus open without this; here they close: with Escape, with a click outside,
// when another opens. It also opens the navigation on narrow screens and says when the page has scrolled.
const header = document.querySelector<HTMLElement>('[data-header]')!;
const burger = header.querySelector<HTMLButtonElement>('[data-burger]')!;
const menus = [...header.querySelectorAll<HTMLDetailsElement>('details')];

const show = (open: boolean): void => { header.toggleAttribute('data-open', open); burger.setAttribute('aria-expanded', String(open)); };
burger.hidden = false;
burger.addEventListener('click', () => show(!header.hasAttribute('data-open')));

for (const menu of menus) menu.addEventListener('toggle', () => {
  if (!menu.open) return;
  for (const other of menus) if (other !== menu) other.open = false;
  if (menu.dataset['menu'] === 'search') show(false);
});
// The field is ready in the same gesture that opens it: `toggle` comes later, and would lose the first letters of who types at once.
const search = menus.find((menu) => menu.dataset['menu'] === 'search')!;
search.querySelector('summary')!.addEventListener('click', (e) => {
  e.preventDefault();
  search.open = !search.open;
  if (search.open) search.querySelector('input')!.focus();
});
document.addEventListener('click', (e) => { if (!header.contains(e.target as Node)) { show(false); for (const menu of menus) menu.open = false; } });
/** A link to another place of this same page leaves the page where it is: the menu it came from has to close. */
header.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) { show(false); for (const menu of menus) menu.open = false; } });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  const open = menus.find((menu) => menu.open);
  if (open) { open.open = false; open.querySelector('summary')!.focus(); } else if (header.hasAttribute('data-open')) { show(false); burger.focus(); }
});
// Going with Tab past the end of a menu closes it, or it would cover where the focus went.
for (const menu of menus) menu.addEventListener('focusout', (e) => { if (e.relatedTarget && !menu.contains(e.relatedTarget as Node) && getComputedStyle(menu.querySelector('.panel')!).position === 'absolute') menu.open = false; });

const scrolled = (): void => { header.toggleAttribute('data-scrolled', scrollY > 4); };
addEventListener('scroll', scrolled, { passive: true });
scrolled();

// The page may have been built last year.
const year = document.querySelector('[data-year]');
if (year) year.textContent = String(new Date().getFullYear());
