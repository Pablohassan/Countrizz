import { describe, expect, it } from 'vitest';
import { NAME_MAX, niveauInitial, normalizeName, PREF_KEYS, readPref, writePref } from './prefs';

describe('nom du joueur', () => {
  it('12 caractères au plus, espaces nettoyés, nom par défaut si vide', () => {
    expect(NAME_MAX).toBe(12);
    expect(normalizeName('  Lina  ', 'Globetrotteur')).toBe('Lina');
    expect(normalizeName('Jean   Pierre', 'X')).toBe('Jean Pierre');
    expect(normalizeName('Maximilienne-Augustine', 'X')).toBe('Maximilienne');
    expect(normalizeName('   ', 'Globetrotteur')).toBe('Globetrotteur');
  });
  it('coupé par caractère visible : un émoji n\'est jamais coupé en deux', () => {
    const name = normalizeName('🌍🌍🌍🌍🌍🌍🌍🌍🌍🌍🌍🌍🌍', 'X');
    expect(Array.from(name)).toHaveLength(12);
    expect(name).toBe('🌍'.repeat(12));
    expect(normalizeName('Zoé👍🏽abcdefghij', 'X')).toBe('Zoé👍🏽abcdefgh');
  });
});

describe('préférences', () => {
  it('lecture et écriture ; stockage absent ou qui lève : null / false, jamais d\'exception', () => {
    const data = new Map<string, string>();
    const s = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } };
    expect(writePref(s, PREF_KEYS.lang, 'en')).toBe(true);
    expect(readPref(s, PREF_KEYS.lang)).toBe('en');
    const broken = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); }, removeItem: () => {} };
    expect(readPref(broken, PREF_KEYS.name)).toBeNull();
    expect(writePref(broken, PREF_KEYS.name, 'A')).toBe(false);
    expect(readPref(null, PREF_KEYS.name)).toBeNull();
  });
});

describe('niveau marqué à l\'ouverture', () => {
  it('le dernier choisi ; sinon celui d\'avant les trois niveaux (l\'ancien Facile avait les règles du Normal) ; sinon Difficile pour qui y a des records, Facile pour un nouveau joueur (31/12)', () => {
    expect(niveauInitial('facile', 'difficile', true)).toBe('facile');
    expect(niveauInitial('normal', null, false)).toBe('normal');
    expect(niveauInitial('difficile', 'facile', false)).toBe('difficile');
    expect(niveauInitial(null, 'facile', true)).toBe('normal');
    expect(niveauInitial(null, 'difficile', false)).toBe('difficile');
    expect(niveauInitial(null, null, true)).toBe('difficile');
    expect(niveauInitial(null, null, false)).toBe('facile');
    expect(niveauInitial('nimporte', 'nimporte', false)).toBe('facile');
    // le choix des trois niveaux a sa clé : l'ancienne garde ses valeurs d'avant, où « facile » voulait dire Normal
    expect(PREF_KEYS.niveauAvant).toBe('countrizz:niveau');
    expect(PREF_KEYS.niveau).not.toBe(PREF_KEYS.niveauAvant);
  });
});
