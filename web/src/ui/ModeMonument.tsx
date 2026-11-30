// BÊTA (28/11) : le mode Monuments, quatrième mode de l'accueil marqué « bêta », mis en ligne pour être essayé sur le vrai site
// avant d'écrire sa spec (né de l'essai `?modemonument`).
// Barème gardé (28/11) : 10 points par monument, plus les secondes restantes en Adulte seulement.
// Enfant : on vole jusqu'au monument, il se déplie sur place, on devine son NOM (le pays est donné en indice), 30 s.
// Adulte : le monument flotte en grand devant la caméra, sans dire où il est ; on devine le PAYS, 20 s ; puis on vole
// jusqu'à lui et il se déplie sur place. Les deux finissent sur la même carte : nom, pays, une phrase.
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { CountryRecord, LngLat } from '../data/types';
import { createClock, pauseClock, remainingMs, startClock, type Clock } from '../game/clock';
import { createRng } from '../game/rng';
import type { Lang } from '../game/types';
import type { GlobeHandle } from '../globe/GlobeView';
import { chargerMaquette, lieuDe, monumentsDe, PAYS_MAQUETTES } from '../globe/monuments/charger';
import type { Messages } from '../i18n';
import { isLongLabel } from './answerLabel';
import type { Haptics } from './haptics';
import { Hud } from './Hud';
import type { Rect } from './passeport/placer';
import { fil } from './fil';
import { TEXTES } from './textes-monuments';
import './game.css';
import './mode-monument.css';

// le passeport (spec 2026-11-29) : chargé à la demande, hors du fichier principal
const chargerTampon = () => import('./passeport/TamponCarte');
const TamponCarte = lazy(() => chargerTampon().then((x) => ({ default: x.TamponCarte })));
const Passeport = lazy(() => import('./passeport/Passeport'));

import { TEMPS, type Public } from './public-monuments';

export type { Public };
const MANCHES = 10;
const REVELATION_MS: Record<Public, number> = { enfant: 10_000, adulte: 8_000 };
/** La grille reste en vert et rouge ce temps, avant la carte (ou avant le vol, en Adulte). */
const REPONSE_MS = 1100;
const HUD_GAP = 8;
/** Balancement de la maquette posée : ±30° (retour du 28/11 : 40° faisait trop). */
const BALANCE = (30 * Math.PI) / 180;
/** Taille à l'écran à peu près fixe pour tous : la plus grande de la hauteur et de 0,8 × la largeur, en part de l'écran. */
const TAILLE = 0.17;

interface FilPose { lieu: LngLat; ep: [number, number]; fin: [number, number] }

