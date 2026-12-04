import type { PolygonCoords } from './geometry';
import { TROP_PRES_KM } from '../../../src/game/draw';

type Vec = [number, number, number];

const versVec = ([lng, lat]: number[]): Vec => {
  const l = (lng! * Math.PI) / 180, p = (lat! * Math.PI) / 180;
  return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
};
const angle = (a: Vec, b: Vec) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

interface Nuage { pts: Vec[]; centre: Vec; rayon: number }

/** Les sommets des anneaux extérieurs, `points` au plus (un sur k), et la calotte qui les contient (pour écarter vite). */
function nuage(polys: PolygonCoords[], points: number): Nuage {
  const tous = polys.flatMap((p) => p[0] ?? []);
  const pas = Math.max(1, Math.ceil(tous.length / points));
  const pts = tous.filter((_, i) => i % pas === 0).map(versVec);
  const s = pts.reduce<Vec>((a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]], [0, 0, 0]);
  const n = Math.hypot(...s) || 1;
  const centre: Vec = [s[0] / n, s[1] / n, s[2] / n];
  return { pts, centre, rayon: Math.max(0, ...pts.map((v) => angle(centre, v))) };
}

function distance(a: Nuage, b: Nuage): number {
  let best = Infinity;
  for (const u of a.pts) for (const v of b.pts) { const d = angle(u, v); if (d < best) best = d; }
  return best;
}

/**
 * Les pays « proches » de chacun (spec 2026-12-04 §3) : tous ses voisins terrestres, puis les plus proches par la distance
 * entre contours (pas entre centres : Taïwan doit avoir la Chine), jusqu'à `min` ; triés par distance, voisins en tête.
 */
export function prochesDe(contours: ReadonlyMap<string, PolygonCoords[]>, voisins: ReadonlyMap<string, readonly string[]>,
  { min = 4, points = 400 }: { min?: number; points?: number } = {}): Map<string, string[]> {
  const nuages = new Map([...contours].map(([k, p]) => [k, nuage(p, points)] as const));
  const out = new Map<string, string[]>();
  for (const [a, na] of nuages) {
    const terre = new Set((voisins.get(a) ?? []).filter((v) => nuages.has(v)));
    const besoin = Math.max(min, terre.size);
    // candidats par borne basse croissante ; on s'arrête quand la borne dépasse le `besoin`-ième meilleur trouvé
    const cands = [...nuages].filter(([b]) => b !== a)
      .map(([b, nb]) => ({ b, nb, borne: Math.max(0, angle(na.centre, nb.centre) - na.rayon - nb.rayon) }))
      .sort((x, y) => x.borne - y.borne);
    const mesures: { b: string; d: number; terre: boolean }[] = [];
    for (const c of cands) {
      const autres = mesures.filter((m) => !m.terre).map((m) => m.d).sort((x, y) => x - y);
      const manque = besoin - terre.size;
      const terreFaite = [...terre].every((t) => mesures.some((m) => m.b === t));
      if (terreFaite && autres.length >= manque && (manque <= 0 || c.borne > autres[manque - 1]!)) break;
      mesures.push({ b: c.b, d: distance(na, c.nb), terre: terre.has(c.b) });
    }
    const t = mesures.filter((m) => m.terre).sort((x, y) => x.d - y.d);
    const o = mesures.filter((m) => !m.terre).sort((x, y) => x.d - y.d).slice(0, Math.max(0, min - t.length));
    out.set(a, [...t, ...o].map((m) => m.b));
  }
  return out;
}

/**
 * Pour chaque pays, ceux dont les contours sont à moins de `km` (distance entre bords, pas entre centres : décision de
 * l'utilisateur du 04/12, « la distance minimum n'est pas respectée » — Japon et Russie ont 4 250 km entre leurs centres,
 * 57 km entre leurs bords). Symétrique ; triés par code.
 */
export function aMoinsDe(contours: ReadonlyMap<string, PolygonCoords[]>, km: number, { points = 400 }: { points?: number } = {}): Map<string, string[]> {
  const seuil = km / 6371;
  const nuages = [...contours].map(([k, p]) => [k, nuage(p, points)] as const);
  const out = new Map(nuages.map(([k]) => [k, [] as string[]]));
  for (let i = 0; i < nuages.length; i++) {
    for (let j = i + 1; j < nuages.length; j++) {
      const [a, na] = nuages[i]!, [b, nb] = nuages[j]!;
      if (angle(na.centre, nb.centre) - na.rayon - nb.rayon >= seuil) continue;
      if (distance(na, nb) < seuil) { out.get(a)!.push(b); out.get(b)!.push(a); }
    }
  }
  for (const v of out.values()) v.sort();
  return out;
}

/** Polygones dont un sommet tombe dans la calotte du corps principal (+1°) : la Guyane ne rend pas la France proche du Brésil. */
export function corpsPrincipal(polys: PolygonCoords[], cap: { center: number[]; radiusDeg: number }): PolygonCoords[] {
  const c = versVec(cap.center), r = ((cap.radiusDeg + 1) * Math.PI) / 180;
  const gardes = polys.filter((p) => (p[0] ?? []).some((q) => angle(c, versVec(q)) <= r));
  return gardes.length ? gardes : polys;
}

/** Ajoute `near`, `close` et `population` aux fiches (build complet ou `npm run geodata:proches`) ; ordre des champs du type. */
export function completerPays<T extends { cca3: string; neighbors: string[]; cap: { center: number[]; radiusDeg: number }; areaKm2: number }>(
  fiches: T[], contours: ReadonlyMap<string, PolygonCoords[]>, population: Record<string, number>,
): (T & { near: string[]; close: string[]; population: number })[] {
  const corps = new Map(fiches.map((f) => [f.cca3, corpsPrincipal(contours.get(f.cca3) ?? [], f.cap)] as const));
  const proches = prochesDe(corps, new Map(fiches.map((f) => [f.cca3, f.neighbors])), { min: 4 });
  const pres = aMoinsDe(corps, TROP_PRES_KM);
  return fiches.map((f) => {
    const pop = population[f.cca3];
    if (!pop || !(pop > 0)) throw new Error(`${f.cca3} : population manquante`);
    // les voisins terrestres en font toujours partie (le contour simplifié peut les écarter de quelques mètres)
    const close = [...new Set([...(pres.get(f.cca3) ?? []), ...f.neighbors.filter((n) => pres.has(n))])].sort();
    const out = { ...f, near: proches.get(f.cca3) ?? [], close, population: Math.round(pop) };
    // near et close après neighbors, population avant areaKm2 : le fichier se relit dans l'ordre du type
    const ordre = Object.keys(f).filter((k) => k !== 'near' && k !== 'close' && k !== 'population')
      .flatMap((k) => (k === 'neighbors' ? ['neighbors', 'near', 'close'] : k === 'areaKm2' ? ['population', 'areaKm2'] : [k]));
    return Object.fromEntries(ordre.map((k) => [k, out[k as keyof typeof out]])) as T & { near: string[]; close: string[]; population: number };
  });
}
