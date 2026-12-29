// @ts-check
import { defineConfig } from 'astro/config';
import { quiet } from './scripts/vite-quiet.mjs';
import { LEGACY_REDIRECTS } from './src/lib/routes.ts';

// Author/root-relative paths are intentional: the independent historical verifier checks them
// BEFORE scripts/rebase-dist.mjs prefixes the generated output for the GitHub Pages project
// URL /pexis-academy/. A second independent verifier tests the prefixed artifact.
// Do not set Astro `base` here without migrating those contracts and both build verifiers.
// Legacy routes redirect via static refresh pages because Pages cannot issue HTTP redirects.
export default defineConfig({
  site: 'https://guilhermehrcst.github.io',
  trailingSlash: 'always',
  // Stylesheets stay files, whatever their size: the verifiers read them, and the browser caches them once.
  build: { format: 'directory', inlineStylesheets: 'never' },
  output: 'static',
  redirects: { ...LEGACY_REDIRECTS },
  vite: {
    plugins: [quiet()],
    worker: { format: 'es', plugins: () => [quiet()] },
    // What a script loads later is found from the script itself, so it is right under any base path.
    experimental: { renderBuiltUrl: (_file, { hostType }) => (hostType === 'js' ? { relative: true } : undefined) },
  },
});
