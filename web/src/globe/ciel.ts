import * as THREE from 'three/webgpu';
import { asin, atan, cameraProjectionMatrix, exp, float, instancedBufferAttribute, modelViewMatrix, normalize, positionLocal, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
import type Node from 'three/src/nodes/core/Node.js';
import type { Vec3 } from '../geo/vec';

/**
 * La voûte céleste (14/12, « on ne voit pas la voûte céleste lorsqu'on dézoome […] quelque chose de réaliste et de
 * magnifique sans que ça utilise trop de ressources ») : les 9 096 étoiles du catalogue de Yale (BSC5) en petits disques
 * doux, et la Voie lactée (image faite une fois, scripts/ciel/voie-lactee.ts) ajoutée au bleu nuit de l'interface (nuit.ts),
 * qui reste la couleur du fond : le fondu de l'intro ne change pas. Tout arrive après le globe, en fondu.
 *
 * Repères : le catalogue est en J2000 équatorial (ECI) ; le monde a le pôle Nord sur +Y et la longitude 0 sur +X
 * (geo/vec.ts). Le ciel est fixe par rapport à la Terre, à l'angle sidéral `THETA` : le pôle céleste au-dessus du pôle Nord.
 */
export const THETA = (100 * Math.PI) / 180;

/** Catalogue : directions ECI unitaires, magnitudes visuelles, couleurs (chromaticité du corps noir, 0 à 1). */
export interface Catalogue { n: number; dir: Float32Array; mag: Float32Array; couleur: Float32Array }

/**
 * `stars.bin` de @takram/three-atmosphere (copié dans public/ciel/etoiles.bin, licence MIT ; catalogue du domaine public) :
 * 10 octets par étoile — direction en int16 normalisés, magnitude en uint8 sur [−2 ; 8], couleur en 3 × uint8.
 */
export function lireCatalogue(buf: ArrayBuffer, plage: readonly [number, number] = [-2, 8]): Catalogue {
  const n = buf.byteLength / 10, s = new Int16Array(buf), o = new Uint8Array(buf);
  const dir = new Float32Array(3 * n), mag = new Float32Array(n), couleur = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    const x = s[5 * i]! / 0x7fff, y = s[5 * i + 1]! / 0x7fff, z = s[5 * i + 2]! / 0x7fff, l = Math.hypot(x, y, z) || 1;
    dir.set(corrigerAustrale([x / l, y / l, z / l]), 3 * i);
    mag[i] = plage[0] + (plage[1] - plage[0]) * (o[10 * i + 6]! / 255);
    couleur.set([o[10 * i + 7]! / 255, o[10 * i + 8]! / 255, o[10 * i + 9]! / 255], 3 * i);
  }
  return { n, dir, mag, couleur };
}

/**
 * Le fichier de takram (0.19.1) lit « −16 42 58 » comme −16 + 42/60 + 58/3600 : toute déclinaison australe y est remontée
 * de 2 × (m/60 + s/3600), jusqu'à 2° (Sirius à −15,28° au lieu de −16,72°, Canopus à −51,30° au lieu de −52,70° ; vérifié le
 * 14/12 sur Canopus, Acrux, Antarès, Rigel, Achernar). Stocké D = −d + f : d = ⌈−D⌉, vraie déclinaison −(2d + D). Les
 * étoiles entre 0 et −1° ont perdu leur signe (« −00 » lu 0) : indiscernables, elles restent à au plus 2° de leur place.
 */
function corrigerAustrale([x, y, z]: Vec3): Vec3 {
  const dec = Math.asin(Math.max(-1, Math.min(1, z))) / (Math.PI / 180);
  if (dec >= 0) return [x, y, z];
  const d = Math.ceil(-dec - 1e-4), vraie = (-(2 * d + dec) * Math.PI) / 180;
  const k = Math.cos(vraie) / Math.max(1e-9, Math.hypot(x, y));
  return [x * k, y * k, Math.sin(vraie)];
}

/** ECI → monde : ascension droite α, déclinaison δ → longitude α − θ, latitude δ. */
export function eciVersMonde([x, y, z]: Vec3, theta = THETA): Vec3 {
  const c = Math.cos(theta), s = Math.sin(theta);
  return [x * c + y * s, z, -(y * c - x * s)];
}

