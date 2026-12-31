// The three drawings of the commitments (/sobre/), in the language of the Traço (src/lib/notes/traco.ts): one pen, one weight,
// never filled, on a 200 grid. Original, drawn for that place.
export type CommitmentId = 'acesso' | 'fonte' | 'independencia';
export const COMMITMENT_DRAWINGS: Readonly<Record<CommitmentId, string>> = {
  /** A price tag, the price in sight. */
  acesso: 'M24 94C24 70 28 48 32 28C54 24 76 22 96 24C126 52 154 80 180 110C162 134 140 156 116 176C84 150 54 122 24 94M58 58C58 44 78 44 78 58S58 72 58 58',
  /** A page under the glass. */
  fonte: 'M140 74C140 58 140 42 138 26C102 20 66 20 32 24C28 72 28 122 32 170C46 174 62 174 78 174M56 56C74 54 92 54 112 56M56 84C66 82 76 82 86 84M128 92C154 90 172 108 170 130C168 152 150 164 128 162C106 160 94 144 96 124C98 106 110 94 128 92M156 156C166 166 176 174 186 184',
  /** A boat under its own sail. */
  independencia: 'M16 126C44 130 72 132 100 132C128 132 156 130 184 126C174 146 160 162 144 176C114 180 84 180 56 176C40 162 26 146 16 126M98 132C98 94 100 56 102 18C74 46 54 78 38 112C58 116 78 118 98 118M102 18C130 44 150 76 164 110C144 116 122 118 98 118',
};
