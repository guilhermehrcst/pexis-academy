// The nine tools of Notes+ on the Home: one subject, functions, followed from the plan to the review, so what is shown is how
// they connect and not nine separate things. The order is the order the line visits them.
import type { IconId } from '../notes/icons.ts';
import { routes } from '../routes.ts';

export interface Tool { id: string; name: string; icon: IconId; href: string; says: string; at: readonly [number, number] }

/** The board the ring is drawn on. */
export const BOARD = { width: 1080, height: 600 } as const;

export const TOOLS: readonly Tool[] = [
  { id: 'planejamento', name: 'Planejamento', icon: 'plan', href: routes.plan, says: 'A semana reserva a terça para a aula de Funções.', at: [270, 92] },
  { id: 'cursos', name: 'Cursos', icon: 'courses', href: routes.notesCourses, says: 'A aula de Funções abre no curso de Matemática.', at: [545, 44] },
  { id: 'laboratorio', name: 'Laboratório', icon: 'lab', href: routes.lab, says: 'Você move o vértice e vê as raízes mudarem.', at: [835, 100] },
  { id: 'anotacoes', name: 'Anotações', icon: 'notes', href: routes.pages, says: 'O que você entendeu vira uma página ao lado da aula.', at: [980, 290] },
  { id: 'desafios', name: 'Desafios', icon: 'challenge', href: routes.challenges, says: 'Oito questões de Funções, com dicas antes da resolução.', at: [850, 492] },
  { id: 'revisao', name: 'Revisão', icon: 'review', href: routes.review, says: 'O que você errou volta em alguns dias.', at: [590, 556] },
  { id: 'simulados', name: 'Simulados', icon: 'exam', href: routes.mockExam, says: 'Funções aparece misturada aos outros assuntos.', at: [325, 508] },
  { id: 'foco', name: 'Sessões de foco', icon: 'focus', href: routes.focus, says: 'Um cronômetro, um assunto e mais nada na tela.', at: [112, 398] },
  { id: 'biblioteca', name: 'Biblioteca', icon: 'library', href: routes.notesLibrary, says: 'A ficha de Funções fica à mão quando a dúvida volta.', at: [100, 214] },
];

const STEPS = 24;
/** One closed line through every tool, and how far along it, from 0 to 1, each one is. */
export function ring(points: readonly (readonly [number, number])[] = TOOLS.map((t) => t.at)): { d: string; stops: number[] } {
  const n = points.length;
  const line: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [points[(i + n - 1) % n]!, points[i]!, points[(i + 1) % n]!, points[(i + 2) % n]!];
    for (let s = 0; s < STEPS; s++) {
      const t = s / STEPS;
      const on = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t ** 2 + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t ** 3);
      line.push([on(0), on(1)]);
    }
  }
  let run = 0;
  const along = line.map((p, i) => { if (i) run += Math.hypot(p[0] - line[i - 1]![0], p[1] - line[i - 1]![1]); return run; });
  const total = run + Math.hypot(line[0]![0] - line.at(-1)![0], line[0]![1] - line.at(-1)![1]);
  return { d: `M${line.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`, stops: points.map((_, i) => along[i * STEPS]! / total) };
}
