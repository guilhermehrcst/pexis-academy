# Courses and videos

`/cursos/` is where a student finds something to learn; `/cursos/assistir/` plays a video of YouTube with the notebook beside it. Nothing is downloaded or copied: the video plays in YouTube's own player, with its controls, its name and its ads if it has them.

## What is real, what is simulated, what waits

| Part | State |
| --- | --- |
| Catalogue of courses, routes, library, history, notes beside the video, time markers | Real, in the browser of the student |
| Playlists chosen by the team (`src/lib/video/team.ts`) | Real: each was opened through YouTube's oEmbed on the day written |
| A pasted address of a video or playlist | Real |
| The player in the automated tests | A double of the IFrame API (`tests/e2e/video.mjs`). It proves how the site uses the API, not that YouTube plays |
| Searching YouTube from the site | **Not in the published site.** The function is in `services/youtube-api`, tested with made answers and a made key; the real key and its quota were never exercised |

## Seen with the real player (2026-12-31, Chromium, Firefox and WebKit on Linux)

The player opened from `youtube-nocookie.com` for a playlist and for single videos; it gave the 32 lessons, the title, the channel and the length; choosing another lesson turned the page and its notes; a marker was written and kept; a video whose owner does not allow it elsewhere (error 150) got its message and the link to YouTube.

Not seen: moving picture and sound. The machine of the tests could not reach `googlevideo.com`, so the video stayed waiting at 0:00. Play, pause, a jump to a marker at another time, speed and the end of a lesson were seen only with the double. Try them once by hand, on a computer and on an iPad.

One thing only the real player showed: after turning to another lesson it tells its place in the list before it tells the video. `tube.ts` asks the list, and the double now does the same.

## To add a playlist

A line in `TEAM` (`src/lib/video/team.ts`), after opening it: the title and the channel as YouTube writes them, the day it was looked at, and a check that its first video may be played outside YouTube (`https://www.youtube.com/oembed?url=…&format=json` answers 200). Do not write a length, a rating, a certificate or a partnership.

## What the browser asks of others

- Pictures of the covers: `i.ytimg.com`, when a card comes near the screen, without the address of the page (`no-referrer`).
- The player: `youtube.com/iframe_api` and `youtube-nocookie.com`, only after the student presses Assistir.
- Nothing else. `scripts/verify-dist.mjs` holds each page to its list, and `/notes/dados/` says it to the student.

Titles of videos opened are kept in the browser for 30 days and asked again after that.

## The search: what has to happen before it is on

```
GET <origin>/api/youtube?mode=search&q=…&type=video|playlist|channel&language=pt
GET <origin>/api/youtube?mode=video|playlist|channel&id=…&pageToken=…
→ { "items": [...], "nextPageToken": null }   or 400, 403, 404, 405, 429, 502, 503
```

`src/lib/video/api.ts` is the client. It is in the pages only when the site is built with `PUBLIC_VIDEO_API=https://<origin>`; without it the pages say the search is not connected. The key lives only in the function's environment (`YOUTUBE_API_KEY`), never in this repository, in the pages or in the browser.

The function stays private until all of this exists, each step with the owner's authorisation:

1. A protected preview, to try the real key and see its quota used.
2. A limit shared by all instances. Today's limits are per instance, and CORS does not stop someone who is not a browser.
3. An answer to what it can cost, with a ceiling.
4. The function accepting Production (it refuses it on purpose), then a build of the site with `PUBLIC_VIDEO_API`, and `/notes/dados/`, which already has the text for that case.

## Checks

- `npm test`: addresses, library, markers, client, and the function held to the client (`tests/video/`).
- `npm run e2e -- courses watching`; `BROWSER=firefox` or `webkit` for the other engines.
- `npm run e2e:search`: a build apart, with an address that is nobody's and made answers.
