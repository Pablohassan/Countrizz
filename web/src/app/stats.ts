import type { KeyValueStorage } from '../game/prefs';

/**
 * Statistiques de fréquentation (16/12 : « savoir combien de personnes se connectent à Countrizz »). Une simple requête
 * `/__stats?…` par événement (réponse 204 de nginx) : la requête elle-même est la donnée, comptée dans le journal du pod
 * (Loki, tableau de bord Grafana « Countrizz — fréquentation »). Ce qui part : l'événement, un numéro tiré au hasard par
 * appareil (aucun nom, aucune donnée du joueur) et quelques champs du jeu (mode, niveau, score). Le numéro est renouvelé
 * après 13 mois (mesure d'audience dispensée de consentement selon la CNIL : usage propre au site, données agrégées).
 */
export const STATS_KEY = 'countrizz:visiteur';
export const VIE_VISITEUR_MS = 395 * 86_400_000;

export type EvenementStats = 'ouverture' | 'partie' | 'fin';
export type ChampsStats = Record<string, string | number>;

const tirage = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');

/** Le numéro de l'appareil : relu, ou tiré (et gardé) s'il manque ou a plus de 13 mois. */
export function visiteur(storage: KeyValueStorage | null, now: number, tirer: () => string = tirage): string {
  try {
    const lu = JSON.parse(storage?.getItem(STATS_KEY) ?? 'null') as { id?: unknown; depuis?: unknown } | null;
    if (lu && typeof lu.id === 'string' && typeof lu.depuis === 'number' && now - lu.depuis <= VIE_VISITEUR_MS) return lu.id;
  } catch { /* illisible : on en tire un autre */ }
  const id = tirer();
  try { storage?.setItem(STATS_KEY, JSON.stringify({ id, depuis: now })); } catch { /* plein ou refusé : pour la visite seulement */ }
  return id;
}

export const urlStats = (e: EvenementStats, id: string, champs: ChampsStats): string =>
  `/__stats?${new URLSearchParams({ e, v: id, ...Object.fromEntries(Object.entries(champs).map(([k, v]) => [k, String(v)])) })}`;

/** `actif` faux en développement et pendant les tests (crochets actifs) : rien n'est envoyé ni gardé. */
export function creerStats(o: { actif: boolean; storage: KeyValueStorage | null; now(): number; envoyer?(url: string): void; tirer?(): string }) {
  const envoyer = o.envoyer ?? ((u: string) => { fetch(u, { cache: 'no-store', keepalive: true }).catch(() => {}); });
  let id: string | null = null;
  return (e: EvenementStats, champs: ChampsStats): void => {
    if (!o.actif) return;
    id ??= visiteur(o.storage, o.now(), o.tirer);
    envoyer(urlStats(e, id, champs));
  };
}
