// The way to the search of videos: a function of the project (paulex-edu-api) that holds the key of the YouTube Data API and
// answers with what is public. The browser never sees a key and never speaks to the Data API.
//   GET <origin>/api/youtube?mode=search&q=…&type=video|playlist|channel&language=pt
//   GET <origin>/api/youtube?mode=video|playlist|channel&id=…
// The function is in services/youtube-api; tests/video/service.test.ts holds the two to each other. Its answer is not trusted: it is
// read field by field, ids by their shape, texts as text. The form of the Data API itself (id.videoId, snippet.title) is read too.
import { isChannelId, isListId, isVideoId } from './address.ts';
import { clean } from './items.ts';

export type FoundKind = 'video' | 'playlist' | 'channel';
export interface Found { kind: FoundKind; id: string; title: string; author: string; duration: number; count: number }
/** gone: there is nothing there. quota: YouTube's daily share is spent. busy: too many requests, `wait` seconds. */
export type Why = 'offline' | 'quota' | 'busy' | 'gone' | 'broken';
export type Answer = { ok: true; items: Found[]; next: string | null } | { ok: false; why: Why; wait: number } | { ok: false; why: 'dropped' };
export interface Search { words: string; kind: FoundKind; language: string; page?: string | null }

/** Kept in memory for five minutes, as long as the function keeps its own, and gone with the page. */
const KEEP = 5 * 60_000;
const MOST = 40;
const PATIENCE = 12_000;
type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (typeof v === 'object' && v !== null && !Array.isArray(v) ? v as Rec : {});

