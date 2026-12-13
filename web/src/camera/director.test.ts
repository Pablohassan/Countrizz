import { describe, expect, it } from 'vitest';
import { CameraDirector } from './director';
import { FLIGHT, FRAMING } from './config';
import { arrivalAltitude, frameAltitude } from './framing';
import { homePose } from './home';
import { safeViewport } from './safeArea';
import { angleBetween, toLngLat, toVec } from '../geo/vec';

const opts = {
  viewport: { width: 1300, height: 750, fovYDeg: 50 },
  framing: { k: 1, margin: 1.2, floor: 0.0005, overview: { landscape: 1.4, portrait: 2.2 } },
  flight: { rho: Math.SQRT2, timeScale: 1, minMs: 1500, maxMs: 3500 },
  reducedMotion: false,
  start: [2.35, 48.85] as [number, number],
};
const japan = { areaKm2: 377975, cap: { center: [137.5, 36.2] as [number, number], radiusDeg: 8.84 } };
const france = { areaKm2: 551695, cap: { center: [1.86, 46.6] as [number, number], radiusDeg: 4.87 } };

describe('CameraDirector', () => {
  it('démarre en vue d’ensemble au-dessus du point de départ', () => {
    const d = new CameraDirector(opts);
    const p = d.update(0);
    expect(p.altitude).toBe(1.4);
    expect(angleBetween(p.dir, toVec([2.35, 48.85]))).toBeLessThan(1e-9);
  });

  it('flyTo rend sa durée et se résout à true à l’arrivée, pas avant', async () => {
    const d = new CameraDirector(opts);
    d.update(0);
    const t = d.flyTo(japan);
    expect(t.durationMs).toBeGreaterThanOrEqual(1500);
    expect(t.durationMs).toBeLessThanOrEqual(3500);
    let done: boolean | null = null;
    void t.arrived.then((ok) => { done = ok; });
    d.update(t.durationMs - 1);
    await Promise.resolve();
    expect(done).toBeNull();
    d.update(t.durationMs);
    await t.arrived;
    expect(done).toBe(true);
    expect(angleBetween(d.update(5000).dir, toVec(japan.cap.center))).toBeLessThan(1e-9);
  });

  it('un vol remplacé se résout à false tout de suite ; le second repart de la pose courante, sans saut', async () => {
    const d = new CameraDirector(opts);
    d.update(0);
    const first = d.flyTo(japan);
    const before = d.update(800);
    const second = d.flyTo(france);
    const after = d.update(800);
    expect(angleBetween(before.dir, after.dir)).toBeLessThan(1e-9);
    expect(await first.arrived).toBe(false);
    d.update(10_000);
    expect(await second.arrived).toBe(true);
  });

  it('le cadrage suit le viewport courant', () => {
    const d = new CameraDirector(opts);
    d.update(0);
    void d.flyTo(france);
    d.update(10_000);
    const desktopAlt = d.update(10_000).altitude;
    d.setViewport({ width: 390, height: 844, fovYDeg: 50 });
    void d.flyTo(france);
    d.update(30_000);
    expect(d.update(30_000).altitude).toBeGreaterThan(desktopAlt);
  });

  it('un changement de viewport pendant un vol ne fait pas sauter la caméra', () => {
    const d = new CameraDirector(opts);
    d.update(0);
    void d.flyTo(japan);
    const a = d.update(1000);
    d.setViewport({ width: 390, height: 844, fovYDeg: 50 });
    const b = d.update(1000);
    expect(angleBetween(a.dir, b.dir)).toBeLessThan(1e-12);
    expect(b.altitude).toBe(a.altitude);
  });

  it('après une rotation de l’écran, le pays visé est recadré par un vol court (spec §5 : α recalculé)', () => {
    const d = new CameraDirector(opts);
    d.update(0);
    void d.flyTo(france);
    d.update(10_000);
    d.setViewport({ width: 390, height: 844, fovYDeg: 50 });
    const start = d.update(10_000);
    expect(start.altitude).toBeLessThan(0.3); // pas de saut au changement
    // France (θ = 4,87°) en portrait 390×844, m = 1,2 : cos θ + sin θ / tan(12,1598°/1,2) − 1 = 0,471395
    expect(d.update(10_700).altitude).toBeCloseTo(0.471395, 5);
  });

  it('pendant un vol, le recadrage attend l’arrivée', () => {
    const d = new CameraDirector(opts);
    d.update(0);
    void d.flyTo(japan);
    d.update(1000);
    d.setViewport({ width: 390, height: 844, fovYDeg: 50 });
    d.update(10_000); // arrivée sur le cadrage paysage, puis recadrage
    // Japon (θ = 8,84°) en portrait : 0,847966
    expect(d.update(10_700).altitude).toBeCloseTo(0.847966, 5);
  });

  it('à l’accueil, la vue d’ensemble suit l’orientation (1,4 paysage, 2,2 portrait)', () => {
    const d = new CameraDirector(opts);
    expect(d.update(0).altitude).toBe(1.4);
    d.setViewport({ width: 390, height: 844, fovYDeg: 50 });
    expect(d.update(700).altitude).toBeCloseTo(2.2, 9);
  });

  it('setFraming change le cadrage des vols suivants', () => {
    const d = new CameraDirector(opts);
    d.update(0);
    void d.flyTo(france);
    d.update(10_000);
    const before = d.update(10_000).altitude;
    d.setFraming({ ...opts.framing, margin: 2.4 });
    void d.flyTo(france);
    d.update(30_000);
    expect(d.update(30_000).altitude).toBeGreaterThan(before);
  });

  it('mouvement réduit : coupe à la frame suivante, signalée', async () => {
    const d = new CameraDirector({ ...opts, reducedMotion: true });
    d.update(0);
    const flight = d.flyTo(japan);
    const p = d.update(16);
    expect(flight.durationMs).toBe(0);
    await flight.arrived;
    expect(p.cut).toBe(true);
    expect(angleBetween(p.dir, toVec(japan.cap.center))).toBeLessThan(1e-9);
  });

  it('sans vue d’accueil, le tangage reste nul', () => {
    const d = new CameraDirector(opts);
    expect(d.update(0).pitch).toBe(0);
  });

  it('démarre sur la vue d’accueil quand on la demande : pose et tangage immédiats', () => {
    const phone = { width: 390, height: 844, fovYDeg: 50 };
    const d = new CameraDirector({ ...opts, viewport: phone, startAtHome: true });
    const p = d.update(0), h = homePose(phone);
    expect(angleBetween(p.dir, h.dir)).toBeLessThan(1e-9);
    expect(p.altitude).toBe(h.altitude);
    expect(p.pitch).toBeCloseTo(h.pitch, 12);
  });

  it('un vol vers un pays depuis l’accueil ramène le tangage à 0 sans saut', async () => {
    const phone = { width: 390, height: 844, fovYDeg: 50 };
    const d = new CameraDirector({ ...opts, viewport: phone, startAtHome: true });
    const h = homePose(phone).pitch;
    d.update(0);
    const flight = d.flyTo(france);
    expect(d.update(0).pitch).toBeCloseTo(h, 9);
    const mid = d.update(800).pitch;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(h);
    d.update(10_000);
    await flight.arrived;
    expect(d.update(10_000).pitch).toBe(0);
  });

  it('flyToHome rejoint la vue d’accueil et y reste au changement de viewport', async () => {
    const phone = { width: 390, height: 844, fovYDeg: 50 };
    const d = new CameraDirector({ ...opts, viewport: phone });
    d.update(0);
    void d.flyTo(france);
    d.update(10_000);
    const home = d.flyToHome();
    d.update(20_000);
    await home.arrived;
    const p = d.update(20_000), h = homePose(phone);
    expect(angleBetween(p.dir, h.dir)).toBeLessThan(1e-9);
    expect(p.altitude).toBeCloseTo(h.altitude, 9);
    expect(p.pitch).toBeCloseTo(h.pitch, 9);
    d.setViewport({ width: 1300, height: 750, fovYDeg: 50 });
    expect(d.update(21_000).altitude).toBeCloseTo(h.altitude, 9);
  });

  it('mouvement réduit : pas de rotation lente à l’accueil (spec 2A §5.7)', () => {
    const d = new CameraDirector({ ...opts, reducedMotion: true });
    d.update(0);
    d.setIdleSpin(6);
    expect(angleBetween(d.update(0).dir, d.update(5000).dir)).toBe(0);
  });

  it('au retour d’un onglet caché, la rotation ne saute pas de toute la durée d’absence', () => {
    const d = new CameraDirector(opts);
    d.update(0);
    d.setIdleSpin(6);
    const a = toLngLat(d.update(0).dir), b = toLngLat(d.update(50_000).dir);
    expect(Math.abs(b[0] - a[0])).toBeLessThan(1);   // 6°/s × 50 s = 300° (60° modulo le tour) sans plafond ; ≤ 0,6° avec
  });

  it('la rotation lente garde le tangage de l’accueil', () => {
    const phone = { width: 390, height: 844, fovYDeg: 50 };
    const d = new CameraDirector({ ...opts, viewport: phone, startAtHome: true });
    d.update(0);
    d.setIdleSpin(1.5);
    expect(d.update(4000).pitch).toBeCloseTo(homePose(phone).pitch, 12);
  });

  it('rotation lente au repos : la caméra glisse vers l’ouest, la Terre semble tourner vers l’est', () => {
    const d = new CameraDirector(opts);
    d.update(0);
    d.setIdleSpin(6);
    const a = toLngLat(d.update(0).dir);
    for (let ms = 20; ms < 1000; ms += 20) d.update(ms);   // des images de 20 ms (le pas est plafonné à 100 ms)
    const b = toLngLat(d.update(1000).dir);
    expect(b[0] - a[0]).toBeCloseTo(-6, 9);
    expect(b[1]).toBeCloseTo(a[1], 9);
  });

  it('mouvement réduit activé à chaud : la rotation s’arrête, puis reprend quand on le retire', () => {
    const d = new CameraDirector(opts);
    d.update(0);
    d.setIdleSpin(6);
    for (let ms = 20; ms <= 500; ms += 20) d.update(ms);
    d.setReducedMotion(true);
    const a = d.update(520).dir;
    for (let ms = 540; ms <= 1500; ms += 20) d.update(ms);
    expect(angleBetween(a, d.update(1500).dir)).toBe(0);
    d.setReducedMotion(false);
    for (let ms = 1520; ms <= 2500; ms += 20) d.update(ms);
    expect(angleBetween(a, d.update(2500).dir)).toBeGreaterThan(0.05);
  });

  it('mouvement réduit activé pendant un vol : le vol finit tel quel, le suivant coupe', async () => {
    const d = new CameraDirector(opts);
    d.update(0);
    const first = d.flyTo(japan);
    const a = d.update(800);
    d.setReducedMotion(true);
    const b = d.update(816);
    expect(angleBetween(a.dir, b.dir)).toBeLessThan(2 * Math.PI / 180);   // pas de saut vers l'arrivée
    d.update(10_000);
    expect(await first.arrived).toBe(true);
    expect(d.flyTo(france).durationMs).toBe(0);
  });

  it('zone libre au repos : altitude et axe rejoignent la zone par un vol court, sans saut', () => {
    const phone = { width: 390, height: 844, fovYDeg: 50 };
    const d = new CameraDirector({ ...opts, viewport: phone });
    d.update(0);
    void d.flyTo(france);
    d.update(10_000);
    const before = d.update(10_000);
    expect(before.axisY).toBe(0);
    const { zone, axisY } = safeViewport(phone, { top: 80, bottom: 300 });
    d.setViewport(zone, axisY);
    const start = d.update(10_000);
    expect(start.axisY).toBe(0);
    expect(start.altitude).toBe(before.altitude);
    const mid = d.update(10_200).axisY;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(axisY);
    const end = d.update(11_000);
    expect(end.axisY).toBeCloseTo(axisY, 12);
    expect(end.altitude).toBeCloseTo(frameAltitude(france.cap.radiusDeg, zone, opts.framing), 9);
  });

  it('zone libre posée pendant un vol : appliquée à l’arrivée, par le recadrage', async () => {
    const phone = { width: 390, height: 844, fovYDeg: 50 };
    const d = new CameraDirector({ ...opts, viewport: phone });
    d.update(0);
    const t = d.flyTo(japan);
    const a = d.update(800);
    const { zone, axisY } = safeViewport(phone, { top: 80, bottom: 300 });
    d.setViewport(zone, axisY);
    const b = d.update(800);
    expect(b.axisY).toBe(a.axisY);
    expect(angleBetween(a.dir, b.dir)).toBeLessThan(1e-12);
    d.update(10_000);
    expect(await t.arrived).toBe(true);
    expect(d.update(11_000).axisY).toBeCloseTo(axisY, 12);
  });

  it('un vol interpole l’axe vers la zone courante', () => {
    const phone = { width: 390, height: 844, fovYDeg: 50 };
    const d = new CameraDirector({ ...opts, viewport: phone });
    const { zone, axisY } = safeViewport(phone, { top: 80, bottom: 300 });
    d.update(0);
    d.setViewport(zone, axisY);
    d.update(2000);
    const t = d.flyTo(japan);
    expect(d.update(2000).axisY).toBeCloseTo(axisY, 12);
    d.update(2000 + t.durationMs);
    expect(d.update(2000 + t.durationMs).axisY).toBeCloseTo(axisY, 12);
  });

  it('l’accueil ignore la zone libre : au repos, poser la zone ne bouge ni le tangage ni l’axe (revue finale 2A-4)', () => {
    const phone = { width: 390, height: 844, fovYDeg: 50 };
    const d = new CameraDirector({ ...opts, viewport: phone, startAtHome: true });
    const before = d.update(0);
    const { zone, axisY } = safeViewport(phone, { top: 80, bottom: 300 });
    d.setViewport(zone, axisY, phone);
    const after = d.update(1000);
    expect(after.pitch).toBeCloseTo(before.pitch, 12);
    expect(after.axisY).toBe(0);
    expect(after.altitude).toBe(before.altitude);
  });

  it('home() avec la zone posée : la vue d’accueil exacte, sans saut quand la zone s’efface (revue finale 2A-4)', async () => {
    const phone = { width: 390, height: 844, fovYDeg: 50 };
    const d = new CameraDirector({ ...opts, viewport: phone });
    const { zone, axisY } = safeViewport(phone, { top: 80, bottom: 300 });
    d.update(0);
    d.setViewport(zone, axisY, phone);
    void d.flyTo(france);
    d.update(10_000);
    const t = d.flyToHome();
    d.update(20_000);
    expect(await t.arrived).toBe(true);
    const p = d.update(20_000), h = homePose(phone);
    expect(p.pitch).toBeCloseTo(h.pitch, 9);
    expect(p.axisY).toBe(0);
    d.setViewport(phone, 0, phone);
    const q = d.update(20_016);
    expect(q.pitch).toBeCloseTo(h.pitch, 9);
    expect(q.axisY).toBe(0);
  });
});

