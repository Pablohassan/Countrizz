// Tampons d'entrée du passeport (spec 2026-11-29-countrizz-passeport-design.md) : huit gabarits inspirés de la typologie des
// vrais tampons (forme, langue, mot « entrée », aéroport), jamais une copie. SVG en `currentColor`, origine au centre.
import type { Lang } from '../../game/types';

export const FAMILLES = ['schengen', 'police', 'ovale', 'double', 'hexagone', 'coins', 'vertical', 'arrondi'] as const;
export type Famille = (typeof FAMILLES)[number];

export interface TamponDef {
  famille: Famille;
  /** Autorité ou pays, dans la langue locale (« POLÍCIA FEDERAL · BRASIL »). */
  titre: string;
  /** « Entrée » dans la langue et l'écriture du pays. */
  mot: string;
  /** Sa forme latine (ENTRY, ENTRADA…) : toujours imprimée, l'appareil peut manquer de la police locale. */
  motLatin: string;
  /** « AÉROPORT · IATA ». */
  lieu: string;
  /** Lettres du cercle d'étoiles (Schengen). */
  code?: string;
  encre: string;
}

const SANS = `font-family="'Arial Narrow','Roboto Condensed','Helvetica Neue',Arial,sans-serif" font-weight="700"`;
const MONO = `font-family="'Courier New',ui-monospace,monospace" font-weight="700"`;
const LOCAL = `font-family="'Noto Sans','Noto Naskh Arabic','Noto Sans Devanagari','Hiragino Sans','Hiragino Mincho ProN','Geeza Pro',sans-serif" font-weight="700"`;

const echappe = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jjmmaa = (d: Date) => [d.getDate(), d.getMonth() + 1, d.getFullYear() % 100].map((n) => String(n).padStart(2, '0')).join('.');

/** Une ligne de texte centrée ; resserrée (`textLength`) si sa largeur estimée dépasse `max`. */
function ligne(y: number, taille: number, s: string, max: number, police = SANS, x = 0) {
  const estime = s.length * taille * 0.56, serre = estime > max ? ` textLength="${max}" lengthAdjust="spacingAndGlyphs"` : '';
  return `<text x="${x}" y="${y}" text-anchor="middle" ${police} font-size="${taille}"${serre} fill="currentColor">${echappe(s)}</text>`;
}
/** Texte le long d'un arc (haut ou bas) de rayon `r`. */
function arc(id: string, r: number, haut: boolean, taille: number, s: string, ry = r) {
  const d = haut ? `M ${-r} 0 A ${r} ${ry} 0 0 1 ${r} 0` : `M ${-r} 0 A ${r} ${ry} 0 0 0 ${r} 0`;
  return `<defs><path id="${id}" d="${d}"/></defs><text ${SANS} font-size="${taille}" fill="currentColor"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${echappe(s)}</textPath></text>`;
}
const etoile = (r1: number, r2: number) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r2 : r1; d += `${i ? 'L' : 'M'}${(Math.cos(a) * q).toFixed(2)} ${(Math.sin(a) * q).toFixed(2)}`; } return `${d}Z`; };
const AVION = 'M-15 1 L-3 0 L5 -11 L9 -11 L5 0 L12 1 L15 -4 L18 -4 L16 2 L18 8 L15 8 L12 3 L5 4 L9 15 L5 15 L-3 4 L-15 3 Z';
let compteur = 0;
const ident = () => `t${(compteur++).toString(36)}`;
/** Le mot local au-dessus du mot latin, sauf s'ils sont identiques. */
const mots = (def: TamponDef, yLocal: number, yLatin: number, tLatin: number, max: number, x = 0) =>
  (def.mot && def.mot !== def.motLatin ? ligne(yLocal, 9.5, def.mot, max, LOCAL, x) : '') + ligne(def.mot && def.mot !== def.motLatin ? yLatin : (yLocal + yLatin) / 2 + 2, tLatin, def.motLatin, max, SANS, x);

