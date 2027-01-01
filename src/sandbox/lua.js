// Lua: the reference implementation of PUC-Rio, compiled to WebAssembly (wasmoon). It starts in milliseconds: each run has its own.
{
  let lua = null;
  let runner = '';
  let flush = null;
  lab.listen({
    async load({ files }) {
      lab.cap(256);
      lab.serve(files);
      importScripts(lab.url(new TextDecoder().decode(files['wasmoon.js'])));
      runner = new TextDecoder().decode(files['run.lua']);
      // Its three streams, a byte at a time: what it reads is what the student typed (scripts/runtimes.mjs lets them in).
      let rest = [];
      const write = (s) => (byte) => { s.push(byte); if (byte === 10 || s.length > 4096) empty(s); };
      const empty = (s) => { if (s.length) s.to.write(Uint8Array.from(s.splice(0))); };
      const streams = ['out', 'err'].map((name) => Object.assign([], { to: lab.bytes(name) }));
      flush = () => { for (const s of streams) { empty(s); s.to.end(); } };
      self.labStreams = {
        stdin: () => { if (!rest.length) { for (const s of streams) empty(s); const l = lab.line(); if (l === null) return null; rest = [...new TextEncoder().encode(`${l}\n`)].reverse(); } return rest.pop(); },
        stdout: write(streams[0]), stderr: write(streams[1]),
      };
      lua = await new self.wasmoon.LuaFactory('https://lab.invalid/glue.wasm').getLuaModule();
      lab.send({ is: 'ready', version: '' });
    },
    run(job) {
      lab.start(job);
      const { FS } = lua.module;
      const made = new Set();
      const folder = (path) => { if (made.has(path)) return; if (path.lastIndexOf('/') > 0) folder(path.slice(0, path.lastIndexOf('/'))); FS.mkdir(path); made.add(path); };
      folder('/projeto');
      for (const f of job.files) { const path = `/projeto/${f.path}`; folder(path.slice(0, path.lastIndexOf('/'))); FS.writeFile(path, f.text); }
      FS.chdir('/projeto');
      const { LuaEngine } = self.wasmoon;
      const state = new LuaEngine(lua, { openStandardLibs: true, injectObjects: false, enableProxy: false, traceAllocations: false });
      let said = null;
      state.global.set('__lab_end', (kind, text) => { said = kind ? { kind: String(kind), text: String(text) } : null; });
      state.global.set('__lab_chart', (json) => { try { lab.draw(JSON.parse(json)); return null; } catch (e) { return e.message; } });
      state.global.set('__lab_main', job.main);
      lab.harden();
      try { state.doStringSync(runner); } catch (e) { said ??= { kind: 'error', text: String(e?.message ?? e) }; }
      flush();
      if (!said) { lab.end(true); return; }
      const [text] = said.text.split('\nstack traceback:');
      const m = /^(?:\.\/)?(.+?):(\d+): ([\s\S]*)$/.exec(text);
      lab.end(false, { name: said.kind === 'syntax' ? 'Syntax' : 'Error', message: (m ? m[3] : text).slice(0, 2000), path: m ? m[1] : null, line: m ? Number(m[2]) : null, column: null });
    },
  });
}
