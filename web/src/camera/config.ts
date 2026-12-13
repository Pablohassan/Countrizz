import type { CountryFlight, PinchParams } from './director';
import type { FlightParams } from './flight';
import type { FramingParams } from './framing';

/** Champ vertical de la caméra : celui de l'ancien globe.gl (`new PerspectiveCamera()`, 50°). */
export const FOV_Y_DEG = 50;

/**
 * Cadrage retenu par l'utilisateur le 02/10/2026 (réglage « B » de la planche de calibration) : le pays occupe 1/3 du
 * demi-champ (m = 3), et l'on montre toujours au moins une calotte de 3° autour de lui (θ_min) pour le situer ;
 * k = 1. Depuis le 15/10 (spec zoom §2), B n'est plus que la référence du zoom : à l'arrivée, le pays occupe entre 30 % (10 % jusqu'au
 * 08/11 : 41 px sur le Pixel 9, « trop loin ») et 80 % du petit côté, B × 1,1 pour le plus grand pays à B × 3 pour le plus
 * petit. Réglable sur calibrate.html.
 */
export const FRAMING: FramingParams = {
  k: 1, margin: 3, floor: 0.0003, overview: { landscape: 1.4, portrait: 2.2 }, minContextDeg: 3,
  arrival: { share: { min: 0.3, max: 0.8 }, sizeFactor: { large: 1.1, small: 3 }, areaRange: { maxKm2: 16859281.08, minKm2: 0.51 } },
};

/**
 * Vol : ρ de d3, durée naturelle de van Wijk bornée à [1500 ; 3500] ms (spec §5), multipliée par le facteur de zoom (1 à
 * ×1,1, 3 à ×3, spec zoom §3), plafonnée à 6 s (option A de l'utilisateur, 15/10).
 */
export const FLIGHT: Omit<FlightParams, 'alphaRad' | 'reducedMotion' | 'zoom'> = {
  rho: Math.SQRT2, timeScale: 1, minMs: 1500, maxMs: 3500, zoomRef: { from: 1.1, to: 3 }, capMs: 6000,
};

/**
 * Vols entre pays, retenus par l'utilisateur le 04/12 après essai sur téléphone : le vol « cinématique » de van Wijk sans
 * garde-fou de vitesse (les pays tirés sont à plus de 1 500 km l'un de l'autre), à 0,9 de sa vitesse naturelle, entre 6,3 et
 * 9 s, le recul montant au moins aux 3/4 de la vue d'ensemble.
 */
export const COUNTRY_FLIGHT: CountryFlight = { minMs: 6300, maxMs: 9000, timeScale: 1 / 0.9, peakShare: 0.75 };

/**
 * Niveau Difficile (vol d'avant le 04/12) : les vols qui touchaient le plafond de 6 s arrivaient de façon abrupte ; retour de
 * l'utilisateur du 13/12 : « rajouter 1 à 2 secondes pour ceux qui atteignent les 6 secondes ». Plafond porté à 7,5 s pour les
 * vols vers un pays de ce niveau ; les vols plus courts ne changent pas.
 */
export const RAPIDE_CAP_MS = 7500;

/**
 * Pendant la question, le joueur peut reculer au pincement pour situer le pays (essai du 30/11, décisions du 04/12 et du
 * 09/12) : jamais de zoom avant ; un pincement complet (doigts rapprochés ×2,5) recule jusqu'à la vue d'ensemble, 15 % au
 * moins pour un pays déjà vu de haut ; doigts levés ou réponse donnée, la vue revient au cadrage en 0,8 s.
 */
export const PINCH: PinchParams = { gestureSpan: 2.5, minOut: 1.15, returnMs: 800 };
