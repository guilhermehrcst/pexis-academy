import texts from '../../locales/pt-BR/editor.json' with { type: 'json' };
import { words } from '../core.ts';
export const msg = await words('editor', texts);
