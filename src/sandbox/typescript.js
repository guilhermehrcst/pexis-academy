// The TypeScript compiler, which never runs what it reads: it says what is wrong and gives the JavaScript.
{
  let ts = null;
  let libs = null;
  const parsed = new Map();
  lab.listen({
    async load({ files }) {
      const text = (name) => new TextDecoder().decode(files[name]);
      importScripts(lab.url(text('typescript.js')));
      ts = self.ts;
      libs = JSON.parse(text('typescript-lib.json'));
      lab.send({ is: 'ready', version: ts.version });
    },
    async compile({ id, files, dom, more }) {
      for (const bytes of Object.values(more ?? {})) Object.assign(libs, JSON.parse(new TextDecoder().decode(bytes)));
      const sources = new Map(files.map((f) => [`/${f.path}`, f.text]));
      const options = {
        target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, moduleDetection: ts.ModuleDetectionKind.Force, strict: true, skipLibCheck: true, types: [], allowJs: true,
        rewriteRelativeImportExtensions: true, noEmitOnError: false, sourceMap: true, removeComments: false, outDir: '/out', rootDir: '/', noLib: false, lib: dom ? ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'] : ['lib.es2023.d.ts', 'lib.lab.d.ts'],
      };
      const out = new Map();
      const read = (name) => sources.get(name) ?? libs[name.split('/').pop()];
      const host = {
        fileExists: (n) => sources.has(n) || (n.startsWith('/lib/') && n.slice(5) in libs), readFile: read, directoryExists: () => true, getDirectories: () => [], getCurrentDirectory: () => '/', getCanonicalFileName: (n) => n, useCaseSensitiveFileNames: () => true, getNewLine: () => '\n',
        getDefaultLibFileName: () => '/lib/lib.es2023.d.ts', getDefaultLibLocation: () => '/lib',
        getSourceFile: (n, target) => {
          if (parsed.has(n)) return parsed.get(n);
          const text = sources.has(n) ? sources.get(n) : n.startsWith('/lib/') ? libs[n.slice(5)] : undefined;
          if (text === undefined) return undefined;
          const file = ts.createSourceFile(n, text, target);
          if (n.startsWith('/lib/')) parsed.set(n, file);
          return file;
        },
        writeFile: (n, text) => out.set(n, text),
      };
      // a.js beside a.ts would be written to one file, and the compiler then writes neither: the JavaScript goes on as it is.
      const roots = [...sources.keys()].filter((n) => /\.ts$/.test(n) || (/\.js$/.test(n) && !sources.has(n.replace(/js$/, 'ts'))));
      const program = ts.createProgram(roots, options, host);
      const problems = [...program.getOptionsDiagnostics(), ...program.getSyntacticDiagnostics(), ...program.getSemanticDiagnostics()].filter((d) => !d.file || sources.has(d.file.fileName)).slice(0, 100).map((d) => {
        const at = d.file ? d.file.getLineAndCharacterOfPosition(d.start ?? 0) : null;
        return { path: d.file ? d.file.fileName.slice(1) : null, line: at ? at.line + 1 : null, column: at ? at.character + 1 : null, length: d.length ?? 0, message: ts.flattenDiagnosticMessageText(d.messageText, '\n').slice(0, 1000), code: d.code, error: d.category === ts.DiagnosticCategory.Error };
      });
      program.emit();
      const made = roots.map((n) => {
        const name = `/out${n.replace(/\.ts$/, '.js')}`;
        return { path: n.slice(1), text: (out.get(name) ?? '').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n'), mappings: JSON.parse(out.get(`${name}.map`) ?? '{"mappings":""}').mappings };
      });
      lab.send({ is: 'compiled', id, files: made, problems });
    },
  });
}
