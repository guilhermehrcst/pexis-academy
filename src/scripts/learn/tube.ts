// The player of YouTube, by its official API (https://developers.google.com/youtube/iframe_api_reference). Nothing of YouTube is asked
// for until the student presses Assistir. The player is its own: nothing is put over it, taken from it, or played without being seen.
export interface Tube {
  play(): void; pause(): void; seek(seconds: number): void; at(): number; duration(): number; video(): string | null; said(): { title: string; author: string } | null;
  list(): string[]; playAt(index: number): void; speeds(): number[]; speed(): number; setSpeed(rate: number): void; frame(): HTMLIFrameElement; destroy(): void;
}
/** address: what was asked for is not a video. gone: it does not exist or is private. blocked: its author does not let it play here.
 *  late: the player did not come. */
export type Trouble = 'address' | 'html5' | 'gone' | 'blocked' | 'identity' | 'late';
export const troubleOf = (code: number): Trouble => (code === 2 ? 'address' : code === 5 ? 'html5' : code === 100 ? 'gone' : code === 101 || code === 150 ? 'blocked' : code === 153 ? 'identity' : 'html5');
export type State = 'playing' | 'paused' | 'ended' | 'waiting' | 'cued';
export interface Watchers { ready(tube: Tube): void; state(now: State): void; speed(rate: number): void; trouble(what: Trouble): void }

interface Player {
  playVideo(): void; pauseVideo(): void; seekTo(s: number, ahead: boolean): void; getCurrentTime?(): number; getDuration?(): number; getVideoData?(): { video_id?: string; title?: string; author?: string };
  getPlaylist?(): string[] | null; getPlaylistIndex?(): number; playVideoAt(i: number): void; getAvailablePlaybackRates?(): number[]; getPlaybackRate?(): number; setPlaybackRate(r: number): void; getIframe(): HTMLIFrameElement; destroy(): void;
}
interface YT { Player: new (el: HTMLElement, options: object) => Player }
declare global { interface Window { YT?: YT; onYouTubeIframeAPIReady?: () => void } }

const PATIENCE = 15_000;
let coming: Promise<YT> | null = null;
/** The script of the API, once. One that did not come may be asked for again. */
function api(): Promise<YT> {
  coming ??= new Promise<YT>((done, fail) => {
    if (window.YT?.Player) { done(window.YT); return; }
    const script = document.createElement('script');
    const late = setTimeout(() => fail(new Error('late')), PATIENCE);
    window.onYouTubeIframeAPIReady = () => { clearTimeout(late); done(window.YT!); };
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => { clearTimeout(late); script.remove(); fail(new Error('refused')); };
    document.head.append(script);
  });
  coming.catch(() => { coming = null; });
  return coming;
}

export async function openTube(holder: HTMLElement, what: { video: string | null; list: string | null; at: number; index?: number }, language: string, tell: Watchers): Promise<void> {
  let settled = false;
  const late = setTimeout(() => { if (!settled) { settled = true; tell.trouble('late'); } }, PATIENCE);
  let yt: YT;
  try { yt = await api(); } catch { clearTimeout(late); if (!settled) { settled = true; tell.trouble('late'); } return; }
  if (settled) return;
  const place = document.createElement('div');
  holder.replaceChildren(place);
  const player = new yt.Player(place, {
    host: 'https://www.youtube-nocookie.com',
    width: '100%', height: '100%',
    ...(what.video && { videoId: what.video }),
    playerVars: {
      autoplay: 1, playsinline: 1, rel: 0, hl: language, origin: location.origin,
      ...(what.at >= 1 && { start: Math.floor(what.at) }),
      ...(what.list && { list: what.list, listType: 'playlist' }),
    },
    events: {
      onReady: () => { clearTimeout(late); if (settled) return; settled = true; tell.ready(tube); },
      onStateChange: (e: { data: number }) => tell.state(({ 0: 'ended', 1: 'playing', 2: 'paused', 3: 'waiting' } as const)[e.data as 0 | 1 | 2 | 3] ?? 'cued'),
      onPlaybackRateChange: (e: { data: number }) => tell.speed(e.data),
      onError: (e: { data: number }) => { clearTimeout(late); settled = true; tell.trouble(troubleOf(e.data)); },
    },
  });
  const tube: Tube = {
    play: () => player.playVideo(), pause: () => player.pauseVideo(), seek: (s) => player.seekTo(Math.max(0, s), true),
    at: () => player.getCurrentTime?.() ?? 0, duration: () => player.getDuration?.() ?? 0,
    // Turning to another lesson, the player says its place in the list before it says which video it is.
    video: () => player.getVideoData?.().video_id || player.getPlaylist?.()?.[player.getPlaylistIndex?.() ?? -1] || null,
    said: () => { const d = player.getVideoData?.(); return d?.title ? { title: d.title, author: d.author ?? '' } : null; },
    list: () => player.getPlaylist?.() ?? [], playAt: (i) => player.playVideoAt(i),
    speeds: () => player.getAvailablePlaybackRates?.() ?? [1], speed: () => player.getPlaybackRate?.() ?? 1, setSpeed: (r) => player.setPlaybackRate(r),
    frame: () => player.getIframe(), destroy: () => player.destroy(),
  };
}
