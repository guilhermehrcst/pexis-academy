// The Home's demonstration of Notes+ as data: when each scene starts, and where the parabola is at any moment.
// Pure: the player (src/scripts/home/demo.ts) turns it into animations, and the tests read it as it is.
import { parabola } from '../notes/sim.ts';

export interface Scene { id: string; label: string; says: string; at: number }

/** In milliseconds. The eight moments of the brief; every one can be opened from the controls. */
export const SCENES = [
  { id: 'inicio', label: 'Início', says: 'O Notes+ abre no que você tem para estudar.', at: 0 },
  { id: 'cursos', label: 'Cursos', says: 'Escolha um curso. Matemática foi feita aqui.', at: 2600 },
  { id: 'aula', label: 'Aula', says: 'A aula é texto para ler, com fórmulas de verdade.', at: 4900 },
  { id: 'grafico', label: 'Gráfico', says: 'Arraste o vértice: as raízes se juntam, somem ou se afastam.', at: 7600 },
  { id: 'painel', label: 'Painel', says: 'As anotações abrem ao lado, sem sair da aula.', at: 12400 },
  { id: 'nota', label: 'Anotação', says: 'Escreva com as suas palavras. Tudo fica no seu navegador.', at: 14200 },
  { id: 'desafio', label: 'Desafio', says: 'Teste a ideia com um desafio e veja a resolução.', at: 18800 },
  { id: 'progresso', label: 'Progresso', says: 'O que você fez aparece no andamento da semana.', at: 25200 },
] as const satisfies readonly Scene[];
export const TOTAL = 30000;

export const sceneAt = (ms: number): number => Math.max(0, SCENES.findLastIndex((s) => s.at <= ms));

/** The laboratory's own stage: 480 by 340, 34 to the unit (src/scripts/notes/labs.ts). */
export const STAGE = { width: 480, height: 340, unit: 34 } as const;
export const px = (x: number): number => STAGE.width / 2 + x * STAGE.unit;
export const py = (y: number): number => STAGE.height / 2 - y * STAGE.unit;

/** Where the hand takes the vertex, and when it rests there. */
export const PATH = [
  { at: 9000, x: 0.5, y: -2 },
  { at: 10200, x: 1, y: 0 },
  { at: 10700, x: 1, y: 0 },
  { at: 11800, x: 1, y: -4 },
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
  { from: 10200, text: 'f(x) = x² − 2x + 1. Δ = 0: uma raiz só, 1.' },
  { from: 11800, text: 'f(x) = x² − 2x − 3. Δ = 16: duas raízes, −1 e 3.' },
] as const;

/** The curve with its vertex at the origin of the stage: moved, never redrawn. */
export const CURVE = Array.from({ length: 81 }, (_, i) => { const x = -4 + i / 10; return `${i ? 'L' : 'M'}${(x * STAGE.unit).toFixed(1)} ${(-(x ** 2) * STAGE.unit).toFixed(1)}`; }).join('');
