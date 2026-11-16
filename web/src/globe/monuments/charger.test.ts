import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { chargerMaquette, PAYS_MAQUETTES } from './charger';
import credits from './credits.json';
import { decoder, encoder } from './fichier';
import { LARGEUR } from './papier';

const PUBLIC = path.join(__dirname, '..', '..', '..', 'public', 'monuments');

describe('chargement d\'une maquette', () => {
  it('modèle importé : lu à /monuments/<CCA3>.bin et décodé', async () => {
    const pays = Object.keys(credits)[0]!;
    const fichier = encoder({ positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), couleurs: [0xabcdef] });
    const lus: string[] = [];
    const m = await chargerMaquette(pays, async (url) => { lus.push(url); return fichier; });
    expect(lus).toEqual([`/monuments/${pays}.bin`]);
    expect(m?.couleurs).toEqual([0xabcdef]);
  });

  it('maquette écrite à la main (sans modèle importé) : construite, sans rien lire', async () => {
    const pays = PAYS_MAQUETTES.find((p) => !(p in credits))!;
    const m = await chargerMaquette(pays, () => { throw new Error('rien à lire'); });
    expect(m!.positions.length).toBeGreaterThan(0);
  });

  it('pays sans maquette : null', async () => {
    expect(await chargerMaquette('XXX', () => { throw new Error('rien à lire'); })).toBeNull();
  });
});

describe('modèles importés (public/monuments)', () => {
  it('un fichier par crédit, et un crédit (auteur, licence, page) par fichier', () => {
    const fichiers = readdirSync(PUBLIC).filter((f) => f.endsWith('.bin')).map((f) => f.slice(0, 3)).sort();
    expect(fichiers).toEqual(Object.keys(credits).sort());
    for (const c of Object.values(credits)) {
      expect(c.auteur).toBeTruthy();
      expect(c.licence).toMatch(/^(CC BY [34]\.0|CC0 1\.0)$/);
      expect(c.page).toMatch(/^https:\/\//);
    }
  });

  for (const pays of Object.keys(credits)) {
    it(`${pays} : posé sur y = 0, encombrement 1, moins de 3 000 triangles`, () => {
      const b = readFileSync(path.join(PUBLIC, `${pays}.bin`));
      const m = decoder(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
      const axe = (j: number) => { const v = Array.from(m.positions).filter((_, i) => i % 3 === j); return [Math.min(...v), Math.max(...v)] as const; };
      const [x, y, z] = [axe(0), axe(1), axe(2)];
      expect(y[0]).toBeCloseTo(0, 3);
      expect(Math.max(y[1] - y[0], LARGEUR * Math.max(x[1] - x[0], z[1] - z[0]))).toBeCloseTo(1, 3);
      expect(m.couleurs.length).toBeLessThan(3000);
    });
  }
});
