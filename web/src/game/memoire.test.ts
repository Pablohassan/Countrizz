import { describe, expect, it } from 'vitest';
import { memoireVide, noter, ouvrirMemoires, poids } from './memoire';
import type { KeyValueStorage } from './prefs';

const apres = (questions: number, cca3: string, ok: boolean) => {
  let m = noter(memoireVide(), cca3, ok);
  for (let i = 0; i < questions; i++) m = noter(m, `X${i}`, true);
  return m;
};

class Stock implements KeyValueStorage {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

describe('poids d’un pays (spec 2026-12-04 §2)', () => {
  it('jamais vu : 1', () => expect(poids(memoireVide(), 'FRA')).toBe(1));
  it('vu à l’instant : presque nul (0,005)', () => expect(poids(apres(0, 'FRA', true), 'FRA')).toBeCloseTo(0.005));
  it('remonte comme (a / 150)² : 0,25 après 75 questions, 1 après 150', () => {
    expect(poids(apres(75, 'FRA', true), 'FRA')).toBeCloseTo(0.25);
    expect(poids(apres(150, 'FRA', true), 'FRA')).toBe(1);
    expect(poids(apres(400, 'FRA', true), 'FRA')).toBe(1);
  });
  it('revanche : un pays raté revient à 0,6 dès 20 questions plus tard', () => {
    expect(poids(apres(10, 'FRA', false), 'FRA')).toBeCloseTo(0.005);
    expect(poids(apres(20, 'FRA', false), 'FRA')).toBeCloseTo(0.6);
    expect(poids(apres(20, 'FRA', true), 'FRA')).toBeLessThan(0.05);
  });
  it('réussi après un raté : la revanche s’éteint', () => {
    let m = apres(30, 'FRA', false);
    m = noter(m, 'FRA', true);
    for (let i = 0; i < 25; i++) m = noter(m, `Y${i}`, true);
    expect(poids(m, 'FRA')).toBeLessThan(0.05);
  });
  it('noter ne modifie pas la mémoire reçue', () => {
    const m = memoireVide();
    noter(m, 'FRA', true);
    expect(m).toEqual(memoireVide());
  });
});

describe('mémoires sur le téléphone, une par mode', () => {
  it('relit ce qu’elle a écrit, mode par mode', () => {
    const s = new Stock();
    const ms = ouvrirMemoires(s);
    ms.ecrire('flag', noter(memoireVide(), 'FRA', false));
    expect(ouvrirMemoires(s).lire('flag')).toEqual({ n: 1, vus: { FRA: [0, 1] } });
    expect(ouvrirMemoires(s).lire('capital')).toEqual(memoireVide());
  });
  it('contenu corrompu ou étranger : mémoire vide, entrées invalides écartées', () => {
    const s = new Stock();
    s.setItem('countrizz:vus:country', '{pas du json');
    expect(ouvrirMemoires(s).lire('country')).toEqual(memoireVide());
    s.setItem('countrizz:vus:flag', JSON.stringify({ n: 5, vus: { FRA: [2, 0], BAD: ['x', 1], AUT: [1] } }));
    expect(ouvrirMemoires(s).lire('flag')).toEqual({ n: 5, vus: { FRA: [2, 0] } });
  });
  it('sans stockage, ou stockage qui refuse d’écrire : rien ne plante', () => {
    expect(ouvrirMemoires(null).lire('flag')).toEqual(memoireVide());
    const plein: KeyValueStorage = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
    expect(() => ouvrirMemoires(plein).ecrire('flag', memoireVide())).not.toThrow();
  });
});
