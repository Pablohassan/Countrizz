import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MODES, type Lang, type Niveau } from '../game/types';
import { niveauInitial, PREF_KEYS, readPref, writePref, type KeyValueStorage } from '../game/prefs';
import { detectLang, messages, type Messages } from '../i18n';
import type { GlobeHandle } from '../globe/GlobeView';
import { LoadErrorCard } from '../globe/LoadErrorCard';
import { Intro } from '../intro/Intro';
import { bestScores, Home } from '../ui/Home';
import { HomeMarks, type HomeExtras } from '../ui/HomeMarks';
import type { HomePlane } from '../globe/plane/plane';
import type { EntreeTitre } from '../ui/LogoTitle';
import { oDuTitre } from '../intro/lecteur';
import type { Cadrage } from '../intro/temps';
import type { QualityTier } from '../globe/renderer';
import { OFFLINE_URLS, cachesReady, heavyUrls, persist, preloadKey, warm } from '../pwa/cache';
import { EMPREINTES } from '../pwa/empreintes';
import { useInstall } from '../pwa/install';
import { browserUpdater, consumeUpdateFlag } from '../pwa/update';
import { loadCountries } from '../data/countries';
import type { CountryRecord } from '../data/types';
import { openScoreBook } from '../game/scores';
import { ouvrirCollection } from '../game/collection';
import { graineDu, jourDe, modeDu, ouvrirDefis, texteDefi, type ResultatDefi } from '../game/defi';
import { ouvrirMemoires } from '../game/memoire';
import { browserShareEnv, partagerTexte } from '../ui/share';
import { AboutScreen } from '../ui/AboutScreen';
import { EndScreen } from '../ui/EndScreen';
import { LegalScreen } from '../ui/LegalScreen';
import { GameScreen } from '../ui/GameScreen';
import { GlobeErrorScreen } from '../ui/GlobeError';
import { browserEngine, createHaptics, vibrationsOn } from '../ui/haptics';
import { brancherSons, sons, sonsOn } from '../audio/sons';
import { RotateScreen } from '../ui/RotateScreen';
import { ScoresScreen } from '../ui/ScoresScreen';
import { useRotated } from '../ui/rotate';
import { playerName } from './finish';
import { e2eOverrides, hooksEnabled, newSeed } from './hooks';
import { creerStats } from './stats';
import { useGame } from './useGame';
import { useMonument } from './useMonument';
import { PAYS_MAQUETTES } from '../globe/monuments/charger';
import { ModeMonument, type Public } from '../ui/ModeMonument';
import { Encre } from '../ui/passeport/Encre';

const storage = ((): KeyValueStorage | null => { try { return localStorage; } catch { return null; } })();
declare global { interface Window { __plane?: HomePlane } }
/**
 * Nouvelle version du site : la page se recharge d'elle-même à un moment sans gêne (src/pwa/update.ts) ; la page rechargée
 * s'ouvre sur l'accueil, sans l'intro (lu une fois, au chargement du module).
 */
const updater = browserUpdater();
const openedByUpdate = consumeUpdateFlag(((): Storage | null => { try { return sessionStorage; } catch { return null; } })());
/** Rotation légère du globe à l'accueil (degrés de longitude par seconde), après le fondu. */
export const HOME_SPIN_DEG_PER_S = 1.5;

/**
 * Le globe (three, R3F : l'essentiel du code de la page) arrive à part, par import() (D15 du plan de l'intro vidéo) :
 * l'intro démarre sans l'attendre, le globe se monte caché sous elle dès que son code est là.
 */
const GlobeView = lazy(() => import('../globe/GlobeView').then((m) => ({ default: m.GlobeView })));


/**
 * Code du globe introuvable (réseau coupé, version du site remplacée pendant la visite…) : comme un globe en échec,
 * `onError` (le fondu part), puis la carte « Réessayer », qui recharge la page — Chromium ne refait pas un import()
 * raté (constaté au plan : le second appel échoue sans nouvelle requête).
 */
