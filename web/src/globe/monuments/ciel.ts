// BÊTA (28/11) : mode Monuments, variante Adulte — le monument flotte en grand devant la caméra et tourne
// lentement sur lui-même, sans dire où il est (la Terre derrière montre encore le lieu de la manche précédente).
import * as THREE from 'three/webgpu';
import { attribute, dot, float, mix, normalWorld, select, uniform, vec3 } from 'three/tsl';
import type Node from 'three/src/nodes/core/Node.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineSegments2 } from 'three/addons/lines/webgpu/LineSegments2.js';
import { add, cross, normalize, scale, type Vec3 } from '../../geo/vec';
import type { Accessory, AccessoryContext, AccessoryFrame, AccessoryInstance } from '../accessories';
import { BlendedLineMaterial } from '../lines';
import { TOON } from '../plane/paper';
import type { Maquette } from './fichier';
import { habillerGlb, type ModeleGlb } from './gltf';
import { tailleMonde } from './pose';

const RAD = Math.PI / 180;
/** Part de la hauteur de la zone libre occupée par le monument. */
const PART = 0.62;
/** Inclinaison vers l'arrière (on le voit un peu d'en haut). */
const PENTE_MIN = 14 * RAD;
/** Un aller-retour du balancement, en secondes. */
const TOUR_S = 10;

function toon(albedo: Node<'vec3'>, sun: Node<'vec3'>): Node<'vec3'> {
  const ndl = dot(normalWorld, sun);
  const step = select(ndl.lessThan(TOON.thresholds[0]), float(0), select(ndl.lessThan(TOON.thresholds[1]), float(0.5), float(1)));
  return albedo.mul(mix(vec3(...TOON.ambient), vec3(1, 1, 1), step)) as Node<'vec3'>;
}

const sortie = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; };

export interface MonumentCiel extends Accessory { fermer(): number }

