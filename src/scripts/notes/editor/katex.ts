// KaTeX (MIT) in a file of its own. trust off: no links, no images, no classes from what the student types.
import katex from 'katex';
import 'katex/dist/contrib/mhchem.mjs';
import 'katex/dist/katex.min.css';

export const render = (tex: string, el: HTMLElement, displayMode: boolean): void => katex.render(tex, el, { displayMode, trust: false, strict: 'ignore', maxExpand: 500, maxSize: 30, throwOnError: true });
/** For exported files, which carry no fonts: MathML, drawn by any browser. */
export const mathml = (tex: string, displayMode: boolean): string => katex.renderToString(tex, { displayMode, trust: false, strict: 'ignore', maxExpand: 500, maxSize: 30, output: 'mathml', throwOnError: false });
