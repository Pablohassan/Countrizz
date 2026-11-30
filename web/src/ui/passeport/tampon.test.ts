import { describe, expect, it } from 'vitest';
import { FAMILLES, tamponSvg, visaExpireSvg, type TamponDef } from './tampon';

const DATE = new Date(2026, 10, 30);
const def = (famille: TamponDef['famille'], plus: Partial<TamponDef> = {}): TamponDef => ({
  famille, titre: 'RÉPUBLIQUE DU TEST', mot: 'ENTRÉE', motLatin: 'ENTRY', lieu: 'TESTVILLE · TST', encre: '#1b7a3a', ...plus,
});
const taillesPolice = (svg: string) => [...svg.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]));

describe('tamponSvg', () => {
  it.each(FAMILLES)('la famille %s porte le pays, le mot latin, le lieu, la date et la manche', (f) => {
    const svg = tamponSvg(def(f, f === 'schengen' ? { code: 'TS' } : {}), { manche: 7, date: DATE, etat: 'admis' });
    expect(svg).toMatch(/^<svg/);
    expect(svg).toContain('currentColor');
    for (const t of ['RÉPUBLIQUE DU TEST', 'ENTRY', 'TESTVILLE · TST', '30.11.26']) expect(svg).toContain(t);
    expect(svg).toMatch(/MANCHE 7|N° 0\d*7/);
    expect(svg).not.toContain('REFUSÉ');
  });

  it.each(FAMILLES)('la famille %s refusée porte « REFUSÉ » frappé par-dessus', (f) => {
    expect(tamponSvg(def(f, { code: 'TS' }), { manche: 1, date: DATE, etat: 'refuse' })).toContain('REFUSÉ');
  });

  it('le tampon Schengen a son cercle de 12 étoiles et le code du pays', () => {
    const svg = tamponSvg(def('schengen', { code: 'IS' }), { manche: 2, date: DATE, etat: 'admis' });
    expect(svg.match(/class="etoile-ue"/g)).toHaveLength(12);
    expect(svg).toContain('>IS<');
  });

  it('un mot non latin est toujours doublé de sa forme latine', () => {
    for (const f of FAMILLES) {
      const svg = tamponSvg(def(f, { mot: 'دخول', motLatin: 'ENTRY', code: 'JO' }), { manche: 3, date: DATE, etat: 'admis' });
      expect(svg).toContain('دخول');
      expect(svg).toContain('ENTRY');
    }
  });

  it.each(FAMILLES)('la famille %s reste lisible : mentions ≥ 6, mot latin ≥ 11', (f) => {
    const svg = tamponSvg(def(f, { code: 'TS' }), { manche: 4, date: DATE, etat: 'admis' });
    expect(Math.min(...taillesPolice(svg))).toBeGreaterThanOrEqual(6);
    const mot = new RegExp(`font-size="([\\d.]+)"[^>]*>[^<]*ENTRY`).exec(svg);
    expect(Number(mot?.[1])).toBeGreaterThanOrEqual(11);
  });

  it('les caractères spéciaux du texte sont échappés', () => {
    const svg = tamponSvg(def('police', { titre: 'A & B <C>' }), { manche: 1, date: DATE, etat: 'admis' });
    expect(svg).toContain('A &amp; B &lt;C&gt;');
  });
});

describe('visaExpireSvg', () => {
  it('dit « VISA EXPIRÉ » en français et « VISA EXPIRED » en anglais', () => {
    expect(visaExpireSvg('fr')).toContain('EXPIRÉ');
    expect(visaExpireSvg('en')).toContain('EXPIRED');
  });
});
