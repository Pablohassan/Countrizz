import type { Mode, Niveau } from './types';

/** +10 par bonne réponse, 0 sinon ; partie de 60 s nettes (spec 2A §2). */
export const POINTS_PER_ANSWER = 10;
export const GAME_MS = 60_000;

/** Série récompensée (spec 2026-12-04 §6) : points doublés dès la 5e bonne réponse d'affilée ; +2 s par bonne réponse. */
export const SERIE_DOUBLE = 5;
export const BONUS_MS = 2_000;
export const pointsPour = (serieApres: number): number => (serieApres >= SERIE_DOUBLE ? 2 : 1) * POINTS_PER_ANSWER;

/**
 * Pays nommé (retour d'une joueuse, 31/12) : en Facile, les modes Drapeau et Capitale disent de quel pays il s'agit, pour
 * n'avoir qu'une chose à trouver, comme en mode Pays (dont le nom est la réponse). Normal, Difficile et défi du jour
 * (`null`) : le pays reste à reconnaître.
 */
export const paysNomme = (mode: Mode, niveau: Niveau | null): boolean => niveau === 'facile' && mode !== 'country';

/**
 * Réponses lointaines (31/12) : en Facile, le mode Pays propose trois mauvaises réponses d'autres continents. C'est ce qui
 * le sépare du Normal, où elles sont du continent du pays : le nom ne peut pas y être donné, il est la réponse.
 */
export const reponsesLointaines = (mode: Mode, niveau: Niveau | null): boolean => niveau === 'facile' && mode === 'country';

/** Une manche répondue : le pays et la réponse (la fin de partie montre les drapeaux, erreurs grisées). */
export interface Round { cca3: string; ok: boolean }
export interface Tally { score: number; correct: number; rounds: Round[] }

export const emptyTally = (): Tally => ({ score: 0, correct: 0, rounds: [] });

export function recordAnswer(t: Tally, cca3: string, ok: boolean, points: number = POINTS_PER_ANSWER): Tally {
  return {
    score: t.score + (ok ? points : 0),
    correct: t.correct + (ok ? 1 : 0),
    rounds: [...t.rounds, { cca3, ok }],
  };
}
