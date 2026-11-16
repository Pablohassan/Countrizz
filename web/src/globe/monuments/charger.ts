import { MAQUETTES } from './catalogue';
import credits from './credits.json';
import { decoder, type Maquette } from './fichier';
import { construire } from './papier';

/** Pays qui ont une maquette : modèle libre importé (credits.json, 16/11) ou maquette écrite à la main (catalogue.ts). */
export const PAYS_MAQUETTES = [...new Set([...Object.keys(credits), ...Object.keys(MAQUETTES)])];

const lireUrl = async (url: string): Promise<ArrayBuffer> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`maquette : HTTP ${r.status} sur ${url}`);
  return r.arrayBuffer();
};

type Importes = Record<string, { pli?: number; contour?: number }>;

/**
 * Maquette de `cca3` : le modèle importé s'il y en a un (`importes`, `public/monuments/<CCA3>.bin`), sinon celle du catalogue ;
 * `null` sans maquette.
 */
export async function chargerMaquette(cca3: string, lire: (url: string) => Promise<ArrayBuffer> = lireUrl, importes: Importes = credits as Importes): Promise<Maquette | null> {
  const c = importes[cca3];
  if (c) return { ...decoder(await lire(`${import.meta.env.BASE_URL}monuments/${cca3}.bin`)), ...(c.pli ? { pli: c.pli } : {}), ...(c.contour ? { contour: c.contour } : {}) };
  const pieces = MAQUETTES[cca3];
  return pieces ? construire(pieces()) : null;
}
