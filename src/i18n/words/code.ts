import texts from '../../locales/pt-BR/code.json' with { type: 'json' };
import { words } from '../core.ts';
export const msg = await words('code', texts);
