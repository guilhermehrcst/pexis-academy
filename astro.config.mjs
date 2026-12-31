// @ts-check
import { defineConfig } from 'astro/config';
import { quiet } from './scripts/vite-quiet.mjs';
import { LEGACY_REDIRECTS } from './src/lib/routes.ts';
import { videoOrigin } from './src/lib/video/origin.ts';

/** The texts of a language are told apart from the rest by their names: scripts/offline.mjs keeps them only for who reads it.
 *  @type {import('vite').Plugin} */
const named = {
  name: 'paulex-words',
  // The texts of a part in Portuguese are asked for when their file runs, so each stays in one of its own: merged with code that other
  // pages use, they would bring the language of a part those pages do not show.
  outputOptions: (options) => ({ ...options, codeSplitting: { groups: [{ test: /\/src\/i18n\/(?:core|format|languages)\.ts/, name: 'language', priority: 1 }, { test: /\/src\/(?:i18n\/words\/|locales\/pt-BR\/)/, name: (id) => `part-${/([\w-]+)\.(?:ts|json)/.exec(id)?.[1]}` }] }, chunkFileNames: (chunk) => {
    const of = /\/src\/locales\/([^/]+)\/([^/]+)\.json/.exec(chunk.facadeModuleId ?? '');
    if (of) return `_astro/words-${of[1]}-${of[2]}.[hash].js`;
    return typeof options.chunkFileNames === 'function' ? options.chunkFileNames(chunk) : options.chunkFileNames ?? '_astro/[name].[hash].js';
  } }),
};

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
    plugins: [quiet(), named],
    // The search of videos, when there is one: with nothing said here, its client is not in the site (docs/videos.md).
    define: { __VIDEO_API__: JSON.stringify(videoOrigin(process.env.PUBLIC_VIDEO_API)) },
    worker: { format: 'es', plugins: () => [quiet()] },
    // What a script loads later is found from the script itself, so it is right under any base path.
    experimental: { renderBuiltUrl: (_file, { hostType }) => (hostType === 'js' ? { relative: true } : undefined) },
  },
});
