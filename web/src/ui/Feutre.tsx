import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sons } from '../audio/sons';

/** Cercle « tracé à la main » : un peu ovale, il dépasse son départ (prototype du passeport, `cercleMain`). */
export function cercleMain(w: number, h: number, hasard: () => number = Math.random): string {
  const pts: string[] = [];
  for (let i = 0; i <= 30; i++) {
    const a = -2.4 + (i / 30) * (2 * Math.PI + 0.55), j = 1 + (hasard() - 0.5) * 0.07 + i * 0.002;
    pts.push(`${((Math.cos(a) * w) / 2 * j).toFixed(1)} ${((Math.sin(a) * h) / 2 * j).toFixed(1)}`);
  }
  return `M${pts.join('L')}`;
}

/** Feutre jaune autour de la bonne réponse quand on s'est trompé (spec passeport) ; `cible` : sélecteur CSS de la case. */
export function Feutre({ cible }: { cible: string }) {
  const [r, setR] = useState<DOMRect | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => { setR(document.querySelector(cible)?.getBoundingClientRect() ?? null); }, [cible]);
  useLayoutEffect(() => {
    if (!r || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    svg.current?.querySelectorAll('path').forEach((p) => {
      const L = p.getTotalLength(); p.style.strokeDasharray = String(L);
      p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 520, delay: 200, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'both' });
    });
  }, [r]);
  // le feutre crisse pendant qu'il trace (départ à 200 ms)
  useEffect(() => { if (r) sons.jouer('feutre', { delaiMs: 200 }); }, [r]);
  if (!r) return null;
  const w = r.width + 34, h = r.height + 30, d = cercleMain(w, h);
  return (
    <svg ref={svg} className="feutre" aria-hidden="true" width={w + 20} height={h + 20} viewBox={`${-w / 2 - 10} ${-h / 2 - 10} ${w + 20} ${h + 20}`}
      style={{ left: r.left + r.width / 2 - w / 2 - 10, top: r.top + r.height / 2 - h / 2 - 10 }}>
      <path d={d} fill="none" stroke="#000" strokeWidth={7} strokeLinecap="round" transform="translate(2 2)" />
      <path d={d} fill="none" stroke="var(--jaune)" strokeWidth={4.5} strokeLinecap="round" />
    </svg>
  );
}
