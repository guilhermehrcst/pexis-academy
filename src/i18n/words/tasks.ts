import texts from '../../locales/pt-BR/tasks.json' with { type: 'json' };
import { words } from '../core.ts';
export const msg = await words('tasks', texts);
