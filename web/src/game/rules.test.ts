import { describe, expect, it } from 'vitest';
import { BONUS_MS, emptyTally, GAME_MS, paysNomme, pointsPour, reponsesLointaines, POINTS_PER_ANSWER, recordAnswer, SERIE_DOUBLE } from './rules';
import { MODES } from './types';

describe('score', () => {
  it('+10 par bonne réponse, 0 sinon ; « bonnes / total » ; drapeaux de la partie dans l\'ordre', () => {
    let t = emptyTally();
    t = recordAnswer(t, 'FRA', true);
    t = recordAnswer(t, 'JPN', false);
    t = recordAnswer(t, 'BRA', true);
    expect(t.score).toBe(20);
    expect(t.correct).toBe(2);
    expect(t.rounds).toEqual([{ cca3: 'FRA', ok: true }, { cca3: 'JPN', ok: false }, { cca3: 'BRA', ok: true }]);
  });
  it('série récompensée (04/12) : 20 points dès la 5e bonne réponse d’affilée', () => {
    expect([1, 4, 5, 6, 30].map(pointsPour)).toEqual([10, 10, 20, 20, 20]);
    expect(recordAnswer(emptyTally(), 'FRA', true, 20).score).toBe(20);
    expect(recordAnswer(emptyTally(), 'FRA', false, 20).score).toBe(0);
  });
  it('pays nommé (31/12) : en Facile, Drapeau et Capitale nomment le pays ; jamais en mode Pays, en Normal, en Difficile ni au défi', () => {
    expect(paysNomme('flag', 'facile')).toBe(true);
    expect(paysNomme('capital', 'facile')).toBe(true);
    expect(paysNomme('country', 'facile')).toBe(false);
    for (const mode of MODES) {
      expect(paysNomme(mode, 'normal'), mode).toBe(false);
      expect(paysNomme(mode, 'difficile'), mode).toBe(false);
      expect(paysNomme(mode, null), mode).toBe(false);
    }
  });
  it('réponses lointaines (31/12) : en Facile, le mode Pays propose des pays d\'autres continents ; nulle part ailleurs', () => {
    expect(reponsesLointaines('country', 'facile')).toBe(true);
    expect(reponsesLointaines('flag', 'facile')).toBe(false);
    expect(reponsesLointaines('capital', 'facile')).toBe(false);
    for (const mode of MODES) for (const niveau of ['normal', 'difficile', null] as const) expect(reponsesLointaines(mode, niveau), `${mode} ${niveau}`).toBe(false);
  });
  it('constantes du spec', () => {
    expect([POINTS_PER_ANSWER, GAME_MS, SERIE_DOUBLE, BONUS_MS]).toEqual([10, 60_000, 5, 2_000]);
  });
});
