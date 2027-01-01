// The pinned video (src/components/home/Pinned.astro): pressed, its picture gives its place to the official player of YouTube. Until then
// nothing of the player is asked for. A press that means "in another tab" is left alone.
import { playerOf } from '../../lib/home/video.ts';

const box = document.querySelector<HTMLElement>('[data-pinned]')!;
const button = box.querySelector<HTMLAnchorElement>('[data-pinned-play]')!;
// With this script it plays here: it is a button, for who hears the page too.
button.setAttribute('role', 'button');
button.querySelector('[data-pinned-away]')!.remove();
button.addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); button.click(); } });
button.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const player = document.createElement('iframe');
  player.src = playerOf(box.dataset['pinned']!);
  player.title = box.dataset['title']!;
  player.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
  // YouTube asks which site shows its player, and refuses to play where it is not told: this site's name, and no page.
  player.referrerPolicy = 'strict-origin-when-cross-origin';
  button.replaceWith(player);
  player.focus();
});
