// The picture its author gave a video, on YouTube's own server, which is asked for it only when the card comes near the screen: never
// kept here. Behind it there is always the drawn cover, so nothing is missing where the picture does not come. Apart from the list of
// the team, which scripts do not need.
// `low` and `middle` are 4:3, with a black band over and under the picture: a 16:9 box cuts exactly the bands.
export const COVER = { small: 'mqdefault', low: 'hqdefault', middle: 'sddefault', large: 'hq720' } as const;
const WIDTH = { small: 320, low: 480, middle: 640, large: 1280 } as const;
export const coverUrl = (video: string, size: keyof typeof COVER = 'small'): string => `https://i.ytimg.com/vi/${video}/${COVER[size]}.jpg`;
/** The sizes a browser chooses from. YouTube keeps the two small ones of every video; the others only of those that have the great one
 *  (`wide`). Without the two in the middle, a card of 350 pixels asked for the picture of 1280: three to seven times what it shows. */
export const coverSet = (video: string, wide = false): string =>
  (wide ? ['small', 'low', 'middle', 'large'] as const : ['small', 'low'] as const).map((size) => `${coverUrl(video, size)} ${WIDTH[size]}w`).join(', ');