class CodeDuGlobe extends Component<{ children: ReactNode; texts: Messages['errors']; onError(): void }, { detail: string | null }> {
  state: { detail: string | null } = { detail: null };
  static getDerivedStateFromError(e: unknown) { return { detail: String(e) }; }
  componentDidCatch() { this.props.onError(); }
  render() {
    if (this.state.detail === null) return this.props.children;
    return <LoadErrorCard texts={this.props.texts} detail={this.state.detail} onRetry={() => location.reload()} />;
  }
}

/**
 * Page d'accueil de countrizz.fr (spec intro §0, spec intro vidéo §4) : le globe, posé dès le départ sur la vue d'accueil,
 * se charge sous la vidéo de l'intro (son code arrive à part, D15) ; l'accueil se monte à `INTRO.ACCUEIL` (son titre
 * attend le fondu), le fondu part à `INTRO.FONDU` quand le globe est prêt, puis le globe tourne doucement. « Jouer » mène au
 * jeu : `useGame` relie la machine (2A-3) au globe (2A-4) et l'écran suit `state.screen`. La partie enregistre le nom saisi
 * (vide sans nom) ; les écrans montrent `shownName` (le nom par défaut de la langue sans nom).
 */
export function App() {
  const [lang, setLang] = useState<Lang>(() => detectLang(readPref(storage, PREF_KEYS.lang), navigator.languages ?? [navigator.language]));
  const [name, setName] = useState(() => readPref(storage, PREF_KEYS.name) ?? '');
  const [globeReady, setGlobeReady] = useState(false);
  const [phase, setPhase] = useState<'intro' | 'fondu' | 'accueil'>(openedByUpdate ? 'accueil' : 'intro');
  const [homeShown, setHomeShown] = useState(openedByUpdate);
  const [logoAngle, setLogoAngle] = useState<number | null>(null);
  // le cadrage de la vidéo vue : le « o » de son titre à cet écran (recalculé quand l'écran change) ; le titre de l'accueil
  // s'y pose pendant le fondu, et y reste sur un téléphone (LogoTitle)
  const [cadrageVideo, setCadrageVideo] = useState<Cadrage | null>(null);
  const [ecran, setEcran] = useState(() => ({ width: innerWidth, height: innerHeight }));
  useEffect(() => {
    const on = () => setEcran({ width: innerWidth, height: innerHeight });
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, []);
  const titreVideo = useMemo(() => (cadrageVideo ? oDuTitre(cadrageVideo, ecran) : null), [cadrageVideo, ecran]);
  // le titre vient de la vidéo (il apparaît en fondu) ; intro abandonnée (accueil direct) : ses lettres surgissent
  const [entree, setEntree] = useState<EntreeTitre>(openedByUpdate ? 'pop' : 'fondu');
  const globe = useRef<GlobeHandle>(null);
  const [tier, setTier] = useState<QualityTier | null>(null);
  const install = useInstall();
  const m = messages[lang];
  // les pays (noms, capitales, drapeaux, balises) : la machine tire ses manches dedans
  const [countries, setCountries] = useState<CountryRecord[]>([]);
  // globe en échec (D16) : chargement raté ou recréation ratée → « Oups ! » ; navigateur sans WebGPU ni WebGL 2 → « Oh non ! »
  const [globeError, setGlobeError] = useState<'load' | 'unsupported' | null>(null);
  const loadAll = () => { void loadCountries('/').then(setCountries, () => setGlobeError('load')); };
  useEffect(loadAll, []);
  const rotated = useRotated();
  const hooks = useMemo(() => hooksEnabled(import.meta.env.DEV, storage), []);
  const overrides = useMemo(() => (hooks ? e2eOverrides(location.search) : {}), [hooks]);
  // fréquentation (16/12) : ouverture, début et fin de partie, sous un numéro tiré au hasard ; rien en dev ni en test
  const [stats] = useState(() => creerStats({ actif: !hooks, storage, now: Date.now }));
  useEffect(() => { stats('ouverture', { lang, app: matchMedia('(display-mode: standalone)').matches ? 1 : 0 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- une fois
  const [haptics] = useState(() => createHaptics(browserEngine(), vibrationsOn(readPref(storage, PREF_KEYS.vibrations))));
  // les sons : le réglage mémorisé, puis le premier geste ouvre le son et chaque bouton fait son clic
  useState(() => { sons.setEnabled(sonsOn(readPref(storage, PREF_KEYS.sounds))); });
  useEffect(() => brancherSons(), []);
  const [book] = useState(() => openScoreBook(storage));
  // le dernier niveau choisi (spec 2026-12-09) ; sans choix encore : celui d'avant les trois niveaux, sinon Difficile pour
  // qui a des records d'avant les niveaux, Facile pour un nouveau joueur (31/12)
  const [niveau, setNiveau] = useState<Niveau>(() => niveauInitial(readPref(storage, PREF_KEYS.niveau), readPref(storage, PREF_KEYS.niveauAvant), MODES.some((mode) => book.read(mode, 'difficile').length > 0)));
  // spec 2026-12-04 : mémoire de chaque mode (poids du tirage), collection de tampons, défi du jour
  const [memoires] = useState(() => ouvrirMemoires(storage));
  const [collection] = useState(() => ouvrirCollection(storage));
  const [defis] = useState(() => ouvrirDefis(storage));
  const shownName = playerName(name, m.home.defaultName);
  // pilote des monuments (08/11) : maquette en papier à la révélation, seulement avec `?monuments` ; les dix pays du
  // pilote sont demandés d'abord (13/11 : sur 197 pays, une partie pouvait n'en croiser aucun)
  const [pilote] = useState(() => (new URLSearchParams(location.search).has('monuments') ? new Set(PAYS_MAQUETTES) : undefined));
  const game = useGame({ countries, lang, globe, haptics, book, name, rotated, gameMs: overrides.gameMs, revealMs: overrides.revealMs, first: pilote, homeSpin: HOME_SPIN_DEG_PER_S, hooks, memoires, collection, defis });
  const s = game.state;
  useMonument(globe, s, !!pilote);
  const finComptee = useRef(-1);
  useEffect(() => {
    if (s.screen !== 'end' || !s.mode || finComptee.current === s.flight) return;
    finComptee.current = s.flight;
    stats('fin', { mode: s.mode, niveau: s.defi ? 'defi' : (s.niveau ?? 'difficile'), score: s.tally.score });
  }, [s.screen, s.flight]); // eslint-disable-line react-hooks/exhaustive-deps
  const inGame = s.screen === 'flight' || s.screen === 'question' || s.screen === 'reveal';
  // dès le fondu : il n'a lieu que le globe prêt (un « Jouer » grisé jusqu'à la fin du fondu s'allumait sèchement, 24/10)
  const canPlay = phase !== 'intro' && globeReady && countries.length > 0 && !globeError;
  // une erreur du globe pendant une partie la quitte (décision 6 du plan 2A-5) ; une perte du GPU recréée ne la touche pas
  useEffect(() => { if (globeError && inGame) game.dispatch({ type: 'QUIT' }); }, [globeError, inGame]); // eslint-disable-line react-hooks/exhaustive-deps
  const seed = () => newSeed(overrides.seed);
  // le défi du jour : lu à chaque rendu (minuit passé, c'est le défi suivant) ; fait : son résultat, partageable
  const jour = jourDe(new Date());
  const defiMode = modeDu(jour);
  const defiFait = defis.lire(jour);
  const partagerDefi = (r: ResultatDefi) => partagerTexte(browserShareEnv(), 'Countrizz', texteDefi(r, lang, m.modes[r.mode]));
  // BÊTA (28/11) : le mode Monuments, quatrième mode de l'accueil, Enfant ou Adulte
  const [essai, setEssai] = useState<{ pub: Public; seed: number } | null>(null);
  const quitterEssai = () => {
    setEssai(null);
    const g = globe.current;
    if (g) { g.setSafeArea(null); g.clear(); g.home(); g.setIdleSpin(HOME_SPIN_DEG_PER_S); }
  };
  // l'écran d'erreur est seul sur le globe grisé (maquette D16) : les autres écrans reviennent avec « Réessayer »
  const errorShown = globeError !== null && phase === 'accueil';
  // calques de l'accueil : À propos, puis mentions et licences
  const [overlay, setOverlay] = useState<'about' | 'legal' | null>(null);

  // à l'accueil (intro finie, aucune partie, aucun calque) : une nouvelle version peut recharger la page
  useEffect(() => { updater?.setAtHome(phase === 'accueil' && s.screen === 'home' && overlay === null); }, [phase, s.screen, overlay]);

  // caches d'une version précédente (anciens noms) et fichiers changés depuis : retirés (spec océan §3)
  useEffect(() => { void cachesReady(); }, []);
  // Dès que le service worker contrôle la page : les fichiers de l'intro et les index de données passent une fois par lui (à
  // la première visite, la page les a chargés avant lui ; ils viennent du cache HTTP). Le globe, lui, charge après.
  // Appli installée (ou qui vient de l'être) : tout ce qu'il faut pour jouer, au niveau du téléphone, et stockage
  // demandé persistant. Une fois par jeu de caches.
  const [installedNow, setInstalledNow] = useState(false);
  const [controlled, setControlled] = useState(() => typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller);
  useEffect(() => {
    const on = () => setInstalledNow(true);
    const ctl = () => setControlled(true);
    addEventListener('countrizz:installee', on);
    navigator.serviceWorker?.addEventListener('controllerchange', ctl);
    return () => { removeEventListener('countrizz:installee', on); navigator.serviceWorker?.removeEventListener('controllerchange', ctl); };
  }, []);
  const installed = install.standalone || installedNow;
  useEffect(() => {
    if (!tier || !controlled) return;
    const urls = installed ? heavyUrls(tier) : [...OFFLINE_URLS];
    const key = preloadKey(urls, EMPREINTES) + (installed ? '+persistant' : '');
    if (readPref(storage, PREF_KEYS.preloaded) === key) return;
    void (async () => {
      await cachesReady();
      if (installed) await persist();
      const r = await warm(urls);
      if (r.failed.length === 0) writePref(storage, PREF_KEYS.preloaded, key);
    })();
  }, [tier, controlled, installed]);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // Avion de l'accueil et repères G5 (plan 2A-6). L'avion est monté dès que le globe est prêt et que l'accueil vient, sous
  // la vidéo de l'intro : ses pipelines se compilent avec la scène pendant qu'elle joue (GlobeView), pas d'un bloc à
  // l'apparition de l'accueil (à-coup, 23/10) ; il part de derrière la Terre, invisible. Repères et bulles : l'accueil
  // affiché seulement. Son code arrive avec celui du globe (GlobeView le réexporte ; déjà chargé ici) ; recréé à chaque
  // retour à l'accueil.
  // Accueil et choix du mode, un seul décor (mise en scène du 24/10) : l'avion et les repères restent pendant le choix, et
  // pendant la sortie de l'accueil (0,3 s après le choix du mode, pendant que le vol part).
  // Déduite pendant le rendu même où l'écran passe au vol : posée par un effet, elle arrivait après le rendu qui démontait
  // l'accueil (remonté ensuite déjà effacé, aucune sortie visible ; film du 28/10).
  const [sortie, setSortie] = useState(false);
  const [ecranAvant, setEcranAvant] = useState(s.screen);
  if (ecranAvant !== s.screen) {
    setEcranAvant(s.screen);
    setSortie(ecranAvant === 'mode' && s.screen === 'flight');
  }
  useEffect(() => {
    if (!sortie) return;
    const t = setTimeout(() => setSortie(false), 320);
    return () => clearTimeout(t);
  }, [sortie]);
  const accueilMonte = (s.screen === 'home' || s.screen === 'mode' || sortie) && !essai;
  const homeNext = accueilMonte && !overlay && globeReady && !globeError;
  // repères et bulles : dès le fondu, en fondu avec le globe (ils surgissaient à sa fin, 24/10)
  const homeVisible = phase !== 'intro' && homeShown && homeNext;
  // l'entrée de l'accueil ne joue qu'à sa première apparition ; ensuite il revient déjà en place
  const [accueilVu, setAccueilVu] = useState(false);
  useEffect(() => { if (phase === 'accueil' && homeShown) setAccueilVu(true); }, [phase, homeShown]);
  const [extras, setExtras] = useState<HomeExtras | null>(null);
  useEffect(() => {
    if (!homeNext) return;
    let alive = true, off: (() => void) | null = null;
    void import('../globe/GlobeView').then(({ createHomePlane, ESCALES, markGeometry }) => {
      if (!alive || !globe.current) return;
      const mq = matchMedia('(prefers-reduced-motion: reduce)');
      const p = createHomePlane({ reducedMotion: () => mq.matches });
      off = globe.current.mount(p);
      setExtras({ plane: p, escales: ESCALES, geometry: markGeometry });
      if (hooks) window.__plane = p;
    }, (e: unknown) => console.warn('avion de l’accueil non chargé', e));
    return () => { alive = false; off?.(); setExtras(null); };
  }, [homeNext]); // eslint-disable-line react-hooks/exhaustive-deps -- hooks est stable

  // à l'accueil, le globe tourne doucement ; accueil direct : son code peut arriver après, on attend qu'il soit prêt
  useEffect(() => { if (phase === 'accueil' && globeReady) globe.current?.setIdleSpin(HOME_SPIN_DEG_PER_S); }, [phase, globeReady]);

  return (
    <>
      <Encre />
      <CodeDuGlobe texts={m.errors} onError={() => setGlobeReady(true)}>
        <Suspense fallback={null}>
          <GlobeView ref={globe} startAtHome active={phase !== 'intro'} warmUp={homeShown} ciel={phase === 'accueil'}
            onReady={(info) => { setGlobeReady(true); setTier(info.tier); setGlobeError(null); }}
            // globe en échec : le fondu part quand même, et l'écran d'erreur (« Réessayer ») apparaît sous l'accueil
            onError={(e) => { setGlobeReady(true); setGlobeError(e.reason === 'unsupported' ? 'unsupported' : 'load'); }} texts={m.errors} errorUi={false} credit={{ zIndex: 20 }} />
        </Suspense>
      </CodeDuGlobe>
      {phase !== 'accueil' && (
        <Intro lang={lang} m={m} globeReady={globeReady} onHome={() => setHomeShown(true)}
          onFade={(angle, cadrage) => { setLogoAngle(angle); setCadrageVideo(cadrage ?? null); setPhase((p) => (p === 'intro' ? 'fondu' : p)); }}
          onDone={(angle) => { if (angle === null) setEntree('pop'); setPhase('accueil'); }} />
      )}
      {!errorShown && (<>
      {homeVisible && <HomeMarks globe={globe.current} extras={extras} countries={countries} lang={lang} sortie={sortie} />}
      {homeShown && accueilMonte && !overlay && (
        <Home lang={lang} m={m} name={name} entree={accueilVu ? 'deja' : entree}
          logo={{ angle: logoAngle, visible: phase !== 'intro', sur: entree === 'fondu' ? titreVideo : null, fondu: phase === 'fondu' }}
          choix={s.screen === 'mode'} sortie={sortie} best={{ facile: bestScores(book, 'facile'), normal: bestScores(book, 'normal'), difficile: bestScores(book, 'difficile') }} niveau={niveau}
          onChoose={(mode, n) => { setNiveau(n); writePref(storage, PREF_KEYS.niveau, n); game.dispatch({ type: 'CHOOSE_MODE', mode, niveau: n, seed: seed(), memoire: memoires.lire(mode) }); stats('partie', { mode, niveau: n }); }} onBack={() => game.dispatch({ type: 'BACK' })}
          canPlay={canPlay} onPlay={() => game.dispatch({ type: 'PLAY' })} onScores={() => game.dispatch({ type: 'SHOW_SCORES' })} onAbout={() => setOverlay('about')}
          onLang={(l) => { setLang(l); writePref(storage, PREF_KEYS.lang, l); }}
          onName={(n) => { setName(n); writePref(storage, PREF_KEYS.name, n); }}
          onMonuments={(pub) => { setEssai({ pub, seed: seed() }); stats('partie', { mode: 'monuments', niveau: pub }); }}
          passeport={{ n: game.tampons, total: countries.length || 197 }} defi={{ mode: defiMode, fait: defiFait }}
          onDefi={() => { game.dispatch({ type: 'CHOOSE_DEFI', jour, mode: defiMode, seed: graineDu(jour) }); stats('partie', { mode: defiMode, niveau: 'defi' }); }}
          onPartagerDefi={() => (defiFait ? partagerDefi(defiFait) : Promise.resolve('link' as const))} />
      )}
      {essai && globe.current && (
        <ModeMonument m={m} lang={lang} pub={essai.pub} seed={essai.seed} globe={globe.current} records={game.records} haptics={haptics}
          onQuit={quitterEssai} newSeed={seed} name={shownName} />
      )}
      {s.screen === 'home' && overlay === 'about' && (
        <AboutScreen m={m} haptics={haptics} onBack={() => setOverlay(null)} onLegal={() => setOverlay('legal')}
          onVibrations={(on) => writePref(storage, PREF_KEYS.vibrations, on ? '1' : '0')}
          onSounds={(on) => writePref(storage, PREF_KEYS.sounds, on ? '1' : '0')} />
      )}
      {s.screen === 'home' && overlay === 'legal' && <LegalScreen m={m} onBack={() => setOverlay('about')} />}
      {inGame && (
        <GameScreen m={m} lang={lang} state={s} records={game.records} globe={globe.current} haptics={haptics}
          onAnswer={game.answer} onQuit={() => game.dispatch({ type: 'QUIT' })} />
      )}
      {s.screen === 'end' && game.result && (
        <EndScreen m={m} lang={lang} name={shownName} result={game.result} rounds={s.tally.rounds} records={game.records}
          onReplay={() => { game.dispatch({ type: 'REPLAY', seed: seed(), memoire: s.mode ? memoires.lire(s.mode) : undefined }); if (s.mode) stats('partie', { mode: s.mode, niveau: s.niveau ?? 'difficile', rejouer: 1 }); }} onChangeMode={() => game.dispatch({ type: 'CHANGE_MODE' })}
          onScores={() => game.dispatch({ type: 'SHOW_SCORES' })} nouveaux={game.nouveaux}
          onShareDefi={s.defi ? () => { const r = defis.lire(s.defi!); return r ? partagerDefi(r) : Promise.resolve('link' as const); } : undefined} />
      )}
      {s.screen === 'scores' && (
        <ScoresScreen m={m} initialMode={s.mode ?? 'flag'} initialNiveau={s.niveau ?? niveau} book={book} me={game.result} onBack={() => game.dispatch({ type: 'BACK' })}
          onReplay={(mode, n) => { game.dispatch({ type: 'REPLAY', seed: seed(), mode, niveau: n, memoire: memoires.lire(mode) }); stats('partie', { mode, niveau: n, rejouer: 1 }); }} />
      )}
      </>)}
      {errorShown && (
        <GlobeErrorScreen m={m} kind={globeError!} onRetry={() => { setGlobeError(null); if (!countries.length) loadAll(); globe.current?.retry(); }} />
      )}
      {rotated && <RotateScreen m={m} inGame={inGame} />}
    </>
  );
}
