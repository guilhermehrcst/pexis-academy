// The Home's demonstration of Notes+ as data: when each scene starts, where the parabola is at any moment, and the triangle of the
// laboratory.
// Pure: the player (src/scripts/home/demo.ts) turns it into animations, and the tests read it as it is.
import type { IconId } from '../notes/icons.ts';
import { parabola } from '../notes/sim.ts';
import type { AreaId } from '../taxonomy.ts';

/** `at` and `until`: a scene plays from one to the other, and there it stays, with everything told. The first plays by itself when the
 *  window is seen, and is brief; the others are asked for.
 *  `hue`: the colour of the wall while the scene is on. It tells one tool from the next; the lesson shown is always of Matemática. */
export interface Scene { id: string; label: string; says: string; at: number; until: number; hue: AreaId; icon: IconId }

/** In milliseconds. The eight tools of the brief, in its order; any of them can be opened from the wall. */
export const SCENES = [
  { id: 'planejamento', label: 'Planejamento', says: 'Diga quanto tempo você tem e a semana se organiza.', at: 0, until: 2800, hue: 'matematica', icon: 'plan' },
  { id: 'aulas', label: 'Aulas', says: 'A aula é texto para ler, com fórmulas de verdade.', at: 5600, until: 8150, hue: 'linguagens', icon: 'courses' },
  { id: 'anotacoes', label: 'Anotações', says: 'Digite ou escreva à mão ao lado da aula.', at: 9200, until: 17400, hue: 'humanas', icon: 'notes' },
  { id: 'graficos', label: 'Gráficos', says: 'Arraste o vértice: as raízes se juntam, somem ou se afastam.', at: 17600, until: 22110, hue: 'tecnologia', icon: 'graph' },
  { id: 'desafios', label: 'Desafios', says: 'Teste a ideia com um desafio e veja a resolução.', at: 22600, until: 26300, hue: 'idiomas', icon: 'challenge' },
  { id: 'laboratorio', label: 'Laboratório', says: 'Nove modelos para mexer, cada um com uma missão.', at: 28000, until: 32300, hue: 'natureza', icon: 'lab' },
  { id: 'revisao', label: 'Revisão', says: 'O que você errou volta no dia certo.', at: 33400, until: 36950, hue: 'linguagens', icon: 'review' },
  { id: 'progresso', label: 'Progresso', says: 'O que você fez aparece no andamento da semana.', at: 38000, until: 40500, hue: 'matematica', icon: 'home' },
] as const satisfies readonly Scene[];
export const TOTAL = 42500;
/** Where a scene begins, by its name: the player counts from here. */
export const from = (id: (typeof SCENES)[number]['id']): number => SCENES.find((s) => s.id === id)!.at;

/** The laboratory's own stage: 480 by 340, 34 to the unit (src/scripts/notes/labs.ts). */
export const STAGE = { width: 480, height: 340, unit: 34 } as const;
export const px = (x: number): number => STAGE.width / 2 + x * STAGE.unit;
export const py = (y: number): number => STAGE.height / 2 - y * STAGE.unit;

/** Where the hand takes the vertex, and when it rests there. */
export const PATH = [
  { at: 19300, x: 0.5, y: -2 },
  { at: 20300, x: 1, y: 0 },
  { at: 20700, x: 1, y: 0 },
  { at: 21700, x: 1, y: -4 },
] as const;

const ease = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export interface Moment { at: number; x: number; y: number; roots: number[] }
/** The whole gesture, close enough together that straight lines between samples look like a curve. */
export function gesture(step = 60): Moment[] {
  const out: Moment[] = [];
  for (let i = 1; i < PATH.length; i++) {
    const [from, to] = [PATH[i - 1]!, PATH[i]!];
    for (let at = from.at; at < to.at; at += step) {
      const t = ease((at - from.at) / (to.at - from.at));
      const [x, y] = [from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t];
      out.push({ at, x, y, roots: parabola(1, x, y).roots });
    }
  }
  const end = PATH.at(-1)!;
  out.push({ at: end.at, x: end.x, y: end.y, roots: parabola(1, end.x, end.y).roots });
  return out;
}

/** What the laboratory says at each rest, as it says it. */
export const READINGS = [
  { from: 0, text: 'f(x) = x² − x − 1,75. Δ = 8: duas raízes, −0,91 e 1,91.' },
  { from: 20300, text: 'f(x) = x² − 2x + 1. Δ = 0: uma raiz só, 1.' },
  { from: 21700, text: 'f(x) = x² − 2x − 3. Δ = 16: duas raízes, −1 e 3.' },
] as const;

/** The curve with its vertex at the origin of the stage: moved, never redrawn. */
export const CURVE = Array.from({ length: 81 }, (_, i) => { const x = -4 + i / 10; return `${i ? 'L' : 'M'}${(x * STAGE.unit).toFixed(1)} ${(-(x ** 2) * STAGE.unit).toFixed(1)}`; }).join('');

/** The laboratory's "Três quadrados" (src/scripts/notes/labs.ts), at its own scale: the legs of a triangle, and when the hand makes them so.
 *  The last is the mission done: a hypotenuse of exactly 5. */
export const TRIANGLE = { unit: 17, x: 180, y: 224 } as const;
export const LEGS = [
  { at: 28000, a: 5, b: 2, says: '5² + 2² = 25 + 4 = 29. A hipotenusa mede √29 ≈ 5,39.' },
  { at: 29700, a: 4, b: 2, says: '4² + 2² = 16 + 4 = 20. A hipotenusa mede √20 ≈ 4,47.' },
  { at: 31400, a: 4, b: 3, says: '4² + 3² = 16 + 9 = 25. A hipotenusa mede √25 = 5.' },
] as const;
/** The square on the hypotenuse is the unit square turned and stretched: its corner is the end of one leg, its sides cross the other. */
export const tilted = (a: number, b: number): string => { const u = TRIANGLE.unit; return `matrix(${b * u}, ${-a * u}, ${-a * u}, ${-b * u}, ${TRIANGLE.x + a * u}, ${TRIANGLE.y})`; };

/** What the hand writes in the notes, in one line each: an axis, the curve, a ring round its lowest point, and an arrow to it. */
export const INK = [
  { d: 'M14 74C62 71 118 76 168 72', lasts: 420 },
  { d: 'M40 16C52 52 66 101 92 102C117 102 130 53 143 17', lasts: 760 },
  { d: 'M92 91C104 90 107 112 92 113C78 113 79 92 95 91', lasts: 420 },
  { d: 'M176 105C156 110 132 109 112 104M121 97C118 100 115 102 111 104C115 106 119 109 122 112', lasts: 480 },
] as const;
