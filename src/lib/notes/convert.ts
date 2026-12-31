// The document in and out of plain text, Markdown and HTML, and out of the first Notes+ (notes.ts).
// Pure, and always by way of the schema: what comes in is nodes, never markup.
import { DOMParser, type Mark, type Node as PMNode } from 'prosemirror-model';
import { isGraph, readDoc, safeHref, schema, syntaxOf, TONES, type Graph, type Tone } from './schema.ts';
import { newId, type DocNode } from './model.ts';
import type { Note } from './notes.ts';
import { msg } from '../../i18n/words/editor.ts';

const block = (type: string, attrs: Record<string, unknown> = {}, content?: DocNode[]): DocNode => ({ type, attrs: { id: newId(), ...attrs }, ...(content ? { content } : {}) });
const words = (text: string): DocNode[] => text.split('\n').flatMap((line, i) => [...(i ? [{ type: 'hard_break' }] : []), ...(line ? [{ type: 'text', text: line }] : [])]);
const para = (content: DocNode[] = []): DocNode => block('paragraph', {}, content);
export const docOf = (content: DocNode[]): DocNode => ({ type: 'doc', content: content.length ? content : [para()] });

/** A page of the first Notes+. Nothing is dropped: each block becomes one block, neighbours of a list one list. */
export function fromNote(note: Note): DocNode {
  const out: DocNode[] = [];
  const list = (type: string, item: DocNode) => { const last = out.at(-1); if (last?.type === type) last.content!.push(item); else out.push(block(type, {}, [item])); };
  for (const b of note.blocks) {
    const attrs = { id: b.id };
    const line = { type: 'paragraph', attrs: { id: newId() }, content: words(b.text) };
    if (b.t === 'ul' || b.t === 'ol') list(b.t === 'ul' ? 'bullet_list' : 'ordered_list', { type: 'list_item', attrs, content: [line] });
    else if (b.t === 'todo') list('task_list', { type: 'task_item', attrs: { ...attrs, done: b.done === true }, content: [line] });
    else if (b.t === 'h2' || b.t === 'h3') out.push({ type: 'heading', attrs: { ...attrs, level: b.t === 'h2' ? 1 : 2 }, content: words(b.text) });
    else if (b.t === 'quote') out.push({ type: 'blockquote', attrs, content: [line] });
    // Its formulas are in the short notation of the lessons (3/4, raiz(16)), kept and still drawn as such. The
    // few longer than a formula may be stay as code, whole.
    else if (b.t === 'math' && b.text.length <= 5000) out.push({ type: 'math_block', attrs: { ...attrs, tex: b.text, syntax: 'simple' } });
    else if (b.t === 'code' || b.t === 'math') out.push({ type: 'code_block', attrs: { ...attrs, lang: '' }, content: b.text ? [{ type: 'text', text: b.text }] : [] });
    else out.push({ type: 'paragraph', attrs, content: words(b.text) });
  }
  return docOf(out);
}
/** What was written, only the letters: equal before and after a migration that lost nothing. */
export const lettersOfNote = (note: Note): string => note.blocks.map((b) => b.text).join('').replace(/\s+/g, '');
export function lettersOfDoc(doc: DocNode): string {
  const read = (n: DocNode): string => (n.text ?? (typeof n.attrs?.['tex'] === 'string' ? n.attrs['tex'] : '')) + (n.content ?? []).map(read).join('');
  return read(doc).replace(/\s+/g, '');
}

/* ---- Text: for the excerpt and the search. */
export function toText(node: PMNode): string {
  return node.textBetween(0, node.content.size, '\n', (leaf) => {
    const a = leaf.attrs;
    switch (leaf.type.name) {
      case 'hard_break': return '\n';
      case 'math': case 'math_block': return String(a['tex']);
      case 'page': return String(a['title']);
      case 'image': return String(a['alt']);
      case 'attachment': case 'pdf': return String(a['name']);
      case 'graph': return (a['graph'] as Graph).exprs.join(' ');
      default: return '';
    }
  }).replace(/\n{2,}/g, '\n').trim();
}

