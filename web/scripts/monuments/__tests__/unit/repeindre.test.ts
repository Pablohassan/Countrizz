import { describe, expect, it } from 'vitest';
import { LARGEUR } from '../../../../src/globe/monuments/papier';
import { normaliser, palette, simplifier } from '../../lib/repeindre';

/** Plan carré de côté 1 en n × n carreaux (2 n² triangles), à plat (y = 0), de couleur c. */
function grille(n: number, c: number, x0 = 0): { positions: number[]; couleurs: number[] } {
  const positions: number[] = [], couleurs: number[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const a = [x0 + i / n, 0, j / n], b = [x0 + (i + 1) / n, 0, j / n], c2 = [x0 + (i + 1) / n, 0, (j + 1) / n], d = [x0 + i / n, 0, (j + 1) / n];
    positions.push(...a, ...c2, ...b, ...a, ...d, ...c2);
    couleurs.push(c, c);
  }
  return { positions, couleurs };
}

describe('repeindre un modèle en papier', () => {
  it('palette : deux familles de teintes ramenées à deux aplats, chaque triangle à la plus proche', () => {
    const p = palette([0xff0000, 0xf00000, 0xe00000, 0x0000ff, 0x0000f0], [1, 1, 1, 1, 1], 2);
    expect(new Set(p).size).toBe(2);
    expect(p[0]).toBe(p[1]); expect(p[1]).toBe(p[2]); expect(p[3]).toBe(p[4]);
    expect(p[0]! >> 16).toBeGreaterThan(0xd0);
    expect(p[3]! & 255).toBeGreaterThan(0xd0);
  });

  it('palette : moins de teintes que demandé, rien n\'est inventé', () => {
    expect(palette([0x123456, 0x123456], [1, 2], 6)).toEqual([0x123456, 0x123456]);
  });

  it('simplifier : un plan de 800 triangles tient dans le budget, garde son étendue et ses couleurs', () => {
    const a = grille(20, 0x112233), b = grille(10, 0x445566, 1);
    const s = simplifier({ positions: [...a.positions, ...b.positions], couleurs: [...a.couleurs, ...b.couleurs] }, 100);
    expect(s.couleurs.length).toBeLessThanOrEqual(100);
    expect(s.positions.length).toBe(s.couleurs.length * 9);
    expect(new Set(s.couleurs)).toEqual(new Set([0x112233, 0x445566]));
    const xs = s.positions.filter((_, i) => i % 3 === 0);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, 2]);
  });

  it('simplifier : sous le budget, rien ne change', () => {
    const a = grille(2, 0x112233);
    expect(simplifier(a, 100)).toEqual(a);
  });

  it('normaliser : tourné, centré en x et z, posé sur y = 0, encombrement 1', () => {
    // boîte x ∈ [2, 4], y ∈ [1, 2], z ∈ [0, 1] ; tournée de 90° : x ↔ z
    const p = normaliser([2, 1, 0, 4, 2, 1, 3, 1.5, 0.5], 90);
    const axe = (j: number) => { const v = p.filter((_, i) => i % 3 === j); return [Math.min(...v), Math.max(...v)]; };
    const [x, y, z] = [axe(0), axe(1), axe(2)];
    expect(y[0]).toBeCloseTo(0, 9);
    expect(x[0]! + x[1]!).toBeCloseTo(0, 9);
    expect(z[0]! + z[1]!).toBeCloseTo(0, 9);
    // largeur 2 après rotation le long de z, hauteur 1 : ramené par la largeur
    expect(LARGEUR * (z[1]! - z[0]!)).toBeCloseTo(1, 9);
    expect(x[1]! - x[0]!).toBeCloseTo(0.5, 9);
  });
});
