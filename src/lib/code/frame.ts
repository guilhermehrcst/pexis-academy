// The frames in which a student's code runs. Nothing here is trusted to the code inside: the frame has an origin of its own (sandbox
// without allow-same-origin), so the page, its storage and Notes+ are out of reach; and a policy that lets it open no connection.
// What each line stops was tried in Chromium, Firefox and WebKit: docs/code-lab.md, tests/e2e/code.mjs.

/** Never allow-same-origin, allow-top-navigation*, allow-popups*, allow-downloads or allow-modals. */
export const SANDBOX = 'allow-scripts';
/** A page may have a form: without this the browser does not even tell its script that it was sent. Where it would go, form-action
 *  and the policy of the page around it forbid. */
export const PAGE_SANDBOX = 'allow-scripts allow-forms';

const CLOSED = "default-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'";
/** Where a worker is made. `eval`: Python, SQLite and our own loader of modules are not possible without it. */
export const WORKER_POLICY = `${CLOSED}; script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:; worker-src blob:`;
/** It makes one worker of the text it is given, and hands it the only channel there is. */
const HOST = "addEventListener('message',function f(e){if(e.source!==parent||!e.data||typeof e.data.code!=='string')return;removeEventListener('message',f);var w=new Worker(URL.createObjectURL(new Blob([e.data.code],{type:'text/javascript'})));w.onerror=function(x){x.preventDefault();e.data.alarm.postMessage({is:'broken',text:String(x.message||'worker').slice(0,300)})};w.postMessage({port:e.data.port},[e.data.port])})";
export const workerPage = (): string => `<!doctype html><meta http-equiv="Content-Security-Policy" content="${WORKER_POLICY}"><script>${HOST}</script>`;

/** Web pages of a project run on a document, where a policy does not reach WebRTC (tried: Chromium and WebKit send the packets).
 *  So no script runs there that does not begin by taking it away: the policy knows each by its hash, and what a script makes
 *  later can only be a module of this same page. */
export const LOCK = "for(const k of Object.getOwnPropertyNames(self))if(/RTC|WebTransport|WebSocketStream|^Notification$|^SharedWorker$|^Worker$/i.test(k))delete self[k];";
export const pagePolicy = (hashes: readonly string[]): string => `${CLOSED}; script-src blob: ${hashes.map((h) => `'sha256-${h}'`).join(' ')}; worker-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:`;
