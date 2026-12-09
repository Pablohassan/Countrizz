import { useEffect, useMemo, useReducer, useRef, useState, type RefObject } from 'react';
import type { CountryRecord } from '../data/types';
import { createGame, drawNext, initialState, REVEAL_MS, type GameEvent, type GameState } from '../game/machine';
import type { Collection } from '../game/collection';
import { casesDe, type ResultatDefi } from '../game/defi';
import type { Memoires } from '../game/memoire';
import type { ScoreBook } from '../game/scores';
import type { Lang } from '../game/types';
import type { GlobeHandle } from '../globe/GlobeView';
import { sons, tauxVol, type Lecture } from '../audio/sons';
import type { Haptics } from '../ui/haptics';
import { answerIndexFromKey } from '../ui/keys';
import { finishGame, type GameResult } from './finish';
import { globeCommands } from './globeCommands';

declare global {
  interface Window {
    /** Crochet des e2e (drapeau `countrizz:e2e` ou dev) : l'état du jeu et le résultat de la dernière partie. */
    __game?: { state: GameState; result: GameResult | null };
    /** Crochet des e2e : durée prévue du dernier vol vers un pays (niveaux, spec 2026-12-09). */
    __volMs?: number;
  }
}

export interface GameOptions {
  countries: CountryRecord[];
  lang: Lang;
  globe: RefObject<GlobeHandle | null>;
  haptics: Haptics;
  book: ScoreBook;
  /** Nom affiché et enregistré (le nom par défaut de la langue s'il est vide). */
  name: string;
  /** Téléphone en paysage : chrono en pause (D5, D16). */
  rotated: boolean;
  /** Durée nette d'une partie (crochet `?partie=` ; 60 s sinon). */
  gameMs?: number;
  /** Durée de la révélation (crochet `?revelation=` ; `REVEAL_MS` sinon). */
  revealMs?: number;
  /** Pays demandés d'abord (pilote des monuments, `?monuments`). */
  first?: ReadonlySet<string>;
  /** Rotation de l'accueil, rendue au globe en sortie de partie. */
  homeSpin: number;
  hooks: boolean;
  /** Mémoire de chaque mode, collection de tampons, défi du jour (spec 2026-12-04) : écrits au fil de la partie. */
  memoires?: Memoires;
  collection?: Collection;
  defis?: { ecrire(r: ResultatDefi): void };
}

/**
 * Le jeu branché (contrat 2A-3 de l'appelant) : la machine pure, ses minuteries (`TICK` pendant la
 * question, révélation de 1,5 s), l'onglet caché et le téléphone tourné (pauses), le globe (`globeCommands`, ticket de vol :
 * `ARRIVED` seulement sur `true`), l'haptique et l'enregistrement du score à l'entrée en fin (une fois par partie).
 */