/** Équatorial J2000 → galactique (IAU ; lignes de la matrice). */
const EQ_VERS_GAL = [
  -0.0548755604, -0.873437090, -0.4838350155,
  0.4941094279, -0.4448296300, 0.7469822445,
  -0.8676661490, -0.1980763734, 0.4559837762,
] as const;

/** Monde → galactique (x vers le centre galactique, z vers le pôle Nord galactique) ; 9 nombres, ligne par ligne. */
export function mondeVersGalactique(theta = THETA): number[] {
  const c = Math.cos(theta), s = Math.sin(theta);
  // monde → ECI : x = c·wx + s·wz, y = s·wx − c·wz, z = wy
  const w2e = [c, 0, s, s, 0, -c, 0, 1, 0];
  const r: number[] = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    let v = 0;
    for (let k = 0; k < 3; k++) v += EQ_VERS_GAL[3 * i + k]! * w2e[3 * k + j]!;
    r.push(v);
  }
  return r;
}

/** Coordonnées de texture d'une direction galactique (convention du script ; texture retournée : le haut de l'image en v = 1). */
export function uvGalactique([x, y, z]: Vec3): [number, number] {
  return [0.5 + Math.atan2(y, x) / (2 * Math.PI), 0.5 + Math.asin(Math.max(-1, Math.min(1, z))) / Math.PI];
}

/**
 * Taille (pixels CSS) et intensité au centre (linéaire, avant tone mapping) d'une étoile de magnitude `m`. Fortement
 * compressé : Sirius est 1 000 fois plus brillante qu'une étoile de magnitude 6, l'écran ne le rend pas ; la taille porte
 * une part de l'écart.
 */
export function eclat(m: number): { taille: number; intensite: number } {
  const t = Math.min(1, Math.max(0, (6.8 - m) / 8.3));
  return { taille: 2.2 + 1.0 * Math.max(0, 4.5 - m) ** 1.1, intensite: 0.14 + 1.8 * t ** 2.2 };
}

/** Rayon de la sphère des étoiles (rayons terrestres) : au-delà du soleil (40), en deçà du plan lointain (altitude + 61). */
export const RAYON_ETOILES = 50;

/** Étoiles que le ciel peut porter : le catalogue entier (BSC5 de takram : 9 096). Tampons alloués d'avance (voir createCiel). */
export const CAPACITE_ETOILES = 9096;

/**
 * Profondeur où la sphère de la Voie lactée est posée (en part de w) : au fond, juste devant la profondeur effacée (1). Le
 * test de profondeur écarte alors les pixels déjà couverts par la Terre (le fond de three, lui, se dessine sur tout l'écran,
 * avant elle) ; sans écriture de profondeur, le ciel reste « ciel » pour l'atmosphère physique (profondeur 1).
 */
const PROFONDEUR_CIEL = 0.99999;

/**
 * La voûte céleste, créée AVEC le globe et vide : ses deux pipelines se compilent avec la scène sous la vidéo de l'intro
 * (précompilation de GlobeView). Créés à l'arrivée des données, ils se compilaient d'un bloc sur le fil principal : deux
 * créations bloquantes à l'accueil (e2e intro.spec, 14/12), un à-coup sur téléphone. `remplir` pose ensuite les données sans
 * rien recompiler : tampons des étoiles à la taille du catalogue, texture provisoire du même format que la Voie lactée.
 *
 * - les étoiles : un sprite instancié (un quad par étoile, taille en pixels CSS ; 0 tant qu'elles sont vides), mélange
 *   additif, caché par la Terre (test de profondeur) ;
 * - la Voie lactée : une sphère vue de l'intérieur, centrée sur la caméra (w = 0), dessinée après la Terre au fond de la
 *   profondeur, ajoutée au bleu nuit de l'effacement — qui reste la couleur de base ; lue par la direction de chaque pixel
 *   (texture sans mipmaps : la couture de atan2 en ferait une ligne).
 *
 * `apparition` (0 → 1) porte le fondu des deux ; `reglage` : intensité de la Voie lactée et éclat des étoiles (uniformes :
 * réglables sans recompiler, `?voie=` / `?etoiles=` dans l'adresse).
 */
