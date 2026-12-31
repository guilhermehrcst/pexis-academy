import texts from '../../locales/pt-BR/common.json' with { type: 'json' };
import { words } from '../core.ts';
export const msg = await words('common', texts);
