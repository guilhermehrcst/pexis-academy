import texts from '../../locales/pt-BR/museum.json' with { type: 'json' };
import { words } from '../core.ts';
export const msg = await words('museum', texts);
