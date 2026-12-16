import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '../game/prefs';
import { creerStats, STATS_KEY, urlStats, VIE_VISITEUR_MS, visiteur } from './stats';

const memory = (): KeyValueStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: (k) => { data.delete(k); } };
};
let n = 0;
const tirer = () => `id${++n}`;

describe('statistiques de fréquentation (16/12) : un numéro tiré au hasard par appareil, rien d’autre', () => {
  it('le même numéro d’une visite à l’autre ; renouvelé après 13 mois (mesure d’audience exemptée de consentement, CNIL)', () => {
    const s = memory();
    const a = visiteur(s, 1000, tirer);
    expect(visiteur(s, 1000 + 86_400_000, tirer)).toBe(a);
    expect(VIE_VISITEUR_MS).toBe(395 * 86_400_000);
    const b = visiteur(s, 1000 + VIE_VISITEUR_MS + 1, tirer);
    expect(b).not.toBe(a);
    expect(JSON.parse(s.data.get(STATS_KEY)!)).toEqual({ id: b, depuis: 1000 + VIE_VISITEUR_MS + 1 });
  });

  it('stockage absent ou illisible : un numéro pour la visite seulement, sans planter', () => {
    expect(visiteur(null, 1, tirer)).toMatch(/^id\d+$/);
    const s = memory(); s.setItem(STATS_KEY, '{pas du json');
    expect(visiteur(s, 1, tirer)).toMatch(/^id\d+$/);
  });

  it('l’adresse : l’événement, le numéro et quelques champs, encodés', () => {
    expect(urlStats('partie', 'ab12', { mode: 'country', niveau: 'facile' })).toBe('/__stats?e=partie&v=ab12&mode=country&niveau=facile');
    expect(urlStats('fin', 'ab12', { mode: 'flag', score: 120 })).toBe('/__stats?e=fin&v=ab12&mode=flag&score=120');
  });

  it('rien n’est envoyé en développement ni pendant les tests (crochets actifs) ; sinon une requête par événement', () => {
    const envoyees: string[] = [];
    const s = memory();
    creerStats({ actif: false, storage: s, now: () => 5, envoyer: (u) => envoyees.push(u), tirer })('ouverture', {});
    expect(envoyees).toEqual([]);
    expect(s.data.size).toBe(0);
    const stats = creerStats({ actif: true, storage: s, now: () => 5, envoyer: (u) => envoyees.push(u), tirer });
    stats('ouverture', { lang: 'fr' });
    stats('partie', { mode: 'capital' });
    expect(envoyees).toHaveLength(2);
    const id = JSON.parse(s.data.get(STATS_KEY)!).id;
    expect(envoyees).toEqual([`/__stats?e=ouverture&v=${id}&lang=fr`, `/__stats?e=partie&v=${id}&mode=capital`]);
  });
});