export function useGame(o: GameOptions) {
  const reduce = useMemo(() => createGame(o.countries, o.gameMs, o.first), [o.countries, o.gameMs, o.first]);
  const [state, dispatch] = useReducer(reduce, o.lang, initialState);
  const records = useMemo(() => new Map(o.countries.map((c) => [c.cca3, c])), [o.countries]);
  const [result, setResult] = useState<{ flight: number; value: GameResult } | null>(null);
  const opts = useRef(o);
  opts.current = o;
  const prev = useRef(state);
  const souffle = useRef<Lecture | null>(null);
  const now = () => performance.now();

  // langue : la machine ne la change qu'à l'accueil
  useEffect(() => { dispatch({ type: 'SET_LANG', lang: o.lang }); }, [o.lang]);

  // le globe suit chaque changement d'écran ou de vol
  useEffect(() => {
    const before = prev.current;
    prev.current = state;
    const g = opts.current.globe.current;
    if (!g) return;
    for (const c of globeCommands(before, state)) {
      if (c.kind === 'enterGame') g.setIdleSpin(0);
      else if (c.kind === 'fly') {
        const rec = records.get(c.cca3);
        if (!rec) continue;
        const vol = g.flyTo(rec, { rapide: c.rapide });
        if (opts.current.hooks) window.__volMs = vol.durationMs;
        // le souffle du vol épouse sa durée ; un vol remplacé (partie quittée) l'éteint
        souffle.current?.arreter(0.3);
        const s = sons.jouer('vol', { taux: tauxVol(vol.durationMs) });
        souffle.current = s;
        void vol.arrived.then((ok) => { if (ok) dispatch({ type: 'ARRIVED', flight: c.flight, now: now() }); else s.arreter(0.3); });
      } else if (c.kind === 'showQuestion') g.showQuestion();
      else if (c.kind === 'answer') {
        g.answer(c.result); opts.current.haptics.play(c.result);
        sons.jouer(c.result === 'correct' ? 'juste' : 'faux');
        if (c.result === 'correct') sons.jouer('bonus', { delaiMs: 260 });   // « +2 s » au chrono
      }
      else { souffle.current?.arreter(0.3); g.setSafeArea(null); g.clear(); g.home(); g.setIdleSpin(opts.current.homeSpin); }
    }
  }, [state, records]);

  // mémoire du mode : écrite à chaque réponse (une partie quittée compte)
  useEffect(() => {
    if (state.memoire && state.mode) opts.current.memoires?.ecrire(state.mode, state.memoire);
  }, [state.memoire, state.mode]);

  // collection de tampons : chaque bonne réponse ; les nouveaux de la partie sont comptés pour la fin
  const [nouveaux, setNouveaux] = useState(0);
  const [tampons, setTampons] = useState(() => o.collection?.lire().size ?? 0);
  useEffect(() => {
    if (state.screen === 'flight' && state.tally.rounds.length === 0) setNouveaux(0);
    if (state.screen !== 'reveal') return;
    const last = state.tally.rounds.at(-1);
    if (last?.ok && opts.current.collection?.ajouter(last.cca3)) {
      setNouveaux((n) => n + 1);
      setTampons(opts.current.collection.lire().size);
    }
  }, [state.screen, state.tally.rounds.length]);

  // la première question d'une partie : vibration « go » (le vol a tenu lieu de 3-2-1)
  useEffect(() => {
    if (state.screen === 'question' && state.asked.length === 1) opts.current.haptics.play('go');
  }, [state.screen, state.asked.length, state.flight]);

  // question : le chrono peut atteindre zéro
  useEffect(() => {
    if (state.screen !== 'question') return;
    const t = setInterval(() => dispatch({ type: 'TICK', now: now() }), 200);
    return () => clearInterval(t);
  }, [state.screen]);

  // L1 : au clavier, une réponse par touche 1 à 4 (une touche tenue ne répond qu'une fois)
  useEffect(() => {
    if (state.screen !== 'question') return;
    const on = (e: KeyboardEvent) => {
      const i = answerIndexFromKey(e);
      if (i === null || e.repeat) return;
      e.preventDefault();
      dispatch({ type: 'ANSWER', index: i, now: now() });
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [state.screen]);

  // révélation : 1,5 s, puis la manche suivante ; ses photos se chargent dès maintenant (19/10 : sans cela, elles ne
  // partaient qu'au décollage, et l'arrivée sur un petit pays restait floue le temps de les charger sur téléphone)
  useEffect(() => {
    if (state.screen !== 'reveal') return;
    const next = drawNext(opts.current.countries, state, opts.current.first);
    const rec = next && records.get(next.question.cca3);
    if (rec) opts.current.globe.current?.prefetch(rec);
    const t = setTimeout(() => dispatch({ type: 'REVEAL_DONE', now: now() }), opts.current.revealMs ?? REVEAL_MS);
    return () => clearTimeout(t);
  }, [state.screen, state.asked.length]); // eslint-disable-line react-hooks/exhaustive-deps -- une fois par révélation

  // onglet caché : chrono en pause
  useEffect(() => {
    const on = () => dispatch({ type: document.hidden ? 'PAUSE' : 'RESUME', reason: 'hidden', now: now() });
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  // téléphone tourné : chrono en pause
  useEffect(() => { dispatch({ type: o.rotated ? 'PAUSE' : 'RESUME', reason: 'rotate', now: now() }); }, [o.rotated]);

  // fin : la partie entre au top 10, une fois (le numéro du vol la désigne)
  useEffect(() => {
    if (state.screen !== 'end' || !state.mode || result?.flight === state.flight) return;
    if (state.defi) {
      // défi du jour : hors du top 10 du mode (conditions différentes) ; son résultat, une tentative par jour
      const t = state.tally;
      opts.current.defis?.ecrire({ jour: state.defi, mode: state.mode, score: t.score, bonnes: t.correct, cases: casesDe(t.rounds) });
      setResult({ flight: state.flight, value: { mode: state.mode, niveau: null, score: t.score, correct: t.correct, total: t.rounds.length, record: false,
        previousBest: null, rank: null, saved: true, entry: { name: opts.current.name, score: t.score, at: Date.now() } } });
      return;
    }
    const value = finishGame(opts.current.book, state.mode, state.niveau ?? 'difficile', state.tally, opts.current.name, Date.now());
    setResult({ flight: state.flight, value });
    if (value.record) opts.current.haptics.play('record');
  }, [state.screen, state.mode, state.flight, state.tally, result]);

  const current = result?.value ?? null;
  useEffect(() => { if (o.hooks) window.__game = { state, result: current }; }, [o.hooks, state, current]);

  return {
    state,
    /** Résultat de la partie qui vient de finir (`null` tant qu'il n'est pas calculé) ; ailleurs, la dernière partie de la visite. */
    result: state.screen === 'end' ? (result?.flight === state.flight ? current : null) : current,
    records,
    /** Tampons de la collection, et ceux gagnés pendant la partie en cours ou finie. */
    tampons, nouveaux,
    dispatch: dispatch as (e: GameEvent) => void,
    answer: (index: number) => dispatch({ type: 'ANSWER', index, now: now() }),
  };
}