/** `zone` : haut et bas (px) de la place libre entre le HUD et la grille ; par défaut, la zone libre du globe. */
export function createMonumentCiel(m: Maquette | ModeleGlb, zone?: () => [number, number]): MonumentCiel {
  let depuis: number | null = null, repli: number | null = null, dernier = 0;

  const papier = (mq: Maquette, sun: Node<'vec3'>) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(mq.positions, 3));
    const col = new Float32Array(mq.positions.length), c = new THREE.Color();
    mq.couleurs.forEach((hex, i) => { c.set(hex); for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], i * 9 + j * 3); });
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    const mat = new THREE.MeshBasicNodeMaterial();
    mat.colorNode = toon(attribute('color', 'vec3') as unknown as Node<'vec3'>, sun);
    const edges = new THREE.EdgesGeometry(geo, mq.pli ?? 20), aretes = new Float32Array(edges.attributes.position!.array);
    edges.dispose();
    return { corps: new THREE.Mesh(geo, mat) as THREE.Object3D, bb: geo.boundingBox!, materiaux: [mat] as THREE.Material[], aretes };
  };

  const create = (ctx: AccessoryContext): AccessoryInstance => {
    const sun = uniform(new THREE.Vector3(0, 1, 0)), haut = uniform(new THREE.Vector3(0, 1, 0));
    const { corps, bb, materiaux, aretes } = 'objet' in m ? habillerGlb(m, 0, sun, haut, m.pli ?? 50) : papier(m, sun);
    materiaux.forEach((x) => ctx.unveil(x));
    const lineGeo = new LineSegmentsGeometry().setPositions(aretes);
    const largeur = m.contour ?? ('objet' in m ? 0.8 : 1.6);
    const lineMat = new BlendedLineMaterial({ color: 0x000000, linewidth: largeur, worldUnits: false, alphaToCoverage: false });
    lineMat.depthWrite = false;
    ctx.unveil(lineMat);
    const contour = new THREE.Group();
    contour.add(new LineSegments2(lineGeo, lineMat));
    contour.visible = largeur > 0;

    // le modèle centré sur son milieu, hauteur ramenée à 1 : il tourne sur son axe vertical
    const centre = new THREE.Vector3(), taille = new THREE.Vector3();
    bb.getCenter(centre); bb.getSize(taille);
    const k = 1 / Math.max(taille.y, 0.8 * Math.max(taille.x, taille.z));
    const modele = new THREE.Group();
    modele.add(corps, contour);
    modele.position.set(-centre.x * k, -centre.y * k, -centre.z * k);
    modele.scale.setScalar(k);
    const tourne = new THREE.Group();
    tourne.add(modele);
    const root = new THREE.Group();
    root.add(tourne);
    root.visible = false;
    const basis = new THREE.Matrix4(), vx = new THREE.Vector3(), vy = new THREE.Vector3(), vz = new THREE.Vector3(), cam = new THREE.Vector3();

    const update = (f: AccessoryFrame) => {
      const t = f.nowMs / 1000;
      depuis ??= t;
      dernier = t;
      const p = f.pose, v = f.viewport;
      // repère de la caméra (projectOnScreen)
      const camera = scale(p.dir, 1 + p.altitude);
      const fwd0 = scale(p.dir, -1);
      const right = normalize(cross(fwd0, p.up));
      const up0 = cross(right, fwd0);
      const fwd = add(scale(fwd0, Math.cos(p.pitch)), scale(up0, Math.sin(p.pitch)));
      const up = add(scale(up0, Math.cos(p.pitch)), scale(fwd0, -Math.sin(p.pitch)));
      // au milieu de la zone libre, à mi-chemin du sol
      const [y0, y1] = zone?.() ?? [f.safe?.top ?? 0, v.height - (f.safe?.bottom ?? 0)];
      const tanV = Math.tan((v.fovYDeg * Math.PI) / 360), tanH = tanV * (v.width / v.height);
      const ny = -(((y0 + y1) / 2) - v.height / 2) / (v.height / 2) - p.axisY;
      const d = normalize(add(fwd, scale(up, ny * tanV)));
      void tanH;
      const D = Math.max(0.02, p.altitude * 0.45);
      const pos = add(camera, scale(d, D));
      // debout face à la caméra, le haut penché de PENTE vers elle (on le voit d'un peu au-dessus), par rapport à la ligne de
      // vue vers lui ; 28/11 : le signe était inversé, on voyait le dessous de Sainte-Sophie et de la fontaine des Lions
      const z0 = scale(d, -1);
      const vert = normalize(add(up, scale(d, -(up[0] * d[0] + up[1] * d[1] + up[2] * d[2]))));
      // un monument plat (Uluru) se penche davantage : sinon on ne le voit que par la tranche
      const PENTE = PENTE_MIN + 30 * RAD * (1 - Math.min(1, taille.y / Math.max(taille.x, taille.z)));
      const yAxe = normalize(add(scale(vert, Math.cos(PENTE)), scale(z0, Math.sin(PENTE))));
      const zAxe = normalize(add(scale(vert, -Math.sin(PENTE)), scale(z0, Math.cos(PENTE))));
      const xAxe = cross(yAxe, zAxe) as Vec3;
      basis.makeBasis(vx.set(...xAxe), vy.set(...yAxe), vz.set(...zAxe));
      // lumière fixe d'en haut à gauche, devant lui : sous le vrai soleil du globe, ses faces du dessus tombaient souvent dans
      // l'ombre (28/11, Sainte-Sophie, fontaine des Lions)
      sun.value.set(...normalize(add(add(scale(vert, 0.75), scale(z0, 0.55)), scale(right, -0.35))));
      root.quaternion.setFromRotationMatrix(basis);
      root.position.set(...pos);
      // balancement lent de ±30° (28/11 : 40° faisait trop) autour du trois-quarts (retour du 28/11), comme la maquette posée
      tourne.rotation.y = -30 * RAD + 30 * RAD * Math.sin(((t - depuis) / TOUR_S) * Math.PI * 2);
      // hauteur ramenée à 1, largeur jusqu'à 1,25 : il tient aussi dans 85 % de la largeur de l'écran (Pétra débordait)
      const part = Math.min((PART * (y1 - y0)) / v.height, (0.85 * v.width) / (1.25 * v.height));
      const ouvert = sortie(Math.min(1, (t - depuis) / 0.55));
      const ferme = repli === null ? 1 : Math.max(0, 1 - (t - repli) / 0.3);
      root.scale.setScalar(tailleMonde(D, v, part) * Math.max(0, ouvert) * ferme * ferme);
      root.visible = ferme > 0.01;
      haut.value.set(...yAxe);
      root.updateMatrixWorld(true);
      // contours poussés vers la caméra (comme la maquette posée)
      modele.worldToLocal(cam.set(...camera));
      contour.position.copy(cam.normalize().multiplyScalar(0.01));
    };

    return {
      object: root,
      update,
      dispose() {
        corps.traverse((o) => { if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); });
        materiaux.forEach((x) => x.dispose());
        lineGeo.dispose(); lineMat.dispose();
      },
    };
  };

  return { create, fermer: () => { repli ??= dernier; return 300; } };
}
