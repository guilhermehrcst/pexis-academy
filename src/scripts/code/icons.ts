// The icons of PCode, worn by every part it shares with Notes+ while it is on the page. Before those parts draw any: it is the first import of start.ts.
import { GLYPHS, glyphOf, WEARS, type GlyphId } from '../../lib/code/icons.ts';
import { drawing, wear } from '../notes/dom.ts';

wear((name) => { const own = WEARS[name]; return own && GLYPHS[own]; });
export const glyph = (name: GlyphId): SVGSVGElement => drawing({ d: GLYPHS[name] });
export const fileIcon = (path: string, image = false): SVGSVGElement => glyph(glyphOf(path, image));
