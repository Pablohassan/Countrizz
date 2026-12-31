import type { Rng } from './rng';
import type { DrawCountry, Lang, Mode, Question } from './types';

/** Drapeaux presque identiques : jamais proposés ensemble en mode Drapeau. */
export const FLAG_LOOKALIKES: readonly (readonly [string, string])[] = [['IDN', 'MCO'], ['ROU', 'TCD']];

/**
 * Leurres « proches » (voisins terrestres, sinon par la mer : `near`) selon la série de bonnes réponses en cours — décision
 * de l'utilisateur du 04/12 (niveau Difficile ; Facile et Normal : 0, spec 2026-12-09) : 1 au départ (« ça doit rester accessible »), 2 à la 3e bonne réponse d'affilée, 3 dès la 4e.
 * Au défi du jour, la même échelle suit le numéro de la manche (mêmes questions pour tous).
 */
export type Proches = 0 | 1 | 2 | 3;
export const prochesPour = (n: number): Proches => (n >= 4 ? 3 : n >= 3 ? 2 : 1);

/**
 * Le pays suivant n'est jamais voisin du précédent, ni de sa sous-région, ni à moins de 2 500 km de ses frontières (décisions
 * du 04/12 : 1 500 km entre les centres d'abord, puis 2 000 km entre les bords — la Russie et le Japon se suivaient ; 09/12 :
 * 2 500 km, « pour donner un peu plus de profondeur au jeu », aux deux niveaux). Les paires sont calculées sur les contours
 * au build (`close`, `npm run geodata:proches`).
 */
export const TROP_PRES_KM = 2500;
const RAYON_KM = 6371;

/** Distance entre les centres des calottes (corps principaux), en km. */
export function distanceKm(a: Pick<DrawCountry, 'cap'>, b: Pick<DrawCountry, 'cap'>): number {
  const r = Math.PI / 180;
  const [l1, p1] = a.cap.center, [l2, p2] = b.cap.center;
  const c = Math.sin(p1 * r) * Math.sin(p2 * r) + Math.cos(p1 * r) * Math.cos(p2 * r) * Math.cos((l2 - l1) * r);
  return RAYON_KM * Math.acos(Math.max(-1, Math.min(1, c)));
}

export const tropPres = (a: DrawCountry, b: DrawCountry): boolean =>
  a.neighbors.includes(b.cca3) || b.neighbors.includes(a.cca3) || a.subregion === b.subregion || a.close.includes(b.cca3) || b.close.includes(a.cca3);

/** Ce que le joueur voit d'une réponse : sert à garantir quatre réponses distinctes à l'écran. */
export function labelOf(c: DrawCountry, mode: Mode, lang: Lang): string {
  return mode === 'flag' ? c.flag : mode === 'country' ? c.name[lang] : c.capital[lang];
}

const twins = (a: string, b: string) => FLAG_LOOKALIKES.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

function shuffled<T>(list: readonly T[], rng: Rng): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Tirage pondéré ; poids tous nuls : uniforme. */
function pondere<T>(list: readonly T[], poids: (x: T) => number, rng: Rng): T {
  const w = list.map((x) => Math.max(0, poids(x) || 0));
  const total = w.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return list[Math.floor(rng.next() * list.length)]!;
  let r = rng.next() * total;
  for (let i = 0; i < list.length; i++) { r -= w[i]!; if (r < 0 && w[i]! > 0) return list[i]!; }
  return list[w.findLastIndex((x) => x > 0)]!;
}

export interface DrawOptions {
  /** Pays demandés d'abord, tant qu'il en reste (pilote des monuments, `?monuments`). */
  first?: ReadonlySet<string>;
  /** Poids de chaque pays pour la cible (mémoire d'une partie à l'autre, `memoire.ts`) ; 1 partout sans. */
  poids?: (cca3: string) => number;
  /** Mauvaises réponses d'un autre continent que le pays demandé (Facile en mode Pays, 31/12 : `reponsesLointaines`). */
  ailleurs?: boolean;
}

/**
 * Prochaine manche (spec 2026-12-04) : un pays jamais demandé de la partie, jamais trop près du dernier demandé (l'exclusion
 * tombe s'il ne reste qu'eux), tiré selon `poids` ; trois mauvaises réponses : `proches` parmi les frontaliers terrestres (`neighbors`), complétés au besoin dans `near`, le reste du même
 * continent (hors `near`), élargi tant qu'il en manque ; avec `ailleurs`, d'un autre continent d'abord ; quatre libellés
 * distincts dans la langue jouée ; en mode Drapeau, jamais deux drapeaux jumeaux. `null` : plus aucun pays à demander.
 */
export function drawQuestion(all: DrawCountry[], asked: readonly string[], proches: Proches, mode: Mode, lang: Lang, rng: Rng, opts: DrawOptions = {}): Question | null {
  const deja = new Set(asked);
  const fresh = all.filter((c) => !deja.has(c.cca3));
  if (fresh.length === 0) return null;
  const ahead = opts.first ? fresh.filter((c) => opts.first!.has(c.cca3)) : [];
  let from = ahead.length ? ahead : fresh;
  const last = asked.length ? all.find((c) => c.cca3 === asked[asked.length - 1]) : undefined;
  if (last && !ahead.length) {
    const loin = from.filter((c) => !tropPres(last, c));
    if (loin.length) from = loin;
  }
  const target = opts.poids ? pondere(from, (c) => opts.poids!(c.cca3), rng) : from[Math.floor(rng.next() * from.length)]!;

  const chosen: DrawCountry[] = [];
  const labels = new Set([labelOf(target, mode, lang)]);
  const take = (pool: readonly DrawCountry[], upTo: number) => {
    for (const c of shuffled(pool, rng)) {
      if (chosen.length >= upTo) return;
      if (c.cca3 === target.cca3 || chosen.includes(c)) continue;
      const label = labelOf(c, mode, lang);
      if (labels.has(label)) continue;
      if (mode === 'flag' && [target, ...chosen].some((o) => twins(o.cca3, c.cca3))) continue;
      chosen.push(c);
      labels.add(label);
    }
  };
  // frontaliers terrestres d'abord ; les plus proches par la mer seulement quand il n'y en a plus (îles, pays à un voisin)
  const near = new Set(target.near), voisins = new Set(target.neighbors);
  // Facile en mode Pays : d'un autre continent, et jamais un proche d'en face (l'Espagne pour le Maroc), qui reste un piège
  if (opts.ailleurs) take(all.filter((c) => c.region !== target.region && !near.has(c.cca3) && !voisins.has(c.cca3)), 3);
  take(all.filter((c) => voisins.has(c.cca3)), proches);
  take(all.filter((c) => near.has(c.cca3) && !voisins.has(c.cca3)), proches);
  take(all.filter((c) => c.region === target.region && !near.has(c.cca3)), 3);
  take(all.filter((c) => !near.has(c.cca3)), 3);
  take(all, 3);
  if (chosen.length < 3) throw new Error(`tirage : moins de quatre réponses distinctes possibles pour ${target.cca3}`);
  const answer = Math.floor(rng.next() * 4);
  const options = chosen.map((c) => c.cca3);
  options.splice(answer, 0, target.cca3);
  return { cca3: target.cca3, options, answer };
}
