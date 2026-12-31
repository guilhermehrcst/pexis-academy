// The environments of Paulex Edu, in the order they are shown. It goes to the browser, so it names its addresses itself: routes.ts
// brings the whole catalogue with it. That they are the same is tested (tests/routes.test.ts). `name`: a name of its own, the same in every language.
import type { IconId } from './notes/icons.ts';
export interface Environment { id: 'courses' | 'library' | 'museum' | 'code' | 'notes' | 'home'; href: string; icon: IconId; name?: string }
export const ENVIRONMENTS: readonly Environment[] = [
  { id: 'courses', href: '/cursos/', icon: 'courses' },
  { id: 'library', href: '/biblioteca/', icon: 'library' },
  { id: 'museum', href: '/museu/', icon: 'column' },
  { id: 'code', href: '/code/', icon: 'pcode', name: 'PCode' },
  { id: 'notes', href: '/notes/', icon: 'notes', name: 'Notes+' },
  { id: 'home', href: '/', icon: 'home', name: 'Paulex Edu' },
];
