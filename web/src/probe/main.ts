import { homePose } from '../camera/home';
import * as THREE from 'three/webgpu';
import { CameraDirector, type FramePose } from '../camera/director';
import { FLIGHT, FOV_Y_DEG, FRAMING } from '../camera/config';
import { loadCountries } from '../data/countries';
import type { CountryState } from '../globe/globe';
import type { LngLat } from '../data/types';
import { northUp, toLngLat, toVec } from '../geo/vec';
import { Globe } from '../globe/globe';
import { loadPatchTexture } from '../globe/patchTexture';
import { createRenderer } from '../globe/renderer';
import { loadGlobeTextures, loadReliefGrid } from '../globe/textures';
import { createImageSource, loadImageryIndex } from '../globe/imagePatch';
import { createPostProcessing, postOptions } from '../globe/postprocessing';
import { installPhysicalSky, setKeep } from '../globe/physicalSky';
import { fondNuit } from '../globe/nuit';
import { float } from 'three/tsl';
import { OffsetCamera } from '../globe/offsetCamera';
import { safeViewport } from '../camera/safeArea';
import { imagePatchUrl } from '../data/imagery';
import { sunDirection } from '../camera/sun';
import { createAccessoryHost } from '../globe/accessories';
import { createHomePlane } from '../globe/plane/plane';
import { createMonument } from '../globe/monuments/monument';
import { chargerMaquette } from '../globe/monuments/charger';
import { chargerGlb } from '../globe/monuments/lire-glb';

/** API exposée aux contrôles Playwright (e2e/). */
export interface ProbeApi {
  backend: string;
  cca3: string | null;
  /** Pixel écran (coin haut gauche = 0,0) d'un point du globe, `null` derrière l'horizon. */
  project(points: LngLat[]): ([number, number] | null)[];
  /** Point du globe sous un pixel écran (coordonnées continues), `null` hors du globe. */
  unproject(pixels: [number, number][]): (LngLat | null)[];
  /** Fragment shader généré pour chaque objet dessiné de la scène (contrôle de l'uniformité des dérivées). */
  fragmentShaders(): Promise<{ name: string; code: string }[]>;
  /** `bench` : médiane (ms) d'une image du post-traitement, attendue jusqu'à la fin du travail du GPU ; `null` sans mesure. */
  benchMs: number | null;
  /** `debit=N` (WebGPU) : ms par image sur N images enchaînées, GPU saturé. */
  debitMs: number | null;
}
declare global { interface Window { __probe?: ProbeApi } }

/**
 * Page de sonde (dev seulement). Paramètres :
 * - `cca3` : pays cadré comme en jeu ; sinon `at=lng,lat` et `alt` : pose explicite ;
 * - `mode=game` : textures, halo, étoiles (sinon masque) ; `tier=haute` : textures 8K ; `sun=lng,lat` : soleil forcé ;
 * - `vent=bandes` : vent par latitude au lieu du relevé ; `reflet=fixe` : ciel reflété par la mer en bleu fixe (avant le 07/11) ;
 * - `w`, `h` : taille ; `webgl` : repli WebGL 2 forcé ;
 * - `reveal`, `state`, `t` : apparence du pays (défaut : question, vague et mise en scène achevées, t = 3 s) ;
 * - `borders` : frontières de vue d'ensemble ;
 * - `beacon=lng,lat` : balise ;
 * - `safe=top,bottom` : bandes occupées, px (zone libre de la Task 4 du plan 2A-4) ;
 * - `k`, `margin`, `ctx` (θ_min) : cadrage autre que celui du jeu (contrôles de précision à cadrage serré) ;
 * - `img` (avec `cca3`, mode jeu) : photo du pays, à la taille du niveau (`img`) ou forcée (`img=1024`) ; `level` : niveau de
 *   la chaîne, le plus fin par défaut ;
 * - `post` : post-traitement du jeu, rendu sur `frames` images (16 par défaut) ; `ciel=x`, `bloomres=x` : résolution du calcul
 *   de l'atmosphère et du bloom ; `pas=n` : pas de la marche du rayon de l'atmosphère ; `seg=n` : finesse de la sphère ;
 *   `ecran=x` : densité de l'écran (1 par défaut ; le SMAA s'arrête à 2) ;
 * - `aa` : renderer antialiasé (canvas multi-échantillonné ; le jeu n'en a pas) ;
 * - `avion=e` (mode jeu) : avion de l'accueil figé à la progression e de son trajet (0 = Rabat ; plan 2A-6) ;
 * - `monument` (avec `cca3`, mode jeu) : maquette du pilote du 08/11, dépliée ; `monument=a` : figée à a degrés ;
 * - `debit=N` (WebGPU) : ms par image sur N images enchaînées, GPU saturé (lancer Chrome sans vsync) ;
 * - `bench=N` (avec `post`, WebGPU) : N images de plus, chacune attendue jusqu'à la fin du travail du GPU ; médiane dans
 *   `__probe.benchMs` (coût des effets, analyse du flou sur téléphone du 21/10).
 */
