import { describe, expect, it } from 'vitest';
import { empriseDepuis, empriseSure } from './emprise';
import type { LngLat } from '../../data/types';

// patch de 8 × 8 texels centré sur (10°, 20°) ; un carré « dedans » de 4 × 4 texels au milieu
const PATCH = { sdf: 'x.png', size: 8, center: [10, 20] as LngLat, extentRad: 0.05, rangeTexels: 4 };
const sdf = (dedans: (i: number, j: number) => boolean) => {
  const data = new Uint8ClampedArray(8 * 8 * 4);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) data[(j * 8 + i) * 4] = dedans(i, j) ? 255 : 0;
  return data;
};
// projection : 10 px par degré autour de (200, 400), visible partout
const projette = ([lng, lat]: LngLat) => ({ x: 200 + (lng - 10) * 10, y: 400 - (lat - 20) * 10, visible: true });

describe('empriseDepuis', () => {
  it('rend la boîte écran des texels « dedans », dans celle du patch', () => {
    const r = empriseDepuis(PATCH, sdf((i, j) => i >= 2 && i < 6 && j >= 2 && j < 6), projette, [10, 20])!;
    expect(r.x0).toBeLessThan(200);
    expect(r.x1).toBeGreaterThan(200);
    expect(r.y0).toBeLessThan(400);
    expect(r.y1).toBeGreaterThan(400);
    expect(r.x1 - r.x0).toBeLessThan(0.05 * (180 / Math.PI) * 2 * 10); // plus petite que tout le patch
  });

  it('aucun texel visible : la balise projetée ± 20 px', () => {
    expect(empriseDepuis(PATCH, sdf(() => false), projette, [11, 21])).toEqual({ x0: 190, y0: 370, x1: 230, y1: 410 });
  });

  it('pays derrière l’horizon et balise invisible : rien', () => {
    expect(empriseDepuis(PATCH, sdf(() => true), (p: LngLat) => ({ ...projette(p), visible: false }), [10, 20])).toBeNull();
  });
});

describe('empriseSure', () => {
  it('image du pays introuvable (hors ligne) : pas d’emprise, sans exception — le tampon se clôt et le compteur monte', async () => {
    await expect(empriseSure(() => Promise.reject(new Error('404')))).resolves.toBeNull();
    await expect(empriseSure(() => Promise.resolve({ x0: 1, y0: 2, x1: 3, y1: 4 }))).resolves.toEqual({ x0: 1, y0: 2, x1: 3, y1: 4 });
  });
});
