// Where the search of videos is, said when the site is built (PUBLIC_VIDEO_API) and nowhere else. Nothing said: there is no search,
// the client is not in the pages, and they say so (docs/videos.md). Only the origin of an https address passes; an address of this
// machine may be http, for the tests.
export function videoOrigin(given: string | undefined): string {
  const text = given?.trim();
  if (!text) return '';
  let u: URL;
  try { u = new URL(text); } catch { throw new Error('PUBLIC_VIDEO_API is not an address'); }
  const here = u.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(u.hostname);
  if ((u.protocol !== 'https:' && !here) || u.username || u.password || u.pathname !== '/' || u.search || u.hash) throw new Error('PUBLIC_VIDEO_API must be an https origin and nothing else: https://name');
  return u.origin;
}
