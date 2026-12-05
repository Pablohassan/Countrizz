import { useEffect, useRef, useState } from 'react';
import type { CountryRecord } from '../../data/types';
import type { Lang } from '../../game/types';
import type { GlobeHandle } from '../../globe/GlobeView';
import { sons } from '../../audio/sons';
import { empriseEcran, empriseSure } from './emprise';
import { placerTampon, type Rect } from './placer';
import { tamponSvg, visaExpireSvg } from './tampon';
import { tamponDe } from './tampons';
import './passeport.css';

/** Encres sur la carte (plus vives qu'au passeport : elles se lisent sur l'imagerie satellite). */
const ENCRE = { admis: '#35d05c', refuse: '#ff4b3e', expire: '#c3a2ff' } as const;
/** ms : le tampon reste posé, puis rejoint le passeport du HUD en `VOL_MS`. */
const POSE_MS = 1200, VOL_MS = 560, FRAPPE_MS = 250;

interface Props {
  globe: GlobeHandle; rec: CountryRecord; etat: keyof typeof ENCRE; manche: number; lang: Lang;
  /** Rectangles à laisser libres en plus du HUD, de la grille et de l'étiquette, lus au moment de poser (monument du mode Monuments). */
  obstacles?: () => Rect[];
  /** ms avant de poser le tampon (mode Monuments : le temps que la maquette se déplie). */
  delai?: number;
  /** Le tampon a rejoint le passeport (ou n'a pas trouvé de place) : le compteur du HUD monte. */
  onArrive(): void;
}

const rect = (el: Element | null): Rect | null => { const r = el?.getBoundingClientRect(); return r && r.width > 0 ? { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } : null; };

/** Le tampon d'entrée du pays, imprimé sur la carte à côté de lui, légèrement au-dessus (spec passeport). */
export function TamponCarte({ globe, rec, etat, manche, lang, obstacles = () => [], delai = 0, onArrive }: Props) {
  const [place, setPlace] = useState<{ cx: number; cy: number; echelle: number; rot: number } | null>(null);
  const el = useRef<HTMLDivElement>(null);
  const fini = useRef(onArrive);
  fini.current = onArrive;
  const svg = etat === 'expire' ? visaExpireSvg(lang) : tamponSvg(tamponDe(rec.cca3), { manche, date: new Date(), etat });

  // la place : emprise du pays, zone libre entre le HUD et la grille, obstacles
  useEffect(() => {
    let vivant = true;
    void new Promise((ok) => setTimeout(ok, delai)).then(() => empriseSure(() => empriseEcran(globe, rec))).then((pays) => {
      if (!vivant) return;
      const hud = rect(document.querySelector('.hud')), bas = rect(document.querySelector('.jeu-bas, .emm .jeu-bas'));
      const zone: Rect = { x0: 0, y0: (hud?.y1 ?? 0) + 8, x1: innerWidth, y1: bas?.y0 ?? innerHeight };
      const [, w, h] = /width="([\d.]+)" height="([\d.]+)"/.exec(svg) ?? ['', '124', '84'];
      const p = pays && placerTampon(pays, { w: Number(w), h: Number(h) }, zone, [rect(document.querySelector('.etiquette')), ...obstacles()].filter((r): r is Rect => !!r));
      // crochet de test (e2e/passeport.spec.ts) : ce que le tampon a mesuré en se posant
      (window as { __tampon?: unknown }).__tampon = { pays, zone, obstacles: [rect(document.querySelector('.etiquette')), ...obstacles()], place: p };
      if (p) setPlace(p);
      else { const t = setTimeout(() => fini.current(), POSE_MS); return () => clearTimeout(t); }
    });
    return () => { vivant = false; };
  }, [globe, rec]); // eslint-disable-line react-hooks/exhaustive-deps

  // frappe, pose, vol jusqu'au passeport du HUD
  useEffect(() => {
    const d = el.current;
    if (!place || !d) return;
    const base = `translate(-50%, -50%) rotate(${place.rot}deg) scale(${place.echelle})`;
    const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // le coup de tampon tombe quand il touche la carte (85 % de la frappe)
    sons.jouer(etat === 'admis' ? 'tampon' : 'refuse', { delaiMs: calme ? 0 : FRAPPE_MS * 0.85 });
    if (!calme) d.animate([{ transform: `${base} scale(1.9)`, opacity: 0 }, { opacity: 0.3, offset: 0.55 }, { transform: `${base} scale(.95)`, opacity: 1, offset: 0.85 }, { transform: base, opacity: 1 }],
      { duration: FRAPPE_MS, easing: 'cubic-bezier(.6,0,.9,.6)', fill: 'both' });
    const t = setTimeout(() => {
      const cible = document.querySelector('.hud-pp')?.getBoundingClientRect();
      if (!cible || calme) { fini.current(); return; }
      const dx = cible.left + cible.width / 2 - place.cx, dy = cible.top + cible.height / 2 - place.cy;
      d.animate([{ transform: base }, { transform: `translate(calc(-50% + ${dx * 0.35}px), calc(-50% + ${dy * 0.35 - 50}px)) rotate(${place.rot - 60}deg) scale(${place.echelle * 0.7})`, offset: 0.4 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${place.rot - 200}deg) scale(.12)`, opacity: 0.6 }],
        { duration: VOL_MS, easing: 'ease-in', fill: 'forwards' }).onfinish = () => fini.current();
    }, POSE_MS);
    return () => clearTimeout(t);
  }, [place]);

  if (!place) return null;
  return (
    <div ref={el} className="tampon-carte" aria-hidden="true" style={{ left: place.cx, top: place.cy, color: ENCRE[etat], transform: `translate(-50%, -50%) rotate(${place.rot}deg) scale(${place.echelle})` }}
      dangerouslySetInnerHTML={{ __html: svg }} />
  );
}