/** PT1H2M3S, or a number of seconds. */
export function lasting(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.max(0, v);
  const m = typeof v === 'string' ? /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v) : null;
  return m ? Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0) : 0;
}
/** The search of the Data API, and only it, writes texts as in HTML: Newton&#39;s. They are texts here, read once and never as HTML. */
const NAMED: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export const plain = (v: unknown): unknown => (typeof v === 'string' ? v.replace(/&(?:#(\d{1,6})|#x([\da-f]{1,5})|(amp|lt|gt|quot|apos));/gi, (all, ten?: string, hex?: string, name?: string) => {
  const code = ten ? Number(ten) : hex ? parseInt(hex, 16) : 0;
  return name ? NAMED[name.toLowerCase()]! : code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
}) : v);
function readOne(v: unknown, wanted: FoundKind, escaped: boolean): Found | null {
  const r = rec(v);
  const snippet = rec(r['snippet']);
  const within = rec(r['id']);
  const of = (name: string) => { const text = r[name] ?? snippet[name]; return escaped ? plain(text) : text; };
  const kind = (['video', 'playlist', 'channel'] as const).find((k) => k === String(within['kind'] ?? of('type') ?? of('kind') ?? '').replace(/^youtube#/, '')) ?? wanted;
  const good = { video: isVideoId, playlist: isListId, channel: isChannelId }[kind];
  const id = [r['id'], within[`${kind}Id`], r[`${kind}Id`], rec(snippet['resourceId'])[`${kind}Id`], rec(r['contentDetails'])[`${kind}Id`]].find((x) => good(x)) as string | undefined;
  const title = clean(of('title'));
  if (!id || !title) return null;
  return { kind, id, title, author: kind === 'channel' ? '' : clean(of('videoOwnerChannelTitle') ?? of('channelTitle')), duration: lasting(of('duration') ?? rec(r['contentDetails'])['duration']), count: Number(of('itemCount') ?? rec(r['contentDetails'])['itemCount']) || 0 };
}
export function readAnswer(body: unknown, wanted: FoundKind, escaped = false): { items: Found[]; next: string | null } | null {
  const b = rec(body);
  const inside = rec(b['data']);
  const list = [b['items'], inside['items'], b['data'], b['item'] && [b['item']]].find(Array.isArray) as unknown[] | undefined;
  if (!list) return null;
  const seen = new Set<string>();
  const items = list.slice(0, 50).flatMap((v) => readOne(v, wanted, escaped) ?? []).filter((f) => !seen.has(f.id) && seen.add(f.id));
  const next = b['nextPageToken'] ?? inside['nextPageToken'];
  return { items, next: typeof next === 'string' && /^[\w=-]{1,512}$/.test(next) ? next : null };
}
const spent = (body: unknown): boolean => /quota/i.test(JSON.stringify(rec(body)['error'] ?? rec(body)['code'] ?? '').slice(0, 2000));

export type Ask = (url: string, options: { signal: AbortSignal }) => Promise<Pick<Response, 'ok' | 'status' | 'headers' | 'json'>>;
export interface Api { search(s: Search): Promise<Answer>; look(kind: FoundKind, id: string, page?: string | null): Promise<Answer> }

export function createApi(origin: string, ask: Ask, now: () => number = Date.now): Api {
  const kept = new Map<string, { at: number; answer: Answer }>();
  const going = new Map<string, Promise<Answer>>();
  /** Until when it asked not to be asked. */
  let closed = 0;
  let because: 'quota' | 'busy' = 'busy';
  let searching: AbortController | null = null;

  async function send(url: string, wanted: FoundKind, stop: AbortController): Promise<Answer> {
    const late = setTimeout(() => stop.abort('late'), PATIENCE);
    try {
      const r = await ask(url, { signal: stop.signal });
      const body = await r.json().catch(() => null) as unknown;
      if (stop.signal.aborted) throw new Error('aborted');
      if (r.status === 429 || r.status === 403 || r.status === 503) {
        const asked = Number(r.headers.get('retry-after'));
        const wait = Math.min(3600, Math.max(5, Number.isFinite(asked) && asked > 0 ? asked : 60));
        if (r.status !== 429 && !spent(body)) return { ok: false, why: 'broken', wait: 0 };
        closed = now() + wait * 1000;
        because = spent(body) ? 'quota' : 'busy';
        return { ok: false, why: because, wait };
      }
      if (r.status === 404) return { ok: false, why: 'gone', wait: 0 };
      const read = r.ok ? readAnswer(body, wanted, new URL(url).searchParams.get('mode') === 'search') : null;
      if (!read) return { ok: false, why: 'broken', wait: 0 };
      kept.set(url, { at: now(), answer: { ok: true, ...read } });
      if (kept.size > MOST) kept.delete(kept.keys().next().value!);
      return { ok: true, ...read };
    } catch {
      return stop.signal.aborted && stop.signal.reason !== 'late' ? { ok: false, why: 'dropped' } : { ok: false, why: 'offline', wait: 0 };
    } finally { clearTimeout(late); }
  }
  function get(params: Record<string, string>, wanted: FoundKind, stop = new AbortController()): Promise<Answer> {
    const url = `${origin}/api/youtube?${new URLSearchParams(params)}`;
    const there = kept.get(url);
    if (there && now() - there.at < KEEP) return Promise.resolve(there.answer);
    kept.delete(url);
    if (now() < closed) return Promise.resolve({ ok: false, why: because, wait: Math.ceil((closed - now()) / 1000) });
    const same = going.get(url);
    if (same) return same;
    const work = send(url, wanted, stop).finally(() => going.delete(url));
    going.set(url, work);
    return work;
  }
  return {
    /** A new search takes the place of the one under way, unless it is the same one. */
    search({ words, kind, language, page }) {
      const params = { mode: 'search', q: words.trim().slice(0, 100), type: kind, ...(language && { language }), ...(page && { pageToken: page }) };
      if (!going.has(`${origin}/api/youtube?${new URLSearchParams(params)}`)) { searching?.abort('new'); searching = new AbortController(); }
      return get(params, kind, searching!);
    },
    look: (kind, id, page) => get({ mode: kind, id, ...(page && { pageToken: page }) }, kind === 'playlist' ? 'video' : kind),
  };
}
