// The video pinned on the Home, as its own page on YouTube names it (title and channel read there on 2027-01-01). Its picture comes
// from YouTube's server, and the player only when it is asked for (src/scripts/home/video.ts).
export const PINNED = { id: 'ClFyG_x2-9k', title: 'Can You Hear The Music?', by: 'ELINA', channel: 'https://www.youtube.com/@Elina_CSE', language: 'en' } as const;
export const sourceOf = (id: string): string => `https://youtu.be/${id}`;
/** YouTube's own player, without cookies until it plays. It begins because the student pressed play. */
export const playerOf = (id: string): string => `https://www.youtube-nocookie.com/embed/${id}?${new URLSearchParams({ autoplay: '1', playsinline: '1', rel: '0', hl: 'pt-BR' })}`;
