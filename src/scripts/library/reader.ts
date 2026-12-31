// Reading with a pencil in hand: the PDF of a work goes to the page of the notebook that belongs to it, where the block of PDF of Notes+
// highlights, comments and takes handwriting (src/scripts/notes/editor/pdf.ts). There is one reader, and it is that one. The file is kept
// as it came. Only the copies this site keeps are asked for, and only from this site; a file the student chooses never leaves.
import { pageFor } from '../../lib/learn/pages.ts';
import { LIMITS, newId, newPage, type DocNode } from '../../lib/notes/model.ts';
import { changed, keepStored, library } from '../notes/store.ts';

export interface About { id: string; title: string; by: string; source: string; licence: string }
type Failed = 'said.failed' | 'said.notPdf' | 'said.tooBig' | 'said.offline' | 'said.damaged';

export const choose = (): Promise<File | null> => new Promise((done) => {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'application/pdf,.pdf' });
  input.addEventListener('change', () => done(input.files?.[0] ?? null));
  input.addEventListener('cancel', () => done(null));
  input.click();
});
const isPdf = (data: ArrayBuffer): boolean => new TextDecoder('latin1').decode(data.slice(0, 1024)).includes('%PDF-');
const holdsPdf = (node: DocNode): boolean => node.type === 'pdf' || (node.content ?? []).some(holdsPdf);

/** The page is made once. Asked again for a work that already has its PDF there, it is only opened: what was written on it stays. */
export async function prepare(work: About, from: File | { path: string }): Promise<{ go: string } | { failed: Failed }> {
  const id = pageFor(`work:${work.id}`);
  const go = `/notes/anotacoes/#${id}`;
  try {
    const lib = await library;
    const there = await lib.open(id);
    if (there === 'newer' || there === 'damaged') return { failed: 'said.damaged' };
    const before = there && there.body.content.kind === 'document' ? there.body.content.doc.content ?? [] : [];
    const ours = !(from instanceof File);
    if (!(ours && before.some(holdsPdf))) {
      let data: ArrayBuffer;
      if (ours) {
        const answer = await fetch(from.path, { credentials: 'omit', redirect: 'error' }).catch(() => null);
        if (!answer) return { failed: 'said.offline' };
        if (!answer.ok) return { failed: 'said.failed' };
        data = await answer.arrayBuffer();
      } else {
        if (from.size > LIMITS.file) return { failed: 'said.tooBig' };
        data = await from.arrayBuffer();
      }
      if (!isPdf(data)) return { failed: 'said.notPdf' };
      const file = newId();
      const name = (ours ? `${work.title}.pdf` : from.name).slice(0, 200);
      const about: DocNode[] = before.length ? [] : [{ type: 'paragraph', content: [{ type: 'text', text: work.title, marks: [{ type: 'link', attrs: { href: work.source } }] }, { type: 'text', text: `. ${work.by}. ${work.licence}.` }] }];
      const page = there ? there.page : newPage({ id, title: work.title.slice(0, 200) });
      await lib.putFile({ id: file, page: id, name, type: 'application/pdf', size: data.byteLength, data, createdAt: Date.now() });
      const saved = await lib.save({ ...page, trashedAt: null }, { kind: 'document', doc: { type: 'doc', content: [...before, ...about, { type: 'pdf', attrs: { file, name, surface: newId() } }, { type: 'paragraph' }] } });
      if (saved.result !== 'saved') return { failed: 'said.failed' };
    }
    if (there && there.page.trashedAt !== null) await lib.patch([id], () => ({ trashedAt: null }));
    keepStored();
    changed({ page: id });
    return { go };
  } catch { return { failed: 'said.failed' }; }
}