/** L'épingle sur le vrai lieu et le fil en pointillés jusqu'au pied de la maquette (ceux des autocollants) ; suit le globe. */
function FilSol({ globe, pose, silhouette }: { globe: GlobeHandle; pose: FilPose; silhouette: { current: [number, number][] } }) {
  const calque = useRef<HTMLDivElement>(null), masque = useRef<SVGPolygonElement>(null);
  const [points] = useState(() => {
    const [a, b] = [pose.ep, pose.fin], deg = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    return fil(a, b, (Math.cos(deg) >= 0 ? 1 : -1) * (Math.sin(deg) >= 0 ? 1 : -1));
  });
  useEffect(() => {
    const suivre = () => {
      const p = globe.project(pose.lieu), c = calque.current;
      if (!c || !p) return;
      const tx = p.x - pose.ep[0], ty = p.y - pose.ep[1];
      c.style.transform = `translate(${tx}px, ${ty}px)`;
      c.style.visibility = p.visible ? 'visible' : 'hidden';
      // le fil passe derrière la maquette (retour du 28/11 : il passait par-dessus le Parthénon) : sa silhouette masque les points
      masque.current?.setAttribute('points', silhouette.current.map(([x, y]) => `${(x - tx).toFixed(1)},${(y - ty).toFixed(1)}`).join(' '));
    };
    suivre();
    return globe.onFrame(suivre);
  }, [globe, pose, silhouette]);
  return (
    <div ref={calque} className="emm-fil" aria-hidden="true">
      <svg width={innerWidth} height={innerHeight}>
        <mask id="emm-derriere" maskUnits="userSpaceOnUse" x={-innerWidth} y={-innerHeight} width={3 * innerWidth} height={3 * innerHeight}>
          <rect x={-innerWidth} y={-innerHeight} width={3 * innerWidth} height={3 * innerHeight} fill="#fff" />
          <polygon ref={masque} fill="#000" />
        </mask>
        <g mask="url(#emm-derriere)">
        {points.map((q, k) => (
          <g key={k} className="emm-point" style={{ animationDelay: `${(0.1 + k * 0.03).toFixed(2)}s` }}>
            <circle cx={q.x + 1.2} cy={q.y + 1.2} r={q.r + 0.9} fill="#000" />
            <circle cx={q.x} cy={q.y} r={q.r + 0.9} fill="#000" />
            <circle cx={q.x} cy={q.y} r={q.r} fill="#fff8e7" />
          </g>
        ))}
        </g>
      </svg>
      <div className="emm-epingle" style={{ left: pose.ep[0], top: pose.ep[1] }} />
    </div>
  );
}
/** Le monument posé : au plus cette part de la hauteur de l'écran (0,112 dans le jeu actuel : ici il est la vedette). */
const PART_MAX = 0.3;
/** Part haute de la zone libre réservée au monument ; le pays se cadre dessous. */
const BANDE = 0.45;

interface Manche { cle: string; cca3: string; nom: string; options: string[]; answer: number }
type Phase = 'vol' | 'question' | 'reponse' | 'revelation' | 'fin';
interface Etat { i: number; phase: Phase; picked: number | null; clock: Clock; score: number; bons: boolean[] }

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Dix monuments de dix pays différents, et leurs quatre réponses. */
function tirer(records: ReadonlyMap<string, CountryRecord>, pub: Public, seed: number, lang: Lang): Manche[] {
  const rng = createRng(seed);
  const melanger = <T,>(a: readonly T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; } return b; };
  const parNom = new Map<string, string>();
  for (const k of PAYS_MAQUETTES.flatMap((p) => monumentsDe(p))) {
    const l = lieuDe(k);
    if (l?.coord && records.has(k.slice(0, 3)) && !parNom.has(l.nom)) parNom.set(l.nom, k);
  }
  // essai : `&mm=USA,ITA` met ces monuments en tête (pour revoir un monument précis)
  const tete = (new URLSearchParams(location.search).get('mm') ?? '').split(',').filter((k) => parNom.has(lieuDe(k)?.nom ?? ''));
  const cles = [...parNom.values()];
  const out: Manche[] = [], pays = new Set<string>();
  for (const cle of [...tete, ...melanger(cles).filter((k) => !tete.includes(k))]) {
    if (out.length >= MANCHES) break;
    const cca3 = cle.slice(0, 3);
    if (pays.has(cca3)) continue;
    pays.add(cca3);
    const nom = majuscule(lieuDe(cle)!.nom);
    let bonne: string, autres: string[];
    if (pub === 'enfant') {
      bonne = nom;
      autres = melanger(cles.filter((k) => k.slice(0, 3) !== cca3)).slice(0, 3).map((k) => majuscule(lieuDe(k)!.nom));
    } else {
      const rec = records.get(cca3)!, tous = [...records.values()].filter((r) => r.cca3 !== cca3);
      bonne = rec.name[lang];
      autres = [...melanger(tous.filter((r) => r.subregion === rec.subregion)), ...melanger(tous.filter((r) => r.subregion !== rec.subregion && r.region === rec.region)), ...melanger(tous.filter((r) => r.region !== rec.region))]
        .slice(0, 3).map((r) => r.name[lang]);
    }
    const options = melanger([bonne, ...autres]);
    out.push({ cle, cca3, nom, options, answer: options.indexOf(bonne) });
  }
  return out;
}