export function createCiel(apparition: Node<'float'>, reglage: { voie: Node<'float'>; etoiles: Node<'float'> }, theta = THETA) {
  const N = CAPACITE_ETOILES;
  const pos = new THREE.InstancedBufferAttribute(new Float32Array(3 * N), 3);
  const taille = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  const col = new THREE.InstancedBufferAttribute(new Float32Array(3 * N), 3);
  const me = new THREE.PointsNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false });
  me.positionNode = instancedBufferAttribute(pos, 'vec3');
  me.sizeNode = instancedBufferAttribute(taille, 'float');
  const c = instancedBufferAttribute(col, 'vec3') as unknown as Node<'vec3'>;
  const d2 = uv().sub(0.5).mul(2).dot(uv().sub(0.5).mul(2)); // 0 au centre, 1 au bord du quad
  // cœur gaussien étroit + halo doux, nul au bord du quad
  const profil = exp(d2.mul(-7)).add(exp(d2.mul(-2.5)).mul(0.15)).mul(float(1).sub(d2).max(0));
  me.colorNode = c.mul(profil).mul(apparition).mul(reglage.etoiles);
  me.name = 'Étoiles';
  const etoiles = new THREE.Sprite(me);
  etoiles.count = N;
  etoiles.frustumCulled = false;
  etoiles.name = 'étoiles';

  const provisoire = preparerVoieLactee(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1));
  provisoire.needsUpdate = true;
  const m = mondeVersGalactique(theta);
  const gal = uniform(new THREE.Matrix3().set(...(m as [number, number, number, number, number, number, number, number, number])));
  const g = gal.mul(normalize(positionLocal));
  const u = atan(g.y, g.x).div(2 * Math.PI).add(0.5), v = asin(g.z.clamp(-1, 1)).div(Math.PI).add(0.5);
  const image = texture(provisoire, vec2(u, v)).level(float(0));
  const mv = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const vue = modelViewMatrix.mul(vec4(positionLocal, 0));
  const clip = cameraProjectionMatrix.mul(vec4(vue.xyz, 1));
  mv.vertexNode = vec4(clip.x, clip.y, clip.w.mul(PROFONDEUR_CIEL), clip.w);
  mv.colorNode = image.rgb.mul(apparition).mul(reglage.voie);
  mv.fog = false;
  mv.lights = false;
  mv.name = 'Voie lactée';
  const voie = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mv);
  voie.frustumCulled = false;
  voie.renderOrder = 1000;   // après la Terre (opaque) : ses pixels sont déjà couverts
  voie.name = 'voie lactée';

  return {
    etoiles, voie, provisoire,
    /** Pose le catalogue (au plus `CAPACITE_ETOILES` étoiles) et la texture de la Voie lactée (prêtée : l'appelant la libère). */
    remplir(cat: Catalogue, tex: THREE.Texture | null): void {
      const n = Math.min(cat.n, N);
      for (let i = 0; i < n; i++) {
        const w = eciVersMonde([cat.dir[3 * i]!, cat.dir[3 * i + 1]!, cat.dir[3 * i + 2]!], theta);
        pos.setXYZ(i, w[0] * RAYON_ETOILES, w[1] * RAYON_ETOILES, w[2] * RAYON_ETOILES);
        const e = eclat(cat.mag[i]!);
        taille.setX(i, e.taille);
        // couleur adoucie vers le blanc (les teintes des étoiles sont discrètes à l'œil)
        const r = cat.couleur[3 * i]!, gg = cat.couleur[3 * i + 1]!, b = cat.couleur[3 * i + 2]!, mx = Math.max(r, gg, b, 1e-3);
        col.setXYZ(i, ...([r, gg, b].map((x) => e.intensite * (0.45 + 0.55 * (x / mx))) as [number, number, number]));
      }
      pos.needsUpdate = true; taille.needsUpdate = true; col.needsUpdate = true;
      if (tex) image.value = preparerVoieLactee(tex);
    },
  };
}

/** Texture de la Voie lactée (sRGB, sans mipmaps, répétée en u pour la couture à l = ±180°). */
export function preparerVoieLactee(tex: THREE.Texture): THREE.Texture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.name = 'voie-lactee';
  return tex;
}
