import { describe, expect, it } from 'vitest';
import { planFlight, zoomDurationFactor, type Pose } from './flight';
import { angleBetween, northUp, toVec, type Vec3 } from '../geo/vec';

const deg = Math.PI / 180;
const params = { alphaRad: 25 * deg, rho: Math.SQRT2, timeScale: 1, minMs: 1500, maxMs: 3500 };
const pose = (lngLat: [number, number], altitude: number): Pose => {
  const dir = toVec(lngLat);
  return { dir, altitude, up: northUp(dir) };
};
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sample = (f: ReturnType<typeof planFlight>, n = 2000) => Array.from({ length: n + 1 }, (_, i) => f.at(i / n));

describe('vol de van Wijk sur la sphère', () => {
  const paris = pose([2.35, 48.85], 0.22), tokyo = pose([139.7, 35.7], 0.39);
  const f = planFlight(paris, tokyo, params);

  it('part de la pose de départ et arrive exactement sur la cible', () => {
    const [a, b] = [f.at(0), f.at(1)];
    expect(angleBetween(a.dir, paris.dir)).toBeLessThan(1e-9);
    expect(a.altitude).toBeCloseTo(0.22, 9);
    expect(angleBetween(b.dir, tokyo.dir)).toBeLessThan(1e-9);
    expect(b.altitude).toBeCloseTo(0.39, 9);
    expect(angleBetween(b.up, tokyo.up)).toBeLessThan(1e-9);
  });

  it('monte puis redescend quand la distance est grande', () => {
    const top = Math.max(...sample(f).map((p) => p.altitude));
    expect(top).toBeGreaterThan(1);
  });

  it('reste continu : ni saut de direction ni saut d’altitude', () => {
    const s = sample(f);
    for (let i = 1; i < s.length; i++) {
      expect(angleBetween(s[i - 1]!.dir, s[i]!.dir)).toBeLessThan(0.5 * deg);
      expect(Math.abs(s[i]!.altitude - s[i - 1]!.altitude)).toBeLessThan(0.01);
    }
  });

  it('sans pointe de vitesse au milieu : accélération du regard ≤ 400 °/s², nulle au départ et à l’arrivée', () => {
    // Regard vers l'origine : sa rotation est celle de `dir`. Échantillons à 60 i/s sur la durée réelle du vol (méthode du
    // vérificateur de parcours, skill mise-en-scene-camera-voyage, 10/10 : la cubique culminait à 844 °/s² au milieu).
    const n = Math.round((f.durationMs / 1000) * 60), dt = 1 / 60;
    const s = Array.from({ length: n + 1 }, (_, i) => f.at(i / n).dir);
    const w = s.slice(1).map((d, i) => angleBetween(s[i]!, d) / deg / dt);
    const acc = w.slice(1).map((v, i) => Math.abs(v - w[i]!) / dt);
    expect(Math.max(...acc)).toBeLessThanOrEqual(400);
    expect(Math.max(acc[0]!, acc[acc.length - 1]!)).toBeLessThan(5);
  });

  it('durée bornée à [1500 ; 3500] ms', () => {
    expect(f.durationMs).toBeGreaterThanOrEqual(1500);
    expect(f.durationMs).toBeLessThanOrEqual(3500);
    expect(planFlight(pose([6.1, 49.6], 0.02), pose([4.5, 50.6], 0.06), params).durationMs).toBeGreaterThanOrEqual(1500);
  });
});

describe('le haut de la caméra', () => {
  it('ne se retourne pas d’un coup en passant au-dessus du pôle', () => {
    // (−100°, 70°) → (80°, 70°) : le grand cercle passe par le pôle Nord
    const f = planFlight(pose([-100, 70], 0.9), pose([80, 70], 1.3), params);
    const s = sample(f);
    let worst = 0;
    for (let i = 1; i < s.length; i++) worst = Math.max(worst, angleBetween(s[i - 1]!.up, s[i]!.up));
    expect(worst).toBeLessThan(1 * deg);
    for (const p of s) expect(Math.abs(dot(p.up, p.dir))).toBeLessThan(1e-9);
    expect(angleBetween(f.at(1).up, northUp(toVec([80, 70])))).toBeLessThan(1e-9);
  });

  it('un vol sur place garde le nord en haut', () => {
    const a = pose([2.35, 48.85], 0.22);
    const f = planFlight(a, { ...a, altitude: 0.5 }, params);
    expect(angleBetween(f.at(0.5).up, a.up)).toBeLessThan(1e-9);
    expect(f.at(1).altitude).toBeCloseTo(0.5, 9);
  });
});

describe('mouvement réduit', () => {
  it('coupe : durée nulle, arrivée immédiate', () => {
    const f = planFlight(pose([0, 0], 0.5), pose([90, 0], 0.3), { ...params, reducedMotion: true });
    expect(f.durationMs).toBe(0);
    expect(angleBetween(f.at(0).dir, toVec([90, 0]))).toBeLessThan(1e-9);
  });
});

