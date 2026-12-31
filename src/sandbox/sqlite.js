// SQL: SQLite compiled to WebAssembly (sql.js). Each run opens the project's database, or an empty one, and hands it back.
{
  const ROWS = 500;
  let SQL = null;
  let cells = 0;
  lab.listen({
    async load({ files }) {
      lab.cap(256);
      importScripts(lab.url(new TextDecoder().decode(files['sql-wasm.js'])));
      SQL = await self.initSqlJs({ wasmBinary: files['sql-wasm.wasm'] });
      lab.harden();
      const db = new SQL.Database();
      const [{ values: [[version]] }] = db.exec('select sqlite_version()');
      db.close();
      lab.send({ is: 'ready', version });
    },
    run(job) {
      lab.start(job);
      const texts = new Map(job.files.map((f) => [f.path, f.text]));
      const db = new SQL.Database(job.db ?? undefined);
      const cell = (v) => (v === null ? null : v instanceof Uint8Array ? `x'${Array.from(v.subarray(0, 32), (b) => b.toString(16).padStart(2, '0')).join('')}'` : typeof v === 'string' ? v.slice(0, 2000) : v);
      let at = { path: job.main, line: 1 };
      const run = (path, deep) => {
        const text = texts.get(path);
        if (text === undefined) throw new Error(`cannot open ${path}`);
        // .read brings another file of the project, as in the shell of SQLite. It is the only command with a dot.
        const pieces = text.split(/^(\.read[ \t]+\S.*)$/m);
        let line = 1;
        for (const piece of pieces) {
          const read = /^\.read[ \t]+(['"]?)(.+?)\1[ \t]*$/.exec(piece);
          if (read) { at = { path, line }; if (deep > 8) throw new Error('.read: too deep'); run(read[2], deep + 1); continue; }
          const all = db.iterateStatements(piece);
          let used = 0;
          for (;;) {
            const skipped = /^(?:\s+|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*/.exec(piece.slice(used))[0].length;
            at = { path, line: line + piece.slice(0, used + skipped).split('\n').length - 1 };
            const next = all.next();
            if (next.done) break;
            const statement = next.value;
            const columns = statement.getColumnNames();
            const rows = [];
            let more = 0;
            while (statement.step()) { if (rows.length < ROWS) rows.push(statement.get().map(cell)); else more++; }
            used = piece.length - all.getRemainingSQL().length;
            if (columns.length) { lab.flush(); lab.send({ is: 'table', id: job.id, columns, rows, more }); cells += rows.length * columns.length; if (cells > 60000) { lab.send({ is: 'limit', id: job.id }); return; } }
            else if (/^\s*(insert|update|delete|replace)\b/i.test(piece.slice(0, used).split(';').at(-2) ?? '')) lab.send({ is: 'changed', id: job.id, rows: db.getRowsModified() });
          }
          line += piece.split('\n').length - 1;
        }
      };
      let error = null;
      try { run(job.main, 0); } catch (e) { error = { name: 'SQL', message: String(e.message ?? e).slice(0, 2000), path: at.path, line: at.line, column: null }; lab.out('err', `${at.path}:${at.line}: ${error.message}\n`); }
      lab.flush();
      const bytes = db.export();
      if (bytes.length <= 16 * 1048576) lab.send({ is: 'db', id: job.id, bytes: bytes.buffer }, [bytes.buffer]);
      lab.end(!error, error);
    },
  });
}
