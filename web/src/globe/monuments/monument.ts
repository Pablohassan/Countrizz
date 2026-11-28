import * as THREE from 'three/webgpu';
import { attribute, dot, float, mix, normalWorld, select, uniform, vec3 } from 'three/tsl';
import type Node from 'three/src/nodes/core/Node.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineSegments2 } from 'three/addons/lines/webgpu/LineSegments2.js';
import { projectOnScreen } from '../../camera/home';
import { cross, normalize, toVec, type Vec3 } from '../../geo/vec';
import type { Accessory, AccessoryContext, AccessoryFrame, AccessoryInstance } from '../accessories';
import { BlendedLineMaterial } from '../lines';
import { TOON } from '../plane/paper';
import { LIFT_MAX, liftFactor } from '../relief';
import { lieuDe } from './charger';
import type { Maquette } from './fichier';
import { habillerGlb, type ModeleGlb } from './gltf';
import { deploiement, MONUMENT, recadrage, repere, solSous, tailleMonde } from './pose';

/** Monument monté sur le globe à la révélation (pilote du 08/11) ; `fermer` le replie, avant son retrait. */
export interface Monument extends Accessory {
  /** Nom de l'élément (lieux.json, ou crédits pour un monument en plus). */
  nom: string;
  /** Replie la maquette ; rend la durée du repli (ms), après laquelle la retirer. */
  fermer(): number;
}

export interface MonumentOptions {
  /** Déployé et figé à cet angle (rad ; sonde, planches). */
  still?: number;
  /** Part de la hauteur de la vue (sonde : juger le modèle en grand) ; par défaut `MONUMENT.part`. */
  part?: number;
  /**
   * BÊTA (28/11, mode Monuments) : décalage à l'écran (px) de la base, rendu par l'appelant d'après la base projetée et
   * les débords de la maquette autour d'elle ; la maquette se pose là (à côté du pays), avant le recadrage.
   */
  decale?: (base: [number, number], boite: { gauche: number; droite: number; haut: number; bas: number }) => [number, number];
  /** BÊTA (28/11, mode Monuments) : balancement lent sur son axe, ±`balance` rad, une fois dépliée. */
  balance?: number;
  /**
   * BÊTA (28/11, mode Monuments) : à chaque image, le contour de la maquette à l'écran (enveloppe convexe, px ; vide quand elle est
   * cachée) — le fil en pointillés passe derrière elle (retour du 28/11 : il passait par-dessus le Parthénon).
   */
  silhouette?: (contour: [number, number][]) => void;
}

/**
 * Points extrêmes d'un objet (sommets, transformations comprises) : pour 200 directions réparties sur la sphère, le sommet le
 * plus avancé. Une enveloppe convexe approchée, sans three/addons (ConvexHull redécoupait le build : +240 ms au démarrage).
 */
function extremes(objet: THREE.Object3D): THREE.Vector3[] {
  objet.updateMatrixWorld(true);
  const N = 200, dirs: [number, number, number][] = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
    dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  const meilleur = new Float64Array(N).fill(-Infinity), points: (THREE.Vector3 | null)[] = new Array(N).fill(null);
  const v = new THREE.Vector3();
  objet.traverse((o) => {
    const pos = (o as THREE.Mesh).geometry?.attributes?.position;
    if (!pos) return;
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld);
      for (let i = 0; i < N; i++) {
        const d = dirs[i]!, x = v.x * d[0] + v.y * d[1] + v.z * d[2];
        if (x > meilleur[i]!) { meilleur[i] = x; points[i] = v.clone(); }
      }
    }
  });
  return [...new Set(points.filter((q): q is THREE.Vector3 => q !== null))];
}

/** Enveloppe convexe de points de l'écran (chaîne monotone), dans le sens des aiguilles. */
function enveloppe(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const x = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const bas: [number, number][] = [], haut: [number, number][] = [];
  for (const q of p) { while (bas.length >= 2 && x(bas[bas.length - 2]!, bas[bas.length - 1]!, q) <= 0) bas.pop(); bas.push(q); }
  for (const q of p.reverse()) { while (haut.length >= 2 && x(haut[haut.length - 2]!, haut[haut.length - 1]!, q) <= 0) haut.pop(); haut.push(q); }
  return [...bas.slice(0, -1), ...haut.slice(0, -1)];
}

