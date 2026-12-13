// La boîte du pays à l'écran (spec passeport) : les texels « dedans » de son patch SDF, projetés par le globe — l'algorithme
// d'`empreinte` de l'essai des autocollants (EssaiAutocollant.tsx), réduit à la boîte englobante.
import type { CountryRecord, LngLat } from '../../data/types';
import type { GlobeHandle } from '../../globe/GlobeView';
import type { Rect } from './placer';

type Projette = (p: LngLat) => { x: number; y: number; visible: boolean } | null;
const R = Math.PI / 180;
/** Demi-côté (px) de la boîte de repli autour de la balise. */
const REPLI = 20;

/**
 * Pure : `data` = pixels RGBA de l'image SDF (rouge > 128 : dedans) ; un texel sur deux, comme l'essai. Seuls les texels du
 * bord (un voisin de la grille dehors) sont projetés : la boîte d'un pays vu en entier est celle de son bord, et projeter tout
 * l'intérieur bloquait la page 26 à 45 ms à chaque révélation (processeur ×4, mesure du 13/12).
 */
export function empriseDepuis(patch: CountryRecord['patch'], data: Uint8ClampedArray, projette: Projette, balise: LngLat): Rect | null {
  const l0 = patch.center[0] * R, f0 = patch.center[1] * R, n = patch.size;
  const dedans = (i: number, j: number) => i >= 0 && j >= 0 && i < n && j < n && data[(j * n + i) * 4]! > 128;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let j = 0; j < n; j += 2) for (let i = 0; i < n; i += 2) {
    if (!dedans(i, j) || (dedans(i - 2, j) && dedans(i + 2, j) && dedans(i, j - 2) && dedans(i, j + 2))) continue;
    // projection azimutale équidistante inverse du patch (patchFrame.ts)
    const x = ((i + 0.5) / n * 2 - 1) * patch.extentRad, y = -((j + 0.5) / n * 2 - 1) * patch.extentRad, c = Math.hypot(x, y);
    const f = c < 1e-9 ? f0 : Math.asin(Math.cos(c) * Math.sin(f0) + (y * Math.sin(c) * Math.cos(f0)) / c);
    const l = c < 1e-9 ? l0 : l0 + Math.atan2(x * Math.sin(c), c * Math.cos(f0) * Math.cos(c) - y * Math.sin(f0) * Math.sin(c));
    const p = projette([l / R, f / R]);
    if (!p?.visible) continue;
    x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
  }
  if (x0 <= x1) return { x0, y0, x1, y1 };
  const b = projette(balise);
  return b?.visible ? { x0: b.x - REPLI, y0: b.y - REPLI, x1: b.x + REPLI, y1: b.y + REPLI } : null;
}

const sdfs = new Map<string, Promise<Uint8ClampedArray>>();
/**
 * Pixels de l'image SDF du pays. Décodée hors du fil principal (`createImageBitmap`) : `drawImage` d'une `<img>` la décodait
 * sur place, 17 à 28 ms à chaque révélation (processeur ×4, mesure du 13/12). Sans `OffscreenCanvas` : l'ancien chemin.
 */
function lireSdf(url: string): Promise<Uint8ClampedArray> {
  let p = sdfs.get(url);
  if (!p) {
    p = typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function'
      ? fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} : ${r.status}`); return r.blob(); })
        .then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))
        .then((bmp) => {
          const { width: w, height: h } = bmp;
          const g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!;
          g.drawImage(bmp, 0, 0); bmp.close();
          return g.getImageData(0, 0, w, h).data;
        })
      : new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; }).then((i) => {
        const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
        const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(i, 0, 0);
        return g.getImageData(0, 0, c.width, c.height).data;
      });
    p.catch(() => sdfs.delete(url));
    sdfs.set(url, p);
  }
  return p;
}

/** La boîte écran du pays à la dernière image ; `null` s'il est entièrement derrière l'horizon. */
export async function empriseEcran(globe: GlobeHandle, rec: CountryRecord): Promise<Rect | null> {
  const data = await lireSdf(`/data/${rec.patch.sdf}`);
  return empriseDepuis(rec.patch, data, (p) => globe.project(p), rec.beacon);
}

/**
 * L'emprise sans exception : une image du pays introuvable (hors ligne, revue finale du 30/11) donne `null` — le tampon se
 * clôt quand même et le compteur du passeport monte ; sans cela, il restait faux d'une unité jusqu'à la fin de la partie.
 */
export async function empriseSure(f: () => Promise<Rect | null>): Promise<Rect | null> {
  try { return await f(); } catch { return null; }
}
