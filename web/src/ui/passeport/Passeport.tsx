import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { sons, type Son } from '../../audio/sons';
import type { CountryRecord } from '../../data/types';
import type { Lang } from '../../game/types';
import type { Messages } from '../../i18n';
import { paginer } from './paginer';
import { guilloche } from './papier';
import { tamponSvg } from './tampon';
import { tamponDe } from './tampons';
import './passeport.css';

interface Props {
  m: Messages; lang: Lang; rounds: readonly { cca3: string; ok: boolean }[]; records: ReadonlyMap<string, CountryRecord>;
  name: string; mode: string; date: Date; score: number; correct: number; total: number; record: boolean;
  /** Directement dans l'état final (mouvement réduit, tests). */
  instantane?: boolean;
}

/** Livret (px) : deux pages de 166 × 232 dans une couverture de 344 × 244. */
const LIVRE_W = 344, PAGE_W = 166, PAGE_H = 232, PAR_PAGE = 3;
/** Places des trois tampons d'une page (coin haut gauche, à l'échelle 1), décalées un peu à chaque manche. */
const PLACES = [[2, 24], [70, 52], [18, 132]] as const;
const ECHELLE = 0.74, REFUSE = '#c4221a';
/** ms : arrivée, ouverture, chaque tampon, chaque feuille tournée. */
const OUVERTURE = 630, PREMIER = 1250, PAR_TAMPON = 250, PAR_FEUILLE = 560;

const deux = (n: number) => String(n).padStart(2, '0');
const jitter = (i: number, k: number) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1) * 3;

function Papier({ num, cote }: { num: number; cote: 'g' | 'd' }) {
  return (
    <div className="papier" style={{ backgroundImage: guilloche(PAGE_W, PAGE_H, num) }}>
      <svg className="grain" width={PAGE_W} height={PAGE_H}><rect width={PAGE_W} height={PAGE_H} filter="url(#grain-papier)" /></svg>
      <div className="micro" style={{ top: 17 }}>{'COUNTRIZZ·PASSEPORT·'.repeat(8)}</div>
      <div className="micro" style={{ bottom: 17 }}>{'·RÉPUBLIQUE·DES·VOYAGEURS'.repeat(6)}</div>
      <div className="num" style={cote === 'g' ? { left: 8 } : { right: 8 }}>{deux(num)}</div>
      <div className="couture" style={cote === 'g' ? { right: 3 } : { left: 3 }} />
    </div>
  );
}

function Page({ num, cote, titre, children }: { num: number; cote: 'g' | 'd'; titre: string; children?: ReactNode }) {
  return <div className={`pp-page ${cote === 'g' ? 'gauche' : 'droite'}`}><Papier num={num} cote={cote} /><h6>{titre}</h6>{children}</div>;
}

/**
 * Le passeport de fin de partie (spec passeport) : il monte, s'ouvre sur la page d'identité, les tampons des manches
 * frappent un par un (3 par page, les feuilles tournent), le sceau du bilan se pose. Un toucher saute à la fin.
 */
