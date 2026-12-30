// PDF.js, loaded only when a page has a PDF. It gets the bytes of the stored file and no address: scripts/vite-quiet.mjs
// takes out of it, at build time, everything that would open a connection.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import Worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs?worker';

export { TextLayer } from 'pdfjs-dist/legacy/build/pdf.mjs';
export type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';

/** `ask` gives the password of a protected file; it is used here and kept nowhere. */
export function openPdf(data: ArrayBuffer, ask: (again: boolean) => Promise<string>) {
  const port = new Worker();
  const worker = pdfjs.PDFWorker.create({ port, verbosity: 0 });
  // Its forms, scripts and outside links are not run: a PDF is read, never obeyed.
  const task = pdfjs.getDocument({ data: new Uint8Array(data.slice(0)), worker, useWasm: false, enableXfa: false, stopAtErrors: false, verbosity: 0, maxImageSize: 40_000_000 });
  task.onPassword = (give: (p: string) => void, reason: number) => { void ask(reason === pdfjs.PasswordResponses.INCORRECT_PASSWORD).then(give); };
  return { ready: task.promise, async close() { try { await task.destroy(); } finally { worker.destroy(); port.terminate(); } } };
}
