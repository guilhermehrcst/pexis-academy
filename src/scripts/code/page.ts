// A web project as one page, made here from its files and handed to a frame of an opaque origin. What the student wrote is read with
// the parser of the browser, which runs nothing of a document it only reads; what comes out has no address of the outside in it, and
// only the scripts named, by hash, in its own policy.
import { LOCK, pagePolicy } from '../../lib/code/frame.ts';
import { guardLoops, link, type Module } from '../../lib/code/link.ts';
import { cleanPath, fileAt, join, parentOf, type CodeFile, type Project } from '../../lib/code/project.ts';
import { extensionOf } from '../../lib/code/languages.ts';

export interface Page { html: string; /** Addresses of the outside that will not be asked for. */ outside: string[]; missing: string[] }
export interface PageWords { loop: string; outside: string }
const MIME: Readonly<Record<string, string>> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', svg: 'image/svg+xml' };
const base64 = (bytes: Uint8Array): string => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const asData = (f: CodeFile): string => `data:${MIME[extensionOf(f.path)] ?? 'text/plain'};base64,${base64(f.bytes ?? new TextEncoder().encode(f.text))}`;
const isOutside = (address: string): boolean => /^([a-z][a-z+.-]*:|\/\/)/i.test(address) && !/^(data|blob):/i.test(address);
/** Inside <script> only this ends it, or opens a comment that hides the end. */
const closed = (code: string): string => code.replace(/<(?=\/script|!--|script)/gi, '\\u003c');
const plain = (code: string): string => code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const sha = async (text: string): Promise<string> => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))));