/* ---- Markdown out. */
const fence = (text: string): string => '`'.repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map((m) => m[0].length + 1)));
const escape = (text: string): string => text.replace(/([\\`*_~$[\]=|<])/g, '\\$1');
function inlineMd(node: PMNode): string {
  let out = '';
  const wrap: Record<string, string> = { bold: '**', italic: '*', strike: '~~', highlight: '==' };
  let open: Mark[] = [];
  const close = (to: number) => { while (open.length > to) { const m = open.pop()!; out += m.type.name === 'link' ? `](${String(m.attrs['href']).replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29'))})` : m.type.name === 'underline' ? '</u>' : wrap[m.type.name]; } };
  node.forEach((child) => {
    const marks = child.marks.filter((m) => m.type.name === 'link' || m.type.name === 'underline' || wrap[m.type.name]);
    let same = 0;
    while (same < open.length && same < marks.length && open[same]!.eq(marks[same]!)) same++;
    close(same);
    for (const m of marks.slice(same)) { out += m.type.name === 'link' ? '[' : m.type.name === 'underline' ? '<u>' : wrap[m.type.name]; open.push(m); }
    if (child.isText) {
      const text = child.text!;
      if (child.marks.some((m) => m.type.name === 'code')) { const f = fence(text).slice(text.includes('`') ? 0 : 2); out += `${f}${text.startsWith('`') || text.endsWith('`') ? ` ${text} ` : text}${f}`; } else out += escape(text);
    } else if (child.type.name === 'math') out += `$${child.attrs['tex']}$`;
    else if (child.type.name === 'page') out += escape(String(child.attrs['title'] || msg('convert.pagina')));
    else if (child.type.name === 'hard_break') out += '  \n';
  });
  close(0);
  return out;
}
const indent = (text: string, by: string): string => text.split('\n').map((l, i) => (i && l ? by + l : l)).join('\n');
export function toMarkdown(doc: PMNode, title = ''): string {
  // Text that would read as a mark at the start of its line keeps being text.
  const plain = (n: PMNode) => inlineMd(n).replace(/^(\s*)([#>+-]|\d+[.)])(?=\s|$)/, (_, s: string, m: string) => `${s}${m.length > 1 ? `${m.slice(0, -1)}\\${m.at(-1)}` : `\\${m}`}`).replace(/^(-{3,})$/, '\\$1');
  const many = (n: PMNode): string => { const out: string[] = []; n.forEach((c) => { out.push(one(c)); }); return out.join('\n\n'); };
  const items = (n: PMNode, lead: (item: PMNode, i: number) => string): string => { const out: string[] = []; n.forEach((c, _o, i) => { const l = lead(c, i); out.push(l + indent(many(c), ' '.repeat(l.startsWith('- [') ? 2 : l.length))); }); return out.join('\n'); };
  const one = (n: PMNode): string => {
    const a = n.attrs;
    switch (n.type.name) {
      case 'heading': return `${'#'.repeat(a['level'] + 1)} ${inlineMd(n)}`;
      case 'bullet_list': return items(n, () => '- ');
      case 'ordered_list': return items(n, (_, i) => `${a['order'] + i}. `);
      case 'task_list': return items(n, (c) => `- [${c.attrs['done'] ? 'x' : ' '}] `);
      case 'blockquote': return many(n).split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n');
      case 'callout': return `> [!${({ note: 'NOTE', idea: 'TIP', warn: 'WARNING' } as const)[a['tone'] as Tone]}]\n${many(n).split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n')}`;
      case 'details': { const [head, ...rest] = Array.from({ length: n.childCount }, (_, i) => n.child(i)); return `<details>\n<summary>${inlineMd(head!)}</summary>\n\n${rest.map(one).join('\n\n')}\n\n</details>`; }
      case 'code_block': { const f = fence(n.textContent); return `${f}${a['lang']}\n${n.textContent}\n${f}`; }
      case 'divider': return '---';
      case 'math_block': return a['syntax'] === 'latex' ? `$$\n${a['tex']}\n$$` : `$$ ${a['tex']} $$`;
      case 'image': return `*[${msg('open.imagem')}${a['alt'] ? `: ${escape(a['alt'])}` : ''}]*`;
      case 'attachment': case 'pdf': return `*[${msg('open.arquivo')}: ${escape(a['name'])}]*`;
      case 'ink': return a['use'] === 'draw' ? `*[${msg('open.desenho')}]*` : msg('convert.escritaAMao');
      case 'graph': return `\`\`\`grafico\n${JSON.stringify(a['graph'])}\n\`\`\``;
      case 'table': {
        const rows: string[] = [];
        n.forEach((r, _o, i) => { const cells: string[] = []; r.forEach((c) => { const t: string[] = []; c.forEach((p) => { t.push(inlineMd(p).replace(/ *\n/g, ' ')); }); cells.push(t.join(' ')); for (let k = 1; k < c.attrs['colspan']; k++) cells.push(''); }); rows.push(`| ${cells.join(' | ')} |`); if (!i) rows.push(`|${' --- |'.repeat(cells.length)}`); });
        return rows.join('\n');
      }
      default: return plain(n);
    }
  };
  return `${title ? `# ${title}\n\n` : ''}${many(doc)}\n`;
}

/* ---- Markdown in. */
type Marks = NonNullable<DocNode['marks']>;
/** A mark that is already on is not put on twice. */
const plus = (marks: Marks, mark: Marks[number]): Marks => (marks.some((m) => m.type === mark.type) ? marks : [...marks, mark]);
const INLINE: [RegExp, (m: RegExpExecArray, inner: (t: string, marks: DocNode['marks']) => DocNode[], marks: NonNullable<DocNode['marks']>) => DocNode[] | null][] = [
  [/^\\([\\`*_~$[\]=|<>#.)+-])/, (m, _i, marks) => [{ type: 'text', text: m[1]!, marks }]],
  [/^(`+)([\s\S]*?[^`])\1(?!`)/, (m, _i, marks) => [{ type: 'text', text: /^ .*` *$|^ *`.* $/.test(m[2]!) ? m[2]!.slice(1, -1) : m[2]!, marks: [...marks.filter((k) => k.type === 'link'), { type: 'code' }] }]],
  [/^\$(?=\S)([^$\n]*?[^\s$\\])\$(?!\d)/, (m) => [{ type: 'math', attrs: { tex: m[1]!.slice(0, 2000), syntax: syntaxOf(m[1]!) } }]],
  [/^!\[([^\]]*)\]\([^)\s]*\)/, (m, _i, marks) => (m[1] ? [{ type: 'text', text: m[1], marks }] : [])],
  [/^\[((?:\\.|[^\]\\])+)\]\((\S+?)(?: "[^"]*")?\)/, (m, inner, marks) => { const href = safeHref(m[2]); return inner(m[1]!, href ? plus(marks, { type: 'link', attrs: { href } }) : marks); }],
  [/^<(https?:\/\/[^\s>]+)>/, (m, _i, marks) => { const href = safeHref(m[1]); return href ? [{ type: 'text', text: m[1]!, marks: plus(marks, { type: 'link', attrs: { href } }) }] : null; }],
  [/^\*\*(?=\S)([\s\S]*?\S)\*\*(?!\*)/, (m, inner, marks) => inner(m[1]!, plus(marks, { type: 'bold' }))],
  [/^__(?=\S)([\s\S]*?\S)__(?!\w)/, (m, inner, marks) => inner(m[1]!, plus(marks, { type: 'bold' }))],
  [/^\*(?=[^\s*])([^*]*(?:\*\*[^*]+\*\*[^*]*)*)(?<=\S)\*(?!\*)/, (m, inner, marks) => inner(m[1]!, plus(marks, { type: 'italic' }))],
  [/^_(?=\S)([^_]*?\S)_(?!\w)/, (m, inner, marks) => inner(m[1]!, plus(marks, { type: 'italic' }))],
  [/^~~(?=\S)([\s\S]*?\S)~~/, (m, inner, marks) => inner(m[1]!, plus(marks, { type: 'strike' }))],
  [/^==(?=\S)([\s\S]*?\S)==/, (m, inner, marks) => inner(m[1]!, plus(marks, { type: 'highlight', attrs: { color: 'yellow' } }))],
  [/^<u>([\s\S]*?)<\/u>/, (m, inner, marks) => inner(m[1]!, plus(marks, { type: 'underline' }))],
  [/^(?: {2,}|\\)\n/, () => [{ type: 'hard_break' }]],
];
const same = (a: DocNode['marks'], b: DocNode['marks']): boolean => JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
export function inlineFrom(text: string, marks: NonNullable<DocNode['marks']> = []): DocNode[] {
  const out: DocNode[] = [];
  const push = (nodes: DocNode[]) => { for (const n of nodes) { const last = out.at(-1); if (n.type === 'text' && last?.type === 'text' && same(last.marks, n.marks)) last.text += n.text!; else out.push({ ...n }); } };
  const inner = (t: string, m: DocNode['marks']) => inlineFrom(t, m ?? []);
  for (let i = 0; i < text.length;) {
    const rest = text.slice(i);
    let hit = false;
    // An underscore or an asterisk inside a word is a letter of it.
    if (/[\\`$![<*_~= ]/.test(rest[0]!) && !(rest[0] === '_' && /\w/.test(text[i - 1] ?? ''))) for (const [pattern, make] of INLINE) {
      const m = pattern.exec(rest);
      const nodes = m && make(m, inner, marks);
      if (!nodes) continue;
      push(nodes);
      i += m[0].length;
      hit = true;
      break;
    }
    if (hit) continue;
    const c = rest[0]!;
    push([c === '\n' ? { type: 'text', text: ' ', marks } : { type: 'text', text: c, marks }]);
    i++;
  }
  return out;
}

const ITEM = /^( *)(?:([-*+])|(\d{1,6})[.)]) +(?:\[([ xX]?)\] +)?(.*)$/;
const formula = (source: string) => { const tex = source.trim().slice(0, 5000); return { tex, syntax: syntaxOf(tex) }; };
/** wrap: consecutive lines are one paragraph, as in a Markdown file. Pasted text keeps its lines. */
export function fromMarkdown(source: string, wrap = false): DocNode[] {
  const read = (lines: string[], depth: number): DocNode[] => {
    const out: DocNode[] = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i]!;
      if (!line.trim()) { i++; continue; }
      const code = /^ {0,3}(`{3,}|~{3,})\s*([\w+#-]*)/.exec(line);
      if (code) {
        const body: string[] = [];
        i++;
        while (i < lines.length && !(lines[i]!.trim().startsWith(code[1]!) && /^[`~]+$/.test(lines[i]!.trim()))) body.push(lines[i++]!);
        i++;
        if (code[2] === 'grafico') { try { const graph: unknown = JSON.parse(body.join('')); if (isGraph(graph)) { out.push(block('graph', { graph })); continue; } } catch { /* it stays as code */ } }
        out.push(block('code_block', { lang: code[2]!.slice(0, 20) }, body.join('\n') ? [{ type: 'text', text: body.join('\n') }] : []));
        continue;
      }
      const oneLine = /^\s*\$\$(.+?)\$\$\s*$/.exec(line);
      if (oneLine) { out.push(block('math_block', formula(oneLine[1]!))); i++; continue; }
      if (line.trim() === '$$') {
        const end = lines.findIndex((l, n) => n > i && l.trim() === '$$');
        if (end > 0) { out.push(block('math_block', formula(lines.slice(i + 1, end).join('\n')))); i = end + 1; continue; }
      }
      const heading = /^ {0,3}(#{1,6}) +(.*?)(?: +#+)?$/.exec(line);
      // In a whole document the first level is the page's own title: # and ## are titles here.
      if (heading) { out.push(block('heading', { level: Math.min(3, Math.max(1, heading[1]!.length - 1)) }, inlineFrom(heading[2]!))); i++; continue; }
      if (/^ {0,3}([-*_])(?: *\1){2,} *$/.test(line)) { out.push(block('divider')); i++; continue; }
      if (/^ {0,3}>/.test(line) && depth < 6) {
        const inside: string[] = [];
        while (i < lines.length && /^ {0,3}>/.test(lines[i]!)) inside.push(lines[i++]!.replace(/^ {0,3}> ?/, ''));
        const tone = /^\[!(\w+)\]\s*$/.exec(inside[0]!);
        const content = read(tone ? inside.slice(1) : inside, depth + 1);
        const body = content.length ? content : [para()];
        out.push(tone ? block('callout', { tone: /WARN|CAUTION|IMPORTANT/i.test(tone[1]!) ? 'warn' : /TIP/i.test(tone[1]!) ? 'idea' : 'note' }, body) : block('blockquote', {}, body));
        continue;
      }
      if (/^<details>\s*$/.test(line) && depth < 6) {
        let deep = 0;
        const end = lines.findIndex((l, n) => { if (n < i) return false; if (/^<details>\s*$/.test(l)) deep++; if (/^<\/details>\s*$/.test(l)) deep--; return deep === 0; });
        const head = /^<summary>(.*)<\/summary>\s*$/.exec(lines[i + 1] ?? '');
        if (end > 0 && head) { const body = read(lines.slice(i + 2, end), depth + 1); out.push(block('details', { open: true }, [{ type: 'summary', content: inlineFrom(head[1]!) }, ...(body.length ? body : [para()])])); i = end + 1; continue; }
      }
      if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(lines[i + 1] ?? '')) {
        const cells = (l: string) => l.trim().slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim());
        const width = Math.min(30, cells(line).length);
        const row = (l: string, type: string): DocNode => { const c = cells(l); return { type: 'table_row', content: Array.from({ length: width }, (_, n) => ({ type, content: [para(inlineFrom(c[n] ?? ''))] })) }; };
        const rows = [row(line, 'table_header')];
        i += 2;
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i]!)) rows.push(row(lines[i++]!, 'table_cell'));
        out.push(block('table', {}, rows));
        continue;
      }
      const first = ITEM.exec(line);
      if (first && depth < 6) {
        const base = first[1]!.length;
        const type = first[4] !== undefined ? 'task_list' : first[3] ? 'ordered_list' : 'bullet_list';
        const items: DocNode[] = [];
        while (i < lines.length) {
          const m = ITEM.exec(lines[i]!);
          if (!m || m[1]!.length !== base || (m[4] !== undefined ? 'task_list' : m[3] ? 'ordered_list' : 'bullet_list') !== type) break;
          const inside: string[] = [];
          i++;
          // Its own lines: the indented ones, with blank lines only between them.
          while (i < lines.length) {
            const next = lines[i]!;
            if (next.trim() ? /^ */.exec(next)![0].length > base + 1 : /^ */.exec(lines.slice(i).find((l) => l.trim()) ?? '')![0].length > base + 1) { inside.push(next); i++; } else break;
          }
          const margin = Math.min(...inside.filter((l) => l.trim()).map((l) => /^ */.exec(l)![0].length));
          const rest = read(inside.map((l) => l.slice(margin)), depth + 1);
          items.push({ type: type === 'task_list' ? 'task_item' : 'list_item', attrs: { id: newId(), ...(type === 'task_list' ? { done: /x/i.test(m[4]!) } : {}) }, content: [para(inlineFrom(m[5]!)), ...rest] });
        }
        out.push(block(type, type === 'ordered_list' ? { order: Number(first[3]) } : {}, items));
        continue;
      }
      const lead: string[] = [line];
      i++;
      while (i < lines.length && lines[i]!.trim() && (/( {2}|\\)$/.test(lead.at(-1)!) || (wrap && !ITEM.test(lines[i]!) && !/^ {0,3}(#{1,6} |>|`{3}|~{3}|\$\$|\||<\/?details>)/.test(lines[i]!)))) lead.push(lines[i++]!);
      out.push(para(inlineFrom(lead.join('\n').replace(/( {2,}|\\)$/, ''))));
    }
    return out;
  };
  return read(source.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'), 0);
}
/** Is this pasted text worth reading as Markdown, or is it one line of words? */
export const looksMarked = (text: string): boolean => /\n/.test(text.trim()) || /^(#{1,6} |[-*+] |\d+[.)] |> |```|\$\$)|\*\*\S|`[^`]+`|\[[^\]]+\]\(|\$[^$\s][^$]*\$/.test(text);

/* ---- HTML out: one file that opens anywhere, with nothing to run. */
const html = (text: string): string => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** What a page needs drawn by the browser: formulas, handwriting, images. Each returns finished, escaped markup. */
export interface Drawers { math(tex: string, syntax: string, display: boolean): string; ink(surface: string, node: PMNode): string; image(file: string, alt: string, width: number): string; graph(graph: Graph): string; /** What was written about a PDF: its comments. */ pdf?(surface: string): string }
export function toHtml(doc: PMNode, title: string, draw: Drawers): string {
  const inline = (node: PMNode): string => {
    let out = '';
    node.forEach((c) => {
      const a = c.attrs;
      let t = c.isText ? html(c.text!) : c.type.name === 'math' ? draw.math(a['tex'], a['syntax'], false) : c.type.name === 'page' ? html(a['title'] || msg('convert.pagina')) : '<br>';
      for (const m of [...c.marks].reverse()) {
        const name = m.type.name;
        t = name === 'link' ? (String(m.attrs['href']).startsWith('#') ? t : `<a href="${html(m.attrs['href'])}" rel="noopener noreferrer">${t}</a>`) : name === 'color' ? `<span class="c-${m.attrs['color']}">${t}</span>` : name === 'highlight' ? `<mark class="m-${m.attrs['color']}">${t}</mark>` : `<${{ bold: 'strong', italic: 'em', underline: 'u', strike: 's', code: 'code' }[name]}>${t}</${{ bold: 'strong', italic: 'em', underline: 'u', strike: 's', code: 'code' }[name]}>`;
      }
      out += t;
    });
    return out;
  };
  const many = (n: PMNode): string => { let out = ''; n.forEach((c) => { out += one(c); }); return out; };
  const one = (n: PMNode): string => {
    const a = n.attrs;
    switch (n.type.name) {
      case 'heading': return `<h${a['level'] + 1}>${inline(n)}</h${a['level'] + 1}>`;
      case 'bullet_list': return `<ul>${many(n)}</ul>`;
      case 'ordered_list': return `<ol start="${Number(a['order'])}">${many(n)}</ol>`;
      case 'list_item': return `<li>${many(n)}</li>`;
      case 'task_list': return `<ul class="tasks">${many(n)}</ul>`;
      case 'task_item': return `<li><input type="checkbox" disabled${a['done'] ? ' checked' : ''}><div>${many(n)}</div></li>`;
      case 'blockquote': return `<blockquote>${many(n)}</blockquote>`;
      case 'callout': return `<aside><strong>${TONES[a['tone'] as Tone]}</strong>${many(n)}</aside>`;
      case 'details': return `<details open>${many(n)}</details>`;
      case 'summary': return `<summary>${inline(n)}</summary>`;
      case 'code_block': return `<pre><code>${html(n.textContent)}</code></pre>`;
      case 'divider': return '<hr>';
      case 'math_block': return `<div class="math">${draw.math(a['tex'], a['syntax'], true)}</div>`;
      case 'image': return `<figure>${draw.image(a['file'], a['alt'], a['width'])}${a['alt'] ? `<figcaption>${html(a['alt'])}</figcaption>` : ''}</figure>`;
      case 'attachment': return `<p>Arquivo: ${html(a['name'])}</p>`;
      case 'pdf': return `<p>PDF: ${html(a['name'])}</p>${draw.pdf?.(a['surface']) ?? ''}`;
      case 'ink': return `<figure>${draw.ink(a['surface'], n)}</figure>`;
      case 'graph': return `<figure>${draw.graph(a['graph'])}</figure>`;
      case 'table': return `<table>${many(n)}</table>`;
      case 'table_row': return `<tr>${many(n)}</tr>`;
      case 'table_cell': case 'table_header': { const tag = n.type.name === 'table_cell' ? 'td' : 'th'; return `<${tag} colspan="${Number(a['colspan'])}" rowspan="${Number(a['rowspan'])}">${many(n)}</${tag}>`; }
      default: return `<p>${inline(n) || '<br>'}</p>`;
    }
  };
  return htmlPage(title, many(doc));
}
export const htmlPage = (title: string, body: string): string => `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${html(title)}</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<style>body{max-width:44rem;margin:3rem auto;padding:0 1.5rem;font:1rem/1.65 system-ui,sans-serif;color:#0d0d0d}h1{line-height:1.2}pre,aside,.math{padding:.75rem 1rem;background:#f7f7f7;border-radius:10px;overflow-x:auto}blockquote{margin:1rem 0;padding-left:1rem;border-left:3px solid #949494}table{border-collapse:collapse}td,th{border:1px solid #949494;padding:.4rem .6rem;text-align:left;vertical-align:top}figure{margin:1.5rem 0}figure>svg,img{max-width:100%;height:auto}.tasks{list-style:none;padding:0}.tasks li{display:flex;gap:.6rem}td p,th p,li p{margin:.25rem 0}.c-red{color:#b42318}.c-orange{color:#935500}.c-yellow{color:#7a5c00}.c-green{color:#16794a}.c-blue{color:#1d4ed8}.c-purple{color:#6d28d9}.c-grey{color:#666}.c-royal{color:#2455d6}.c-emerald{color:#0f7547}.c-solar{color:#7a6000}.c-tropical{color:#a84a12}.c-carmine{color:#bf2744}.c-celeste{color:#1b6b94}.c-violet{color:#6c49c0}mark{background:#fff1a8}.m-red{background:#ffd9d4}.m-orange{background:#ffe3c2}.m-green{background:#cdf3dc}.m-blue{background:#d7e6ff}.m-purple{background:#e9dcff}.m-grey{background:#e8e8e8}.m-royal{background:#cfdaf6}.m-emerald{background:#c5ecd8}.m-solar{background:#fbe596}.m-tropical{background:#fddcc6}.m-carmine{background:#f7ced7}.m-celeste{background:#c2e6f7}.m-violet{background:#e0d7f6}</style></head>
<body><h1>${html(title)}</h1>${body}</body></html>
`;

/** Plain text: a paragraph a line. */
export const fromPlain = (source: string): DocNode[] => source.split('\n').map((line): DocNode => (line.trim() ? { type: 'paragraph', attrs: { id: newId() }, content: [{ type: 'text', text: line }] } : para()));
/** What the schema knows of a page of the web, from a document that was only parsed: nothing in it ran, and what the
 *  schema has no name for (scripts, frames, images from elsewhere) is not in the result. */
export function fromHtml(body: HTMLElement): DocNode[] {
  for (const el of body.querySelectorAll('script, style, template, noscript, iframe, object, embed, svg, form, [data-block]')) el.remove();
  return (DOMParser.fromSchema(schema).parse(body).toJSON() as DocNode).content ?? [];
}

/** Read back what a conversion made, so that a mistake in it is found here and not on the student's screen. */
export const checked = (doc: DocNode): PMNode | null => readDoc(doc);
