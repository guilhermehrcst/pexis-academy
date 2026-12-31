// Makes the icons of the site from its two symbols, src/assets/brand/paulex-edu.svg and pcode.svg, and records what it made in the
// manifest beside them. Run by hand when a symbol changes: node scripts/brand-icons.mjs
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const root = new URL('../', import.meta.url);
const symbol = 'src/assets/brand/paulex-edu.svg';
const svg = readFileSync(new URL(symbol, root), 'utf8');
const manifestAt = new URL('src/assets/brand/manifest.json', root);
const manifest = JSON.parse(readFileSync(manifestAt, 'utf8'));
const { ink, inkOnDark, ground } = manifest;

// In a tab it follows the browser's own theme: the file cannot know the page's.
const files = { 'public/favicon.svg': svg.replace(/ role="img" aria-label="[^"]*"/, '').replace('>', `>\n  <style>:root { color: ${ink}; } @media (prefers-color-scheme: dark) { :root { color: ${inkOnDark}; } }</style>`) };
const png = async (path, size, share, background, drawn = svg, colour = ink, side = 64) => {
  const inner = Math.round(size * share);
  const drawing = await sharp(Buffer.from(drawn.replaceAll('currentColor', colour)), { density: (72 * inner) / side * 4 }).resize(inner, inner).png().toBuffer();
  files[path] = await sharp({ create: { width: size, height: size, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: drawing, gravity: 'centre' }]).flatten(background ? { background } : false).png({ compressionLevel: 9 }).toBuffer();
};
// Where a picture stands for the application it has a ground and room to be cut in a circle.
await png('public/favicon-32.png', 32, 1);
await png('public/apple-touch-icon.png', 180, 0.7, ground);
await png('public/icon-192.png', 192, 0.66, ground);
await png('public/icon-512.png', 512, 0.66, ground);

// PCode is an application of its own: its symbol is wider than tall, so it stands in a square, and thicker, for a tab is sixteen
// pixels wide. The mark for a circle has more room around it.
const pcode = 'src/assets/brand/pcode.svg';
const own = readFileSync(new URL(pcode, root), 'utf8').replace('viewBox="0 0 80 64"', 'viewBox="0 -8 80 80"').replace(/ role="img" aria-label="[^"]*"/, '');
const bold = own.replace('stroke-width="4.5"', 'stroke-width="7"');
files['public/code/favicon.svg'] = bold.replace('>', `>\n  <style>:root { color: ${manifest.pcode}; } @media (prefers-color-scheme: dark) { :root { color: ${manifest.pcodeOnDark}; } }</style>`);
await png('public/code/favicon-32.png', 32, 1, null, bold, manifest.pcode, 80);
for (const [name, size, share] of [['apple-touch-icon', 180, 0.7], ['icon-192', 192, 0.7], ['icon-512', 512, 0.7], ['icon-maskable-512', 512, 0.54]]) await png(`public/code/${name}.png`, size, share, manifest.ground, own, manifest.pcode, 80);

const hash = (data) => createHash('sha256').update(data).digest('hex');
for (const [path, data] of Object.entries(files)) writeFileSync(new URL(path, root), data);
manifest.sha256 = Object.fromEntries([[symbol, hash(svg)], [pcode, hash(readFileSync(new URL(pcode, root), 'utf8'))], ...Object.entries(files).map(([path, data]) => [path, hash(data)])].sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(manifestAt, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(Object.keys(files).join('\n'));