/** `made`: JavaScript of the .ts files. `tests`: expressions tried in the page, once it is ready. */
export async function assemble(project: Pick<Project, 'files'>, at: string, boot: string, words: PageWords, made: ReadonlyMap<string, string> = new Map(), tests: readonly string[] = []): Promise<Page> {
  const outside = new Set<string>();
  const missing = new Set<string>();
  const find = (from: string, address: string): CodeFile | null => {
    if (isOutside(address)) { outside.add(address.slice(0, 200)); return null; }
    const path = cleanPath(address.startsWith('/') ? address.slice(1).split(/[?#]/)[0]! : join(parentOf(from), decodeURI(address.split(/[?#]/)[0]!)));
    const file = path ? fileAt(project, path) : undefined;
    if (!file) missing.add(address.slice(0, 200));
    return file ?? null;
  };
  const source = fileAt(project, at)?.text ?? '';
  const doc = new DOMParser().parseFromString(source.replace(/<noscript(?=[\s>])[\s\S]*?<\/noscript[^>]*>/gi, ''), 'text/html');
  // Scripts always run here, so <noscript> says nothing; and read in two ways, it is where a page hides another.
  const strip = (root: ParentNode): void => { for (const el of root.querySelectorAll('iframe, frame, frameset, object, embed, portal, fencedframe, base, noscript, meta[http-equiv]')) el.remove(); for (const t of root.querySelectorAll('template')) { for (const l of t.content.querySelectorAll('link')) l.remove(); strip(t.content); } };
  strip(doc);
  const style = (text: string, from: string, deep = 0): string => text
    .replace(/@import\s+(?:url\(\s*)?(["']?)([^"')\s;]+)\1\s*\)?([^;]*);/gi, (_m, _q, address: string) => { const f = deep < 5 ? find(from, address) : null; return f ? style(f.text, f.path, deep + 1) : ''; })
    .replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi, (all, _q, address: string) => { if (/^(data:|#)/i.test(address)) return all; const f = find(from, address); return f ? `url("${asData(f)}")` : 'url("data:,")'; });
  for (const el of doc.querySelectorAll('link')) {
    const href = el.getAttribute('href') ?? '';
    const f = /\bstylesheet\b/i.test(el.rel) && href ? find(at, href) : null;
    if (f) { const s = doc.createElement('style'); s.textContent = style(f.text, f.path); if (el.media) s.media = el.media; el.replaceWith(s); } else el.remove();
  }
  for (const el of doc.querySelectorAll('style')) el.textContent = style(el.textContent ?? '', at).replace(/<\/(style)/gi, '<\\/$1');
  for (const el of doc.querySelectorAll<HTMLElement>('[style]')) el.setAttribute('style', style(el.getAttribute('style')!, at));
  for (const [select, name] of [['img, input, source, video, audio, track', 'src'], ['video', 'poster'], ['image, use', 'href']] as const) for (const el of doc.querySelectorAll(select)) {
    const address = el.getAttribute(name);
    if (!address || /^(data:|#)/i.test(address)) continue;
    const f = find(at, address);
    if (f) el.setAttribute(name, asData(f)); else el.removeAttribute(name);
  }
  for (const el of doc.querySelectorAll('[srcset]')) el.removeAttribute('srcset');

  const hashes: string[] = [];
  const allow = async (code: string): Promise<string> => { hashes.push(await sha(code)); return code; };
  const texts = new Map(project.files.filter((f) => /\.(js|mjs|ts)$/.test(f.path)).map((f) => [f.path, made.get(f.path) ?? f.text]));
  const mains: string[] = [];
  const scripts: { path: string; text: string }[] = [];
  let inline = 0;
  let from = 0;
  for (const el of doc.querySelectorAll('script')) {
    const type = (el.getAttribute('type') ?? '').trim().toLowerCase();
    if (type && type !== 'module' && !/^(text|application)\/javascript$/.test(type)) { if (/^(importmap|speculationrules)$/.test(type)) el.remove(); continue; }
    const src = el.getAttribute('src');
    let path = at;
    let text = el.textContent ?? '';
    if (src !== null) {
      const f = find(at, src);
      if (!f) { el.remove(); continue; }
      ({ path } = f);
      text = texts.get(path) ?? f.text;
    } else {
      // On the line it has in the page.
      const found = text.trim() ? source.indexOf(text, from) : -1;
      if (found >= 0) { text = '\n'.repeat(source.slice(0, found).split('\n').length - 1) + text; from = found + 1; }
    }
    const now = doc.createElement('script');
    if (type === 'module' || extensionOf(path) === 'ts') {
      const name = src === null ? `${at}?${++inline}` : path;
      if (src === null) texts.set(name, text);
      mains.push(name);
      now.type = 'module';
      now.textContent = await allow(`${LOCK}__paulex.load(${closed(JSON.stringify(name))})`);
    } else now.textContent = await allow(`${LOCK}__paulex.run(${scripts.push({ path, text: guardLoops(text) }) - 1})`);
    // `defer` has no effect on a script that is written in the page.
    if (el.hasAttribute('defer') && src !== null && type !== 'module') { el.remove(); doc.body.append(now); } else el.replaceWith(now);
  }
  // onclick="…": the policy would refuse it, so each is a function given to its element.
  const handlers: string[] = [];
  for (const el of doc.querySelectorAll('*')) for (const { name, value } of [...el.attributes]) {
    if (/^on[a-z]+$/i.test(name)) { const key = String(handlers.length); el.setAttribute('data-lab-on', `${el.getAttribute('data-lab-on') ?? ''} ${key}`.trim()); handlers.push(`__paulex.on("${key}",${JSON.stringify(name.slice(2).toLowerCase())},function(event){${guardLoops(value)}\n});`); el.removeAttribute(name); }
    else if (/^\s*javascript:/i.test(value)) el.removeAttribute(name);
  }
  const last = doc.createElement('script');
  if (handlers.length) { const s = doc.createElement('script'); s.textContent = await allow(`${LOCK}${plain(handlers.join('\n'))}\n//# sourceURL=lab:///${encodeURI(at)}`); doc.body.append(s); }
  if (tests.length) { last.textContent = await allow(`${LOCK}__paulex.test([${plain(tests.map((t) => `async()=>{${t}}`).join(',\n'))}])`); doc.body.append(last); }

  const modules: Module[] = mains.length ? link(texts, mains).map((m) => ({ ...m, ...guarded(m) })) : [];
  const files = Object.fromEntries(project.files.filter((f) => !f.bytes && !/\.(js|mjs|ts|css)$/.test(f.path)).map((f) => [f.path, f.text]));
  const put: Record<string, string> = { '/*LOCK*/': LOCK, '/*FILES*/{}': closed(JSON.stringify(files)), '/*MODULES*/[]': closed(JSON.stringify(modules)), '/*SCRIPTS*/[]': closed(JSON.stringify(scripts)), '/*PAGE*/': closed(JSON.stringify(at).slice(1, -1).replaceAll("'", "\\'")), '/*LOOP*/': words.loop.replace(/['\\\n<]/g, ' '), '/*OUTSIDE*/': words.outside.replace(/[`$\\\n<]/g, ' ') };
  const first = doc.createElement('script');
  first.textContent = await allow(plain(boot.replace(/\/\*(?:LOCK|PAGE|LOOP|OUTSIDE)\*\/|\/\*FILES\*\/\{\}|\/\*(?:MODULES|SCRIPTS)\*\/\[\]/g, (k) => put[k]!)));
  const policy = doc.createElement('meta');
  policy.httpEquiv = 'Content-Security-Policy';
  policy.content = pagePolicy(hashes);
  const quiet = doc.createElement('meta');
  quiet.httpEquiv = 'x-dns-prefetch-control';
  quiet.content = 'off';
  doc.head.prepend(policy, quiet, first);
  return { html: `<!doctype html>\n${doc.documentElement.outerHTML}`, outside: [...outside], missing: [...missing] };
}
/** The guards move what comes after them on a line: where the names of the other files are is read again. */
function guarded(m: Module): Pick<Module, 'text' | 'imports'> {
  let text = '';
  let at = 0;
  const marks = m.imports.map((i, n) => ({ ...i, mark: `"\u0001${n}"` }));
  for (const i of [...marks].sort((a, b) => a.from - b.from)) { text += m.text.slice(at, i.from) + i.mark; at = i.to; }
  text = guardLoops(text + m.text.slice(at));
  return { text, imports: marks.map((i) => { const from = text.indexOf(i.mark); return { from, to: from + i.mark.length, path: i.path }; }) };
}
