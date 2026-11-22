import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { encoder } from '../../src/globe/monuments/fichier';
import { imagesGlb, lireGlb, trianglesGlb, type Texture } from './lib/glb';
import { optimiser } from './lib/optimiser';
import { normaliser, palette, simplifier } from './lib/repeindre';

/**
 * Modèles libres repeints en papier (16/11, à la place des maquettes écrites à la main) : `modeles.json` (source, auteur,
 * licence, rotation pour mettre la face avant vers +z) → `public/monuments/<CCA3>.bin` (fichier.ts) et
 * `src/globe/monuments/credits.json` (attributions, dues par les licences CC BY). Usage : `npm run monuments:modeles` ;
 * les .glb téléchargés restent dans `.cache/modeles` (supprimer pour relire). Source Sketchfab (`sketchfab` : identifiant du
 * modèle) : l'API de téléchargement demande un jeton de compte, lu dans `SKETCHFAB_TOKEN` (Vault `secret/sketchfab`), jamais écrit.
 * `garder` (17/11, « dessin fin, presque Pixar ») : le modèle gardé tel quel, allégé (lib/optimiser.ts) → `<CCA3>.glb`, lu par gltf.ts.
 */
/** `recolore` : teinte de la palette → teinte voulue (« #rrggbb ») ; `pli` : seuil des contours (degrés, monument.ts),
 * plus haut pour un modèle dense ; `contour` : leur épaisseur (px), plus fine pour un treillis. Relevés de terrain (Fuji, Pain de
 * Sucre) : `relief` exagère les hauteurs, `disque` ne garde que le disque central (part de la demi-largeur), sommet au milieu. */
/**
 * `blender` : triangles visés par un Decimate dans Blender (blender/decimer.py, en arrière-plan) avant l'allègement, pour un modèle
 * que meshoptimizer ne réduit pas (pièces nombreuses : Alexandre-Nevski, Prambanan) ; `texture` : côté maximal des textures (px).
 * Pas pour la photogrammétrie dense : Decimate y fait des trous (cathédrale de Cologne, armée de terre cuite, 18/11).
 */
/**
 * `retirer` (22/11) : noms des pièces glTF à supprimer (signature flottante de l'auteur) ; `coupe` [z, x0, x1, y0, y1] : sol
 * coupé sous z, emprise gardée entre x0–x1 et y0–y1, en parts de l'emprise (terrain d'une photogrammétrie). Faits dans
 * Blender (blender/preparer.py), avant `blender` ; `souder` : sommets confondus fusionnés dans le Decimate de `blender`, sans
 * quoi il efface les pièces dont aucun triangle ne partage de sommet (deuxième tour du Koweït).
 */
/**
 * `peint` (18/11) : modèle sans texture peint d'après une photo par le skill texturer-modele-3d (StableGen + Fibo 2.0 sur la
 * Spark A), sa sortie copiée dans `.cache/peints/<clé>.glb` ; pas de téléchargement. `photo` : attribution de la photo de
 * référence ; `licence` : celle du modèle publié (photo CC BY-SA → CC BY-SA 4.0). Cache absent : le .glb publié est gardé.
 */
interface Peint { photo: { auteur: string; licence: string; page: string }; licence: string }
/** Clé « CCA3 » : le monument du pays (lieux.json) ; « CCA3:QID » : un monument de plus (18/11, jusqu'à trois par pays), avec `nom` et `coord`. */
interface Source { titre: string; auteur: string; licence: string; page: string; glb?: string; sketchfab?: string; garder?: boolean; peint?: Peint; retirer?: string[]; coupe?: [number, number, number, number, number]; souder?: boolean; blender?: number; texture?: number; nom?: string; coord?: [number, number]; tourne: number; teintes?: number; budget?: number; recolore?: Record<string, string>; pli?: number; contour?: number; relief?: number; disque?: number }

const here = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(here, '.cache', 'modeles');
const PEINTS = path.join(here, '.cache', 'peints');
const SORTIE = path.join(here, '..', '..', 'public', 'monuments');
const CREDITS = path.join(here, '..', '..', 'src', 'globe', 'monuments', 'credits.json');
/** Plafond des maquettes (catalogue.test.ts : moins de 3 000 triangles), avec de la marge ; modèles gardés : `BUDGET_GLB`. */
const BUDGET = 2500, BUDGET_GLB = 25000;
const BLENDER = process.env.BLENDER ?? '/Applications/Blender 5.3.app/Contents/MacOS/Blender';
const TEINTES = 6;

