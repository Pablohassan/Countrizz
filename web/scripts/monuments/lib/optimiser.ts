import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, metalRough, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

/**
 * Modèle libre gardé tel quel (17/11, « dessin fin, presque Pixar ») : géométrie, matériaux et textures d'origine, allégés
 * pour un téléphone — sous `budget` triangles (meshoptimizer), textures en WebP de `texture` px au plus, géométrie
 * compressée (EXT_meshopt_compression, décodée par three). Taille et orientation se règlent au chargement (gltf.ts).
 */
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

/** Triangles du document (primitives en triangles, indexées ou non). */
export function triangles(doc: Document): number {
  let n = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    if (p.getMode() !== 4) continue;
    n += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION')?.getCount() ?? 0) / 3;
  }
  return n;
}

/**
 * `peint` : texture cuite par StableGen (skill texturer-modele-3d, 18/11). Ses normales plates coupent chaque sommet par face
 * (Sagrada : 168 364 sommets au lieu de 70 710) : retirées, gltf.ts les recalcule ; ses UV légèrement négatifs empêchent la
 * quantification : bornés à [0,1] (pas pour les autres modèles, dont les textures peuvent se répéter au-delà).
 */
export async function optimiser(entree: Uint8Array, budget: number, texture = 1024, { peint = false } = {}): Promise<{ glb: Uint8Array; avant: number; apres: number }> {
  const doc = await io.readBinary(entree);
  const avant = triangles(doc);
  if (peint) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    p.setAttribute('NORMAL', null);
    const uv = p.getAttribute('TEXCOORD_0')?.getArray();
    if (uv) for (let i = 0; i < uv.length; i++) uv[i] = Math.min(1, Math.max(0, uv[i]!));
  }
  // ancien modèle de matériau (spéculaire-brillance, KHR_materials_pbrSpecularGlossiness) : sa couleur n'est pas dans baseColor
  await doc.transform(metalRough(), dedup(), weld());
  // ratio visé, erreur relâchée par paliers jusqu'à tenir le budget ; plafonnée à 1 % de la taille : au-delà, les parties
  // fines disparaissent (les bras du Christ Rédempteur à 5 %) — mieux vaut dépasser le budget
  for (const error of [0.0005, 0.001, 0.002, 0.005, 0.01]) {
    const n = triangles(doc);
    if (n <= budget) break;
    await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: budget / n, error }));
  }
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [texture, texture] }),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  return { glb: await io.writeBinary(doc), avant, apres: triangles(doc) };
}
