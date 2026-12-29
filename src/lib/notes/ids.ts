// Every block has a name of its own that lasts: links, handwriting and other tabs point to it. After any change
// the ones without a name, or with the name of another (a paste, a split), get a new one.
import { Plugin } from 'prosemirror-state';
import { newId } from './model.ts';

/** onCopy: a block of handwriting was pasted or duplicated and now has a surface of its own to be filled. */
export function identities(onCopy: (from: string, to: string) => void): Plugin {
  return new Plugin({
    appendTransaction(trs, _old, state) {
      if (!trs.some((t) => t.docChanged)) return null;
      const ids = new Set<string>();
      const surfaces = new Set<string>();
      const tr = state.tr;
      state.doc.descendants((node, pos) => {
        if (node.isText) return false;
        if ('id' in node.attrs) {
          const id = node.attrs['id'] as string | null;
          if (id && !ids.has(id)) ids.add(id);
          else { const fresh = newId(); ids.add(fresh); tr.setNodeAttribute(pos, 'id', fresh); }
        }
        const surface = node.attrs['surface'] as string | undefined;
        if (surface) {
          if (surfaces.has(surface)) { const fresh = newId(); tr.setNodeAttribute(pos, 'surface', fresh); surfaces.add(fresh); onCopy(surface, fresh); }
          else surfaces.add(surface);
        }
        return !node.isTextblock;
      });
      return tr.docChanged ? tr.setMeta('addToHistory', false) : null;
    },
  });
}
