/** BÊTA (28/11) : les deux publics du mode Monuments (ModeMonument.tsx) et leur temps par monument. */
export type Public = 'enfant' | 'adulte';
export const TEMPS: Record<Public, number> = { enfant: 30_000, adulte: 20_000 };
