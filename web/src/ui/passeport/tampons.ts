// La table des tampons des 197 pays (`npm run tampons` : scripts/tampons/generer.ts, relue avant d'entrer dans le jeu).
import type { TamponDef } from './tampon';
import table from './tampons.json';

export { SCHENGEN } from './schengen';

const TABLE = table as Record<string, TamponDef>;

/** Le tampon d'un pays ; repli générique pour un pays absent de la table. */
export function tamponDe(cca3: string): TamponDef {
  return TABLE[cca3] ?? { famille: 'police', titre: cca3, mot: 'ENTRY', motLatin: 'ENTRY', lieu: 'IMMIGRATION', encre: '#1d5fa8' };
}
