import { MAQUETTES } from './catalogue';
import credits from './credits.json';
import { decoder, type Maquette } from './fichier';
import type { ModeleGlb } from './gltf';
import { construire } from './papier';

/**
 * Pays qui ont une maquette : modèle libre importé (credits.json, 16/11) ou maquette écrite à la main (catalogue.ts). Les clés
 * « CCA3:QID » de credits.json sont des monuments de plus (18/11, pour le mode Monument) : pas des pays.
 */
export const PAYS_MAQUETTES = [...new Set([...Object.keys(credits).filter((k) => /^[A-Z]{3}$/.test(k)), ...Object.keys(MAQUETTES)])];

const lireUrl = async (url: string): Promise<ArrayBuffer> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`maquette : HTTP ${r.status} sur ${url}`);
  return r.arrayBuffer();
};

/** `glb` : modèle gardé tel quel (`public/monuments/<CCA3>.glb`, gltf.ts) ; sinon repeint en papier (`.bin`, fichier.ts). */
type Importes = Record<string, { pli?: number; contour?: number; glb?: boolean; tourne?: number }>;

/**
 * Maquette de `cca3` : le modèle importé s'il y en a un (`importes`, `public/monuments/<CCA3>.bin`), sinon celle du catalogue ;
 * `null` sans maquette.
 */
export async function chargerMaquette(cca3: string, lire: (url: string) => Promise<ArrayBuffer> = lireUrl, importes: Importes = credits as Importes, glb = async (url: string): Promise<ModeleGlb['objet']> => (await import('./lire-glb')).chargerGlb(url)): Promise<Maquette | ModeleGlb | null> {
  const c = importes[cca3];
  const reglages = { ...(c?.pli ? { pli: c.pli } : {}), ...(c?.contour !== undefined ? { contour: c.contour } : {}) };
  if (c?.glb) return { objet: await glb(`${import.meta.env.BASE_URL}monuments/${cca3}.glb`), tourne: c.tourne ?? 0, ...reglages };
  if (c) return { ...decoder(await lire(`${import.meta.env.BASE_URL}monuments/${cca3}.bin`)), ...reglages };
  const pieces = MAQUETTES[cca3];
  return pieces ? construire(pieces()) : null;
}
