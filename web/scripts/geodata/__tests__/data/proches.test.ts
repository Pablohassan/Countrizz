import { describe, expect, it } from 'vitest';
import { byCca3, loadCountries } from './helpers';

const all = loadCountries();
const codes = new Set(all.map((c) => c.cca3));

describe('countries.json : proches et population (spec 2026-12-04)', () => {
  it('4 proches au moins, tous jouables, distincts, voisins terrestres en tête', () => {
    for (const c of all) {
      expect(c.near.length, c.cca3).toBeGreaterThanOrEqual(4);
      expect(new Set(c.near).size, c.cca3).toBe(c.near.length);
      expect(c.near, c.cca3).not.toContain(c.cca3);
      for (const n of c.near) expect(codes.has(n), `${c.cca3} → ${n}`).toBe(true);
      expect([...c.near.slice(0, c.neighbors.length)].sort(), c.cca3).toEqual([...c.neighbors].sort());
    }
  });

  it('les îles ont leurs voisins par la mer (distance entre contours, corps principal)', () => {
    expect(byCca3(all, 'TWN').near).toContain('CHN');
    expect(byCca3(all, 'JPN').near.slice(0, 4)).toEqual(expect.arrayContaining(['KOR', 'PRK']));
    expect(byCca3(all, 'CUB').near).toContain('BHS');
    expect(byCca3(all, 'MLT').near.slice(0, 2)).toEqual(expect.arrayContaining(['ITA', 'TUN']));
    expect(byCca3(all, 'MDG').near).not.toContain('FRA');
  });

  it('à moins de 2 500 km entre les bords (`close`, décisions du 04/12 et du 09/12) : symétrique, voisins compris, mesuré entre les bords et non les centres', () => {
    for (const c of all) {
      expect(c.close, c.cca3).not.toContain(c.cca3);
      for (const n of c.neighbors) expect(c.close, `${c.cca3} → ${n}`).toContain(n);
      for (const n of c.close) {
        expect(codes.has(n), `${c.cca3} → ${n}`).toBe(true);
        expect(byCca3(all, n).close, `${n} ← ${c.cca3}`).toContain(c.cca3);
      }
    }
    // centres à plus de 1 500 km, bords tout près (ou à moins de 2 000 km) : la règle d'avant les laissait se suivre
    for (const [a, b] of [['KAZ', 'MNG'], ['JPN', 'RUS'], ['CUB', 'USA'], ['DZA', 'ITA'], ['DEU', 'NOR'], ['RUS', 'TUR'], ['FRA', 'DZA']]) {
      expect(byCca3(all, a!).close, `${a} – ${b}`).toContain(b);
    }
    // 09/12 : entre 2 000 et 2 500 km des bords
    for (const [a, b] of [['DEU', 'EGY'], ['FRA', 'EGY'], ['BRA', 'CUB'], ['AUS', 'MYS'], ['ESP', 'FIN']]) expect(byCca3(all, a!).close, `${a} – ${b}`).toContain(b);
    for (const [a, b] of [['FRA', 'JPN'], ['BRA', 'AUS'], ['ISL', 'EGY']]) expect(byCca3(all, a!).close, `${a} – ${b}`).not.toContain(b);
  });

  it('population positive, ordre de grandeur juste', () => {
    for (const c of all) expect(c.population, c.cca3).toBeGreaterThan(0);
    expect(byCca3(all, 'VAT').population).toBeLessThan(2000);
    expect(byCca3(all, 'CHN').population).toBeGreaterThan(1e9);
    expect(byCca3(all, 'FRA').population).toBeGreaterThan(6e7);
  });
});
