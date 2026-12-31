// The first script of a page of a web project, before anything of the student. The page is in a frame of an opaque origin; its policy
// runs only what the site prepared (by hash) and modules made here, and opens no connection (src/lib/code/frame.ts). What a policy
// cannot forbid is taken away here: WebRTC, and the elements that open a connection or a page of their own.
const __paulex = (() => {
  /*LOCK*/
  /*FORMAT*/
  const APART = /^(iframe|frame|frameset|object|embed|portal|fencedframe|link|base|meta)$/i;
  const tame = (html) => String(html).replace(/<(\/?)(iframe|frame|frameset|object|embed|portal|fencedframe|link|base|meta)(?=[\s/>])/gi, '<$1x-$2');
  const wrapMethod = (o, name, at) => { const real = o?.[name]; if (typeof real === 'function') Object.defineProperty(o, name, { configurable: true, writable: true, value: function (...args) { args[at] = tame(args[at]); return real.apply(this, args); } }); };
  const wrapSetter = (o, name) => { const d = o && Object.getOwnPropertyDescriptor(o, name); if (d?.set) Object.defineProperty(o, name, { ...d, set(v) { d.set.call(this, v === null ? '' : tame(v)); } }); };
  for (const p of [Element.prototype, self.ShadowRoot?.prototype]) { wrapSetter(p, 'innerHTML'); wrapSetter(p, 'outerHTML'); wrapMethod(p, 'setHTMLUnsafe', 0); wrapMethod(p, 'setHTML', 0); }
  wrapMethod(Element.prototype, 'insertAdjacentHTML', 1);
  wrapMethod(Range.prototype, 'createContextualFragment', 0);
  wrapMethod(DOMParser.prototype, 'parseFromString', 0);
  wrapMethod(Document, 'parseHTMLUnsafe', 0);
  wrapMethod(Document, 'parseHTML', 0);
  for (const name of ['write', 'writeln']) wrapMethod(Document.prototype, name, 0);
  for (const [name, at] of [['createElement', 0], ['createElementNS', 1]]) {
    const real = Document.prototype[name];
    Object.defineProperty(Document.prototype, name, { configurable: true, writable: true, value: function (...args) { const tag = String(args[at]); args[at] = APART.test(tag.split(':').pop()) ? `x-${tag.split(':').pop()}` : tag; return real.apply(this, args); } });
  }
  delete self.XSLTProcessor;

  const up = parent;
  const say = up.postMessage.bind(up);
  const post = (m) => say(m, '*');
  let left = 200000;
  const out = (stream, text) => { if (left <= 0) return; if (text.length > left) text = text.slice(0, left); left -= text.length; post({ is: 'out', id: 0, parts: [[stream, text]] }); if (left <= 0) post({ is: 'limit', id: 0 }); };
  const place = (file, line, column) => { const m = /lab:\/\/\/([^:?#]+)/.exec(file || ''); return m ? { path: decodeURIComponent(m[1]), line: line || null, column: column || null } : { path: null, line: null, column: null }; };
  const fromStack = (e) => { const m = /lab:\/\/\/([^:?#\s)]+):(\d+)(?::(\d+))?/.exec(e?.stack ?? ''); return m ? { path: decodeURIComponent(m[1]), line: Number(m[2]), column: Number(m[3] ?? 1) } : null; };
  const fail = (e, at) => { const spot = fromStack(e) ?? at; const name = e instanceof Error ? e.name : 'Error'; const message = e instanceof Error ? e.message : showValue(e); out('err', `${name}: ${message}${spot?.path ? `\n    ${spot.path}:${spot.line}` : ''}\n`); post({ is: 'fault', error: { name, message: message.slice(0, 2000), path: spot?.path ?? null, line: spot?.line ?? null, column: spot?.column ?? null } }); };
  errorText = (e) => { const s = fromStack(e); return `${e.name}: ${e.message}${s ? `\n    ${s.path}:${s.line}` : ''}`; };
  addEventListener('error', (e) => { if (e.target !== self && e.target) return; e.preventDefault(); fail(e.error ?? new Error(e.message), place(e.filename, e.lineno, e.colno)); });
  addEventListener('unhandledrejection', (e) => { e.preventDefault(); fail(e.reason, null); });
  for (const [name, stream] of [['log', 'out'], ['info', 'out'], ['debug', 'out'], ['warn', 'err'], ['error', 'err']]) console[name] = (...args) => out(stream, `${formatLine(args)}\n`);
  console.table = (data) => out('out', `${formatLine([data])}\n`);

  // Kept while the page is open, and only then: a page of an opaque origin has no storage of its own.
  const memory = () => { const m = new Map(); return Object.freeze({ get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(String(k)) ?? null, setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: (k) => { m.delete(String(k)); }, clear: () => m.clear() }); };
  for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(self, name, { value: memory() });
  for (const name of ['alert', 'confirm', 'prompt']) self[name] = (text = '') => { out('out', `${name}: ${text}\n`); return name === 'alert' ? undefined : name === 'confirm' ? true : ''; };

  // Files of the project, and nothing else.
  const files = /*FILES*/{};
  const modules = /*MODULES*/[];
  const near = (from, to) => { const parts = from.split('/').slice(0, -1); for (const p of String(to).split(/[?#]/)[0].split('/')) if (p === '..') parts.pop(); else if (p && p !== '.') parts.push(p); return parts.join('/'); };
  const types = { json: 'application/json', csv: 'text/csv', txt: 'text/plain', html: 'text/html', svg: 'image/svg+xml' };
  self.fetch = async (asked) => { const path = near('/*PAGE*/', typeof asked === 'string' ? asked : asked?.url ?? asked); if (!Object.hasOwn(files, path)) throw new TypeError(`fetch: ${path}`); return new Response(files[path], { headers: { 'content-type': types[path.split('.').pop()] ?? 'text/plain' } }); };
  const urls = new Map();
  const { createObjectURL } = URL;
  const ABlob = Blob;
  /** Each module comes after those it asks for, as the page put them in order. */
  const ready = (path) => {
    for (const m of modules) {
      if (urls.has(m.path)) continue;
      let { text } = m;
      for (const i of [...m.imports].sort((a, b) => b.from - a.from)) text = text.slice(0, i.from) + JSON.stringify(urls.get(i.path)) + text.slice(i.to);
      urls.set(m.path, createObjectURL(new ABlob([`${text}\n//# sourceURL=lab:///${encodeURI(m.path)}`], { type: 'text/javascript' })));
    }
    return urls.get(path);
  };
  // A loop that does not end would hold the whole browser tab: each loop of the project asks here if it may go on.
  const now = performance.now.bind(performance);
  const turn = () => { let n = 0; let since = 0; return () => { if ((++n & 511) === 0) { const t = now(); if (!since) since = t; else if (t - since > 2000) throw new Error('/*LOOP*/'); } return true; }; };
  addEventListener('load', () => post({ is: 'shown' }));
  // Links and forms: another page of the project opens in its place, a part of this one is scrolled to, and nothing else leaves.
  addEventListener('click', (e) => {
    const a = e.target instanceof Element ? e.target.closest('a[href], area[href]') : null;
    if (!a || e.defaultPrevented) return;
    const href = a.getAttribute('href');
    if (href.startsWith('#')) { e.preventDefault(); (href === '#' ? document.documentElement : document.getElementById(decodeURIComponent(href.slice(1))))?.scrollIntoView(); return; }
    e.preventDefault();
    if (/^[a-z][a-z+.-]*:|^\/\//i.test(href)) out('err', `${href}: /*OUTSIDE*/\n`); else post({ is: 'go', path: near('/*PAGE*/', href).slice(0, 240) });
  });
  addEventListener('submit', (e) => { e.preventDefault(); });
  return Object.freeze({
    load: (path) => { import(ready(path)).catch((e) => fail(e, null)); },
    turn,
    on: (key, type, run) => { const el = document.querySelector(`[data-lab-on~="${key}"]`); if (el) el.addEventListener(type, function (event) { if (run.call(this, event) === false) event.preventDefault(); }); },
    test: async (list) => {
      if (document.readyState !== 'complete') await new Promise((done) => addEventListener('load', done, { once: true }));
      await new Promise((done) => setTimeout(done, 60));
      for (const [i, run] of list.entries()) {
        try { post({ is: 'tested', at: i, got: String(await run()).slice(0, 2000), failed: false }); } catch (e) { post({ is: 'tested', at: i, got: `${e.name}: ${e.message}`.slice(0, 2000), failed: true }); }
      }
      post({ is: 'end', id: 0, ok: true, error: null });
    },
  });
})();
