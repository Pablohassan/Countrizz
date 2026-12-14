// Voie lactée du ciel du globe (14/12) : image équirectangulaire en coordonnées galactiques (l, b), faite une fois ici et
// servie telle quelle (public/ciel/voie-lactee.webp). Modèle simple, à l'œil : disque plus épais et plus brillant vers le
// centre galactique (Sagittaire), bulbe, nuages d'étoiles (bruit), grande faille sombre et filaments de poussière.
// Convention partagée avec le jeu (src/globe/ciel.ts, `uvGalactique`) : u = 0,5 + atan2(gy, gx) / 2π, v = 0,5 − asin(gz) / π.
// npx tsx scripts/ciel/voie-lactee.ts [largeur]
import sharp from 'sharp';

const W = Number(process.argv[2] ?? 2048), H = W / 2;
const OUT = new URL('../../public/ciel/voie-lactee.webp', import.meta.url).pathname;

// bruit de valeur 3D lissé, sur la direction (pas de couture à l = ±180°)
const hash = (x: number, y: number, z: number) => {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const lisse = (t: number) => t * t * (3 - 2 * t);
function bruit(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = lisse(x - xi), v = lisse(y - yi), w = lisse(z - zi);
  const m = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz);
  return m(m(m(c(0, 0, 0), c(1, 0, 0), u), m(c(0, 1, 0), c(1, 1, 0), u), v), m(m(c(0, 0, 1), c(1, 0, 1), u), m(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
function fbm(x: number, y: number, z: number, octaves: number, decalage: number): number {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let o = 0; o < octaves; o++) { s += a * bruit(x * f + decalage, y * f - decalage, z * f + 2 * decalage); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}

const g = (x: number, s: number) => Math.exp(-((x / s) ** 2));
const rgb = new Uint8Array(W * H * 3);
let max = 0;
const lin = new Float32Array(W * H * 3);
for (let j = 0; j < H; j++) {
  const b = (0.5 - (j + 0.5) / H) * 180; // degrés
  for (let i = 0; i < W; i++) {
    const l = ((i + 0.5) / W - 0.5) * 360; // degrés, 0 au centre de l'image
    const lr = (l * Math.PI) / 180, br = (b * Math.PI) / 180;
    const x = Math.cos(br) * Math.cos(lr), y = Math.cos(br) * Math.sin(lr), z = Math.sin(br);
    const centre = g(l, 60);
    // disque : épaisseur 4° à 10°, plus brillant vers le centre, Cygne (l ≈ 75°) et Carène (l ≈ −75°) en renfort
    const epaisseur = 4 + 6 * centre;
    const force = 0.28 + 0.6 * centre + 0.25 * g(l - 75, 22) + 0.22 * g(l + 75, 18) + 0.08 * g(Math.abs(l) - 140, 30);
    // nuages d'étoiles : grandes masses + grain fin (étoiles non résolues), étirés le long du plan (z compté 2,5 fois)
    const nuages = fbm(x * 4, y * 4, z * 10, 5, 0);
    const grain = fbm(x * 40, y * 40, z * 70, 3, 5.5);
    const disque = force * Math.exp(-Math.abs(b) / epaisseur) * (0.3 + 1.2 * nuages ** 1.8) * (0.7 + 0.6 * grain);
    const bulbe = 1.1 * Math.exp(-((l / 14) ** 2 + (b / 9) ** 2)) * (0.7 + 0.5 * nuages) * (0.8 + 0.4 * grain);
    // lueur diffuse serrée autour du plan, nulle loin de lui : sur le bleu nuit, 0,3 % de lumière se voit déjà (e2e ciel.spec)
    const halo = 0.012 * Math.exp(-Math.abs(b) / 12);
    // poussière : la grande faille (du Cygne au Scorpion, continue, juste au-dessus du plan) et des filaments en crêtes,
    // étirés le long du plan
    const crete = (n: number) => 1 - Math.abs(2 * n - 1);
    const bord = 0.9 + 1.2 * (fbm(x * 6, y * 6, z * 6, 3, 7.1) - 0.5) * 3;
    const faille = g(b - bord, 1.0 + 0.9 * centre) * (0.5 + 0.6 * fbm(x * 10, y * 10, z * 40, 4, 3.3))
      * Math.max(g(l - 25, 45), g(l + 15, 25));
    const filaments = Math.max(0, crete(fbm(x * 3, y * 3, z * 16, 4, 11.7)) - 0.8) * 3.5 * g(b, 12);
    const poussiere = Math.min(0.9, 0.75 * faille + filaments);
    const lum = (disque + bulbe) * (1 - poussiere) + halo;
    // couleur : bulbe chaud, disque extérieur légèrement bleuté, poussière rousse
    const chaud = Math.min(1, bulbe * 1.4 + 0.5 * centre * Math.exp(-Math.abs(b) / 8));
    const r = lum * (0.86 + 0.16 * chaud) * (1 + 0.1 * poussiere);
    const gg = lum * (0.9 + 0.04 * chaud);
    const bb = lum * (1.02 - 0.2 * chaud) * (1 - 0.15 * poussiere);
    const k = (j * W + i) * 3;
    lin[k] = r; lin[k + 1] = gg; lin[k + 2] = bb;
    max = Math.max(max, r, gg, bb);
  }
}
// normalisé au maximum, codé en sRGB (le jeu lit la texture en sRGB et règle l'intensité en linéaire)
const srgb = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
for (let k = 0; k < lin.length; k++) rgb[k] = Math.round(255 * srgb(Math.min(1, lin[k]! / max)));
await sharp(Buffer.from(rgb), { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 82, effort: 6 }).toFile(OUT);
const { size } = await import('node:fs').then((fs) => fs.statSync(OUT));
console.log(`${OUT} : ${W} × ${H}, ${size} octets`);