describe('arrivée au cadrage serré (spec zoom §2-3)', () => {
  const phone = { width: 390, height: 844, fovYDeg: 50 };
  const vatican = { areaKm2: 0.51, cap: { center: [12.4528, 41.9037] as [number, number], radiusDeg: 0.0049 } };
  it('flyTo arrive à arrivalAltitude ; depuis la vue d’ensemble, le Vatican vole 6000 ms', () => {
    const d = new CameraDirector({ ...opts, viewport: phone, framing: FRAMING, flight: FLIGHT });
    d.update(0);
    const t = d.flyTo(vatican);
    expect(t.durationMs).toBe(6000);
    expect(d.update(6000).altitude).toBeCloseTo(arrivalAltitude(vatican, phone, FRAMING), 9);
  });
  it('le recadrage (changement de viewport) ne prend pas le facteur de zoom', () => {
    const d = new CameraDirector({ ...opts, viewport: phone, framing: FRAMING, flight: FLIGHT });
    d.update(0);
    void d.flyTo(vatican);
    d.update(6000);
    d.setViewport({ width: 844, height: 390, fovYDeg: 50 });
    const start = d.update(6000).altitude;
    expect(d.update(6600).altitude).not.toBe(start);   // le vol de recadrage dure au plus 600 ms
    expect(d.update(6600).altitude).toBeCloseTo(arrivalAltitude(vatican, { width: 844, height: 390, fovYDeg: 50 }, FRAMING), 9);
  });
});

