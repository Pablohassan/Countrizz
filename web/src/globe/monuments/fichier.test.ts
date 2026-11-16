import { describe, expect, it } from 'vitest';
import { decoder, encoder } from './fichier';

describe('fichier d\'une maquette importée', () => {
  const positions = new Float32Array([-0.5, 0, 0.2, 0.5, 0, -0.3, 0, 1, 0.1, 0.25, 0.5, 0, -0.25, 0.75, 0.05, 0.1, 0.2, -0.1]);
  const couleurs = [0x9a6040, 0xfff8e7];

  it('aller-retour : couleurs exactes, positions au pas de quantification (étendue / 65 535)', () => {
    const m = decoder(encoder({ positions, couleurs }));
    expect(m.couleurs).toEqual(couleurs);
    expect(m.positions).toHaveLength(positions.length);
    m.positions.forEach((x, i) => expect(Math.abs(x - positions[i]!)).toBeLessThanOrEqual(1 / 65535 + 1e-7));
  });

  it('taille : en-tête 32 octets, 18 par triangle (positions), 3 par triangle (couleurs), complétée au mot', () => {
    expect(encoder({ positions, couleurs }).byteLength).toBe(32 + 2 * 18 + 2 * 3 + 2);
  });

  it('fichier tronqué ou d\'un autre format : erreur, pas une maquette fausse', () => {
    const b = encoder({ positions, couleurs });
    expect(() => decoder(b.slice(0, 40))).toThrow();
    const autre = new Uint8Array(b.slice(0));
    autre[0] = 0;
    expect(() => decoder(autre.buffer)).toThrow();
  });
});
