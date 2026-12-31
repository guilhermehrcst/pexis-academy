// Notes+ and PCode without a connection: each keeps its own pages, with its own worker (scripts/offline.mjs). After everything else,
// and not for who asked the browser to spare data.
import { url } from './study/app.ts';

export function offline(scope: '/notes/' | '/code/'): void {
  const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || saving) return;
  const ask = () => setTimeout(() => { navigator.serviceWorker.register(url(`${scope}sw.js`), { scope: url(scope), updateViaCache: 'none' }).catch(() => { /* the site works as it did, with a connection */ }); }, 1500);
  if (document.readyState === 'complete') ask(); else addEventListener('load', ask, { once: true });
}