const sources = JSON.parse(readFileSync(path.join(here, 'modeles.json'), 'utf8')) as Record<string, Source>;
mkdirSync(CACHE, { recursive: true });
mkdirSync(SORTIE, { recursive: true });

const aire = (p: number[], t: number) => {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(t * 9, t * 9 + 9) as number[];
  const u = [bx! - ax!, by! - ay!, bz! - az!], v = [cx! - ax!, cy! - ay!, cz! - az!];
  return Math.hypot(u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!) / 2;
};

/** Relevé de terrain : hauteurs exagérées de `relief`, triangles dont le centre tombe hors du disque central retirés. */
function terrain(t: { positions: number[]; couleurs: number[] }, s: Source): { positions: number[]; couleurs: number[] } {
  if (!s.relief && !s.disque) return t;
  const axe = (j: number) => { const v = t.positions.filter((_, i) => i % 3 === j); return [Math.min(...v), Math.max(...v)] as const; };
  const [[x0, x1], [y0], [z0, z1]] = [axe(0), axe(1), axe(2)];
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = (s.disque ?? 2) * Math.min(x1 - x0, z1 - z0) / 2;
  const positions: number[] = [], couleurs: number[] = [];
  t.couleurs.forEach((c, k) => {
    const p = t.positions.slice(k * 9, k * 9 + 9);
    if (Math.hypot((p[0]! + p[3]! + p[6]!) / 3 - cx, (p[2]! + p[5]! + p[8]!) / 3 - cz) > r) return;
    positions.push(...p.map((v, i) => (i % 3 === 1 ? y0 + (v - y0) * (s.relief ?? 1) : v)));
    couleurs.push(c);
  });
  return { positions, couleurs };
}

/** Lien (temporaire) du .glb d'un modèle Sketchfab, par l'API de téléchargement. */
async function lienSketchfab(cca3: string, uid: string | undefined): Promise<string> {
  const jeton = process.env.SKETCHFAB_TOKEN;
  if (!uid || !jeton) throw new Error(`${cca3} : ni « glb », ni « sketchfab » avec SKETCHFAB_TOKEN`);
  const res = await fetch(`https://api.sketchfab.com/v3/models/${uid}/download`, { headers: { Authorization: `Token ${jeton}` } });
  if (!res.ok) throw new Error(`${cca3} : API Sketchfab HTTP ${res.status}`);
  const j = (await res.json()) as { glb?: { url: string } };
  if (!j.glb) throw new Error(`${cca3} : pas de .glb proposé par Sketchfab`);
  return j.glb.url;
}

