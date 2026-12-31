import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CountryRecord } from '../data/types';
import type { GameState } from '../game/machine';
import type { Lang } from '../game/types';
import type { GlobeHandle } from '../globe/GlobeView';
import { paysNomme, pointsPour } from '../game/rules';
import { fill, type Messages } from '../i18n';
import { sons } from '../audio/sons';
import { Answers, optionLabel, type GridState } from './Answers';
import { Feutre } from './Feutre';
import type { Haptics } from './haptics';
import { Hud } from './Hud';
import { RevealLabel } from './RevealLabel';
// le tampon et la table des 197 pays : hors du fichier principal (budget de démarrage), chargés dès l'entrée en partie
const chargerTampon = () => import('./passeport/TamponCarte');
const TamponCarte = lazy(() => chargerTampon().then((x) => ({ default: x.TamponCarte })));
import './game.css';

interface Props {
  m: Messages; lang: Lang; state: GameState; records: ReadonlyMap<string, CountryRecord>; globe: GlobeHandle | null; haptics: Haptics;
  onAnswer(index: number): void; onQuit(): void;
}

/** La grille : cachée au premier vol (`asked` = 1), en place mais estompée aux vols suivants, active sinon. */
export const gridState = (screen: GameState['screen'], asked: number): GridState =>
  screen !== 'flight' ? 'actif' : asked <= 1 ? 'cache' : 'vol';

/** Marge sous le HUD avant la zone libre (px). */
const HUD_GAP = 8;

/**
 * Une partie (vol, question, révélation) sur le globe plein écran : HUD en haut, question et grille en bas sur le
 * voile (D1). La zone libre entre les deux (contrat 2A-4) est mesurée et donnée au globe dès le premier vol, puis à chaque
 * changement de taille : le pays s'y cadre et s'y centre.
 */
export function GameScreen({ m, lang, state, records, globe, haptics, onAnswer, onQuit }: Props) {
  const hud = useRef<HTMLDivElement>(null);
  const bas = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!globe) return;
    const measure = () => {
      const h = hud.current?.getBoundingClientRect(), b = bas.current?.getBoundingClientRect();
      if (h && b) globe.setSafeArea({ top: h.bottom + HUD_GAP, bottom: innerHeight - b.top });
    };
    measure();
    const ro = new ResizeObserver(measure);
    for (const el of [hud.current, bas.current]) if (el) ro.observe(el);
    addEventListener('resize', measure);
    return () => { ro.disconnect(); removeEventListener('resize', measure); };
  }, [globe, state.mode]);

  const q = state.question, mode = state.mode;
  const rec = q ? records.get(q.cca3) : undefined;
  const revealing = state.screen === 'reveal' && !!q && state.picked !== null;
  const ok = revealing && state.picked === q!.answer;
  const answer = q && mode ? records.get(q.options[q.answer]!) : undefined;
  // l'étiquette du pays révélé reste posée sur lui pendant le vol suivant : elle part avec lui (cachée derrière l'horizon)
  const quitte = state.screen === 'flight' && state.asked.length > 1 ? records.get(state.asked[state.asked.length - 2]!) : undefined;
  const etiquette = revealing ? rec : quitte;
  // pays nommé (Facile, Drapeau et Capitale, 31/12) : son nom seul, posé sur lui de l'arrivée à la réponse
  const nomme = state.screen === 'question' && rec && mode && paysNomme(mode, state.niveau) ? rec : undefined;
  useEffect(() => { void chargerTampon(); }, []);
  // le passeport (spec 2026-11-29) : un tampon par révélation ; il finit son vol vers le HUD même après la révélation
  const [envols, setEnvols] = useState<{ flight: number; cca3: string; ok: boolean; manche: number }[]>([]);
  useEffect(() => {
    if (!revealing || !q) return;
    setEnvols((l) => (l.some((e) => e.flight === state.flight) ? l : [...l, { flight: state.flight, cca3: q.cca3, ok, manche: state.tally.rounds.length }]));
  }, [revealing, state.flight]); // eslint-disable-line react-hooks/exhaustive-deps
  const rounds = state.tally.rounds;
  let serie = 0;
  while (serie < rounds.length && rounds[rounds.length - 1 - serie]!.ok) serie++;
  const vignette = revealing && ok && (serie === 3 || (serie > 3 && serie % 5 === 0)) ? fill(m.passport.streak, { n: serie }) : undefined;
  // la vignette de série : cartes battues et confettis, après le tampon
  useEffect(() => { if (vignette) sons.jouer('serie', { delaiMs: 750 }); }, [vignette, state.flight]);
  return (
    <div className={`jeu${mode === 'flag' ? ' jeu--drapeau' : ''}`}>
      <div className="jeu-voile" aria-hidden="true" />
      <Hud ref={hud} m={m} lang={lang} clock={state.clock} score={state.tally.score} plus={ok && pointsPour(state.streak)} bonus={ok} onQuit={onQuit}
        passeport={{ tampons: rounds.length - envols.length, serie: vignette }} />
      {q && mode && (
        <Answers ref={bas} m={m} lang={lang} mode={mode} question={q} records={records} nomme={nomme?.name[lang]} picked={revealing ? state.picked : null}
          etat={gridState(state.screen, state.asked.length)} monte={state.asked.length === 1} onAnswer={onAnswer}
          onPress={() => haptics.play('press')} onRelease={() => haptics.play('release')} />
      )}
      {etiquette && <RevealLabel key={etiquette.cca3} globe={globe} rec={etiquette} lang={lang} />}
      <Suspense fallback={null}>
        {globe && envols.map((e) => {
          const r = records.get(e.cca3);
          return r && <TamponCarte key={e.flight} globe={globe} rec={r} etat={e.ok ? 'admis' : 'refuse'} manche={e.manche} lang={lang}
            onArrive={() => setEnvols((l) => l.filter((x) => x.flight !== e.flight))} />;
        })}
      </Suspense>
      {nomme && <RevealLabel key={`nom-${nomme.cca3}`} globe={globe} rec={nomme} lang={lang} nomSeul sous={hud} />}
      {revealing && !ok && <Feutre key={state.flight} cible=".reponse--ok, .reponse-drapeau--ok" />}
      <p className="sr" aria-live="polite">
        {revealing && answer && mode ? fill(ok ? m.reveal.correct : m.reveal.wrong, { answer: optionLabel(answer, mode, lang) }) : ''}
      </p>
    </div>
  );
}
