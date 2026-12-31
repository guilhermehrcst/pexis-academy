import texts from '../../locales/pt-BR/learn.json' with { type: 'json' };
import { words } from '../core.ts';
export const msg = await words('learn', texts);
