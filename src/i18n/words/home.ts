import texts from '../../locales/pt-BR/home.json' with { type: 'json' };
import { words } from '../core.ts';
export const msg = await words('home', texts);
