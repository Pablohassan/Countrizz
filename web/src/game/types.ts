import type { CountryRecord } from '../data/types';

/** Les trois modes du jeu (spec 2A §12) : Drapeau, Pays, Capitale. */
export type Mode = 'flag' | 'country' | 'capital';
export const MODES: readonly Mode[] = ['flag', 'country', 'capital'];

export type Lang = 'fr' | 'en';

/**
 * Niveau d'une partie classique (spec 2026-12-09) : Facile, vol lent (6,3–9 s), aucun voisin imposé parmi les réponses et,
 * depuis le 31/12, pays nommé en Drapeau et en Capitale (`paysNomme`) ; Difficile, vol d'avant le 04/12 (1,5–6 s) et
 * voisins selon la série.
 */
export type Niveau = 'facile' | 'difficile';
export const NIVEAUX: readonly Niveau[] = ['facile', 'difficile'];

/** Ce dont le tirage a besoin d'un pays. */
export type DrawCountry = Pick<CountryRecord, 'cca3' | 'region' | 'subregion' | 'neighbors' | 'near' | 'close' | 'cap' | 'name' | 'capital' | 'flag'>;

/** Une manche : le pays demandé et quatre réponses (codes cca3) ; `options[answer]` est le pays demandé. */
export interface Question { cca3: string; options: string[]; answer: number }