export default function Passeport({ m, lang, rounds, records, name, mode, date, score, correct, total, record, instantane = false }: Props) {
  const pages = paginer(rounds.map((r, i) => ({ ...r, i })), PAR_PAGE);
  const feuilles = Math.ceil(pages.length / 2);
  const final = { ouvert: true, flips: feuilles > 0 ? Math.floor(pages.length / 2) : 0, vus: rounds.length, sceau: true };
  const [etat, setEtat] = useState(instantane ? final : { ouvert: false, flips: 0, vus: 0, sceau: false });
  const [vite, setVite] = useState(instantane);
  /** Un toucher saute à la fin : les sons qui restaient ne partent plus. */
  const saute = useRef(false);

  useEffect(() => {
    if (instantane) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setEtat(final); setVite(true); return; }
    const t: ReturnType<typeof setTimeout>[] = [];
    const a = (ms: number, f: () => void) => t.push(setTimeout(f, ms));
    const son = (s: Son, gainDb = 0) => { if (!saute.current) sons.jouer(s, { gainDb }); };
    a(OUVERTURE, () => { setEtat((e) => ({ ...e, ouvert: true })); son('passeport'); });
    let ms = PREMIER, vus = 0;
    pages.forEach((page, p) => {
      if (p % 2 === 1) { const f = (p + 1) / 2; a(ms, () => { setEtat((e) => ({ ...e, flips: f })); son('page'); }); ms += PAR_FEUILLE; }
      for (let k = 0; k < page.length; k++) {
        const v = ++vus, ok = page[k]!.ok;
        a(ms, () => { setEtat((e) => ({ ...e, vus: v })); son(ok ? 'tampon' : 'refuse', -8); });   // les tampons du livret, plus bas que celui de la carte
        ms += PAR_TAMPON;
      }
    });
    a(ms + 200, () => { setEtat((e) => ({ ...e, sceau: true })); son('sceau'); });
    if (record) a(ms + 550, () => son('record'));
    return () => t.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tampons = (page: (typeof pages)[number] | undefined) => page?.map((r, k) => {
    const def = tamponDe(r.cca3), rot = jitter(r.i, 3) * 4 - 1;
    const style = { left: PLACES[k]![0] + jitter(r.i, 1), top: PLACES[k]![1] + jitter(r.i, 2), color: r.ok ? def.encre : REFUSE, transform: `scale(${ECHELLE}) rotate(${rot.toFixed(1)}deg)`, opacity: r.i < etat.vus ? 1 : 0 } as CSSProperties;
    return <div key={r.i} className={r.ok ? 'pp-tampon' : 'pp-tampon refuse'} data-vu={r.i < etat.vus ? '' : undefined} style={style} title={records.get(r.cca3)?.name[lang]}
      dangerouslySetInnerHTML={{ __html: tamponSvg(def, { manche: r.i + 1, date, etat: r.ok ? 'admis' : 'refuse' }) }} />;
  });
  const titre = 'ENTRÉES · VISAS';
  const numero = `CTZ ${String(date.getTime() % 1e7).padStart(7, '0')}`;
  const nom = name.toLocaleUpperCase(lang);
  const mrz = [`P<CTZ${nom.normalize('NFD').replace(/[^A-Z]/g, '<')}<<COUNTRIZZ`, `${numero.replace(' ', '')}<${correct}<${total}<${score}`].map((l) => l.padEnd(30, '<').slice(0, 30));
  const k = typeof window === 'undefined' ? 1 : Math.min(1, (innerWidth - 24) / LIVRE_W);
  const z = (n: number) => `translateZ(${n * 0.6}px)`;

  return (
    <div className={`passeport${vite ? ' vite' : ''}`} style={{ '--k': k } as CSSProperties} role="img" aria-label={`${correct}/${total}`}
      onClick={() => { saute.current = true; setEtat(final); setVite(true); }} title={vite ? undefined : m.passport.skip}>
      <div className={`pp-livre${etat.ouvert ? ' ouvert' : ''}`}>
        <div className="pp-fond" />
        <Page num={pages.length + 2} cote="d" titre={titre} />
        {Array.from({ length: feuilles }, (_, j) => feuilles - 1 - j).map((j) => (
          <div key={j} className="feuille" style={{ transform: j < etat.flips ? `rotateY(-180deg) ${z(-(j + 1))}` : z(feuilles - j) }}>
            <div className="f-avant"><Page num={2 * j + 3} cote="d" titre={titre}>{tampons(pages[2 * j])}</Page></div>
            <div className="f-arriere"><Page num={2 * j + 4} cote="g" titre={titre}>{tampons(pages[2 * j + 1])}</Page></div>
          </div>
        ))}
        <div className="pp-couv" style={{ transform: etat.ouvert ? 'rotateY(-180deg)' : z(feuilles + 1) }}>
          <div className="pp-face">
            <svg width="64" height="64" viewBox="-27 -27 54 54" aria-hidden="true"><circle r="22" fill="none" stroke="#f7dc6f" strokeWidth="3" /><ellipse rx="10" ry="22" fill="none" stroke="#f7dc6f" strokeWidth="2" /><path d="M-22 0 L22 0 M-18 -11 L18 -11 M-18 11 L18 11" stroke="#f7dc6f" strokeWidth="2" /></svg>
            <b>PASSEPORT</b><small>COUNTRIZZ</small>
          </div>
          <div className="pp-dos">
            <Page num={2} cote="g" titre="PASSEPORT · COUNTRIZZ">
              <div className="identite">
                <div className="photo" />
                {m.passport.name}<b>{nom}</b>{m.passport.mode}<b>{mode.toLocaleUpperCase(lang)}</b>
                {m.passport.date}<b>{`${deux(date.getDate())}.${deux(date.getMonth() + 1)}.${date.getFullYear()}`}</b>{m.passport.number}<b>{numero}</b>
                {record && <span className="pp-record">{m.passport.newRecord}</span>}
                <div className="mrz">{mrz[0]}<br />{mrz[1]}</div>
              </div>
            </Page>
          </div>
        </div>
      </div>
      {/* hors du livret 3D : les feuilles tournées passaient devant lui (30/11) */}
        {etat.sceau && (
          <div className="pp-sceau">
            <svg width="118" height="118" viewBox="-59 -59 118 118" aria-hidden="true">
              <path d="M-18 30 L-32 64 L-22 58 L-14 66 L-2 34 Z M18 30 L32 64 L22 58 L14 66 L2 34 Z" fill="var(--violet)" stroke="#000" strokeWidth="2.5" strokeLinejoin="round" />
              <path d={feston(42, 22, 3.5)} fill="#ffd84a" stroke="#000" strokeWidth="3" /><circle r="33" fill="#f0b83a" stroke="#8a5a10" strokeWidth="1.5" />
              <text y="2" textAnchor="middle" fontFamily="Chango" fontSize="22" fill="#fff8e7" stroke="#6b4a12" strokeWidth="3" paintOrder="stroke">{`${correct}/${total}`}</text>
              <text y="20" textAnchor="middle" fontFamily="Chango" fontSize="11" fill="#6b4a12">{`★ ${score}`}</text>
            </svg>
          </div>
        )}
    </div>
  );
}

/** Contour festonné (sceau, rosette). */
function feston(r: number, n: number, amp: number): string {
  let d = '';
  for (let i = 0; i <= n * 8; i++) { const a = (i / (n * 8)) * 2 * Math.PI, q = r + amp * Math.cos(a * n); d += `${i ? 'L' : 'M'}${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`; }
  return `${d}Z`;
}
