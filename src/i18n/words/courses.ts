import texts from '../../locales/pt-BR/courses.json' with { type: 'json' };
import { words } from '../core.ts';
export const msg = await words('courses', texts);