const q = new URLSearchParams(location.search);
const num = (name: string, fallback: number) => (q.has(name) ? Number(q.get(name)) : fallback);
// `smin` : plancher de la part d'écran à l'arrivée (calibrate.html le nomme ainsi) ; rejoue un cadrage passé (10 % avant le 08/11)
const framing = {
  ...FRAMING, k: num('k', FRAMING.k), margin: num('margin', FRAMING.margin), minContextDeg: num('ctx', FRAMING.minContextDeg ?? 0),
  arrival: { ...FRAMING.arrival!, share: { ...FRAMING.arrival!.share, min: num('smin', FRAMING.arrival!.share.min) } },
};
const lngLat = (s: string | null): LngLat | null => (s ? (s.split(',').map(Number) as LngLat) : null);
const width = Number(q.get('w') ?? 960), height = Number(q.get('h') ?? 600);
const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
// Sans antialias de canvas, comme le jeu (et des masques exacts au pixel) ; `aa` en force un : la passe du post-traitement ne
// doit pas hériter de ses échantillons (contrôle de post.spec).
const { renderer, backend } = await createRenderer(canvas, { forceWebGL: q.has('webgl'), antialias: q.has('aa'), trackTimestamp: q.has('bench') });
renderer.setPixelRatio(1);
renderer.setSize(width, height);

const mode = q.get('mode') === 'game' ? 'game' : 'mask';
const textures = mode === 'game' ? await loadGlobeTextures(renderer, q.get('tier') === 'haute' ? 'haute' : 'standard') : undefined;
// `vent=bandes` : sans le vent relevé, la mer prend le vent par latitude (avant le 07/11)
if (textures && q.get('vent') === 'bandes') { textures.wind?.dispose(); textures.wind = null; }
const borders = q.has('borders') ? ((await (await fetch('/data/borders.json')).json()) as LngLat[][]) : undefined;
// atmosphère physique : WebGPU en mode jeu, sauf `atmo=approchee` (planches avant/après)
// `densite=x` : densité de l'air (ATMOSPHERE.density)
const sky = mode === 'game' && backend === 'webgpu' && q.get('atmo') !== 'approchee' ? installPhysicalSky(renderer, q.has('densite') ? { densite: Number(q.get('densite')) } : {}) : null;
// `pas=n` : pas de la marche du rayon de l'atmosphère (SKY_STEPS)
if (sky && q.has('pas')) sky.context.scatteringSampleCount.value.set(Number(q.get('pas')), Number(q.get('pas')));
// `reflet=fixe` : reflet du ciel sur la mer en bleu fixe (avant le 07/11)
const globe = new Globe(mode, { textures, borders, relief: borders ? await loadReliefGrid('/') : null, sky, seaSky: q.get('reflet') === 'fixe' ? 'fixe' : 'physique' });
const camera = new OffsetCamera(FOV_Y_DEG, width / height, 0.001, 100);
// `seg=n` : sphère de la Terre à n × n/2 segments (512 dans le jeu ; coût des sommets, 06/11)
if (q.has('seg')) globe.root.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry instanceof THREE.SphereGeometry && m.material === globe.earthMaterial) { m.geometry.dispose(); m.geometry = new THREE.SphereGeometry(1, Number(q.get('seg')), Number(q.get('seg')) / 2); } });

