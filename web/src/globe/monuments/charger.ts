import { MAQUETTES } from './catalogue';
import credits from './credits.json';
import { decoder, type Maquette } from './fichier';
import type { ModeleGlb } from './gltf';
import lieux from './lieux.json';
import { construire } from './papier';

/** `glb` : modèle gardé tel quel (`public/monuments/<CCA3>.glb`, gltf.ts) ; sinon repeint en papier (`.bin`, fichier.ts). */
type Importes = Record<string, { pli?: number; contour?: number; glb?: boolean; tourne?: number; nom?: string; coord?: number[] }>;

/**
 * Monuments de `cca3` : le principal (modèle importé ou maquette du catalogue), puis ceux en plus (clés « CCA3:QID » de
 * credits.json, 18/11 ; trois au plus par pays).
 */
export function monumentsDe(cca3: string, importes: Importes = credits as Importes): string[] {
  const principal = importes[cca3] || MAQUETTES[cca3] ? [cca3] : [];
  return [...principal, ...Object.keys(importes).filter((k) => k.startsWith(`${cca3}:`))];
}

/** Un monument de `cca3` tiré au hasard (test des 75 monuments, 20/11 : chaque révélation peut montrer l'un d'eux) ; `null` sans monument. */
export function tirerMonument(cca3: string, hasard: () => number = Math.random, importes: Importes = credits as Importes): string | null {
  const tous = monumentsDe(cca3, importes);
  return tous.length ? tous[Math.min(tous.length - 1, Math.floor(hasard() * tous.length))]! : null;
}

/** Nom et position d'un monument : ceux des crédits pour un monument en plus, ceux de lieux.json pour le principal. */
export function lieuDe(cle: string, importes: Importes = credits as Importes): { nom: string; coord: number[] | null } | null {
  const c = importes[cle];
  if (cle.includes(':')) return c?.nom && c.coord ? { nom: c.nom, coord: c.coord } : null;
  return (lieux as Record<string, { nom: string; coord: number[] | null }>)[cle] ?? null;
}

/** Pays qui ont au moins un monument : principal (importé ou du catalogue) ou en plus seulement. */
export const PAYS_MAQUETTES = [...new Set([...Object.keys(credits).map((k) => k.slice(0, 3)), ...Object.keys(MAQUETTES)])];

const lireUrl = async (url: string): Promise<ArrayBuffer> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`maquette : HTTP ${r.status} sur ${url}`);
  return r.arrayBuffer();
};

/**
 * Maquette du monument `cle` (« CCA3 » ou « CCA3:QID ») : le modèle importé s'il y en a un (`importes`,
 * `public/monuments/<CCA3>[-<QID>].bin|glb`), sinon celle du catalogue ; `null` sans maquette.
 */
export async function chargerMaquette(cle: string, lire: (url: string) => Promise<ArrayBuffer> = lireUrl, importes: Importes = credits as Importes, glb = async (url: string): Promise<ModeleGlb['objet']> => (await import('./lire-glb')).chargerGlb(url)): Promise<Maquette | ModeleGlb | null> {
  const c = importes[cle], fichier = cle.replace(':', '-');
  const reglages = { ...(c?.pli ? { pli: c.pli } : {}), ...(c?.contour !== undefined ? { contour: c.contour } : {}) };
  if (c?.glb) return { objet: await glb(`${import.meta.env.BASE_URL}monuments/${fichier}.glb`), tourne: c.tourne ?? 0, ...reglages };
  if (c) return { ...decoder(await lire(`${import.meta.env.BASE_URL}monuments/${fichier}.bin`)), ...reglages };
  const pieces = MAQUETTES[cle];
  return pieces ? construire(pieces()) : null;
}