const credits: Record<string, Pick<Source, 'titre' | 'auteur' | 'licence' | 'page' | 'pli' | 'contour' | 'nom' | 'coord'> & { glb?: true; tourne?: number; cca3?: string; qid?: string; licenceModele?: string; photo?: Peint['photo'] }> = {};
for (const [cle, s] of Object.entries(sources)) {
  const [cca3, qid] = cle.split(':') as [string, string | undefined], nomFichier = cle.replace(':', '-');
  const monument = qid ? { cca3, qid, nom: s.nom, coord: s.coord } : {};
  if (s.peint) {
    const source = path.join(PEINTS, `${nomFichier}.glb`), publie = path.join(SORTIE, `${nomFichier}.glb`);
    if (existsSync(source)) {
      const r = await optimiser(new Uint8Array(readFileSync(source)), s.budget ?? BUDGET_GLB, s.texture ?? 1024, { peint: true });
      writeFileSync(publie, r.glb);
      console.log(`${cle} : ${r.avant} triangles → ${r.apres}, ${r.glb.length} octets (peint)`);
    } else if (existsSync(publie)) console.log(`${cle} : ${source} absent, .glb publié gardé`);
    else throw new Error(`${cle} : ni ${source} ni .glb publié — le peindre avec le skill texturer-modele-3d`);
    rmSync(path.join(SORTIE, `${nomFichier}.bin`), { force: true });
    credits[cle] = { ...monument, titre: s.titre, auteur: s.auteur, licence: s.peint.licence, licenceModele: s.licence, page: s.page, photo: s.peint.photo, glb: true, ...(s.tourne ? { tourne: s.tourne } : {}), ...(s.pli ? { pli: s.pli } : {}), ...(s.contour !== undefined ? { contour: s.contour } : {}) };
    continue;
  }
  // cache par source (identifiant Sketchfab ou nom du fichier) : changer la source d'un pays relit le bon modèle
  const fichier = path.join(CACHE, `${s.sketchfab ?? path.basename(s.glb ?? cca3, '.glb')}.glb`);
  if (!existsSync(fichier)) {
    const url = s.glb ?? (await lienSketchfab(cca3, s.sketchfab));
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${cca3} : HTTP ${res.status} au téléchargement du .glb`);
    writeFileSync(fichier, new Uint8Array(await res.arrayBuffer()));
  }
  const reglages = { ...(s.pli ? { pli: s.pli } : {}), ...(s.contour !== undefined ? { contour: s.contour } : {}) };
  if (s.garder) {
    let source = fichier;
    if (s.retirer || s.coupe) {
      const prepare = path.join(CACHE, `${nomFichier}.prepare.glb`);
      execFileSync(BLENDER, ['--background', '--factory-startup', '--python', path.join(here, 'blender', 'preparer.py'), '--', source, prepare, JSON.stringify({ retirer: s.retirer ?? [], coupe: s.coupe ?? null })], { stdio: 'ignore' });
      source = prepare;
    }
    if (s.blender) {
      const allege = path.join(CACHE, `${nomFichier}.blender.glb`);
      execFileSync(BLENDER, ['--background', '--factory-startup', '--python', path.join(here, 'blender', 'decimer.py'), '--', source, allege, String(s.blender), ...(s.souder ? ['souder'] : [])], { stdio: 'ignore' });
      source = allege;
    }
    const r = await optimiser(new Uint8Array(readFileSync(source)), s.budget ?? (s.blender ? s.blender : BUDGET_GLB), s.texture ?? 1024);
    writeFileSync(path.join(SORTIE, `${nomFichier}.glb`), r.glb);
    rmSync(path.join(SORTIE, `${nomFichier}.bin`), { force: true });
    credits[cle] = { ...monument, titre: s.titre, auteur: s.auteur, licence: s.licence, page: s.page, glb: true, ...(s.tourne ? { tourne: s.tourne } : {}), ...reglages };
    console.log(`${cle} : ${r.avant} triangles → ${r.apres}, ${r.glb.length} octets (gardé tel quel)`);
    continue;
  }
  const g = lireGlb(new Uint8Array(readFileSync(fichier)));
  const textures: Texture[] = await Promise.all(imagesGlb(g).map(async (im) => {
    const { data, info } = await sharp(im.octets).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { largeur: info.width, hauteur: info.height, rgba: new Uint8Array(data) };
  }));
  const brut = terrain(trianglesGlb(g, textures), s);
  // triangles plats retirés : ils n'ont ni aire ni contour
  const garde = brut.couleurs.map((_, t) => aire(brut.positions, t) > 1e-12);
  const positions = brut.positions.filter((_, i) => garde[Math.floor(i / 9)]), couleurs0 = brut.couleurs.filter((_, t) => garde[t]);
  const hexa = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
  const couleurs = palette(couleurs0, couleurs0.map((_, t) => aire(positions, t)), s.teintes ?? TEINTES)
    .map((c) => (s.recolore?.[hexa(c)] ? parseInt(s.recolore[hexa(c)]!.slice(1), 16) : c));
  const simple = simplifier({ positions, couleurs }, s.budget ?? BUDGET);
  const p = normaliser(simple.positions, s.tourne);
  const buf = encoder({ positions: new Float32Array(p), couleurs: simple.couleurs });
  writeFileSync(path.join(SORTIE, `${nomFichier}.bin`), new Uint8Array(buf));
  rmSync(path.join(SORTIE, `${nomFichier}.glb`), { force: true });
  credits[cle] = { ...monument, titre: s.titre, auteur: s.auteur, licence: s.licence, page: s.page, ...reglages };
  console.log(`${cle} : ${brut.couleurs.length} triangles → ${simple.couleurs.length}, ${new Set(simple.couleurs).size} teintes, ${buf.byteLength} octets`);
}
writeFileSync(CREDITS, `${JSON.stringify(credits, null, 2)}\n`);