interface Pose { off(): void; fermer(): number }
const retirer = (p: Pose | null) => { if (p) setTimeout(p.off, p.fermer()); };

declare global { interface Window { __essaiMM?: { etat: Etat; manches: Manche[] } } }

interface Props {
  m: Messages; lang: Lang; pub: Public; seed: number; globe: GlobeHandle; records: ReadonlyMap<string, CountryRecord>; haptics: Haptics;
  onQuit(): void; newSeed(): number;
  /** Nom du joueur (page d'identité du passeport de fin). */
  name: string;
}

export function ModeMonument({ m, lang, pub, seed, globe: g, records, haptics, onQuit, newSeed, name }: Props) {
  const [manches, setManches] = useState(() => tirer(records, pub, seed, lang));
  const neuf = (): Etat => ({ i: 0, phase: 'vol', picked: null, clock: createClock(TEMPS[pub], ['flight']), score: 0, bons: [] });
  const [etat, setEtat] = useState<Etat>(neuf);
  const sol = useRef<Pose | null>(null), ciel = useRef<Pose | null>(null);
  const hud = useRef<HTMLDivElement>(null), bas = useRef<HTMLDivElement>(null);
  const zone = useRef({ haut: 0, bande: 0, bas: innerHeight });
  const manche = manches[etat.i]!, rec = records.get(manche.cca3)!;
  const ok = etat.picked === manche.answer;

  useEffect(() => { window.__essaiMM = { etat, manches }; }, [etat, manches]);

  // zone libre : mesurée à l'entrée et au redimensionnement seulement (la carte de la révélation passe par-dessus)
  useLayoutEffect(() => {
    const mesure = () => {
      const h = hud.current?.getBoundingClientRect(), b = bas.current?.getBoundingClientRect();
      if (!h || !b) return;
      // retour du 28/11 : le monument au-dessus du pays, au milieu, assez grand ; le haut de la zone lui est réservé, le pays se
      // cadre dessous
      const haut = h.bottom + HUD_GAP, bande = BANDE * (b.top - haut);
      zone.current = { haut, bande, bas: b.top };
      g.setSafeArea({ top: haut + bande, bottom: innerHeight - b.top });
    };
    mesure();
    g.setIdleSpin(0);
    addEventListener('resize', mesure);
    return () => { removeEventListener('resize', mesure); };
  }, [g]);

  // en partant : tout se retire, retour à l'accueil
  useEffect(() => () => { sol.current?.off(); ciel.current?.off(); }, []);

  // le monument posé à côté du pays (retour du 28/11 : il couvrait la Croatie), relié à son lieu par une épingle et un fil
  const [filPose, setFilPose] = useState<FilPose | null>(null);
  const silhouette = useRef<[number, number][]>([]);
  const poserSol = async (createMonument: typeof import('../globe/GlobeView').createMonument, mq: Parameters<typeof import('../globe/GlobeView').createMonument>[1]) => {
    const cle = manche.cle, l = lieuDe(cle)!;
    const z = zone.current, H = innerHeight, W = innerWidth;
    // taille de départ : la hauteur de la bande ; ajustée à la première image (largeur, balancement compris)
    const opts: Parameters<typeof createMonument>[2] & { part: number } = { part: Math.min(PART_MAX, (z.bande - 14) / (0.94 * H)), balance: BALANCE, silhouette: (c) => { silhouette.current = c; } };
    let images = 0;
    opts.decale = (base, b) => {
      images++;
      if (images === 1) {
        // même encombrement pour tous (retour du 28/11), sans dépasser la bande ni la largeur (balancement compris)
        const cote = Math.max(b.haut + b.bas, 0.8 * (b.gauche + b.droite));
        opts.part *= Math.min(TAILLE * H / cote, (z.bande - 24) / (b.haut + b.bas), (W - 40) / ((b.gauche + b.droite) * 1.25));
      }
      // pied au bas de la bande, boîte centrée sur l'écran
      const cible: [number, number] = [W / 2 - (b.droite - b.gauche) / 2, z.haut + z.bande - b.bas - 6];
      const o: [number, number] = [cible[0] - base[0], cible[1] - base[1]];
      if (images === 2) {
        console.info('[mode monument]', cle, 'part', opts.part.toFixed(3), 'décalage', o.map(Math.round).join(', '));
        setFilPose(Math.hypot(...o) > 24 ? { lieu: [l.coord![0]!, l.coord![1]!], ep: base, fin: cible } : null);
      }
      return o;
    };
    const mo = createMonument(cle, mq, opts);
    if (mo) sol.current = { off: g.mount(mo), fermer: () => { setFilPose(null); return mo.fermer(); } };
  };

  const question = () => setEtat((e) => ({ ...e, phase: 'question', picked: null, clock: startClock(createClock(TEMPS[pub]), performance.now()) }));

  // une manche commence
  useEffect(() => {
    if (etat.phase !== 'vol') return;
    let vivant = true;
    retirer(sol.current); sol.current = null;
    if (pub === 'enfant') {
      // on vole jusqu'au pays ; le monument se déplie à l'arrivée, la question part
      void Promise.all([chargerMaquette(manche.cle).catch(() => null), import('../globe/GlobeView'), g.flyTo(rec).arrived]).then(([mq, { createMonument }, arrive]) => {
        if (!vivant || !arrive) return;
        if (mq) void poserSol(createMonument, mq);
        g.showQuestion();
        question();
      });
    } else {
      // le monument apparaît en grand devant la caméra, là où elle est (vue d'ensemble pour la première manche)
      g.clear();
      const pret = etat.i === 0 ? g.overview().arrived : Promise.resolve(true);
      void Promise.all([chargerMaquette(manche.cle).catch(() => null), import('../globe/GlobeView'), pret]).then(([mq, { createMonumentCiel }]) => {
        if (!vivant) return;
        if (mq) { const c = createMonumentCiel(mq, () => [zone.current.haut, zone.current.bas]); ciel.current = { off: g.mount(c), fermer: c.fermer }; }
        question();
      });
    }
    return () => { vivant = false; };
  }, [etat.i, etat.phase, manches]); // eslint-disable-line react-hooks/exhaustive-deps

  // chrono de la question
  useEffect(() => {
    if (etat.phase !== 'question') return;
    const t = setInterval(() => { if (remainingMs(etat.clock, performance.now()) <= 0) repondre(-1); }, 200);
    return () => clearInterval(t);
  }, [etat.phase, etat.clock]); // eslint-disable-line react-hooks/exhaustive-deps

  const repondre = (k: number) => setEtat((e) => {
    if (e.phase !== 'question') return e;
    const juste = k === manches[e.i]!.answer, now = performance.now();
    // décision du 28/11 : 10 points par monument trouvé ; en Adulte seulement, plus les secondes restantes
    const bonus = pub === 'adulte' ? Math.ceil(Math.max(0, remainingMs(e.clock, now)) / 1000) : 0;
    return { ...e, phase: 'reponse', picked: k, clock: pauseClock(e.clock, 'reveal', now), score: e.score + (juste ? 10 + bonus : 0), bons: [...e.bons, juste] };
  });

  // la réponse : vert ou rouge ; Enfant, la carte suit ; Adulte, le monument s'efface et on vole jusqu'à lui
  useEffect(() => {
    if (etat.phase !== 'reponse') return;
    let vivant = true;
    haptics.play(ok ? 'correct' : 'wrong');
    if (pub === 'enfant') g.answer(ok ? 'correct' : 'wrong');
    const t = setTimeout(() => {
      if (pub === 'enfant') { setEtat((e) => ({ ...e, phase: 'revelation' })); return; }
      retirer(ciel.current); ciel.current = null;
      void Promise.all([chargerMaquette(manche.cle).catch(() => null), import('../globe/GlobeView'), g.flyTo(rec).arrived]).then(([mq, { createMonument }, arrive]) => {
        if (!vivant || !arrive) return;
        g.showQuestion();
        g.answer(ok ? 'correct' : 'wrong');
        if (mq) void poserSol(createMonument, mq);
        setEtat((e) => ({ ...e, phase: 'revelation' }));
      });
    }, REPONSE_MS);
    return () => { vivant = false; clearTimeout(t); };
  }, [etat.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const suivant = () => setEtat((e) => {
    if (e.phase !== 'revelation') return e;
    return e.i + 1 >= manches.length ? { ...e, phase: 'fin' } : { ...e, i: e.i + 1, phase: 'vol', picked: null, clock: createClock(TEMPS[pub], ['flight']) };
  });

  // la carte reste REVELATION_MS, ou jusqu'à « Suivant » ; le pays suivant se précharge
  useEffect(() => {
    if (etat.phase !== 'revelation') return;
    const prochain = manches[etat.i + 1];
    const r = prochain && records.get(prochain.cca3);
    if (r) g.prefetch(r);
    const t = setTimeout(suivant, REVELATION_MS[pub]);
    return () => clearTimeout(t);
  }, [etat.phase, etat.i]); // eslint-disable-line react-hooks/exhaustive-deps

  const rejouer = () => {
    retirer(sol.current); sol.current = null;
    setManches(tirer(records, pub, newSeed(), lang));
    setEtat(neuf());
  };

  // le passeport : un tampon par révélation (admis, refusé, ou visa expiré si le temps a fini la question)
  const [envols, setEnvols] = useState<{ i: number; cca3: string; etat: 'admis' | 'refuse' | 'expire' }[]>([]);
  useEffect(() => { void chargerTampon(); }, []);
  useEffect(() => {
    if (etat.phase !== 'revelation') return;
    setEnvols((l) => (l.some((e) => e.i === etat.i) ? l : [...l, { i: etat.i, cca3: manche.cca3, etat: etat.picked === -1 ? 'expire' : ok ? 'admis' : 'refuse' }]));
  }, [etat.phase, etat.i]); // eslint-disable-line react-hooks/exhaustive-deps
  // le tampon évite le monument posé (sa silhouette à l'écran, celle du fil) et la carte de la révélation
  const obstaclesTampon = (): Rect[] => {
    const s = silhouette.current, out: Rect[] = [];
    if (s.length) out.push({ x0: Math.min(...s.map((q) => q[0])), y0: Math.min(...s.map((q) => q[1])), x1: Math.max(...s.map((q) => q[0])), y1: Math.max(...s.map((q) => q[1])) });
    const c = document.querySelector('.emm-carte')?.getBoundingClientRect();
    if (c) out.push({ x0: c.left, y0: c.top, x1: c.right, y1: c.bottom });
    return out;
  };

  const enJeu = etat.phase === 'question' || etat.phase === 'reponse' || etat.phase === 'vol';
  const etats = manche.options.map((_, i) => (etat.picked === null ? '' : i === manche.answer ? ' reponse--ok' : i === etat.picked ? ' reponse--ko' : ' reponse--estompe'));
  const libelles = etat.phase === 'vol' ? manche.options.map(() => ' ') : manche.options;
  const texte = TEXTES[manche.cle];
  const press = { onPointerDown: () => haptics.play('press'), onPointerUp: () => haptics.play('release') };

  return (
    <div className="jeu emm">
      <div className="jeu-voile" aria-hidden="true" />
      {filPose && etat.phase !== 'fin' && <FilSol key={`${etat.i}-${filPose.fin.join()}`} globe={g} pose={filPose} silhouette={silhouette} />}
      <Hud ref={hud} m={m} lang={lang} clock={etat.clock} score={etat.score} plus={etat.phase === 'revelation' && ok} onQuit={onQuit}
        passeport={{ tampons: etat.bons.length - envols.length }} />
      <Suspense fallback={null}>
        {envols.map((e) => {
          const r = records.get(e.cca3);
          return r && <TamponCarte key={e.i} globe={g} rec={r} etat={e.etat} manche={e.i + 1} lang={lang} delai={1300} obstacles={obstaclesTampon}
            onArrive={() => setEnvols((l) => l.filter((x) => x.i !== e.i))} />;
        })}
      </Suspense>
      <div className="emm-manche" aria-hidden="true">{pub === 'enfant' ? 'Enfant' : 'Adulte'} · {Math.min(etat.i + 1, manches.length)} / {manches.length}</div>
      <div ref={bas} className={`jeu-bas${etat.phase === 'vol' ? ' jeu-bas--vol' : ''}`}>
        <div className={`emm-grille${enJeu ? '' : ' emm-grille--cachee'}`}>
          <h2 className="jeu-question">{pub === 'enfant' ? 'Quel est ce monument ?' : 'Dans quel pays est ce monument ?'}</h2>
          {pub === 'enfant' && <p className="emm-indice">{etat.phase === 'vol' ? ' ' : <>Indice : il est en <b>{rec.name[lang]}</b></>}</p>}
          <div className="reponses">
            {libelles.map((label, i) => (
              <button key={i} type="button" disabled={etat.phase !== 'question'} {...press} onClick={() => repondre(i)}
                className={`reponse${isLongLabel(label) || label.length > 22 ? ' reponse--long' : ''}${etats[i]}`}>
                <span className="reponse-touche" aria-hidden="true">{i + 1}</span>
                <span>{label}</span>
                {etats[i] === ' reponse--ok' && <span className="reponse-badge reponse-badge--v" aria-hidden="true">✓</span>}
                {etats[i] === ' reponse--ko' && <span className="reponse-badge reponse-badge--x" aria-hidden="true">✗</span>}
              </button>
            ))}
          </div>
        </div>
        {etat.phase === 'revelation' && (
          <div className="emm-carte" key={etat.i}>
            <p className={`emm-verdict emm-verdict--${ok ? 'ok' : 'ko'}`}>{ok ? '✓ Bravo !' : etat.picked === -1 ? '⏱ Temps écoulé' : '✗ Raté !'}</p>
            <h3 className="emm-nom">{manche.nom}</h3>
            <p className="emm-pays"><img src={`/data/${rec.flag}`} alt="" /> {rec.name[lang]}</p>
            {texte && <p className="emm-texte">{texte}</p>}
            <button type="button" className="emm-suivant" onClick={suivant} style={{ '--duree': `${REVELATION_MS[pub]}ms` } as CSSProperties}>
              <i aria-hidden="true" /><span>{etat.i + 1 >= manches.length ? 'Résultat' : 'Suivant'} ›</span>
            </button>
          </div>
        )}
      </div>
      {etat.phase === 'fin' && (
        <div className="emm-fin">
          <h2>{etat.bons.filter(Boolean).length} / {manches.length} monuments</h2>
          <Suspense fallback={null}>
            <Passeport m={m} lang={lang} rounds={manches.slice(0, etat.bons.length).map((x, i) => ({ cca3: x.cca3, ok: etat.bons[i]! }))} records={records}
              name={name} mode={`Monuments · ${pub === 'enfant' ? 'Enfant' : 'Adulte'}`} date={new Date()} score={etat.score} correct={etat.bons.filter(Boolean).length}
              total={etat.bons.length} record={false} />
          </Suspense>
          <div className="emm-fin-boutons">
            <button type="button" className="emm-suivant" onClick={rejouer}><span>Rejouer</span></button>
            <button type="button" className="emm-suivant emm-suivant--sec" onClick={onQuit}><span>Accueil</span></button>
          </div>
        </div>
      )}
    </div>
  );
}
