import type { Niveau } from './types';

/** Ce qu'il faut d'un `Storage` (localStorage, ou un double en test). */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const PREF_KEYS = {
  name: 'countrizz:name', lang: 'countrizz:lang', vibrations: 'countrizz:vibrations', sounds: 'countrizz:sons',
  /** Dernier niveau choisi (spec 2026-12-09) : marqué au choix du niveau, record affiché sur chaque mode. Trois niveaux (31/12). */
  niveau: 'countrizz:niveau3',
  /** Le choix d'avant les trois niveaux, lu seulement : son « facile » désignait les règles du Normal d'aujourd'hui. */
  niveauAvant: 'countrizz:niveau',
  /** « Plus tard » sur l'invitation à installer : on ne la remontre pas. */
  installLater: 'countrizz:installer-plus-tard',
  /** Caches déjà remplis d'avance (appli installée) : la liste des noms, pour ne pas recommencer. */
  preloaded: 'countrizz:precharge',
} as const;

/**
 * Niveau marqué à l'ouverture : le dernier choisi (`pref`) ; sinon celui d'avant les trois niveaux (`avant` : l'ancien Facile
 * avait les règles du Normal) ; sinon Difficile pour qui a des records d'avant les niveaux (spec 2026-12-09 : sa table est
 * celle du Difficile), Facile pour un nouveau joueur (31/12 : le Difficile marqué d'office le poussait vers le plus dur).
 */
export function niveauInitial(pref: string | null, avant: string | null, recordsDifficile: boolean): Niveau {
  if (pref === 'facile' || pref === 'normal' || pref === 'difficile') return pref;
  if (avant === 'facile') return 'normal';
  if (avant === 'difficile') return 'difficile';
  return recordsDifficile ? 'difficile' : 'facile';
}

/** Nom du joueur : 12 caractères au plus (spec 2A §3, accueil). */
export const NAME_MAX = 12;

/** Graphèmes (un émoji avec modificateur compte pour un) : on ne coupe jamais au milieu. */
const graphemes = (s: string): string[] => Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s), (g) => g.segment);

/** Les `n` premiers caractères visibles de `s` (un émoji composé n'est jamais coupé). */
export const truncateGraphemes = (s: string, n: number): string => graphemes(s).slice(0, n).join('');

export function normalizeName(input: string, fallback: string): string {
  const clean = input.replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  return truncateGraphemes(clean, NAME_MAX).trim();
}

export function readPref(storage: KeyValueStorage | null, key: string): string | null {
  try { return storage?.getItem(key) ?? null; } catch { return null; }
}

export function writePref(storage: KeyValueStorage | null, key: string, value: string): boolean {
  if (!storage) return false;
  try { storage.setItem(key, value); return true; } catch { return false; }
}
