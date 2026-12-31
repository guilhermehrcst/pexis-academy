import texts from '../../locales/pt-BR/notes.json' with { type: 'json' };
import { words } from '../core.ts';
export const msg = await words('notes', texts);
