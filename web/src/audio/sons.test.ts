import { describe, expect, it } from 'vitest';
import { createSons, sonsOn, tauxVol, ticAJouer, type Moteur } from './sons';

/** Un moteur qui note ce qu'on lui demande ; `pret` : le son est permis (un geste a eu lieu). */
function moteur(pret = true) {
  const charges: string[] = [], lances: { url: string; delaiS: number; debutS: number; taux: number; gainDb: number }[] = [];
  const arrets: number[] = [];
  const m: Moteur = {
    pret: () => pret,
    deverrouiller: () => { pret = true; },
    charger: async (url) => { charges.push(url); return url; },
    lancer: (t, o) => { lances.push({ url: t as string, ...o }); return { arreter: (f) => { arrets.push(f ?? -1); } }; },
  };
  return { m, charges, lances, arrets };
}
const attendre = () => new Promise((r) => setTimeout(r, 0));

describe('sons du jeu', () => {
  it('jouer lit /sons/<nom>.m4a, chargé une seule fois', async () => {
    const { m, charges, lances } = moteur();
    const s = createSons(m, true, () => 0.5);
    s.jouer('juste'); s.jouer('juste');
    await attendre();
    expect(charges).toEqual(['/sons/juste.m4a']);
    expect(lances).toHaveLength(2);
    expect(lances[0]).toMatchObject({ url: '/sons/juste.m4a', delaiS: 0, debutS: 0, taux: 1, gainDb: 0 });
  });

  it('réglage « Sons » coupé : rien ne part, rien ne se charge', async () => {
    const { m, charges, lances } = moteur();
    const s = createSons(m, false);
    s.jouer('tampon');
    await attendre();
    expect(lances).toHaveLength(0);
    expect(charges).toHaveLength(0);
    s.setEnabled(true); s.jouer('tampon'); await attendre();
    expect(lances).toHaveLength(1);
  });

  it('un bruitage ne sonne jamais deux fois pareil : ±0,5 demi-ton, ±1,5 dB', async () => {
    const { m, lances } = moteur();
    const tirages = [0, 1, 1, 0];
    const s = createSons(m, true, () => tirages.shift()!);
    s.jouer('tampon'); s.jouer('tampon');
    await attendre();
    expect(lances[0]!.taux).toBeCloseTo(2 ** (-0.5 / 12), 6);
    expect(lances[0]!.gainDb).toBeCloseTo(1.5, 6);
    expect(lances[1]!.taux).toBeCloseTo(2 ** (0.5 / 12), 6);
    expect(lances[1]!.gainDb).toBeCloseTo(-1.5, 6);
  });

  it('l’intro et le vol ne varient pas ; le délai et le début demandés passent au moteur', async () => {
    const { m, lances } = moteur();
    const s = createSons(m, true, () => 0);
    s.jouer('intro', { debutS: 4.2 }); s.jouer('vol', { taux: 0.9 }); s.jouer('feutre', { delaiMs: 200, gainDb: -6 });
    await attendre();
    expect(lances[0]).toMatchObject({ debutS: 4.2, taux: 1, gainDb: 0 });
    expect(lances[1]).toMatchObject({ taux: 0.9, gainDb: 0 });
    expect(lances[2]!.delaiS).toBeCloseTo(0.2, 2);   // le chargement est pris sur le délai
    expect(lances[2]!.gainDb).toBeCloseTo(-6 - 1.5, 6);
  });

  it('intro : le début est lu au moment où le son part (le fichier a pu mettre du temps à charger)', async () => {
    const { m, lances } = moteur();
    const s = createSons(m, true);
    let video = 3.0;
    s.jouer('intro', { debutS: () => video });
    video = 3.4;
    await attendre();
    expect(lances[0]!.debutS).toBe(3.4);
  });

  it('sans geste (son pas encore permis) : rien n’est joué en retard ; après le geste, si', async () => {
    const { m, lances } = moteur(false);
    const s = createSons(m, true);
    s.jouer('juste'); await attendre();
    expect(lances).toHaveLength(0);
    s.deverrouiller(); s.jouer('juste'); await attendre();
    expect(lances).toHaveLength(1);
  });

  it('arrêter une lecture : fondu demandé au moteur, même si elle n’a pas encore démarré', async () => {
    const { m, arrets, lances } = moteur();
    const s = createSons(m, true);
    const l = s.jouer('vol'); l.arreter(0.3);
    await attendre();
    expect(lances).toHaveLength(0);
    const l2 = s.jouer('vol'); await attendre(); l2.arreter(0.3);
    expect(arrets).toEqual([0.3]);
  });

  it('vol : le souffle (7,5 s) épouse la durée du vol, borné à ×0,75–×1,3', () => {
    expect(tauxVol(7500)).toBeCloseTo(1, 6);
    expect(tauxVol(9000)).toBeCloseTo(7.5 / 9, 6);
    expect(tauxVol(6300)).toBeCloseTo(7.5 / 6.3, 6);
    expect(tauxVol(1500)).toBe(1.3);
    expect(tauxVol(20000)).toBe(0.75);
    expect(tauxVol(0)).toBe(1.3);
  });

  it('chrono : un tic à chaque seconde des 5 dernières, chrono en marche seulement', () => {
    expect(ticAJouer(6, 5, true)).toBe(true);
    expect(ticAJouer(5, 5, true)).toBe(false);
    expect(ticAJouer(2, 1, true)).toBe(true);
    expect(ticAJouer(1, 0, true)).toBe(false);
    expect(ticAJouer(7, 6, true)).toBe(false);
    expect(ticAJouer(6, 5, false)).toBe(false);
  });

  it('réglage « Sons » : oui par défaut, non seulement si « 0 » est mémorisé', () => {
    expect(sonsOn(null)).toBe(true);
    expect(sonsOn('1')).toBe(true);
    expect(sonsOn('0')).toBe(false);
  });
});
