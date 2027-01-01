// The first lines of every worker that runs a student's code. The worker lives in a frame of an opaque origin whose policy lets it
// open no connection (src/lib/code/frame.ts); what is here is a second barrier, not the first: nothing of the browser is left within
// reach but the names below. Whatever comes out of here is data the page checks field by field (src/lib/code/protocol.ts).
'use strict';
const lab = (() => {
  const KEEP = new Set(['Infinity', 'NaN', 'undefined', 'globalThis', 'self', 'eval', 'isFinite', 'isNaN', 'parseFloat', 'parseInt', 'decodeURI', 'decodeURIComponent', 'encodeURI', 'encodeURIComponent', 'escape', 'unescape',
    'Object', 'Function', 'Boolean', 'Symbol', 'Error', 'AggregateError', 'EvalError', 'RangeError', 'ReferenceError', 'SyntaxError', 'TypeError', 'URIError', 'SuppressedError', 'InternalError', 'Number', 'BigInt', 'Math', 'Date', 'Temporal', 'String', 'RegExp',
    'Array', 'Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'BigInt64Array', 'BigUint64Array', 'Float16Array', 'Float32Array', 'Float64Array', 'Map', 'Set', 'WeakMap', 'WeakSet', 'WeakRef', 'FinalizationRegistry',
    'ArrayBuffer', 'SharedArrayBuffer', 'DataView', 'Atomics', 'JSON', 'Promise', 'Reflect', 'Proxy', 'Intl', 'Iterator', 'AsyncIterator', 'WebAssembly', 'DisposableStack', 'AsyncDisposableStack',
    'console', 'performance', 'crypto', 'structuredClone', 'queueMicrotask', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'atob', 'btoa', 'TextEncoder', 'TextDecoder', 'URL', 'URLSearchParams', 'Blob', 'Event', 'EventTarget', 'AbortController', 'AbortSignal', 'DOMException', 'MessageChannel', 'MessagePort', 'MessageEvent',
    // Of EventTarget, which a program may make its own of.
    'addEventListener', 'removeEventListener', 'dispatchEvent']);
  const post = MessagePort.prototype.postMessage;
  const clock = performance.now.bind(performance);
  const blobUrl = URL.createObjectURL.bind(URL);
  const ABlob = Blob;
  let port = null;
  let id = 0;
  let left = 0;
  let held = [];
  let size = 0;
  let last = 0;
  const send = (m, move) => { if (port) post.call(port, m, move ?? []); };
  const flush = () => { if (held.length) { send({ is: 'out', id, parts: held }); held = []; size = 0; } last = clock(); };
  /** Text of the program. Gathered, so that a loop that prints does not send a message a line; over the limit, nothing more leaves. */
  const out = (stream, text) => {
    if (left <= 0 || !text) return;
    if (text.length > left) text = text.slice(0, left);
    left -= text.length;
    const end = held[held.length - 1];
    if (end && end[0] === stream) end[1] += text; else held.push([stream, text]);
    size += text.length;
    if (left <= 0) { flush(); send({ is: 'limit', id }); return; }
    if (size > 8192 || clock() - last > 50) flush();
  };
  /** Text from a program that writes bytes: letters cut in two wait for the rest. */
  const bytes = (stream) => { const d = new TextDecoder(); return { write: (b) => out(stream, d.decode(b, { stream: true })), end: () => out(stream, d.decode()) }; };
  let lines = [];
  /** What the page would not take is said to the program, where it can be mended, and not left out in silence. */
  const draw = (chart) => {
    const { kind, x, series, title, axes } = chart;
    if (!series.length || series.length > 6) throw new RangeError(`o gráfico tem ${series.length} séries; pode ter de 1 a 6`);
    for (const { y } of series) if (x.length !== y.length) throw new RangeError(`x tem ${x.length} valores e y tem ${y.length}: precisam ter a mesma quantidade`);
    const count = x.length * series.length;
    if (count > 5000) throw new RangeError(`o gráfico tem ${count} pontos; o máximo é 5000`);
    for (const { y } of series) for (const v of y) if (!(Math.abs(v) <= 1e300)) throw new RangeError('os valores de y precisam ser números finitos');
    flush();
    const short = (v, most) => String(v ?? '').slice(0, most);
    send({ is: 'chart', id, chart: { kind, x: x.map((v) => (typeof v === 'number' && Math.abs(v) <= 1e300 ? v : short(v, 200))), series: series.map(({ name, y }) => ({ name: short(name, 80), y })), title: short(title, 300), axes: [short(axes[0], 80), short(axes[1], 80)] } });
  };
  /** A cell that is too long is cut where one sees that it was. */
  const fit = (v, most = 2000) => (typeof v === 'string' && v.length > most ? `${v.slice(0, most)}…` : v);
  const table = (columns, rows, more = 0) => { flush(); send({ is: 'table', id, columns: columns.map((c) => fit(String(c), 900)), rows: rows.map((r) => r.map((c) => fit(c))), more }); };
  return {
    draw, table,
    send, out, flush, bytes, clock,
    url: (text) => blobUrl(new ABlob([text], { type: 'text/javascript' })),
    /** What the student typed as input, a line at a time; null when it is over. */
    line: () => { const l = lines.shift(); if (l === undefined) return null; flush(); send({ is: 'echo', id, text: l }); return l; },
    start: (job) => { id = job.id; left = job.limit; lines = job.input === '' ? [] : job.input.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n'); held = []; size = 0; last = clock(); },
    end: (ok, error) => { flush(); send({ is: 'end', id, ok, error: error ?? null }); },
    /** Takes away all that is not in KEEP, from here up the chain of prototypes. */
    harden: () => {
      for (let o = globalThis; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) for (const name of Object.getOwnPropertyNames(o)) {
        if (KEEP.has(name) || name === 'constructor') continue;
        try { delete o[name]; } catch { /* below */ }
        if (name in globalThis) try { Object.defineProperty(globalThis, name, { value: undefined, configurable: false, writable: false }); } catch { /* the policy of the frame still holds */ }
      }
    },
    /** The memory a program in WebAssembly may take. Over it, its own language says that memory is over. */
    cap: (megabytes) => {
      const grow = WebAssembly.Memory.prototype.grow;
      WebAssembly.Memory.prototype.grow = function (pages) { if (this.buffer.byteLength + pages * 65536 > megabytes * 1048576) throw new RangeError('memory limit'); return grow.call(this, pages); };
    },
    /** Runtimes ask for their files by address: they get the bytes the page handed over, and nothing else exists. */
    serve: (files) => {
      const types = { wasm: 'application/wasm', json: 'application/json', zip: 'application/zip' };
      self.fetch = async (asked) => {
        const name = String(asked && asked.url ? asked.url : asked).split('/').pop();
        if (!(name in files)) throw new TypeError(`no ${name}`);
        return new Response(files[name], { status: 200, headers: { 'content-type': types[name.split('.').pop()] ?? 'application/octet-stream' } });
      };
    },
    listen: (handlers) => {
      self.onmessage = (e) => {
        port = e.data.port;
        self.onmessage = null;
        port.onmessage = async ({ data }) => {
          if (data.do === 'here') { send({ is: 'here', id: data.id }); return; }
          try { await handlers[data.do](data); } catch (error) { flush(); send({ is: 'broken', text: String(error && error.message || error).slice(0, 500) }); }
        };
      };
    },
  };
})();
