// What a YouTube address says: which video, which playlist, from which moment. Only addresses of YouTube itself are read, and
// from them only an id of the right shape is taken: nothing else of what was pasted goes on. No connection is needed.
export interface Place { video: string | null; list: string | null; at: number }

/** The addresses YouTube gives a person to share. youtube-nocookie.com is where its player lives without cookies until it plays. */
const HOSTS = new Set(['www.youtube.com', 'youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtube-nocookie.com']);
export const isVideoId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{11}$/.test(v);
/** A playlist anyone can open. "Watch later" (WL) and "Liked" (LL) belong to an account and are too short to pass; mixes (RD…)
 *  are made for each person and are not a playlist to study from. */
export const isListId = (v: unknown): v is string => typeof v === 'string' && /^(?!RD)[A-Za-z][\w-]{12,63}$/.test(v);
export const isChannelId = (v: unknown): v is string => typeof v === 'string' && /^UC[\w-]{22}$/.test(v);

/** "522", "522s", "8m42s", "1h2m3s": seconds; anything else is the start. */
export function moment(text: string | null): number {
  const m = /^(?:(\d{1,2})h)?(?:(\d{1,3})m)?(?:(\d{1,6})s?)?$/.exec(text ?? '');
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

/** null: not an address of a video or a playlist of YouTube. */
export function readAddress(text: string): Place | null {
  const typed = text.trim();
  if (!typed || typed.length > 2000 || /\s/.test(typed)) return null;
  let u: URL;
  try { u = new URL(/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`); } catch { return null; }
  if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password || u.port || !HOSTS.has(u.hostname)) return null;
  const parts = u.pathname.split('/').filter(Boolean);
  const id = u.hostname === 'youtu.be' ? parts[0]
    : parts[0] === 'watch' ? u.searchParams.get('v')
    : ['embed', 'shorts', 'live'].includes(parts[0] ?? '') ? parts[1] : null;
  const video = isVideoId(id) ? id : null;
  const given = u.searchParams.get('list');
  const list = isListId(given) ? given : null;
  if (!video && !(list && (parts[0] === 'playlist' || parts[0] === 'watch' || (parts[0] === 'embed' && parts[1] === 'videoseries')))) return null;
  return { video, list, at: video ? moment(u.searchParams.get('t') ?? u.searchParams.get('start')) : 0 };
}

/** The same place on YouTube, written from the ids alone. */
export function addressOf({ video, list, at = 0 }: { video?: string | null; list?: string | null; at?: number }): string {
  const u = new URL(video ? 'https://www.youtube.com/watch' : 'https://www.youtube.com/playlist');
  if (video) u.searchParams.set('v', video);
  if (list) u.searchParams.set('list', list);
  if (video && at >= 1) u.searchParams.set('t', `${Math.floor(at)}s`);
  return u.href;
}
export const channelAddress = (id: string): string => `https://www.youtube.com/channel/${id}`;
export const searchAddress = (words: string): string => `https://www.youtube.com/results?${new URLSearchParams({ search_query: words })}`;

/** The same place in Videoaulas. It stays after the #, which no server is ever sent. */
export function hashOf({ video, list, at = 0 }: { video?: string | null; list?: string | null; at?: number }): string {
  const p = new URLSearchParams();
  if (video) p.set('v', video);
  if (list) p.set('lista', list);
  if (video && at >= 1) p.set('t', String(Math.floor(at)));
  return `#${p}`;
}
export function readHash(hash: string): Place | null {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const video = isVideoId(p.get('v')) ? p.get('v') : null;
  const list = isListId(p.get('lista')) ? p.get('lista') : null;
  return video || list ? { video, list, at: video ? moment(p.get('t')) : 0 } : null;
}

/** 08:42, 1:02:03. The minutes have two digits so that times under one another line up. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:` : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

/* The page of notes of a video. Ids of pages have only small letters and digits (model.ts) and ids of videos tell a capital from a
   small letter, so the id is written letter by letter: a page says by itself which video it is about. */
export const pageIdOf = (video: string): string => `video-${[...video].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')}`;
export function videoOfPage(page: string): string | null {
  const m = /^video-((?:[0-9a-f]{2}){11})$/.exec(page);
  const id = m ? m[1]!.replace(/../g, (x) => String.fromCharCode(Number.parseInt(x, 16))) : null;
  return isVideoId(id) ? id : null;
}
