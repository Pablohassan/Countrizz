import { MeshoptSimplifier } from 'meshoptimizer';
import { LARGEUR } from '../../../src/globe/monuments/papier';
import { versLineaire, versSrgb } from './glb';

/**
 * Un modèle libre repeint en papier (16/11) : peu de teintes en aplats (`palette`), sous un budget de triangles
 * (`simplifier`), ramené à l'encombrement des maquettes (`normaliser`, comme `construire` dans papier.ts).
 */
await MeshoptSimplifier.ready;

export interface Soupe { positions: number[]; couleurs: number[] }

const lin = (h: number) => [16, 8, 0].map((s) => versLineaire(((h >> s) & 255) / 255));
const versHex = (c: number[]) => c.reduce((h, x) => (h << 8) | Math.round(Math.min(1, Math.max(0, versSrgb(x))) * 255), 0);
const d2 = (a: number[], b: number[]) => (a[0]! - b[0]!) ** 2 + (a[1]! - b[1]!) ** 2 + (a[2]! - b[2]!) ** 2;

/**
 * Ramène les couleurs à `k` aplats au plus (k-moyennes en linéaire, pondérées par `poids`, l'aire des triangles :
 * une grande face compte plus qu'un détail). Départ déterministe : la teinte la plus lourde, puis la plus éloignée.
 */
export function palette(couleurs: number[], poids: number[], k: number): number[] {
  const teintes = [...new Set(couleurs)];
  if (teintes.length <= k) return couleurs;
  const P = new Map<number, number>();
  couleurs.forEach((c, i) => P.set(c, (P.get(c) ?? 0) + poids[i]!));
  const pts = teintes.map((t) => ({ t, c: lin(t), w: P.get(t)! }));
  const centres = [pts.reduce((a, b) => (b.w > a.w ? b : a)).c];
  while (centres.length < k) centres.push(pts.reduce((a, b) => (Math.min(...centres.map((c) => d2(b.c, c))) * b.w > Math.min(...centres.map((c) => d2(a.c, c))) * a.w ? b : a)).c);
  let choix = pts.map(() => 0);
  for (let it = 0; it < 30; it++) {
    choix = pts.map((p) => centres.reduce((m, c, j) => (d2(p.c, c) < d2(p.c, centres[m]!) ? j : m), 0));
    centres.forEach((_, j) => {
      const g = pts.filter((_, i) => choix[i] === j), w = g.reduce((s, p) => s + p.w, 0);
      if (w > 0) centres[j] = [0, 1, 2].map((ch) => g.reduce((s, p) => s + p.c[ch]! * p.w, 0) / w);
    });
  }
  const vers = new Map(pts.map((p, i) => [p.t, versHex(centres[choix[i]!]!)]));
  return couleurs.map((c) => vers.get(c)!);
}

/**
 * Au plus `budget` triangles (meshoptimizer). Les sommets sont soudés par (position, couleur) : entre deux teintes, ils
 * restent doublés, et meshoptimizer replie ces coutures d'un même pas (pas de fente entre deux aplats). Couleur d'un
 * triangle simplifié : celle de la majorité de ses sommets.
 */
export function simplifier(s: Soupe, budget: number): Soupe {
  if (s.couleurs.length <= budget) return s;
  const cle = new Map<string, number>(), xyz: number[] = [], teinte: number[] = [], idx: number[] = [];
  s.couleurs.forEach((c, t) => {
    for (let v = 0; v < 3; v++) {
      const p = s.positions.slice(t * 9 + v * 3, t * 9 + v * 3 + 3), k = `${p.map((x) => x.toFixed(6)).join(',')}|${c}`;
      let i = cle.get(k);
      if (i === undefined) { i = teinte.length; cle.set(k, i); xyz.push(...p); teinte.push(c); }
      idx.push(i);
    }
  });
  const pos = new Float32Array(xyz), ind = new Uint32Array(idx);
  let out: Uint32Array = ind;
  for (const err of [0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1]) {
    out = MeshoptSimplifier.simplify(ind, pos, 3, budget * 3, err)[0];
    if (out.length <= budget * 3) break;
  }
  if (out.length > budget * 3) out = MeshoptSimplifier.simplifySloppy(ind, pos, 3, null, budget * 3, 1)[0];
  const positions: number[] = [], couleurs: number[] = [];
  for (let t = 0; t < out.length; t += 3) {
    const v = [out[t]!, out[t + 1]!, out[t + 2]!], c = v.map((i) => teinte[i]!);
    positions.push(...v.flatMap((i) => xyz.slice(i * 3, i * 3 + 3)));
    couleurs.push(c[1] === c[2] ? c[1]! : c[0]!);
  }
  return { positions, couleurs };
}

/** Tourne de `tourne` degrés autour de la verticale, centre en x et z, pose sur y = 0, encombrement 1 (papier.ts). */
export function normaliser(positions: number[], tourne: number): number[] {
  const a = (tourne * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const p = positions.map((_, i) => {
    const b = i - (i % 3), x = positions[b]!, z = positions[b + 2]!;
    return i % 3 === 0 ? x * c + z * s : i % 3 === 2 ? -x * s + z * c : positions[i]!;
  });
  const bornes = [0, 1, 2].map((j) => { const v = p.filter((_, i) => i % 3 === j); return [Math.min(...v), Math.max(...v)] as const; });
  const [[x0, x1], [y0, y1], [z0, z1]] = bornes as [[number, number], [number, number], [number, number]];
  const k = 1 / Math.max(y1 - y0, LARGEUR * Math.max(x1 - x0, z1 - z0));
  return p.map((v, i) => (i % 3 === 0 ? (v - (x0 + x1) / 2) * k : i % 3 === 1 ? (v - y0) * k : (v - (z0 + z1) / 2) * k));
}
