// Makes the icons of the site from the symbol, src/assets/brand/paulex-edu.svg, and records what it made in the manifest beside
// it. Run by hand when the symbol changes: node scripts/brand-icons.mjs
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
const png = async (path, size, share, background) => {
  const inner = Math.round(size * share);
  const drawing = await sharp(Buffer.from(svg.replaceAll('currentColor', ink)), { density: (72 * inner) / 64 * 4 }).resize(inner, inner).png().toBuffer();
  files[path] = await sharp({ create: { width: size, height: size, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: drawing, gravity: 'centre' }]).flatten(background ? { background } : false).png({ compressionLevel: 9 }).toBuffer();
};
// Where a picture stands for the application it has a ground and room to be cut in a circle.
await png('public/favicon-32.png', 32, 1);
await png('public/apple-touch-icon.png', 180, 0.7, ground);
await png('public/icon-192.png', 192, 0.66, ground);
await png('public/icon-512.png', 512, 0.66, ground);

const hash = (data) => createHash('sha256').update(data).digest('hex');
for (const [path, data] of Object.entries(files)) writeFileSync(new URL(path, root), data);
manifest.sha256 = Object.fromEntries([[symbol, hash(svg)], ...Object.entries(files).map(([path, data]) => [path, hash(data)])].sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(manifestAt, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(Object.keys(files).join('\n'));
