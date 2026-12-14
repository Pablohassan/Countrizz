import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { eclat, eciVersMonde, lireCatalogue, mondeVersGalactique, uvGalactique } from './ciel';
import { toLngLat, type Vec3 } from '../geo/vec';

const RAD = Math.PI / 180;
const eci = (raDeg: number, decDeg: number): Vec3 => {
  const a = raDeg * RAD, d = decDeg * RAD;
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
};
const mul = (m: readonly number[], v: Vec3): Vec3 => [
  m[0]! * v[0] + m[1]! * v[1] + m[2]! * v[2], m[3]! * v[0] + m[4]! * v[1] + m[5]! * v[2], m[6]! * v[0] + m[7]! * v[1] + m[8]! * v[2],
];
const proche = (a: Vec3, b: Vec3, eps = 1e-3) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i]!, -Math.log10(eps)));

describe('catalogue des étoiles (Yale BSC5, données de @takram/three-atmosphere)', () => {
  const buf = readFileSync(new URL('../../public/ciel/etoiles.bin', import.meta.url));
  const cat = lireCatalogue(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

  it('9 096 étoiles, directions unitaires', () => {
    expect(cat.n).toBe(9096);
    for (let i = 0; i < cat.n; i += 97) expect(Math.hypot(cat.dir[3 * i]!, cat.dir[3 * i + 1]!, cat.dir[3 * i + 2]!)).toBeCloseTo(1, 3);
  });

  it('la plus brillante est Sirius (magnitude −1,46 ; AD 101,29°, déc. −16,72°)', () => {
    let k = 0;
    for (let i = 1; i < cat.n; i++) if (cat.mag[i]! < cat.mag[k]!) k = i;
    expect(cat.mag[k]!).toBeCloseTo(-1.46, 1);
    const d: Vec3 = [cat.dir[3 * k]!, cat.dir[3 * k + 1]!, cat.dir[3 * k + 2]!];
    proche(d, eci(101.287, -16.716), 1e-2);
  });

  it('déclinaisons australes corrigées (le fichier stocke −d + m/60 + s/3600) : Canopus à −52,70°, Achernar à −57,24°', () => {
    const pres = (ra: number, mMax: number) => {
      let k = -1;
      for (let i = 0; i < cat.n; i++) {
        const a = (Math.atan2(cat.dir[3 * i + 1]!, cat.dir[3 * i]!) / RAD + 360) % 360;
        if (Math.abs(a - ra) < 0.3 && cat.mag[i]! < mMax && (k < 0 || cat.mag[i]! < cat.mag[k]!)) k = i;
      }
      return Math.asin(cat.dir[3 * k + 2]!) / RAD;
    };
    expect(pres(95.988, 0)).toBeCloseTo(-52.696, 1);
    expect(pres(24.429, 1)).toBeCloseTo(-57.237, 1);
    expect(pres(279.23, 0.5)).toBeCloseTo(38.78, 1); // Véga, boréale : inchangée
  });
});

describe('repères du ciel', () => {
  it('le pôle céleste est au-dessus du pôle Nord ; l’angle sidéral tourne le ciel autour de lui', () => {
    proche(eciVersMonde([0, 0, 1], 0.7), [0, 1, 0]);
    // une étoile d'ascension droite θ passe au méridien 0
    expect(toLngLat(eciVersMonde(eci(40, 20), 40 * RAD))[0]).toBeCloseTo(0, 6);
    expect(toLngLat(eciVersMonde(eci(40, 20), 40 * RAD))[1]).toBeCloseTo(20, 6);
  });

  it('centre galactique (AD 266,40°, déc. −28,94°) → l = 0, b = 0 ; pôle galactique Nord → b = 90°', () => {
    const theta = 1.234, m = mondeVersGalactique(theta);
    proche(mul(m, eciVersMonde(eci(266.405, -28.936), theta)), [1, 0, 0]);
    proche(mul(m, eciVersMonde(eci(192.859, 27.128), theta)), [0, 0, 1]);
  });

  it('texture : centre galactique au milieu, pôle Nord galactique en haut (v = 1, texture retournée)', () => {
    expect(uvGalactique([1, 0, 0])).toEqual([0.5, 0.5]);
    expect(uvGalactique([0, 0, 1])[1]).toBeCloseTo(1, 9);
    expect(uvGalactique([0, 1, 0])[0]).toBeCloseTo(0.75, 9); // l = +90° à droite du centre, comme le script
  });
});

describe('éclat des étoiles', () => {
  it('plus brillante → plus grande et plus intense ; la plus faible reste visible', () => {
    const faible = eclat(6.5), moyenne = eclat(3), sirius = eclat(-1.46);
    expect(faible.taille).toBeGreaterThanOrEqual(1);
    expect(faible.intensite).toBeGreaterThan(0);
    expect(moyenne.taille).toBeGreaterThan(faible.taille);
    expect(moyenne.intensite).toBeGreaterThan(faible.intensite);
    expect(sirius.taille).toBeGreaterThan(moyenne.taille);
    expect(sirius.intensite).toBeGreaterThan(moyenne.intensite);
  });
});