type Gabarit = (def: TamponDef, date: string, manche: number) => { l: number; h: number; corps: string };
const GABARITS: Record<Famille, Gabarit> = {
  schengen: (d, date, n) => ({ l: 128, h: 88, corps: `<rect x="-60" y="-40" width="120" height="80" rx="10" fill="none" stroke="currentColor" stroke-width="3.4"/>
    <path d="M-12 -34 L-12 24" stroke="currentColor" stroke-width="1.5"/>
    ${Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<path class="etoile-ue" d="${etoile(2.4, 1)}" transform="translate(${(-35 + Math.cos(a) * 16).toFixed(1)} ${(-8 + Math.sin(a) * 16).toFixed(1)})" fill="currentColor"/>`; }).join('')}
    ${ligne(-3, 12, d.code ?? '', 22, SANS, -35)}
    <path d="${AVION}" fill="currentColor" transform="translate(10 -30) scale(.45)"/><path d="M20 -30 L38 -30 M33 -34 L38 -30 L33 -26" stroke="currentColor" stroke-width="2" fill="none"/>
    ${mots(d, -17, -5, 11, 46, 24)}${ligne(5, 6.5, d.lieu, 46, SANS, 24)}${ligne(18, 10, date, 50, MONO, 24)}
    <path d="M-54 28 L54 28" stroke="currentColor" stroke-width="1.2"/>${ligne(36, 6, `${d.titre} · MANCHE ${n}`, 104)}` }),
  police: (d, date, n) => { const id = ident(); return { l: 116, h: 116, corps: `<circle r="54" fill="none" stroke="currentColor" stroke-width="3.4"/><circle r="36" fill="none" stroke="currentColor" stroke-width="1.4"/>
    ${arc(id, 43, true, 8.5, d.titre)}${arc(`${id}b`, 45, false, 7, d.lieu)}${mots(d, -12, 2, 13, 62)}${ligne(15, 9, date, 60, MONO)}${ligne(25, 6, `MANCHE ${n}`, 50)}` }; },
  ovale: (d, date, n) => { const id = ident(); return { l: 128, h: 90, corps: `<ellipse rx="60" ry="41" fill="none" stroke="currentColor" stroke-width="3.4"/><ellipse rx="46" ry="29" fill="none" stroke="currentColor" stroke-width="1.2"/>
    ${arc(id, 52, true, 7.5, d.titre, 35)}${mots(d, -14, -1, 13, 80)}${ligne(10, 6.5, d.lieu, 80)}${ligne(21, 8.5, date, 70, MONO)}${ligne(31, 6, `MANCHE ${n}`, 50)}` }; },
  double: (d, date, n) => ({ l: 124, h: 96, corps: `<rect x="-59" y="-45" width="118" height="90" fill="none" stroke="currentColor" stroke-width="3.4"/><rect x="-54" y="-40" width="108" height="80" fill="none" stroke="currentColor" stroke-width="1"/>
    ${ligne(-26, 10, d.titre, 100)}<path d="M-48 -20 L48 -20" stroke="currentColor" stroke-width="1.2"/>${mots(d, -8, 6, 12, 100)}${ligne(17, 6.5, d.lieu, 100)}${ligne(29, 9, date, 80, MONO)}${ligne(37, 6, `MANCHE ${n}`, 60)}` }),
  hexagone: (d, date, n) => ({ l: 132, h: 100, corps: `<path d="M-60 0 L-38 -45 L38 -45 L60 0 L38 45 L-38 45 Z" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"/>
    <path d="M-50 0 L-32 -36 L32 -36 L50 0 L32 36 L-32 36 Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
    ${ligne(-23, 7.5, d.titre, 70)}${mots(d, -9, 6, 14, 84)}${ligne(16, 6.5, d.lieu, 80)}${ligne(26, 8, date, 60, MONO)}${ligne(33, 6, `MANCHE ${n}`, 46)}` }),
  coins: (d, date, n) => ({ l: 126, h: 92, corps: `<path d="M-47 -42 L47 -42 L59 -30 L59 30 L47 42 L-47 42 L-59 30 L-59 -30 Z" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"/>
    ${ligne(-29, 6.5, d.titre, 100)}<path d="M-50 -24 L50 -24" stroke="currentColor" stroke-width="1.2"/>${mots(d, -11, 5, 15, 100)}${ligne(16, 7.5, d.lieu, 100)}${ligne(28, 9, date, 80, MONO)}${ligne(37, 6, `MANCHE ${n}`, 60)}` }),
  vertical: (d, date, n) => ({ l: 104, h: 124, corps: `<rect x="-48" y="-58" width="96" height="116" rx="4" fill="none" stroke="currentColor" stroke-width="3"/>
    ${ligne(-36, 16, d.mot, 84, LOCAL)}${ligne(-22, 11, d.motLatin, 84)}<path d="M-42 -16 L42 -16" stroke="currentColor" stroke-width="1.2"/>
    ${ligne(0, 9, d.lieu, 84)}${ligne(16, 9.5, date, 80, MONO)}<path d="M-42 24 L42 24" stroke="currentColor" stroke-width="1.2"/>${ligne(35, 6, d.titre, 84)}${ligne(45, 6, `MANCHE ${n}`, 60)}` }),
  arrondi: (d, date, n) => ({ l: 126, h: 88, corps: `<rect x="-59" y="-40" width="118" height="80" rx="17" fill="none" stroke="currentColor" stroke-width="3.4"/>
    ${ligne(-24, 8.5, d.titre, 96)}${mots(d, -9, 5, 14, 96)}${ligne(15, 6.5, d.lieu, 96)}${ligne(26, 9, date, 70, MONO)}${ligne(35, 6, `MANCHE ${n}`, 50)}` }),
};

const REFUSE = `<g transform="rotate(-14)"><rect x="-57" y="-19" width="114" height="38" rx="4" fill="none" stroke="currentColor" stroke-width="3"/>${ligne(8, 22, 'REFUSÉ', 100)}</g>`;

/** Le tampon d'un pays ; `refuse` : frappé « REFUSÉ » par-dessus. */
export function tamponSvg(def: TamponDef, o: { manche: number; date: Date; etat: 'admis' | 'refuse' }): string {
  const { l, h, corps } = GABARITS[def.famille](def, jjmmaa(o.date), o.manche);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${h}" viewBox="${-l / 2} ${-h / 2} ${l} ${h}">${corps}${o.etat === 'refuse' ? REFUSE : ''}</svg>`;
}

/** Question restée sans réponse (mode Monuments). */
export function visaExpireSvg(lang: Lang): string {
  const fr = lang === 'fr';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="132" height="100" viewBox="-66 -50 132 100"><path d="M-60 0 L-38 -45 L38 -45 L60 0 L38 45 L-38 45 Z" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M-50 0 L-32 -36 L32 -36 L50 0 L32 36 L-32 36 Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
    ${ligne(-13, 10, 'VISA', 60)}${ligne(8, 18, fr ? 'EXPIRÉ' : 'EXPIRED', 84)}${ligne(24, 7, fr ? 'TEMPS ÉCOULÉ' : 'TIME’S UP', 70)}</svg>`;
}
