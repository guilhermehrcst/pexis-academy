// What a page of this site may load, run and talk to, as its Content-Security-Policy. Nothing is allowed until it is named: a page that
// does not say what it is gets the shortest list. GitHub Pages sends no headers of ours, so it goes in a <meta>, and there a browser
// ignores frame-ancestors, sandbox and report-uri; nor is there a nosniff. What that leaves open is written in docs/security.md.
export type PageKind = 'plain' | 'home' | 'courses' | 'player' | 'library' | 'code';
const COVERS = 'https://i.ytimg.com';
const QUIET_PLAYER = 'https://www.youtube-nocookie.com';
const YOUTUBE = 'https://www.youtube.com';

export function policyOf(kind: PageKind, api = ''): string {
  const code = kind === 'code';
  const covers = kind === 'home' || kind === 'courses' || kind === 'player';
  const rules: [string, ...string[]][] = [
    ['default-src', "'none'"],
    // No script written in a page runs, and none of an address but ours; the player's own comes from YouTube, on its page alone. The
    // programs of PCode run in frames written in place (srcdoc), which are held by this policy and by a stricter one of their own
    // (src/lib/code/frame.ts): what they need has to be allowed here too, and no other address is.
    ['script-src', "'self'", ...(code ? ["'unsafe-inline'", "'unsafe-eval'", "'wasm-unsafe-eval'", 'blob:'] : kind === 'player' ? [YOUTUBE] : [])],
    // Drawings and measures are written in style attributes.
    ['style-src', "'self'", "'unsafe-inline'"],
    ['img-src', "'self'", 'data:', 'blob:', ...(covers ? [COVERS] : [])],
    ['font-src', "'self'", 'data:'],
    ...(code ? [['media-src', 'data:', 'blob:'] as [string, ...string[]]] : []),
    ['connect-src', api || (code || kind === 'library' ? "'self'" : "'none'")],
    ['worker-src', "'self'", ...(code ? ['blob:'] : [])],
    ['manifest-src', "'self'"],
    ['frame-src', ...(kind === 'player' ? [QUIET_PLAYER, YOUTUBE] : kind === 'home' ? [QUIET_PLAYER] : ["'none'"])],
    ['object-src', "'none'"],
    ['base-uri', "'self'"],
    ['form-action', "'self'"],
  ];
  return rules.map((r) => r.join(' ')).join('; ');
}
