import './menu';

// The header (src/components/SiteHeader.astro): it opens the list of environments on narrow screens and the search on any, closes them
// (Escape, a click outside, a link followed) and says when the page has scrolled.
const header = document.querySelector<HTMLElement>('[data-header]')!;
const burger = header.querySelector<HTMLButtonElement>('[data-burger]')!;
const search = header.querySelector<HTMLDetailsElement>('.seek')!;

const show = (open: boolean): void => { header.toggleAttribute('data-open', open); burger.setAttribute('aria-expanded', String(open)); if (open) search.open = false; };
burger.hidden = false;
burger.addEventListener('click', () => show(!header.hasAttribute('data-open')));
// The field is ready in the same gesture that opens it: `toggle` comes later, and would lose the first letters of who types at once.
search.querySelector('summary')!.addEventListener('click', (e) => {
  e.preventDefault();
  search.open = !search.open;
  if (search.open) { show(false); search.querySelector('input')!.focus(); }
});
document.addEventListener('click', (e) => { if (!header.contains(e.target as Node) || (e.target as Element).closest('a, [data-site-menu] summary')) { show(false); search.open = false; } });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  if (search.open) { search.open = false; search.querySelector('summary')!.focus(); } else if (header.hasAttribute('data-open')) { show(false); burger.focus(); }
});
// Going with Tab past the end of the search closes it, or it would cover where the focus went.
search.addEventListener('focusout', (e) => { if (e.relatedTarget && !search.contains(e.relatedTarget as Node)) search.open = false; });

const scrolled = (): void => { header.toggleAttribute('data-scrolled', scrollY > 4); };
addEventListener('scroll', scrolled, { passive: true });
scrolled();

// The page may have been built last year.
const year = document.querySelector('[data-year]');
if (year) year.textContent = String(new Date().getFullYear());
