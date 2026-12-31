# What stands between the page and the program of a student: it writes the files, runs the main one from the beginning and says where it failed.
def _lab_run(files, main):
    import builtins, io, json, linecache, os, runpy, shutil, sys, traceback
    root = '/home/estudante/projeto'
    os.chdir('/')
    shutil.rmtree(root, ignore_errors=True)
    for path, text in files:
        full = os.path.join(root, path)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, 'w', encoding='utf-8') as f:
            f.write(text)
    os.chdir(root)
    # Modules of the run before are forgotten: they may have changed.
    for name, module in list(sys.modules.items()):
        if (getattr(module, '__file__', None) or '').startswith(root):
            del sys.modules[name]
    linecache.clearcache()
    import importlib
    importlib.invalidate_caches()
    kept = list(sys.path)
    sys.path[:] = [root, *(p for p in sys.path if p != '/lib/paulex' and not p.startswith(root)), '/lib/paulex']
    sys.argv = [main]
    sys.stdin = io.TextIOWrapper(io.FileIO(0, closefd=False), encoding='utf-8')
    error = None
    try:
        runpy.run_path(os.path.join(root, main), run_name='__main__')
    except SystemExit as e:
        if e.code not in (None, 0):
            print(e.code, file=sys.stderr)
            error = {'name': 'SystemExit', 'message': str(e.code), 'path': None, 'line': None, 'column': None}
    except BaseException as e:
        # Only the files of the student: what is above them is this function.
        whole = traceback.TracebackException(type(e), e, e.__traceback__)
        def trim(t):
            if t is None:
                return
            t.stack[:] = [f for f in t.stack if f.filename.startswith(root)]
            trim(t.__cause__)
            trim(t.__context__)
        trim(whole)
        sys.stderr.write(''.join(whole.format()).replace(root + '/', ''))
        place = whole.stack[-1] if whole.stack else None
        path, line, column = (place.filename, place.lineno, (place.colno or 0) + 1) if place else (None, None, None)
        if isinstance(e, SyntaxError) and (e.filename or '').startswith(root):
            path, line, column = e.filename, e.lineno, e.offset
        error = {'name': type(e).__name__, 'message': str(e)[:2000], 'path': path[len(root) + 1:] if path else None, 'line': line, 'column': column}
    finally:
        sys.stdout.flush()
        sys.stderr.flush()
        sys.path[:] = kept
    return json.dumps(error) if error else None