describe('vol cinématique entre pays (spec 2026-12-04)', () => {
  const country = { minMs: 6300, maxMs: 9000, timeScale: 1 / 0.9, peakShare: 0.75 };
  const ref = { ...opts, flight: { ...opts.flight, zoomRef: { from: 1.1, to: 3 }, capMs: 6000 } };

  it('flyTo : entre 6,3 et 9 s, recul au moins aux 3/4 de la vue d’ensemble ; la vue d’ensemble garde le vol court', () => {
    const d = new CameraDirector({ ...ref, countryFlight: country });
    d.update(0);
    const t = d.flyTo({ areaKm2: 41285, cap: { center: [8.2, 46.8], radiusDeg: 2 } });   // la Suisse, tout près du départ
    expect(t.durationMs).toBeGreaterThanOrEqual(6300);
    expect(t.durationMs).toBeLessThanOrEqual(9000);
    let top = 0;
    for (let ms = 0; ms <= t.durationMs; ms += 20) top = Math.max(top, d.update(ms).altitude);
    expect(top).toBeGreaterThanOrEqual(0.75 * 1.4 * 0.999);
    const o = d.flyToOverview();
    expect(o.durationMs).toBeLessThanOrEqual(6000);
  });

  it('sans réglage pour les pays : le vol d’avant', () => {
    const a = new CameraDirector(ref), b = new CameraDirector({ ...ref, countryFlight: country });
    a.update(0); b.update(0);
    expect(a.flyTo(japan).durationMs).toBeLessThanOrEqual(6000);
    expect(b.flyTo(japan).durationMs).toBeGreaterThanOrEqual(6300);
  });

  it('vol rapide (niveau Difficile, 09/12) : le vol d’avant même avec le réglage pour les pays', () => {
    const d = new CameraDirector({ ...ref, countryFlight: country });
    d.update(0);
    const t = d.flyTo(japan, { rapide: true });
    expect(t.durationMs).toBeLessThanOrEqual(6000);
    d.update(t.durationMs);
    expect(d.flyTo(france).durationMs).toBeGreaterThanOrEqual(6300);
  });

  it('vol rapide (13/12 : « 1 à 2 s de plus pour ceux qui atteignent les 6 s ») : plafond à 7,5 s, les vols plus courts inchangés', () => {
    // le jeu : cadrage retenu et vol d'avant le 04/12, au format du téléphone
    const jeu = { ...opts, viewport: { width: 412, height: 915, fovYDeg: 50 }, framing: FRAMING, flight: FLIGHT, countryFlight: country };
    const singapour = { areaKm2: 728, cap: { center: [103.8, 1.35] as [number, number], radiusDeg: 0.15 } };
    const espagne = { areaKm2: 505990, cap: { center: [-3.7, 40.2] as [number, number], radiusDeg: 5 } };
    const sans = new CameraDirector(jeu), avec = new CameraDirector({ ...jeu, rapideCapMs: 7500 });
    sans.update(0); avec.update(0);
    expect(sans.flyTo(singapour, { rapide: true }).durationMs).toBe(6000);   // petit pays au loin : touchait le plafond
    const long = avec.flyTo(singapour, { rapide: true }).durationMs;
    expect(long).toBeGreaterThan(6000);
    expect(long).toBeLessThanOrEqual(7500);
    const a = new CameraDirector(jeu), b = new CameraDirector({ ...jeu, rapideCapMs: 7500 });
    a.update(0); b.update(0);
    const court = a.flyTo(espagne, { rapide: true }).durationMs;
    expect(court).toBeLessThan(6000);
    expect(b.flyTo(espagne, { rapide: true }).durationMs).toBe(court);
    // les autres vols (vue d'ensemble, accueil) gardent leur plafond de 6 s
    expect(avec.flyToOverview().durationMs).toBeLessThanOrEqual(6000);
  });
});

