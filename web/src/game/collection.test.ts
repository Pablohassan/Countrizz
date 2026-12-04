import { describe, expect, it } from 'vitest';
import { ouvrirCollection } from './collection';
import type { KeyValueStorage } from './prefs';

const stock = (): KeyValueStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};

describe('collection de tampons (spec 2026-12-04 §4)', () => {
  it('garde chaque pays réussi une fois, d’une visite à l’autre ; dit s’il est nouveau', () => {
    const s = stock();
    const c = ouvrirCollection(s);
    expect(c.ajouter('FRA')).toBe(true);
    expect(c.ajouter('FRA')).toBe(false);
    expect(c.ajouter('JPN')).toBe(true);
    expect([...ouvrirCollection(s).lire()].sort()).toEqual(['FRA', 'JPN']);
  });
  it('contenu corrompu : vide ; entrées non textuelles écartées', () => {
    const s = stock();
    s.setItem('countrizz:collection', 'nope');
    expect(ouvrirCollection(s).lire().size).toBe(0);
    s.setItem('countrizz:collection', JSON.stringify(['FRA', 3, null]));
    expect([...ouvrirCollection(s).lire()]).toEqual(['FRA']);
  });
  it('sans stockage ou stockage plein : tenue en mémoire pour la visite', () => {
    const c = ouvrirCollection(null);
    expect(c.ajouter('FRA')).toBe(true);
    expect(c.lire().has('FRA')).toBe(true);
    const plein: KeyValueStorage = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
    expect(ouvrirCollection(plein).ajouter('FRA')).toBe(true);
  });
});
