import { describe, expect, it } from 'vitest';
import { prochesDe } from '../../lib/proches';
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