describe('dézoom au pincement pendant la question (09/12 : jamais de zoom avant, recul jusqu’à la vue d’ensemble)', () => {
  const pinch = { gestureSpan: 2.5, minOut: 1.15, returnMs: 800 };
  const overview = 1.4;   // vue d'ensemble de `opts` (paysage)
  /** Arrivé sur le Japon, question ouverte au pincement ; rend le directeur et l'altitude d'arrivée. */
  const arrive = async () => {
    const d = new CameraDirector({ ...opts, pinch });
    d.update(0);
    const t = d.flyTo(japan);
    d.update(t.durationMs);
    await t.arrived;
    const h = d.update(t.durationMs + 1).altitude;
    return { d, h, t0: t.durationMs + 1 };
  };

  it('un pincement complet (doigts rapprochés ×2,5) recule jusqu’à la vue d’ensemble, pas au-delà', async () => {
    const { d, h, t0 } = await arrive();
    expect(h).toBeLessThan(overview / 2);
    d.allowPinch(true);
    d.pinch(2.5);
    expect(d.update(t0 + 2000).altitude).toBeCloseTo(overview, 6);
    d.pinch(10);
    expect(d.update(t0 + 4000).altitude).toBeCloseTo(overview, 6);
  });

  it('à mi-geste, à mi-chemin (échelle log) entre le cadrage du pays et la vue d’ensemble', async () => {
    const { d, h, t0 } = await arrive();
    d.allowPinch(true);
    d.pinch(Math.sqrt(2.5));
    expect(d.update(t0 + 2000).altitude).toBeCloseTo(Math.sqrt(h * overview), 6);
  });

  it('pays déjà vu de haut : au moins 15 % de recul', async () => {
    const d = new CameraDirector({ ...opts, pinch });
    d.update(0);
    d.allowPinch(true);   // vue d'ensemble, sans pays visé
    d.pinch(2.5);
    expect(d.update(2000).altitude).toBeCloseTo(overview * 1.15, 6);
  });

  it('écarter les doigts (f < 1) ne zoome jamais plus près que le cadrage du pays', async () => {
    const { d, h, t0 } = await arrive();
    d.allowPinch(true);
    d.pinch(0.5);
    expect(d.update(t0 + 2000).altitude).toBeCloseTo(h, 9);
    d.pinch(1.5); d.update(t0 + 4000);
    d.pinch(0.1);
    expect(d.update(t0 + 6000).altitude).toBeCloseTo(h, 6);
  });

  it('sans question ouverte (vol, révélation) : le pincement est ignoré', async () => {
    const { d, h, t0 } = await arrive();
    expect(d.pinchOpen).toBe(false);
    d.pinch(2.5);
    expect(d.update(t0 + 2000).altitude).toBeCloseTo(h, 9);
  });

  it('doigts levés : retour au cadrage du pays en 800 ms, sans à-coup', async () => {
    const { d, h, t0 } = await arrive();
    d.allowPinch(true);
    d.pinch(2.5); d.update(t0 + 2000);
    d.releasePinch();
    const a = d.update(t0 + 2000);
    const mid = d.update(t0 + 2400).altitude;
    expect(a.altitude).toBeCloseTo(overview, 6);
    expect(mid).toBeLessThan(overview);
    expect(mid).toBeGreaterThan(h);
    expect(d.update(t0 + 2800).altitude).toBeCloseTo(h, 9);
  });

  it('un nouveau pincement après le retour repart du cadrage du pays', async () => {
    const { d, h, t0 } = await arrive();
    d.allowPinch(true);
    d.pinch(2.5); d.update(t0 + 2000);
    d.releasePinch(); d.update(t0 + 2000); d.update(t0 + 2800);
    d.pinch(Math.sqrt(2.5));
    expect(d.update(t0 + 5000).altitude).toBeCloseTo(Math.sqrt(h * overview), 6);
  });

  it('réponse donnée : le pincement se ferme et la vue revient', async () => {
    const { d, h, t0 } = await arrive();
    d.allowPinch(true);
    d.pinch(2.5); d.update(t0 + 2000);
    d.allowPinch(false);
    expect(d.pinchOpen).toBe(false);
    d.update(t0 + 2000);
    expect(d.update(t0 + 2800).altitude).toBeCloseTo(h, 9);
  });

  it('un vol parti en plein dézoom repart de la vue affichée, sans saut', async () => {
    const { d, t0 } = await arrive();
    d.allowPinch(true);
    d.pinch(2.5);
    const vue = d.update(t0 + 2000).altitude;
    d.flyTo(france);
    expect(d.update(t0 + 2000).altitude).toBeCloseTo(vue, 6);
  });

  it('sans réglage de pincement : jamais ouvert', () => {
    const d = new CameraDirector(opts);
    d.allowPinch(true);
    expect(d.pinchOpen).toBe(false);
  });
});
