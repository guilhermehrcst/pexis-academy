import texts from '../../locales/pt-BR/settings.json' with { type: 'json' };
import { words } from '../core.ts';
export const msg = await words('settings', texts);
