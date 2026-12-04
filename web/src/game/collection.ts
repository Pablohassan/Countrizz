import type { KeyValueStorage } from './prefs';

/**
 * La collection de tampons (spec 2026-12-04 §4) : chaque pays réussi au moins une fois, tous modes confondus, d'une partie
 * à l'autre. Stockage absent, refusé ou plein : tenue en mémoire pour la visite.
 */
export interface Collection { lire(): ReadonlySet<string>; ajouter(cca3: string): boolean }

export const CLE_COLLECTION = 'countrizz:collection';

export function ouvrirCollection(storage: KeyValueStorage | null): Collection {
  let pays: Set<string>;
  try {
    const brut: unknown = JSON.parse(storage?.getItem(CLE_COLLECTION) ?? '[]');
    pays = new Set(Array.isArray(brut) ? brut.filter((x): x is string => typeof x === 'string') : []);
  } catch { pays = new Set(); }
  return {
    lire: () => pays,
    ajouter(cca3) {
      if (pays.has(cca3)) return false;
      pays = new Set(pays).add(cca3);
      try { storage?.setItem(CLE_COLLECTION, JSON.stringify([...pays].sort())); } catch { /* gardée pour la visite */ }
      return true;
    },
  };
}