/** Point à mi-chemin entre la caméra et le sol, sous le pixel `px` (mode Monuments, 28/11 : la maquette décalée flotte là). */
function devantCamera(p: AccessoryFrame['pose'], v: AccessoryFrame['viewport'], px: [number, number]): Vec3 {
  const camera: Vec3 = [p.dir[0] * (1 + p.altitude), p.dir[1] * (1 + p.altitude), p.dir[2] * (1 + p.altitude)];
  const fwd0: Vec3 = [-p.dir[0], -p.dir[1], -p.dir[2]];
  const right = normalize(cross(fwd0, p.up)), up0 = cross(right, fwd0);
  const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
  const fwd: Vec3 = [fwd0[0] * cp + up0[0] * sp, fwd0[1] * cp + up0[1] * sp, fwd0[2] * cp + up0[2] * sp];
  const up: Vec3 = [up0[0] * cp - fwd0[0] * sp, up0[1] * cp - fwd0[1] * sp, up0[2] * cp - fwd0[2] * sp];
  const tanV = Math.tan((v.fovYDeg * Math.PI) / 360), tanH = tanV * (v.width / v.height);
  const nx = (px[0] - v.width / 2) / (v.width / 2), ny = -(px[1] - v.height / 2) / (v.height / 2) - p.axisY;
  const d = normalize([fwd[0] + right[0] * nx * tanH + up[0] * ny * tanV, fwd[1] + right[1] * nx * tanH + up[1] * ny * tanV, fwd[2] + right[2] * nx * tanH + up[2] * ny * tanV]);
  const D = p.altitude * 0.5;
  return [camera[0] + d[0] * D, camera[1] + d[1] * D, camera[2] + d[2] * D];
}

/** s : un aller-retour du balancement (essai du 28/11). */
const BALANCE_S = 10;

/** px : contours de la maquette (l'avion : 1,9 aux bords). */
const CONTOUR = 1.6;
/** Angle (degrés) au-delà duquel deux faces voisines tracent un pli. */
const PLI = 20;
/** Modèles libres : seulement les arêtes vives, en traits fins (un dessin, pas un coloriage). */
const PLI_GLB = 50, CONTOUR_GLB = 0.8;

/** Ombrage toon de l'avion (plan 2A-6) : albédo × mix(ambiance, 1, marche(n·L)). */
function toon(albedo: Node<'vec3'>, sun: Node<'vec3'>): Node<'vec3'> {
  const ndl = dot(normalWorld, sun);
  const step = select(ndl.lessThan(TOON.thresholds[0]), float(0), select(ndl.lessThan(TOON.thresholds[1]), float(0.5), float(1)));
  return albedo.mul(mix(vec3(...TOON.ambient), vec3(1, 1, 1), step)) as Node<'vec3'>;
}

/**
 * Maquette du monument `cca3` (« CCA3 » ou « CCA3:QID » ; `m` : charger.ts ; en papier, ou modèle libre gardé tel quel), à sa position (`lieuDe`) ;
 * `null` sans position. Elle se déplie
 * à sa première image (pose.ts), garde une taille fixe à l'écran, et se replie sur `fermer()`.
 */
