import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FAMILLES } from './tampon';
import { SCHENGEN, tamponDe } from './tampons';
import table from './tampons.json';

const pays = (JSON.parse(readFileSync('public/data/countries.json', 'utf8')) as { cca3: string }[]).map((c) => c.cca3);

describe('la table des tampons', () => {
  it('a une entrée complète pour chacun des 197 pays', () => {
    expect(pays).toHaveLength(197);
    for (const c of pays) {
      const t = (table as Record<string, { famille: string; motLatin: string; lieu: string; titre: string }>)[c];
      expect(t, c).toBeDefined();
      expect(FAMILLES, c).toContain(t!.famille);
      expect(t!.motLatin.trim(), c).not.toBe('');
      expect(t!.lieu.trim(), c).not.toBe('');
      expect(t!.titre.trim(), c).not.toBe('');
    }
  });

  it('met les 29 pays Schengen en famille schengen, avec leur code', () => {
    expect(SCHENGEN.size).toBe(29);
    for (const c of SCHENGEN.keys()) {
      expect(tamponDe(c).famille, c).toBe('schengen');
      expect(tamponDe(c).code, c).toBeTruthy();
    }
  });

  it('met le Japon, la Chine, la Corée du Sud et Taïwan en famille verticale', () => {
    for (const c of ['JPN', 'CHN', 'KOR', 'TWN']) expect(tamponDe(c).famille, c).toBe('vertical');
  });

  it('rend un tampon de repli pour un pays inconnu', () => {
    const t = tamponDe('ZZZ');
    expect(t.famille).toBe('police');
    expect(t.motLatin).toBe('ENTRY');
  });
});
