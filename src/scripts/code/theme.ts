// The theme changes as one picture becoming another. public/theme.js owns the choice and does it at once where this cannot.
import { reduced } from '../notes/motion.ts';
document.addEventListener('paulex:theme', (e) => {
  if (reduced() || !document.startViewTransition) return;
  e.preventDefault();
  document.startViewTransition((e as CustomEvent<{ change: () => void }>).detail.change);
});
