import texts from '../../locales/pt-BR/library.json' with { type: 'json' };
import { words } from '../core.ts';
export const msg = await words('library', texts);