const rec = q.get('cca3') ? (await loadCountries('/')).find((c) => c.cca3 === q.get('cca3')) : undefined;
if (q.get('cca3') && !rec) throw new Error(`pays inconnu : ${q.get('cca3')}`);
let pose: FramePose;
if (rec) {
  globe.setPatch(rec.patch, await loadPatchTexture(`/data/${rec.patch.sdf}`));
  if (q.has('img') && mode === 'game') {
    const meta = (await loadImageryIndex())?.countries[rec.cca3];
    const source = createImageSource(renderer, q.get('tier') === 'haute' ? 'haute' : 'standard');
    const size = q.get('img') ? Number(q.get('img')) : source.size;
    // Photo absente (404) : on garde la texture globale, comme le jeu.
    const level = q.has('level') ? Number(q.get('level')) : (meta?.levels.length ?? 1) - 1;
    const tex = meta ? await source.load(imagePatchUrl('/', rec.cca3, level, size)).catch(() => null) : null;
    source.dispose();
    globe.setImageLevels(meta && tex ? { meta: { center: meta.center, extentRad: meta.levels[level]!.extentRad }, tex, opacity: 1 } : null, null);
  }
  // `t` par défaut : 3 s pour une question (mise en scène achevée : liseré dessiné, voisins dans la pénombre), 0 sinon
  const state = (q.get('state') ?? 'question') as CountryState;
  globe.setLook({ visible: true, reveal: Number(q.get('reveal') ?? 1), state, stateTime: Number(q.get('t') ?? (state === 'question' ? 3 : 0)) });
  const director = new CameraDirector({
    viewport: { width, height, fovYDeg: FOV_Y_DEG }, framing, flight: FLIGHT, reducedMotion: true, start: rec.cap.center,
  });
  const safe = lngLat(q.get('safe'));
  if (safe) { const s = safeViewport({ width, height, fovYDeg: FOV_Y_DEG }, { top: safe[0], bottom: safe[1] }); director.setViewport(s.zone, s.axisY); }
  void director.flyTo(rec);
  pose = director.update(0);
} else if (q.has('home')) {
  // vue d'accueil « lever de Terre » (camera/home.ts)
  pose = { ...homePose({ width, height, fovYDeg: FOV_Y_DEG }), cut: false, axisY: 0 };
} else {
  const dir = toVec(lngLat(q.get('at')) ?? [0, 0]);
  pose = { dir, altitude: Number(q.get('alt') ?? 1.4), up: northUp(dir), cut: false, pitch: (Number(q.get('pitch') ?? 0) * Math.PI) / 180, axisY: 0 };
}
globe.applyPose(pose, camera);
globe.setBeacon(lngLat(q.get('beacon')));
const sun = lngLat(q.get('sun'));
if (sun) globe.setSun(toVec(sun));
// planches de réglage (10/10) : `lever=x,y` place le soleil derrière ce pixel (lever derrière le limbe) ; `sat` : saturation
// du jour ; `bloom` : force de la lueur ; `tm=none|aces|agx|neutral` : tone mapping (le jeu : Neutral, dans le post-traitement) ; `exp` : exposition
const lever = lngLat(q.get('lever'));
if (lever) {
  camera.updateMatrixWorld(true);
  const r = new THREE.Vector3((lever[0] / width) * 2 - 1, 1 - (lever[1] / height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
  globe.setSun([r.x, r.y, r.z]);
}
if (q.has('sat')) globe.setDaySaturation(Number(q.get('sat')));
const TONE: Record<string, THREE.ToneMapping> = { none: THREE.NoToneMapping, aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping, neutral: THREE.NeutralToneMapping };
const tone = TONE[q.get('tm') ?? ''];
if (tone !== undefined) renderer.toneMapping = tone;   // sans `post`
if (q.has('exp')) renderer.toneMappingExposure = Number(q.get('exp'));
const scene = new THREE.Scene();
// le ciel du jeu : la nuit de la vidéo (GlobeView, nuit.ts) ; `noir` : fond noir, pour mesurer un halo sans le fond
if (mode === 'game' && !q.has('noir')) scene.background = new THREE.Color().setRGB(...fondNuit(sky?.calibration.whiteBalance), THREE.LinearSRGBColorSpace);
scene.add(globe.root);
// `glb=<chemin sous /monuments, sans .glb>` (`tourne=` degrés, `contour=` px) : essayer un modèle libre candidat à la place de celui du pays
const maquette = q.has('monument') && rec
  ? (q.get('glb') ? { objet: await chargerGlb(`/monuments/${q.get('glb')}.glb`), tourne: Number(q.get('tourne') ?? 0), ...(q.has('contour') ? { contour: Number(q.get('contour')) } : {}) } : await chargerMaquette(rec.cca3))
  : null;
const accessoires = [
  ...(q.has('avion') ? [createHomePlane({ still: Number(q.get('avion')) })] : []),
  ...(maquette && rec ? [createMonument(rec.cca3, maquette, { still: (Number(q.get('monument') || 70) * Math.PI) / 180, ...(q.has('part') ? { part: Number(q.get('part')) } : {}) })].filter((a) => a !== null) : []),
];
if (accessoires.length && mode === 'game') {
  const host = createAccessoryHost(scene, { unveil: (m) => setKeep(m, float(1)) });
  host.sync(accessoires);
  const bandes = lngLat(q.get('safe'));
  host.update({ nowMs: 0, pose, sun: sun ? toVec(sun) : sunDirection(pose), viewport: { width, height, fovYDeg: FOV_Y_DEG }, safe: bandes ? { top: bandes[0], bottom: bandes[1] } : null });
}
let benchMs: number | null = null, debitMs: number | null = null;
// atmosphère physique : ses tables se calculent après le premier rendu qui les lit (physicalSky.ts) ; on les attend
if (sky) { renderer.render(scene, camera); await sky.ready(); }
let draw = () => renderer.render(scene, camera);
if (q.has('post')) {
  // `ecran=x` : densité de l'écran simulée (le SMAA s'arrête à 2)
  const o = postOptions(Number(q.get('ecran') ?? 1));
  if (q.has('bloom')) o.bloom = { ...o.bloom, strength: Number(q.get('bloom')) };
  if (tone !== undefined) o.toneMapping = tone;
  if (q.has('ciel')) o.skyScale = Number(q.get('ciel'));
  if (q.has('bloomres')) o.bloom.scale = Number(q.get('bloomres'));
  const post = createPostProcessing(renderer, scene, camera, o);
  draw = () => post.render();
  for (let i = 0, n = Number(q.get('frames') ?? 16); i < n; i++) {
    post.render();
    await new Promise((r) => requestAnimationFrame(r));
  }
  if (q.has('bench') && backend === 'webgpu') {
    // horodatages du GPU : durée des passes de l'image (l'attente de fin du travail du GPU se résolvait avant la soumission)
    await renderer.resolveTimestampsAsync('render');
    const times: number[] = [];
    for (let i = 0, n = Number(q.get('bench') || 30); i < n; i++) {
      post.render();
      await new Promise((r) => requestAnimationFrame(r));
      const ms = await renderer.resolveTimestampsAsync('render');
      if (typeof ms === 'number') times.push(ms);
    }
    benchMs = times.length ? times.sort((a, b) => a - b)[Math.floor(times.length / 2)]! : null;
  }
} else {
  renderer.render(scene, camera);
}
if (q.has('debit') && backend === 'webgpu') {
  // débit : N images enchaînées, GPU saturé (cadence débridée), jusqu'à la fin de son travail ; ms par image. Les horodatages
  // du GPU d'Apple ne se lisent pas passe par passe (18 passes de 1,5 à 2,4 ms, 06/11) : on compare des variantes.
  const queue = (renderer.backend as unknown as { device: { queue: { onSubmittedWorkDone(): Promise<void> } } }).device.queue;
  const n = Number(q.get('debit') || 120);
  for (let i = 0; i < 10; i++) { draw(); await new Promise((r) => requestAnimationFrame(r)); }
  await queue.onSubmittedWorkDone();
  const t0 = performance.now();
  for (let i = 0; i < n; i++) { draw(); await new Promise((r) => requestAnimationFrame(r)); }
  await queue.onSubmittedWorkDone();
  debitMs = (performance.now() - t0) / n;
}

const ray = new THREE.Raycaster();
const sphere = new THREE.Sphere(new THREE.Vector3(), 1);
const hit = new THREE.Vector3();
window.__probe = {
  backend,
  benchMs,
  debitMs,
  cca3: rec?.cca3 ?? null,
  project: (points) => points.map((p) => {
    const v = new THREE.Vector3(...toVec(p));
    if (v.dot(camera.position) <= 1) return null; // derrière l'horizon (sphère unité)
    v.project(camera);
    return [((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height];
  }),
  unproject: (pixels) => pixels.map(([x, y]) => {
    ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    return ray.ray.intersectSphere(sphere, hit) ? toLngLat([hit.x, hit.y, hit.z]) : null;
  }),
  fragmentShaders: async () => {
    const drawn: THREE.Object3D[] = [];
    scene.traverse((o) => { if ((o as THREE.Mesh).material) drawn.push(o); });
    return Promise.all(drawn.map(async (o) => ({
      name: `${o.type} ${(o as THREE.Mesh).geometry?.type ?? ''}`.trim(),
      code: (await renderer.debug.getShaderAsync(scene, camera, o)).fragmentShader ?? '',
    })));
  },
};
