import * as THREE from 'three/webgpu';
import { attribute, dot, float, mix, normalView, normalWorld, positionViewDirection, texture, uniform, vec3 } from 'three/tsl';
import type Node from 'three/src/nodes/core/Node.js';
import { LARGEUR } from './papier';

/**
 * Modèles libres gardés tels quels (17/11, « dessin fin, presque Pixar ») : le .glb allégé par
 * scripts/monuments/lib/optimiser.ts (lu par lire-glb.ts), ses matériaux et textures d'origine, éclairé en lisse (`eclairage`).
 */
export interface ModeleGlb { objet: THREE.Object3D; tourne?: number; pli?: number; contour?: number }

/**
 * Éclairage lisse, à la manière d'un film d'animation : lumière principale enveloppante (demi-Lambert adouci), ambiance
 * d'un ciel bleuté au-dessus et d'un sol chaud au-dessous (`haut` : l'axe vertical de la maquette), liseré clair au bord.
 */
export const ECLAIRAGE = {
  sol: [0.36, 0.32, 0.3] as const,
  ciel: [0.6, 0.66, 0.78] as const,
  cle: [1, 0.95, 0.86] as const,
  force: 0.85,
  liseré: 0.22,
};

export function eclairage(albedo: Node<'vec3'>, sun: Node<'vec3'>, haut: Node<'vec3'>): Node<'vec3'> {
  const d = dot(normalWorld, sun).mul(0.5).add(0.5);
  const ambiance = mix(vec3(...ECLAIRAGE.sol), vec3(...ECLAIRAGE.ciel), dot(normalWorld, haut).mul(0.5).add(0.5));
  const lumiere = ambiance.add(vec3(...ECLAIRAGE.cle).mul(d.mul(d).mul(ECLAIRAGE.force)));
  const bord = float(1).sub(dot(normalView, positionViewDirection).abs()).pow(3).mul(ECLAIRAGE.liseré);
  return albedo.mul(lumiere).add(vec3(...ECLAIRAGE.cle).mul(bord)) as Node<'vec3'>;
}

/**
 * Le modèle prêt à poser : tourné (trois quarts, puis `tourne` du modèle), ramené à l'encombrement des maquettes (papier.ts),
 * centré en x, posé sur y = 0, charnière au bord arrière (z = 0) ; matériaux remplacés par l'éclairage lisse ; arêtes vives
 * au-delà de `pli` degrés (dans le repère du modèle posé) pour les contours.
 */
export function habillerGlb(m: ModeleGlb, tourneVue: number, sun: Node<'vec3'>, haut: Node<'vec3'>, pli: number) {
  const corps = new THREE.Group(), pivot = new THREE.Group();
  pivot.add(m.objet);
  pivot.rotation.y = tourneVue + ((m.tourne ?? 0) * Math.PI) / 180;
  corps.add(pivot);
  corps.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(pivot);
  const k = 1 / Math.max(b.max.y - b.min.y, LARGEUR * Math.max(b.max.x - b.min.x, b.max.z - b.min.z));
  pivot.scale.setScalar(k);
  pivot.position.set((-(b.min.x + b.max.x) / 2) * k, -b.min.y * k, -b.min.z * k);
  corps.updateMatrixWorld(true);

  const materiaux: THREE.Material[] = [], aretes: number[] = [], v = new THREE.Vector3();
  m.objet.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const geo = o.geometry as THREE.BufferGeometry;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const avant = o.material as THREE.MeshStandardMaterial;
    const mat = new THREE.MeshBasicNodeMaterial();
    const teinte = uniform(avant.color ?? new THREE.Color(1, 1, 1));
    let albedo: Node<'vec3'> = teinte as unknown as Node<'vec3'>;
    if (avant.map) {
      const t = texture(avant.map);
      albedo = t.rgb.mul(teinte) as Node<'vec3'>;
      if (avant.alphaTest > 0 || avant.transparent) { mat.opacityNode = t.a.mul(avant.opacity); mat.alphaTest = Math.max(avant.alphaTest, 0.5); }
    }
    if (geo.attributes.color && avant.vertexColors) albedo = albedo.mul(attribute('color', 'vec3')) as Node<'vec3'>;
    mat.colorNode = eclairage(albedo, sun, haut);
    mat.side = avant.side;
    o.material = mat;
    materiaux.push(mat);
    const e = new THREE.EdgesGeometry(geo, pli), p = e.attributes.position!;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); aretes.push(v.x, v.y, v.z); }
    e.dispose();
  });
  const bb = new THREE.Box3().setFromObject(corps);
  return { corps, bb, materiaux, aretes: new Float32Array(aretes) };
}
