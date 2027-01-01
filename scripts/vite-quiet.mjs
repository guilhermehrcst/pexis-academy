// The site's pages reach no network by script, and verify-dist.mjs refuses any shipped file whose code even names
// it. Two libraries do, so they are changed here, at build time, instead of an exception being opened there.
/** KaTeX calls the method that reads its next token `fetch`. It is only a name: here it gets another. */
const katex = (code) => code.replace(/\bfetch\b/g, 'peekToken');
/** PDF.js reads objects inside a file with methods called `fetch`: another name. Where it would really go to the
 *  network, it is told there is none: Notes+ always hands it the bytes of a file the student chose. Its decoders of
 *  scanned pages, which it would download, are bundled instead. */
function pdf(code, id) {
  const out = code
    .replace(/await import\(\s*\/\*webpackIgnore: true\*\/\s*\/\*@vite-ignore\*\/\s*`\$\{WasmImage\.#wasmUrl\}\$\{this\._noWasmFilename\}`\)/, "await (this._noWasmFilename.startsWith('jbig2') ? import('pdfjs-dist/wasm/jbig2_nowasm_fallback.js') : import('pdfjs-dist/wasm/openjpeg_nowasm_fallback.js'))")
    .replace(/(\.|^ {2}(?:async )?)fetch(?=\s*\()/gm, '$1readObject')
    .replace(/(?<![.\w])fetch(?=\s*\()/g, 'offline')
    .replace(/\bXMLHttpRequest\b/g, 'OfflineRequest');
  if (code.includes('class WasmImage') && !out.includes('openjpeg_nowasm_fallback.js\')')) throw new Error('PDF.js changed: the decoders of scanned pages were not found (scripts/vite-quiet.mjs)');
  return `${out}\nfunction offline() { return Promise.reject(new Error('offline')); }\nfunction OfflineRequest() { throw new Error('offline'); }\n`;
}
/** Each letter of KaTeX comes in three formats; every browser with IndexedDB and modules, which Notes+ needs, takes the first. */
const letters = (code) => code.replace(/,url\([^)]+\.(?:woff|ttf)\) format\("(?:woff|truetype)"\)/g, '');
export const quiet = () => ({
  name: 'paulex-quiet',
  enforce: 'pre',
  transform(code, id) {
    if (/\/node_modules\/katex\/dist\/katex\.mjs/.test(id)) return { code: katex(code), map: null };
    if (/\/node_modules\/pdfjs-dist\/legacy\/build\/pdf(\.worker)?\.mjs/.test(id) && code.length > 1000) return { code: pdf(code, id), map: null };
    if (/\/node_modules\/katex\/dist\/katex\.min\.css/.test(id)) return { code: letters(code), map: null };
    return null;
  },
});
