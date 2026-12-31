import { useEffect, useRef, type RefObject } from 'react';
import type { CountryRecord } from '../data/types';
import type { Lang } from '../game/types';
import type { GlobeHandle } from '../globe/GlobeView';
import { habitants } from './habitants';

/** Marge gardée entre le nom d'un pays nommé et les bords de l'écran (px) : l'ombre portée et l'inclinaison comprises. */
const MARGE_NOM = 10;
/** Jour gardé sous le HUD (px), et sinus de l'inclinaison de l'étiquette (3°) : un coin remonte d'autant par px de demi-largeur. */
const MARGE_HUD = 4;
const PENTE = Math.sin(3 * Math.PI / 180);

/**
 * Décalage horizontal (px) qui garde entière à l'écran une étiquette de largeur `w` centrée sur `x` : nul au milieu, vers
 * l'intérieur près d'un bord ; plus large que l'écran, elle est centrée dessus.
 */
export function recale(x: number, w: number, ecran: number, marge: number = MARGE_NOM): number {
  const min = w / 2 + marge, max = ecran - w / 2 - marge;
  return (min > max ? ecran / 2 : Math.min(Math.max(x, min), max)) - x;
}

/**
 * Un nom sur deux lignes laisse sa boîte à la largeur maximale, avec du vide de chaque côté : on la resserre sur la ligne la
 * plus longue (lue avant toute inclinaison, au premier placement).
 */
function resserre(d: HTMLElement): void {
  const lignes = document.createRange();
  lignes.selectNodeContents(d);
  const texte = lignes.getBoundingClientRect().width, cs = getComputedStyle(d);
  const bords = d.offsetWidth - d.clientWidth + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
  if (texte > 0 && texte + bords < d.offsetWidth - 1) d.style.width = `${Math.ceil(texte) + (cs.boxSizing === 'border-box' ? bords : 0)}px`;
}

/**
 * R3 : l'étiquette autocollant « Pays · capitale » posée sur le pays, sa pointe sur la balise (`beacon` : le pôle
 * d'inaccessibilité, qui montre aussi les micro-États) ; recalée à chaque image du globe, cachée derrière l'horizon. Son
 * rectangle est déclaré au globe : la maquette du monument (pilote du 08/11) s'en écarte.
 * `nomSeul` (31/12) : pendant la question d'un pays nommé (`paysNomme`), le nom et rien d'autre : la capitale est la réponse
 * du mode Capitale, et la suite de l'étiquette reste la récompense de la révélation. Il se lit en entier : recalé dans
 * l'écran, et poussé sous `sous` (le HUD) quand le pays est haut sur un petit écran.
 */
export function RevealLabel({ globe, rec, lang, nomSeul = false, sous }: { globe: GlobeHandle | null; rec: CountryRecord; lang: Lang; nomSeul?: boolean; sous?: RefObject<HTMLElement | null> }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!globe) return;
    const place = () => {
      const p = globe.project(rec.beacon);
      const d = el.current;
      if (!d) return;
      d.style.visibility = p?.visible ? 'visible' : 'hidden';
      if (nomSeul && !taille) resserre(d);
      // taille lue une fois (le texte ne change pas) ; marge : l'ombre portée (5 px) et la rotation
      taille ??= { w: d.offsetWidth + 12, h: d.offsetHeight + 12 };
      // le nom seul se lit en entier : recalé dans l'écran, sa pointe (`--pointe`) reste sur le pays
      const dx = nomSeul && p ? recale(p.x, taille.w - 12, innerWidth) : 0;
      if (nomSeul) d.style.setProperty('--pointe', `${-dx}px`);
      // … et jamais sur le HUD : poussé vers le bas (le coin relevé par l'inclinaison compris)
      plancher ??= nomSeul && sous?.current ? sous.current.getBoundingClientRect().bottom + MARGE_HUD + (taille.w - 12) / 2 * PENTE : -Infinity;
      const dy = p ? Math.max(0, plancher - (p.y - 16 - (taille.h - 12))) : 0;
      if (p) d.style.transform = `translate(${p.x + dx}px, ${p.y + dy}px) translate(-50%, calc(-100% - 16px)) rotate(-3deg)`;
      globe.eviter(p?.visible ? { x: p.x + dx - taille.w / 2, y: p.y + dy - 16 - taille.h + 6, w: taille.w, h: taille.h } : null);
    };
    let taille: { w: number; h: number } | null = null;
    let plancher: number | null = null;
    place();
    const off = globe.onFrame(place);
    return () => { off(); globe.eviter(null); };
  }, [globe, rec, nomSeul, sous]);
  return (
    <div ref={el} className={nomSeul ? 'etiquette etiquette--nom' : 'etiquette'} aria-hidden="true" style={{ visibility: 'hidden' }}>
      {nomSeul ? rec.name[lang] : <>
        {rec.name[lang]} · <small>{rec.capital[lang]}</small>
        <span className="etiquette-pop">{habitants(rec.population, lang)}</span>
      </>}
    </div>
  );
}
