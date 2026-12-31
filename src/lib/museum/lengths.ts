// How long they were. The first four as published by W. D. Matthew in 1915, in feet and inches; the last is an estimate (OpenStax, Biology 2e).
const feet = (ft: number, inches = 0): number => (ft * 12 + inches) * 0.0254;
export const LENGTHS = [
  { name: 'Allosaurus', metres: feet(34, 2) }, { name: 'Tyrannosaurus', metres: feet(47) }, { name: 'Brontosaurus', metres: feet(66, 8) }, { name: 'Diplodocus', metres: feet(87) }, { name: 'Argentinosaurus', metres: 40 },
] as const;
