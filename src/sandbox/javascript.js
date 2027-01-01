// JavaScript: each run has a worker of its own, new and thrown away. The files are modules linked here, one address for each.
{
  const names = new Map();
  /** The place of an error in the student's own files. */
  const placeOf = (error) => {
    for (const row of String(error?.stack ?? '').split('\n')) for (const [url, path] of names) {
      const at = row.indexOf(url) >= 0 ? row.indexOf(url) + url.length : row.indexOf(`lab:///${path}`) >= 0 ? row.indexOf(`lab:///${path}`) + path.length + 7 : -1;
      const m = at >= 0 ? /^:(\d+)(?::(\d+))?/.exec(row.slice(at)) : null;
      if (m) return { path, line: Number(m[1]), column: Number(m[2] ?? 1) };
    }
    return null;
  };
  errorText = (e) => { const at = placeOf(e); return `${e.name}: ${e.message}${at ? `\n    ${at.path}:${at.line}:${at.column}` : ''}`; };
  const report = (e) => { const at = placeOf(e); return { name: String(e?.name ?? 'Error').slice(0, 80), message: (e instanceof Error ? e.message : showValue(e)).slice(0, 2000), path: at?.path ?? null, line: at?.line ?? null, column: at?.column ?? null }; };

  /* Timers: the program ends when its files have run and nothing is waiting any more. */
  const waiting = new Map();
  let idle = null;
  let failed = null;
  const check = () => { if ((!waiting.size || failed) && idle) { const f = idle; idle = null; f(); } };
  const fail = (e) => { failed ??= { error: e }; check(); };
  const { setTimeout: later, clearTimeout: never, setInterval: again, clearInterval: noMore } = self;
  let count = 0;
  const timer = (repeat) => (run, ms, ...args) => {
    const key = ++count;
    const go = () => { if (!repeat) waiting.delete(key); try { if (typeof run === 'function') run(...args); } catch (e) { fail(e); } check(); };
    waiting.set(key, repeat ? again(go, ms) : later(go, ms));
    return key;
  };
  const clear = (key) => { if (waiting.has(key)) { never(waiting.get(key)); noMore(waiting.get(key)); waiting.delete(key); later(check, 0); } };

  let indent = '';
  const print = (stream) => (...args) => lab.out(stream, `${indent}${formatLine(args).replaceAll('\n', `\n${indent}`)}\n`);
  const counts = new Map();
  const times = new Map();
  const own = {
    log: print('out'), info: print('out'), debug: print('out'), warn: print('err'), error: print('err'), dir: (v) => own.log(v),
    trace: (...args) => own.error('Trace:', ...args),
    assert: (ok, ...args) => { if (!ok) own.error('Assertion failed:', ...args); },
    group: (...args) => { if (args.length) own.log(...args); indent += '  '; }, groupEnd: () => { indent = indent.slice(2); },
    count: (k = 'default') => { counts.set(k, (counts.get(k) ?? 0) + 1); own.log(`${k}: ${counts.get(k)}`); }, countReset: (k = 'default') => { counts.delete(k); },
    time: (k = 'default') => { times.set(k, lab.clock()); }, timeEnd: (k = 'default') => { if (times.has(k)) own.log(`${k}: ${(lab.clock() - times.get(k)).toFixed(1)} ms`); times.delete(k); },
    clear: () => {},
    table: (data) => {
      if (typeof data !== 'object' || data === null) { own.log(data); return; }
      const rows = Object.entries(data).slice(0, 200);
      const columns = [...new Set(rows.flatMap(([, r]) => (typeof r === 'object' && r !== null ? Object.keys(r) : [])))].slice(0, 30);
      lab.table(['#', ...(columns.length ? columns : ['='])], rows.map(([k, r]) => [k, ...(columns.length ? columns.map((c) => (r?.[c] === undefined ? '' : showValue(r[c], 1))) : [showValue(r, 1)])]));
    },
  };
  own.groupCollapsed = own.group;

  lab.listen({
    load() { lab.send({ is: 'ready', version: '' }); },
    async run(job) {
      lab.start(job);
      const chart = (kind) => (x, y, title = '', across = '', up = '') => {
        // Several lines in one chart are an object: the name of each, and its values.
        const series = typeof y?.[Symbol.iterator] === 'function' ? [['', y]] : Object.entries(y);
        lab.draw({ kind, x: Array.from(x), series: series.map(([name, v]) => ({ name, y: Array.from(v, Number) })), title, axes: [across, up] });
      };
      const load = (0, eval)('(a) => import(a)');
      const urls = new Map();
      const hear = addEventListener.bind(self);
      lab.harden();
      Object.assign(self, { console: own, setTimeout: timer(false), setInterval: timer(true), clearTimeout: clear, clearInterval: clear });
      const put = (name, value) => Object.defineProperty(self, name, { value, configurable: true, writable: true });
      put('prompt', (question = '') => { if (question) lab.out('out', String(question)); return lab.line(); });
      put('alert', (text = '') => lab.out('out', `${String(text)}\n`));
      put('grafico', Object.freeze({ linha: chart('line'), barras: chart('bars'), pontos: chart('points') }));
      hear('unhandledrejection', (e) => { e.preventDefault(); fail(e.reason); });
      hear('error', (e) => { e.preventDefault(); fail(e.error ?? new Error(e.message)); });
      try {
        // In order: each file comes after the ones it asks for.
        for (const file of job.files) {
          let text = file.text;
          for (const i of [...file.imports].sort((a, b) => b.from - a.from)) text = text.slice(0, i.from) + JSON.stringify(urls.get(i.path)) + text.slice(i.to);
          const url = lab.url(`${text}\n//# sourceURL=lab:///${file.path}`);
          urls.set(file.path, url);
          names.set(url, file.path);
        }
        await load(urls.get(job.main));
        await new Promise((done) => { idle = done; later(check, 0); });
        if (failed) throw failed.error;
        lab.end(true);
      } catch (e) { const r = report(e); lab.out('err', `${e instanceof Error ? errorText(e) : `Uncaught ${r.message}`}\n`); lab.end(false, r); }
    },
  });
}
