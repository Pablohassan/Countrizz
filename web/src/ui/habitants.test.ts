import { describe, expect, it } from 'vitest';
import { habitants } from './habitants';

describe('habitants à la révélation (spec 2026-12-04 §7)', () => {
  it('millions : une décimale sous 10 M, entier au-dessus', () => {
    expect(habitants(2_377_128, 'fr')).toBe('2,4 M d’habitants');
    expect(habitants(68_551_653, 'fr')).toBe('69 M d’habitants');
    expect(habitants(1_408_975_000, 'fr')).toBe('1 409 M d’habitants');
    expect(habitants(2_377_128, 'en')).toBe('2.4M people');
    expect(habitants(68_551_653, 'en')).toBe('69M people');
  });
  it('sous le million : arrondi à deux chiffres significatifs', () => {
    expect(habitants(9_646, 'fr')).toBe('9 600 habitants');
    expect(habitants(825, 'fr')).toBe('830 habitants');
    expect(habitants(512_000, 'en')).toBe('510,000 people');
  });
});
