// The ways out of a page. Everything is made here, in the browser; nothing is sent anywhere.
import { toMarkdown } from '../../lib/notes/convert.ts';
import { pageTitle } from '../../lib/notes/model.ts';
import { save } from './editor/blocks.ts';
import type { Editor } from './editor/open.ts';
import { menu } from './editor/pop.ts';

export function exportMenu(from: HTMLElement, editor: Editor): void {
  const name = pageTitle(editor.page);
  const doc = editor.document;
  menu([
    doc && { label: 'Markdown (.md)', icon: 'file', run: () => save(new Blob([toMarkdown(doc.view.state.doc, name)], { type: 'text/markdown;charset=utf-8' }), `${name}.md`) },
  ], { from, label: 'Exportar' });
}
