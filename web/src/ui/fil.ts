// Le fil en pointillés qui relie une épingle (le vrai lieu) à ce qu'elle désigne : repris des autocollants
// (prototypes/maquettes6.py), partagé par le mode Monuments (bêta) et l'essai des autocollants.

export interface Point { x: number; y: number; r: number }

const bezier = (a: number[], b: number[], c: number[], d: number[], t: number) => {
  const u = 1 - t;
  return [0, 1].map((k) => u ** 3 * a[k]! + 3 * u * u * t * b[k]! + 3 * u * t * t * c[k]! + t ** 3 * d[k]!) as [number, number];
};

/** Pointillés de `a` (épingle) à `b` (bord de l'autocollant) : rayon 1 → 3,1 px, écart croissant, en arc du côté `cote`. */
export function fil(a: [number, number], b: [number, number], cote: number): Point[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = (-dy / L) * cote, ny = (dx / L) * cote;
  const c1 = [a[0] + dx * 0.25 + nx * L * 0.32, a[1] + dy * 0.25 + ny * L * 0.32], c2 = [a[0] + dx * 0.7 + nx * L * 0.22, a[1] + dy * 0.7 + ny * L * 0.22];
  const pts = Array.from({ length: 401 }, (_, i) => bezier(a, c1, c2, b, i / 400));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  const tot = cum[cum.length - 1]!, out: Point[] = [];
  let s = 9;
  while (s < tot - 2) {
    const f = s / tot, r = 1 + 2.1 * f ** 1.2;
    let i = 0; while (i < cum.length - 1 && cum[i]! < s) i++;
    out.push({ x: pts[i]![0], y: pts[i]![1], r });
    s += 3.2 + 3.4 * r;
  }
  out.push({ x: b[0], y: b[1], r: 3.1 });
  return out;
}