export function createMonument(cca3: string, m: Maquette | ModeleGlb, options: MonumentOptions = {}): Monument | null {
  const lieu = lieuDe(cca3);
  if (!lieu?.coord) return null;
  const g = toVec([lieu.coord[0]!, lieu.coord[1]!]);
  let depuis: number | null = null, repli: number | null = null, dernier = 0;

  /** Maquette en papier : triangles à plat, une couleur chacun, ombrage toon, plis à `PLI` degrés. */
  const papier = (m: Maquette, sun: Node<'vec3'>) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
    const col = new Float32Array(m.positions.length), c = new THREE.Color();
    m.couleurs.forEach((hex, i) => { c.set(hex); for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], i * 9 + j * 3); });
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // trois quarts, puis la charnière au bord arrière de l'emprise : penchée, la maquette ne passe pas sous le sol
    geo.rotateY(MONUMENT.tourne);
    geo.computeBoundingBox();
    geo.translate(0, 0, -geo.boundingBox!.min.z);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    const mat = new THREE.MeshBasicNodeMaterial();
    mat.colorNode = toon(attribute('color', 'vec3') as unknown as Node<'vec3'>, sun);
    const edges = new THREE.EdgesGeometry(geo, m.pli ?? PLI), aretes = new Float32Array(edges.attributes.position!.array);
    edges.dispose();
    return { corps: new THREE.Mesh(geo, mat), bb: geo.boundingBox!, materiaux: [mat], aretes };
  };

  const create = (ctx: AccessoryContext): AccessoryInstance => {
    const sun = uniform(new THREE.Vector3(0, 1, 0)), haut = uniform(new THREE.Vector3(0, 1, 0));
    const { corps, bb, materiaux, aretes } = 'objet' in m ? habillerGlb(m, MONUMENT.tourne, sun, haut, m.pli ?? PLI_GLB) : papier(m, sun);
    materiaux.forEach((x) => ctx.unveil(x));
    // points extrêmes de la maquette (enveloppe convexe 3D approchée), dans le repère du parent de `corps`, calculés une fois
    const sommets = options.silhouette ? extremes(corps) : [];
    const lineGeo = new LineSegmentsGeometry().setPositions(aretes);
    const largeur = m.contour ?? ('objet' in m ? CONTOUR_GLB : CONTOUR);
    const lineMat = new BlendedLineMaterial({ color: 0x000000, linewidth: largeur, worldUnits: false, alphaToCoverage: false });
    lineMat.depthWrite = false;
    ctx.unveil(lineMat);
    const lines = new LineSegments2(lineGeo, lineMat);
    const contour = new THREE.Group();
    contour.add(lines);
    // contour 0 : pas de traits du tout
    contour.visible = largeur > 0;

    // le balancement tourne autour du milieu de l'emprise (la charnière est au bord arrière)
    const interieur = new THREE.Group(), pivot = new THREE.Group();
    interieur.add(corps, contour);
    pivot.add(interieur);
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    pivot.position.set(cx, 0, cz);
    interieur.position.set(-cx, 0, -cz);
    const root = new THREE.Group();
    root.add(pivot);
    root.visible = false;
    const basis = new THREE.Matrix4(), vx = new THREE.Vector3(), vy = new THREE.Vector3(), vz = new THREE.Vector3(), cam = new THREE.Vector3();
    const w = new THREE.Vector3(), toArr = (v: THREE.Vector3): Vec3 => [v.x, v.y, v.z];

    const update = (f: AccessoryFrame) => {
      const t = f.nowMs / 1000;
      depuis ??= t;
      dernier = t;
      const angle = options.still ?? deploiement(t - depuis, repli === null ? null : repli - depuis);
      const ouvert = Math.min(1, (t - depuis) / MONUMENT.apparition);
      sun.value.set(...f.sun);
      const lift = 1 + LIFT_MAX * liftFactor(f.pose.altitude);
      const c: Vec3 = [f.pose.dir[0] * (1 + f.pose.altitude), f.pose.dir[1] * (1 + f.pose.altitude), f.pose.dir[2] * (1 + f.pose.altitude)];
      // monument au bord de l'écran ou sous l'interface : la base glisse à l'écran jusqu'à ce que la maquette dépliée tienne
      // dans la zone libre (recadrage), puis redescend sur le sol (près du limbe, un glissement dans le plan du sol raccourcit)
      let s = g, devant: Vec3 | null = null;
      const vraie = projectOnScreen(f.pose, f.viewport, [g[0] * lift, g[1] * lift, g[2] * lift]);
      if (vraie) {
        const S = (options.part ?? MONUMENT.part) * f.viewport.height, fin = MONUMENT.inclinaison;
        const boite = { gauche: -bb.min.x * S, droite: bb.max.x * S, haut: Math.sin(fin) * bb.max.y * S, bas: Math.cos(fin) * bb.max.z * S };
        const [ox, oy] = options.decale?.([vraie[0], vraie[1]], boite) ?? [0, 0];
        const base: [number, number] = [vraie[0] + ox, vraie[1] + oy];
        // décalée par l'appelant (essai) : il la place lui-même, hors de la zone libre du pays
        const [dx, dy] = options.decale ? [0, 0] : recadrage(base, boite, f.viewport, f.safe ?? null, f.evite ?? null);
        if (options.decale) devant = devantCamera(f.pose, f.viewport, base);
        else if (ox + dx !== 0 || oy + dy !== 0) s = solSous(f.pose, f.viewport, [base[0] + dx, base[1] + dy], lift) ?? g;
      }
      // décalée (essai) : en l'air devant le globe, sous le pixel visé — posée au sol près de l'horizon, la Terre la cachait en partie
      const p: Vec3 = devant ?? [s[0] * lift, s[1] * lift, s[2] * lift];
      const r = repere(normalize([c[0] - p[0], c[1] - p[1], c[2] - p[2]]), f.pose.up, angle);
      basis.makeBasis(vx.set(...r.x), vy.set(...r.y), vz.set(...r.z));
      root.quaternion.setFromRotationMatrix(basis);
      root.position.set(...p);
      root.scale.setScalar(tailleMonde(Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]), f.viewport, options.part) * (options.still === undefined ? ouvert : 1));
      // derrière la Terre (pays au limbe) ou replié : caché
      root.visible = c[0] * g[0] + c[1] * g[1] + c[2] * g[2] > 1 && angle > 0.01;
      if (options.balance) {
        const u = Math.min(1, Math.max(0, (t - depuis - MONUMENT.deplie) / 1.2));
        pivot.rotation.y = options.balance * u * u * (3 - 2 * u) * Math.sin(((t - depuis - MONUMENT.deplie) / BALANCE_S) * Math.PI * 2);
      }
      haut.value.set(...r.y);
      root.updateMatrixWorld(true);
      // contours poussés vers la caméra : ils passent devant le papier (comme l'avion)
      interieur.worldToLocal(cam.set(...c));
      contour.position.copy(cam.normalize().multiplyScalar(0.01));
      if (options.silhouette) {
        const ecran: [number, number][] = [];
        if (root.visible) for (const q of sommets) { const e = projectOnScreen(f.pose, f.viewport, toArr(w.copy(q).applyMatrix4(interieur.matrixWorld))); if (e) ecran.push(e); }
        const env = enveloppe(ecran);
        // élargie de 2 px : le trait du contour déborde un peu du papier
        const mx = env.reduce((a, q) => a + q[0], 0) / (env.length || 1), my = env.reduce((a, q) => a + q[1], 0) / (env.length || 1);
        options.silhouette(env.map(([x, y]) => { const d = Math.hypot(x - mx, y - my) || 1; return [x + ((x - mx) / d) * 2, y + ((y - my) / d) * 2]; }));
      }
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

  return { create, nom: lieu.nom, fermer: () => { repli ??= dernier; return MONUMENT.replie * 1000; } };
}
