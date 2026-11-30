// Où poser le tampon de la révélation (spec passeport) : à gauche ou à droite du pays (côté le plus libre), légèrement
// au-dessus de lui ; jamais sur le pays, la grille, le HUD ni l'étiquette ; réduit à 0,75 au plus, sinon pas de tampon.

export interface Rect { x0: number; y0: number; x1: number; y1: number }

/** Écart (px) entre le tampon et le pays ou un bord. */
const MARGE = 6;
const ECHELLES = [1, 0.75];
/** px : au-delà, le tampon serait trop loin du pays pour s'y rattacher. */
const LOIN = 220;
const coupe = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const dans = (a: Rect, z: Rect) => a.x0 >= z.x0 && a.x1 <= z.x1 && a.y0 >= z.y0 && a.y1 <= z.y1;

/**
 * Centre, échelle et inclinaison du tampon (`taille` à l'échelle 1) ; `zone` : la place libre entre le HUD et la grille ;
 * `null` si rien ne tient (le compteur du passeport monte quand même).
 */
export function placerTampon(pays: Rect, taille: { w: number; h: number }, zone: Rect, obstacles: Rect[]): { cx: number; cy: number; echelle: number; rot: number } | null {
  const libreG = pays.x0 - zone.x0, libreD = zone.x1 - pays.x1;
  const cotes: ('g' | 'd' | 'haut')[] = libreG >= libreD ? ['g', 'd', 'haut'] : ['d', 'g', 'haut'];
  for (const cote of cotes) for (const echelle of ECHELLES) {
    // la boîte du tampon tel qu'il est dessiné, incliné (29/11 : le rectangle droit mordait sur l'étiquette)
    const rot = cote === 'g' ? -9 : cote === 'd' ? 8 : -4, a = (Math.abs(rot) * Math.PI) / 180;
    const W = taille.w * echelle, H = taille.h * echelle;
    const w = W * Math.cos(a) + H * Math.sin(a), h = H * Math.cos(a) + W * Math.sin(a);
    // à côté : au milieu de la place libre (sans s'éloigner du pays de plus de 40 px), centré sur le bord haut du pays
    let cx = cote === 'g' ? Math.max(zone.x0 + w / 2 + MARGE, pays.x0 - MARGE - w / 2 - Math.min(40, Math.max(0, (libreG - w) / 2 - MARGE)))
      : cote === 'd' ? Math.min(zone.x1 - w / 2 - MARGE, pays.x1 + MARGE + w / 2 + Math.min(40, Math.max(0, (libreD - w) / 2 - MARGE)))
        : (pays.x0 + pays.x1) / 2;
    let cy = cote === 'haut' ? pays.y0 - MARGE - h / 2 : pays.y0 - 4;
    // dans la zone
    cx = Math.min(Math.max(cx, zone.x0 + w / 2), zone.x1 - w / 2);
    cy = Math.min(Math.max(cy, zone.y0 + h / 2), zone.y1 - h / 2);
    const r: Rect = { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
    if (!dans(r, zone) || coupe(r, pays) || obstacles.some((o) => coupe(r, o))) continue;
    return { cx, cy, echelle, rot };
  }
  // repli (30/11, Albanie : l'étiquette au-dessus du pays, côtés trop étroits) : la place libre la plus proche du haut du pays,
  // cherchée sur une grille de 8 px, à moins de `LOIN` px
  const ax = (pays.x0 + pays.x1) / 2, ay = pays.y0;
  for (const echelle of ECHELLES) {
    let mieux: { cx: number; cy: number; d: number; rot: number } | null = null;
    for (let cy = zone.y0; cy <= zone.y1; cy += 8) for (let cx = zone.x0; cx <= zone.x1; cx += 8) {
      const rot = cx < ax ? -9 : 8, a = (9 * Math.PI) / 180, W = taille.w * echelle, H = taille.h * echelle;
      const w = W * Math.cos(a) + H * Math.sin(a), h = H * Math.cos(a) + W * Math.sin(a);
      const r: Rect = { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
      const d = Math.hypot(cx - ax, cy - ay);
      if (d > LOIN || (mieux && d >= mieux.d) || !dans(r, zone) || coupe(r, pays) || obstacles.some((o) => coupe(r, o))) continue;
      mieux = { cx, cy, d, rot };
    }
    if (mieux) return { cx: mieux.cx, cy: mieux.cy, echelle, rot: mieux.rot };
  }
  return null;
}
