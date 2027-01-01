// The picture its author gave a video, on YouTube's own server, which is asked for it only when the card comes near the screen: never
// kept here. Behind it there is always the drawn cover, so nothing is missing where the picture does not come. Apart from the list of
// the team, which scripts do not need.
// `middle` is 4:3, with a black band over and under the picture: a 16:9 box cuts exactly the bands.
export const COVER = { small: 'mqdefault', middle: 'sddefault', large: 'hq720' } as const;
export const coverUrl = (video: string, size: keyof typeof COVER = 'small'): string => `https://i.ytimg.com/vi/${video}/${COVER[size]}.jpg`;
