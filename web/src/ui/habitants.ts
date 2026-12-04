import type { Lang } from '../game/types';

/**
 * La ligne d'information de la révélation (spec 2026-12-04 §7) : « 2,4 M d'habitants » / « 2.4M people » ; une décimale
 * sous 10 M, entier au-dessus ; sous le million, deux chiffres significatifs (« 9 600 habitants »).
 */
export function habitants(n: number, lang: Lang): string {
  const loc = lang === 'fr' ? 'fr-FR' : 'en-US';
  // espaces des milliers : l'espace fine insécable d'Intl devient une espace simple (affichage et tests)
  const f = (x: number, dec: number) => x.toLocaleString(loc, { minimumFractionDigits: dec, maximumFractionDigits: dec }).replace(/[  ]/g, ' ');
  if (n >= 1e6) {
    const m = n / 1e6;
    const t = f(m, m < 10 ? 1 : 0);
    return lang === 'fr' ? `${t} M d’habitants` : `${t}M people`;
  }
  const arrondi = Number(n.toPrecision(2));
  return lang === 'fr' ? `${f(arrondi, 0)} habitants` : `${f(arrondi, 0)} people`;
}
