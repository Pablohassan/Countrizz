import { describe, expect, it } from 'vitest';
import { BONUS_MS, emptyTally, GAME_MS, pointsPour, POINTS_PER_ANSWER, recordAnswer, SERIE_DOUBLE } from './rules';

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
  it('constantes du spec', () => {
    expect([POINTS_PER_ANSWER, GAME_MS, SERIE_DOUBLE, BONUS_MS]).toEqual([10, 60_000, 5, 2_000]);
  });
});
