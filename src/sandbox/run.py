# asyncio, here and now: the loop of the browser only turns after the program returns, and not every browser can hold a program still
# meanwhile. This one turns where it is called. There is nothing to listen to (no connection exists), only time to wait for.
def _lab_loop():
    import asyncio, time

    class Waits:
        def select(self, timeout=None):
            # No timer and nothing ready: nothing would ever wake it.
            if timeout is None:
                raise RuntimeError('o programa espera por algo que nunca vai acontecer')
            if timeout > 0:
                time.sleep(timeout)
            return []

        def close(self):
            pass

    class Loop(asyncio.base_events.BaseEventLoop):
        def __init__(self):
            super().__init__()
            self._selector = Waits()

        def _process_events(self, events):
            pass

        def _write_to_self(self):
            pass

    def run(main, *, debug=None, loop_factory=None):
        with asyncio.Runner(debug=debug, loop_factory=loop_factory or Loop) as runner:
            return runner.run(main)

    asyncio.run = asyncio.runners.run = run
    asyncio.new_event_loop = asyncio.events.new_event_loop = Loop


_lab_loop()
del _lab_loop


# What stands between the page and the program of a student: it writes the files, runs the main one from the beginning and says where it failed.
def _lab_run(files, main):
    import asyncio, builtins, io, json, linecache, os, runpy, shutil, sys, traceback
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
    outer = asyncio._get_running_loop()
    asyncio._set_running_loop(None)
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
        asyncio._set_running_loop(outer)
    return json.dumps(error) if error else None
