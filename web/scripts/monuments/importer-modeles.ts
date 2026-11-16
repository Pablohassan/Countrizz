import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { encoder } from '../../src/globe/monuments/fichier';
import { imagesGlb, lireGlb, trianglesGlb, type Texture } from './lib/glb';
import { normaliser, palette, simplifier } from './lib/repeindre';

/**
 * Modèles libres repeints en papier (16/11, à la place des maquettes écrites à la main) : `modeles.json` (source, auteur,
 * licence, rotation pour mettre la face avant vers +z) → `public/monuments/<CCA3>.bin` (fichier.ts) et
 * `src/globe/monuments/credits.json` (attributions, dues par les licences CC BY). Usage : `npm run monuments:modeles` ;
 * les .glb téléchargés restent dans `.cache/modeles` (supprimer pour relire).
 */
/** `recolore` : teinte de la palette → teinte voulue (« #rrggbb ») ; `pli` : seuil des contours (degrés, monument.ts),
 * plus haut pour un modèle dense ; `contour` : leur épaisseur (px), plus fine pour un treillis. */
interface Source { titre: string; auteur: string; licence: string; page: string; glb: string; tourne: number; teintes?: number; budget?: number; recolore?: Record<string, string>; pli?: number; contour?: number }

const here = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(here, '.cache', 'modeles');
const SORTIE = path.join(here, '..', '..', 'public', 'monuments');
const CREDITS = path.join(here, '..', '..', 'src', 'globe', 'monuments', 'credits.json');
/** Plafond des maquettes (catalogue.test.ts : moins de 3 000 triangles), avec de la marge. */
const BUDGET = 2500;
const TEINTES = 6;

const sources = JSON.parse(readFileSync(path.join(here, 'modeles.json'), 'utf8')) as Record<string, Source>;
mkdirSync(CACHE, { recursive: true });
mkdirSync(SORTIE, { recursive: true });

const aire = (p: number[], t: number) => {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(t * 9, t * 9 + 9) as number[];
  const u = [bx! - ax!, by! - ay!, bz! - az!], v = [cx! - ax!, cy! - ay!, cz! - az!];
  return Math.hypot(u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!) / 2;
};

const credits: Record<string, Pick<Source, 'titre' | 'auteur' | 'licence' | 'page' | 'pli' | 'contour'>> = {};
for (const [cca3, s] of Object.entries(sources)) {
  const fichier = path.join(CACHE, `${cca3}.glb`);
  if (!existsSync(fichier)) {
    const res = await fetch(s.glb);
    if (!res.ok) throw new Error(`${cca3} : HTTP ${res.status} sur ${s.glb}`);
    writeFileSync(fichier, new Uint8Array(await res.arrayBuffer()));
  }
  const g = lireGlb(new Uint8Array(readFileSync(fichier)));
  const textures: Texture[] = await Promise.all(imagesGlb(g).map(async (im) => {
    const { data, info } = await sharp(im.octets).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { largeur: info.width, hauteur: info.height, rgba: new Uint8Array(data) };
  }));
  const brut = trianglesGlb(g, textures);
  // triangles plats retirés : ils n'ont ni aire ni contour
  const garde = brut.couleurs.map((_, t) => aire(brut.positions, t) > 1e-12);
  const positions = brut.positions.filter((_, i) => garde[Math.floor(i / 9)]), couleurs0 = brut.couleurs.filter((_, t) => garde[t]);
  const hexa = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
  const couleurs = palette(couleurs0, couleurs0.map((_, t) => aire(positions, t)), s.teintes ?? TEINTES)
    .map((c) => (s.recolore?.[hexa(c)] ? parseInt(s.recolore[hexa(c)]!.slice(1), 16) : c));
  const simple = simplifier({ positions, couleurs }, s.budget ?? BUDGET);
  const p = normaliser(simple.positions, s.tourne);
  const buf = encoder({ positions: new Float32Array(p), couleurs: simple.couleurs });
  writeFileSync(path.join(SORTIE, `${cca3}.bin`), new Uint8Array(buf));
  credits[cca3] = { titre: s.titre, auteur: s.auteur, licence: s.licence, page: s.page, ...(s.pli ? { pli: s.pli } : {}), ...(s.contour ? { contour: s.contour } : {}) };
  console.log(`${cca3} : ${brut.couleurs.length} triangles → ${simple.couleurs.length}, ${new Set(simple.couleurs).size} teintes, ${buf.byteLength} octets`);
}
writeFileSync(CREDITS, `${JSON.stringify(credits, null, 2)}\n`);
