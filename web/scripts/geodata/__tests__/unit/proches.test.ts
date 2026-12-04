import { describe, expect, it } from 'vitest';
import { aMoinsDe, prochesDe } from '../../lib/proches';
import type { PolygonCoords } from '../../lib/geometry';

/** Carré d'un degré de côté, coin sud-ouest en (lng, lat). */
const carre = (lng: number, lat = 0, cote = 1): PolygonCoords[] =>
  [[[[lng, lat], [lng + cote, lat], [lng + cote, lat + cote], [lng, lat + cote], [lng, lat]]]];

const contours = new Map<string, PolygonCoords[]>([
  ['A', carre(0)], ['E', carre(1)], ['B', carre(3)], ['C', carre(10)], ['D', carre(20)],
]);

describe('prochesDe', () => {
  it('met les voisins terrestres en tête, puis les plus proches par la distance entre contours', () => {
    const r = prochesDe(contours, new Map([['A', ['E']]]), { min: 3 });
    expect(r.get('A')).toEqual(['E', 'B', 'C']);
  });

  it('garde tous les voisins terrestres, même au-delà du minimum, triés par distance', () => {
    const r = prochesDe(contours, new Map([['A', ['D', 'E']]]), { min: 1 });
    expect(r.get('A')).toEqual(['E', 'D']);
  });

  it('mesure entre les contours, pas entre les centres : un grand pays proche passe devant un petit pays lointain', () => {
    // G : très large (de 4 à 40° de longitude), son centre est loin de A, mais son bord ouest est à 3° ; P : petit, à 2,5° du bord de A
    const c = new Map<string, PolygonCoords[]>([['A', carre(0)], ['G', carre(4, 0, 36)], ['P', carre(3.5, 0, 0.2)], ['L', carre(60)]]);
    const r = prochesDe(c, new Map(), { min: 2 });
    expect(r.get('A')).toEqual(['P', 'G']);
  });

  it('traverse l’antiméridien', () => {
    const c = new Map<string, PolygonCoords[]>([['X', carre(179)], ['Y', carre(-179.5, 0, 0.4)], ['Z', carre(170)]]);
    expect(prochesDe(c, new Map(), { min: 1 }).get('X')).toEqual(['Y']);
  });
});

describe('aMoinsDe (retour de l’utilisateur, 04/12 : « la distance minimum de 1 500 km n’est pas respectée »)', () => {
  // 1° de longitude à l'équateur ≈ 111,2 km
  it('liste, de part et d’autre, les pays dont les contours sont à moins de `km`, mesurés entre les bords', () => {
    // G : très large, centre à 22° de A (≈ 2 450 km), bord à 3° (≈ 334 km) ; L : bord à 15° (≈ 1 670 km)
    const c = new Map<string, PolygonCoords[]>([['A', carre(0)], ['G', carre(4, 0, 36)], ['L', carre(16)]]);
    const r = aMoinsDe(c, 1500);
    expect(r.get('A')).toEqual(['G']);
    expect(r.get('G')).toEqual(expect.arrayContaining(['A', 'L']));
    expect(r.get('L')).toEqual(['G']);
  });

  it('traverse l’antiméridien', () => {
    const c = new Map<string, PolygonCoords[]>([['X', carre(179)], ['Y', carre(-179.5, 0, 0.4)], ['Z', carre(100)]]);
    const r = aMoinsDe(c, 1500);
    expect(r.get('X')).toEqual(['Y']);
    expect(r.get('Z')).toEqual([]);
  });
});