describe('durée selon le zoom (spec zoom §3)', () => {
  const ref = { from: 1.1, to: 3 };
  it('1 à ×1,1 et en deçà, 3 à ×3, linéaire en log2, sans plafond propre', () => {
    expect(zoomDurationFactor(1.1, ref)).toBeCloseTo(1, 12);
    expect(zoomDurationFactor(0.71, ref)).toBe(1);
    expect(zoomDurationFactor(3, ref)).toBeCloseTo(3, 12);
    expect(zoomDurationFactor(Math.sqrt(1.1 * 3), ref)).toBeCloseTo(2, 12);
    expect(zoomDurationFactor(184, ref)).toBeGreaterThan(3);
  });
  it('un zoom ×3 met trois fois le temps d’un zoom ×1,1 ; plafond à 6000 ms ; mouvement réduit : 0', () => {
    const a = pose([6.1, 49.6], 0.02), b = pose([4.5, 50.6], 0.06);
    const p = { ...params, zoomRef: ref, capMs: 6000 };
    const base = planFlight(a, b, { ...p, zoom: 1.1 }).durationMs;
    expect(base).toBe(planFlight(a, b, params).durationMs);          // ×1,1 : la durée d'aujourd'hui
    expect(planFlight(a, b, { ...p, zoom: 3 }).durationMs).toBeCloseTo(Math.min(6000, 3 * base), 6);
    expect(planFlight(a, b, { ...p, zoom: 184 }).durationMs).toBe(6000);
    expect(planFlight(a, b, { ...p, zoom: Infinity }).durationMs).toBe(6000);
    expect(planFlight(a, b, { ...p, zoom: 184, reducedMotion: true }).durationMs).toBe(0);
  });
});

describe('vol cinématique entre pays (spec vol cinématique, 04/12)', () => {
  const ref = { from: 1.1, to: 3 };
  const libre = { ...params, minMs: 0, maxMs: Infinity, zoomRef: ref };
  const cine = (floor: number) => ({ ...params, zoomRef: ref, minMs: 6300, maxMs: 9000, timeScale: 1 / 0.9, cinematic: { minPeakAltitude: floor } });
  const top = (f: ReturnType<typeof planFlight>) => Math.max(...sample(f).map((p) => p.altitude));
  const paris = pose([2.35, 48.85], 0.22), tokyo = pose([139.7, 35.7], 0.39), rome = pose([12.5, 41.9], 0.2);

  it('durée : la naturelle de van Wijk, zoom compris, ralentie à 0,9 puis bornée à [6300 ; 9000] ms — sans plafond de 6 s', () => {
    const naturel = (a: Pose, b: Pose, zoom: number) => planFlight(a, b, { ...libre, zoom }).durationMs / 0.9;
    // au milieu des bornes : la durée naturelle telle quelle
    const z = [1, 1.5, 2, 2.5, 3].find((k) => { const n = naturel(paris, tokyo, k); return n > 6300 && n < 9000; })!;
    expect(z).toBeDefined();
    expect(planFlight(paris, tokyo, { ...cine(0), zoom: z }).durationMs).toBeCloseTo(naturel(paris, tokyo, z), 6);
    // court : 6,3 s au moins ; long et très zoomé : 9 s au plus
    expect(planFlight(paris, rome, { ...cine(0), zoom: 1.1 }).durationMs).toBe(6300);
    expect(planFlight(pose([6.1, 49.6], 0.002), pose([174.8, -41.3], 0.001), { ...cine(0), zoom: 3 }).durationMs).toBe(9000);
    expect(planFlight(paris, tokyo, { ...cine(0), zoom: 3, reducedMotion: true }).durationMs).toBe(0);
  });

  it('recule au moins jusqu’à la hauteur minimale quand van Wijk resterait plus bas', () => {
    expect(top(planFlight(paris, rome, params))).toBeLessThan(1);
    const f = planFlight(paris, rome, cine(1.65));
    expect(top(f)).toBeGreaterThanOrEqual(1.65 * 0.999);
    expect(top(f)).toBeLessThan(1.65 * 1.01);
  });

  it('ne touche pas au trajet de van Wijk quand il monte déjà plus haut', () => {
    const a = planFlight(paris, tokyo, params), b = planFlight(paris, tokyo, cine(0.5));
    expect(top(a)).toBeGreaterThan(0.5);
    for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      expect(b.at(t).altitude).toBeCloseTo(a.at(t).altitude, 12);
      expect(angleBetween(b.at(t).dir, a.at(t).dir)).toBeLessThan(1e-12);
    }
  });

  it('part de la pose de départ, arrive exactement, sans saut ni d’altitude ni de direction', () => {
    const f = planFlight(paris, rome, cine(1.65));
    expect(f.at(0).altitude).toBeCloseTo(0.22, 9);
    expect(f.at(1).altitude).toBeCloseTo(0.2, 9);
    expect(angleBetween(f.at(1).dir, rome.dir)).toBeLessThan(1e-9);
    const s = sample(f);
    for (let i = 1; i < s.length; i++) {
      expect(angleBetween(s[i - 1]!.dir, s[i]!.dir)).toBeLessThan(0.5 * deg);
      expect(Math.abs(Math.log(s[i]!.altitude / s[i - 1]!.altitude))).toBeLessThan(0.02);
    }
  });
});
