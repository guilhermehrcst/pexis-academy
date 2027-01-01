// The six drawings of "O que você quer aprender?" as strokes in the order they are made, on a 200 grid, in the hand of the Traço and
// of the sidebar's icons: one pen, round ends, never filled. Original, drawn for these cards.
//   A stroke is drawn from its start, or grows from a point; `at` and `lasts` are in milliseconds, and the whole of a drawing
// ends within 1.2 seconds, the longest an illustration has. Without script, or with less motion, all of it is there.
//   Played by src/scripts/home/areas.ts: whole when the card is first seen, and one gesture of it when it is pointed at.
import type { AreaId } from '../taxonomy.ts';

export interface Stroke {
  d: string; at: number; lasts: number;
  /** What it does instead of being drawn: grows from a point, stands up from a line, turns about a point into its place, or goes along
   *  another stroke (`along`, its index) while that one is drawn. */
  how?: 'grow' | 'rise' | 'turn' | 'travel'; from?: readonly [number, number]; by?: number; along?: number;
  /** What it does when the card is pointed at: one small gesture over the whole drawing, which stays where it is. */
  again?: Again;
}
/** Drawn once more, along its line once more, or leaning `by` degrees about a point and back; `settles`: also as the drawing ends. */
export type Again = { how: 'draw' | 'travel' } | { how: 'lean'; by: number; about: readonly [number, number]; after?: number; settles?: true };

export const DISCIPLINES: Readonly<Record<AreaId, readonly Stroke[]>> = {
  /** Two axes, and a curve that never stops climbing, with the point that goes up by it. */
  matematica: [
    { d: 'M44 20C41 72 43 128 45 182', at: 0, lasts: 260 },
    { d: 'M20 158C76 155 130 157 184 154', at: 90, lasts: 260 },
    { d: 'M24 146C62 145 92 136 114 112C136 88 148 58 160 26', at: 300, lasts: 760 },
    { d: 'M152 26C152 15 169 15 169 26C169 37 152 37 152 26', at: 300, lasts: 760, how: 'travel', along: 2, again: { how: 'travel' } },
  ],
  /** One stroke of a pen, from the first loop to the last, and the line it rests on. */
  linguagens: [
    { d: 'M12 122C32 124 58 92 62 54C64 26 42 26 40 56C37 96 46 130 66 130C88 130 104 96 108 60C110 34 90 34 88 62C85 98 94 132 116 132C138 132 152 102 156 78C158 60 178 62 172 84C166 106 158 128 188 122', at: 0, lasts: 900 },
    { d: 'M26 164C74 157 124 160 174 154', at: 760, lasts: 340, again: { how: 'draw' } },
  ],
  /** The stem, then a leaf, then the other, each opening from where it is held; then the tips give a little, as in a breeze. */
  natureza: [
    { d: 'M52 186C62 158 76 132 98 108', at: 0, lasts: 320 },
    { d: 'M98 108C66 74 94 26 170 18C182 90 148 140 98 108', at: 260, lasts: 520, how: 'grow', from: [98, 108], again: { how: 'lean', by: 7, about: [98, 108], settles: true } },
    { d: 'M98 108C120 80 140 54 160 30M114 88C113 76 111 66 107 56M132 67C144 70 152 70 162 67', at: 640, lasts: 420, again: { how: 'lean', by: 7, about: [98, 108], settles: true } },
    { d: 'M70 146C44 148 24 132 20 106C46 100 68 118 70 146', at: 480, lasts: 460, how: 'grow', from: [70, 146], again: { how: 'lean', by: -8, about: [70, 146], after: 90, settles: true } },
  ],
  /** The ground, the columns that stand up, and two beams that lift into a roof. */
  humanas: [
    { d: 'M18 176C72 172 128 174 182 171M32 160C78 157 124 158 168 156', at: 0, lasts: 280 },
    { d: 'M52 156C51 132 52 110 51 88M84 156C83 132 85 110 84 87M116 155C117 132 115 110 116 87M148 155C147 132 149 110 148 86', at: 180, lasts: 460, how: 'rise', from: [100, 156] },
    { d: 'M34 84C78 81 122 82 166 80', at: 520, lasts: 220 },
    { d: 'M34 80C56 64 78 48 101 30', at: 640, lasts: 460, how: 'turn', from: [34, 80], by: 36, again: { how: 'lean', by: -9, about: [34, 80] } },
    { d: 'M166 77C144 60 124 46 101 30', at: 640, lasts: 460, how: 'turn', from: [166, 77], by: -36, again: { how: 'lean', by: 9, about: [166, 77] } },
  ],
  /** The signs of code, and then what they build: things connected. */
  tecnologia: [
    { d: 'M66 34C50 48 36 60 20 74C36 88 52 102 68 118', at: 0, lasts: 300 },
    { d: 'M116 24C108 60 96 94 86 128', at: 160, lasts: 260 },
    { d: 'M134 34C150 48 166 60 182 74C166 88 150 102 134 118', at: 280, lasts: 300 },
    { d: 'M42 164C42 153 25 153 25 164C25 175 42 175 42 164M109 172C109 161 92 161 92 172C92 183 109 183 109 172M176 162C176 151 159 151 159 162C159 173 176 173 176 162', at: 560, lasts: 260 },
    { d: 'M44 165C60 169 76 171 90 172M111 171C128 170 142 167 157 164', at: 780, lasts: 320, again: { how: 'draw' } },
  ],
  /** One balloon speaks, the other answers. */
  idiomas: [
    { d: 'M20 68C20 38 50 22 82 24C114 26 134 44 132 70C130 94 104 108 74 106C66 114 56 122 42 128C46 116 46 108 44 100C30 94 20 84 20 68', at: 0, lasts: 380, how: 'grow', from: [42, 128], again: { how: 'lean', by: -6, about: [42, 128], settles: true } },
    { d: 'M48 58C66 55 86 56 104 58M50 76C62 74 74 75 86 76', at: 280, lasts: 260, again: { how: 'lean', by: -6, about: [42, 128], settles: true } },
    { d: 'M148 82C172 86 186 100 184 122C183 134 178 142 170 148C169 156 170 166 176 176C162 174 152 168 144 160C118 164 92 154 84 132', at: 520, lasts: 380, how: 'grow', from: [176, 176], again: { how: 'lean', by: 6, about: [176, 176], after: 220, settles: true } },
    { d: 'M112 134C126 131 142 132 156 134', at: 840, lasts: 240, again: { how: 'lean', by: 6, about: [176, 176], after: 220, settles: true } },
  ],
};
