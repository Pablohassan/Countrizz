import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { chargerMaquette, lieuDe, monumentsDe, PAYS_MAQUETTES, tirerMonument } from './charger';
import credits from './credits.json';
import { decoder, encoder, type Maquette } from './fichier';
import { LARGEUR } from './papier';

const PUBLIC = path.join(__dirname, '..', '..', '..', 'public', 'monuments');

describe('chargement d\'une maquette', () => {
  it('modèle importé : lu à /monuments/<CCA3>.bin et décodé', async () => {
    const pays = Object.keys(credits)[0]!;
    const fichier = encoder({ positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), couleurs: [0xabcdef] });
    const lus: string[] = [];
    const m = (await chargerMaquette(pays, async (url) => { lus.push(url); return fichier; }, { [pays]: {} })) as Maquette;
    expect(lus).toEqual([`/monuments/${pays}.bin`]);
    expect(m?.couleurs).toEqual([0xabcdef]);
  });

  it('maquette écrite à la main (sans modèle importé) : construite, sans rien lire', async () => {
    const m = (await chargerMaquette('FRA', () => { throw new Error('rien à lire'); }, {})) as Maquette;
    expect(m!.positions.length).toBeGreaterThan(0);
  });

  it('modèle gardé tel quel (glb) : chargé à /monuments/<CCA3>.glb, avec sa rotation et ses contours', async () => {
    const lus: string[] = [], objet = { nom: 'scène' };
    const m = await chargerMaquette('FRA', () => { throw new Error('pas de .bin'); }, { FRA: { glb: true, tourne: 30, contour: 0 } }, async (url) => { lus.push(url); return objet as never; });
    expect(lus).toEqual(['/monuments/FRA.glb']);
    expect(m).toEqual({ objet, tourne: 30, contour: 0 });
  });

  it('pays sans maquette : null', async () => {
    expect(await chargerMaquette('XXX', () => { throw new Error('rien à lire'); })).toBeNull();
  });

  it('monument de plus (« CCA3:QID ») : chargé à /monuments/<CCA3>-<QID>.glb', async () => {
    const lus: string[] = [];
    await chargerMaquette('ESP:Q48435', () => { throw new Error('pas de .bin'); }, { 'ESP:Q48435': { glb: true } }, async (url) => { lus.push(url); return {} as never; });
    expect(lus).toEqual(['/monuments/ESP-Q48435.glb']);
  });
});

describe('plusieurs monuments par pays (test des 75, 20/11)', () => {
  const importes = { FRA: { glb: true }, 'FRA:Q1': { glb: true }, 'FRA:Q2': { glb: true }, 'ESP:Q3': { glb: true, nom: 'Sagrada', coord: [2.17, 41.4] } };

  it('les monuments d\'un pays : le principal (importé ou du catalogue) puis ceux en plus ; aucun pour un pays sans rien', () => {
    expect(monumentsDe('FRA', importes)).toEqual(['FRA', 'FRA:Q1', 'FRA:Q2']);
    expect(monumentsDe('ESP', importes)).toEqual(['ESP:Q3']);
    expect(monumentsDe('USA', importes)).toEqual(['USA']);
    expect(monumentsDe('XXX', importes)).toEqual([]);
  });

  it('tirage : chaque monument du pays peut sortir, selon le hasard donné', () => {
    expect([0, 0.4, 0.9].map((r) => tirerMonument('FRA', () => r, importes))).toEqual(['FRA', 'FRA:Q1', 'FRA:Q2']);
    expect(tirerMonument('XXX', () => 0.5, importes)).toBeNull();
  });

  it('lieu : un monument de plus prend son nom et sa position dans les crédits ; le principal, dans lieux.json', () => {
    expect(lieuDe('ESP:Q3', importes)).toEqual({ nom: 'Sagrada', coord: [2.17, 41.4] });
    expect(lieuDe('FRA', importes)?.coord).toHaveLength(2);
  });

  it('les pays qui n\'ont que des monuments en plus sont demandés aussi avec ?monuments', () => {
    const seuls = [...new Set(Object.keys(credits).filter((k) => k.includes(':')).map((k) => k.slice(0, 3)))];
    expect(seuls.filter((p) => !PAYS_MAQUETTES.includes(p))).toEqual([]);
  });
});

describe('modèles importés (public/monuments)', () => {
  const importes = credits as Record<string, { auteur: string; licence: string; page: string; glb?: boolean; cca3?: string; nom?: string; coord?: number[] }>;

  it('un fichier par crédit (.glb si gardé tel quel, sinon .bin), et un crédit (auteur, licence, page) par fichier', () => {
    const fichiers = readdirSync(PUBLIC).filter((f) => /^[A-Z]{3}(-Q\d+)?\.(bin|glb)$/.test(f)).sort();
    expect(fichiers).toEqual(Object.entries(importes).map(([k, c]) => `${k.replace(':', '-')}.${c.glb ? 'glb' : 'bin'}`).sort());
    for (const c of Object.values(importes)) {
      expect(c.auteur).toBeTruthy();
      // non commercial (NC, NC-SA) accepté le 19/11 par l'utilisateur, tant que le jeu n'est pas vendu
      expect(c.licence).toMatch(/^(CC BY [34]\.0|CC BY-SA 4\.0|CC BY-NC(-SA)? 4\.0|CC0 1\.0)$/);
      expect(c.page).toMatch(/^https:\/\//);
    }
  });

  it('monument supplémentaire (« CCA3:QID ») : son pays, son nom et sa position ; hors de la liste des pays du jeu', () => {
    for (const [k, c] of Object.entries(importes).filter(([k]) => k.includes(':'))) {
      expect(c.cca3).toBe(k.slice(0, 3));
      expect(c.nom).toBeTruthy();
      expect(c.coord).toHaveLength(2);
    }
    expect(PAYS_MAQUETTES.every((p) => /^[A-Z]{3}$/.test(p))).toBe(true);
  });

  it('modèle peint d\'après une photo (importer-modeles.ts, `peint`) : la photo est créditée, le modèle d\'origine aussi', () => {
    const peints = Object.values(importes as Record<string, { photo?: { auteur: string; licence: string; page: string }; licenceModele?: string }>).filter((c) => c.photo);
    for (const c of peints) {
      expect(c.photo!.auteur).toBeTruthy();
      // versions 2.0 à 4.0 (2.5 comprise), éventuellement adaptées à un pays (« CC BY-SA 3.0 de »), ou domaine public
      expect(c.photo!.licence).toMatch(/^(CC BY(-SA)? [234]\.[05]( [a-z]{2})?|CC0 1\.0|Public domain)$/);
      expect(c.photo!.page).toMatch(/^https:\/\//);
      expect(c.licenceModele).toBeTruthy();
    }
  });

  // un modèle gardé tel quel se télécharge à la révélation, sur le réseau du téléphone : 1,2 Mo au plus
  for (const [pays, c] of Object.entries(importes).filter(([, c]) => c.glb)) {
    it(`${pays} : .glb de 1,2 Mo au plus`, () => {
      expect(readFileSync(path.join(PUBLIC, `${pays.replace(':', '-')}.glb`)).byteLength).toBeLessThanOrEqual(1_200_000);
      expect(c.licence).toBeTruthy();
    });
  }

  for (const pays of Object.keys(importes).filter((k) => !importes[k]!.glb)) {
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
