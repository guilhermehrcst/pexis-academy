// Python, by Pyodide (CPython compiled to WebAssembly). It takes seconds to start, so one worker serves the runs of one project; a run
// that is stopped, or a change of project, throws it away.
{
  let py = null;
  let streams = null;
  lab.listen({
    async load({ files }) {
      lab.cap(1024);
      lab.serve(files);
      const text = (name) => new TextDecoder().decode(files[name]);
      const asm = await import(lab.url(text('pyodide.asm.mjs')));
      const { loadPyodide } = await import(lab.url(text('pyodide.mjs')));
      streams = [lab.bytes('out'), lab.bytes('err')];
      py = await loadPyodide({ indexURL: 'https://lab.invalid/', createPyodideModule: asm.default, lockFileContents: text('pyodide-lock.json'), packageBaseUrl: 'https://lab.invalid/', env: { HOME: '/home/estudante', PYTHONDONTWRITEBYTECODE: '1' } });
      const to = (s) => ({ write: (b) => { s.write(b.slice()); return b.length; }, isatty: false });
      py.setStdout(to(streams[0]));
      py.setStderr(to(streams[1]));
      py.setStdin({ stdin: () => { const l = lab.line(); return l === null ? undefined : `${l}\n`; }, isatty: false, autoEOF: true });
      py.registerJsModule('_lab', { chart: (json) => { lab.flush(); lab.send({ is: 'chart', id: now, chart: JSON.parse(json) }); } });
      py.FS.mkdirTree('/lib/paulex');
      py.FS.writeFile('/lib/paulex/grafico.py', text('grafico.py'));
      py.runPython(text('run.py'));
      lab.harden();
      lab.send({ is: 'ready', version: py.runPython('import platform; platform.python_version()') });
    },
    async run(job) {
      lab.start(job);
      now = job.id;
      const run = py.globals.get('_lab_run');
      const files = py.toPy(job.files.map((f) => [f.path, f.text]));
      const said = run(files, job.main);
      files.destroy();
      run.destroy();
      for (const s of streams) s.end();
      const error = said === undefined || said === null ? null : JSON.parse(said);
      lab.end(!error, error);
    },
  });
  let now = 0;
}
