import { describe, expect, it } from 'vitest';
import { casesDe, graineDu, jourDe, modeDu, ouvrirDefis, texteDefi } from './defi';
import type { KeyValueStorage } from './prefs';

describe('défi du jour (spec 2026-12-04 §5)', () => {
  it('jour local AAAA-MM-JJ', () => {
    expect(jourDe(new Date(2026, 11, 4, 23, 59))).toBe('2026-12-04');
    expect(jourDe(new Date(2027, 0, 9, 0, 1))).toBe('2027-01-09');
  });
  it('graine : même jour, même graine ; jours différents, graines différentes', () => {
    expect(graineDu('2026-12-04')).toBe(graineDu('2026-12-04'));
    const g = new Set(Array.from({ length: 365 }, (_, i) => graineDu(jourDe(new Date(2027, 0, 1 + i)))));
    expect(g.size).toBe(365);
  });
  it('le mode tourne chaque jour : Drapeau, Pays, Capitale depuis le 1er janvier 2026', () => {
    expect(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04'].map(modeDu)).toEqual(['flag', 'country', 'capital', 'flag']);
    expect(modeDu('2026-12-04')).toBe(['flag', 'country', 'capital'][337 % 3]);
  });
  it('cases : une par manche, ⬜ pour les manches non répondues', () => {
    expect(casesDe([{ cca3: 'A', ok: true }, { cca3: 'B', ok: false }])).toBe('🟩🟥⬜⬜⬜⬜⬜⬜⬜⬜');
  });
  it('texte à partager, en français et en anglais', () => {
    const r = { jour: '2026-12-04', mode: 'capital' as const, score: 80, bonnes: 8, cases: '🟩🟩🟥🟩🟩🟩🟥🟩🟩🟩' };
    expect(texteDefi(r, 'fr', 'Capitale')).toBe('Countrizz · Défi du 4 décembre · Capitale\n🟩🟩🟥🟩🟩🟩🟥🟩🟩🟩\n80 points · 8/10');
    expect(texteDefi(r, 'en', 'Capital')).toBe('Countrizz · Daily challenge, December 4 · Capital\n🟩🟩🟥🟩🟩🟩🟥🟩🟩🟩\n80 points · 8/10');
  });
  it('résultat gardé par jour ; corrompu ou d’un autre jour : rien', () => {
    const data = new Map<string, string>();
    const s: KeyValueStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
    const r = { jour: '2026-12-04', mode: 'flag' as const, score: 30, bonnes: 3, cases: '🟩🟩🟩⬜⬜⬜⬜⬜⬜⬜' };
    ouvrirDefis(s).ecrire(r);
    expect(ouvrirDefis(s).lire('2026-12-04')).toEqual(r);
    expect(ouvrirDefis(s).lire('2026-12-05')).toBeNull();
    data.set('countrizz:defi', '{oups');
    expect(ouvrirDefis(s).lire('2026-12-04')).toBeNull();
    expect(ouvrirDefis(null).lire('2026-12-04')).toBeNull();
  });
});
