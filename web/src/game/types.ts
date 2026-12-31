import type { CountryRecord } from '../data/types';

/** Les trois modes du jeu (spec 2A §12) : Drapeau, Pays, Capitale. */
export type Mode = 'flag' | 'country' | 'capital';
export const MODES: readonly Mode[] = ['flag', 'country', 'capital'];

export type Lang = 'fr' | 'en';

/**
 * Niveau d'une partie classique (spec 2026-12-09 ; trois niveaux depuis le 31/12, « il faut un facile, un normal et un
 * difficile ») :
 * - Facile : vol lent (6,3–9 s) ; en Drapeau et en Capitale le pays est nommé (`paysNomme`) ; en mode Pays les mauvaises
 *   réponses viennent d'autres continents (`reponsesLointaines`) ;
 * - Normal : l'ancien Facile, inchangé (vol lent, aucun voisin imposé parmi les réponses, pays à reconnaître) ;
 * - Difficile : vol d'avant le 04/12 (1,5–6 s) et voisins selon la série.
 */
export type Niveau = 'facile' | 'normal' | 'difficile';
export const NIVEAUX: readonly Niveau[] = ['facile', 'normal', 'difficile'];

/** Ce dont le tirage a besoin d'un pays. */
export type DrawCountry = Pick<CountryRecord, 'cca3' | 'region' | 'subregion' | 'neighbors' | 'near' | 'close' | 'cap' | 'name' | 'capital' | 'flag'>;

/** Une manche : le pays demandé et quatre réponses (codes cca3) ; `options[answer]` est le pays demandé. */
export interface Question { cca3: string; options: string[]; answer: number }
