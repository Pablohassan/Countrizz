import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Lang, Mode, Niveau } from '../game/types';
import { MODES, NIVEAUX } from '../game/types';
import { paysNomme } from '../game/rules';
import { TEMPS, type Public } from './public-monuments';
import { NAME_MAX, normalizeName } from '../game/prefs';
import type { ScoreBook } from '../game/scores';
import type { ResultatDefi } from '../game/defi';
import { fill, type Messages } from '../i18n';
import { InstallOffer } from './InstallOffer';
import type { RondTitre } from '../intro/lecteur';
import { LogoTitle } from './LogoTitle';
import './home.css';
import './screens.css';

/**
 * Apparition de l'accueil (mise en scène du 24/10) : `fondu`, la première, depuis la vidéo (les commandes montent pendant
 * le fondu) ; `pop`, la première, sans vidéo (accueil direct : les lettres du titre surgissent) ; `deja`, tout retour
 * (après une partie, les scores, À propos) : l'accueil est déjà en place, rien ne rejoue.
 */
export type EntreeAccueil = 'fondu' | 'pop' | 'deja';

/** Étoiles de difficulté (D9) : Drapeau 1, Pays 2, Capitale 3. */
const STARS: Record<Mode, number> = { flag: 1, country: 2, capital: 3 };

/** Meilleur score local de chaque mode au niveau donné ; `null` : jamais joué (« Nouveau »). */
export const bestScores = (book: ScoreBook, niveau: Niveau): Record<Mode, number | null> =>
  Object.fromEntries(MODES.map((mode) => [mode, book.read(mode, niveau)[0]?.score ?? null])) as Record<Mode, number | null>;

type Records = Record<Niveau, Record<Mode, number | null>>;

const Record_ = ({ m, best }: { m: Messages; best: number | null }) => (best === null
  ? <span className="record record--nouveau">{m.mode.new}</span>
  : <span className="record"><small>{m.mode.record}</small> {best}</span>);

/** Ce qui distingue un niveau dans ce mode (31/12) : en Facile, le pays nommé (Drapeau, Capitale) ou les réponses lointaines (Pays). */
export const sousNiveau = (m: Messages, mode: Mode, n: Niveau): string =>
  n === 'difficile' ? m.level.hardSub : n === 'normal' ? m.level.normalSub : paysNomme(mode, n) ? m.level.easySubNamed : m.level.easySubFar;

/**
 * Choix du niveau (spec 2026-12-09), à la place des modes après un mode classique, comme Enfant / Adulte pour Monuments :
 * Facile, Normal puis Difficile (trois depuis le 31/12), chacun avec ce qui le distingue et son record ; le dernier niveau
 * choisi est marqué.
 */
export function ChoixNiveau({ m, mode, retenu, best, onChoose }: { m: Messages; mode: Mode; retenu: Niveau; best: Records; onChoose(mode: Mode, niveau: Niveau): void }) {
  return (<>{NIVEAUX.map((n, k) => (
    <button key={n} type="button" className={`mode-bouton mode-bouton--niveau${n === retenu ? ' mode-bouton--retenu' : ''}`} style={{ '--k': k } as CSSProperties} onClick={() => onChoose(mode, n)}>
      <span className="mode-nom">
        <span>{m.level[n]}</span>
        <small className="mode-niveau-sous">{sousNiveau(m, mode, n)}</small>
      </span>
      <Record_ m={m} best={best[n][mode]} />
    </button>
  ))}</>);
}

/**
 * « Jouer » (16/12 : plus de nom par défaut, on écrit son nom avant de jouer) : sans nom, la partie ne part pas et le champ
 * est désigné (`manque`) ; avec un nom, il est gardé (recoupé) puis la partie part. Vrai : la partie part.
 */
export function jouer(draft: string, h: { onName(name: string): void; onPlay(): void; manque(): void }): boolean {
  const n = normalizeName(draft, '');
  if (!n) { h.manque(); return false; }
  h.onName(n);
  h.onPlay();
  return true;
}

interface Props {
  lang: Lang;
  m: Messages;
  name: string;
  onLang(lang: Lang): void;
  onName(name: string): void;
  /**
   * Le titre : `visible` quand le fondu commence (ou à l'accueil direct) ; la petite Terre part alors de `angle`, celui de
   * la Terre de la vidéo ; `sur` : le « o » du titre de la vidéo à cet écran (posé dessus pendant le `fondu`, et gardé
   * ensuite sur un téléphone, LogoTitle).
   */
  logo: { angle: number | null; visible: boolean; sur: RondTitre | null; fondu: boolean };
  /** Lue au montage seulement : un accueil monté ne change pas d'entrée en cours de route. */
  entree: EntreeAccueil;
  /** « Jouer » actif : globe prêt, pays chargés (dès le fondu : il n'a lieu que le globe prêt). */
  canPlay: boolean;
  onPlay(): void;
  onScores(): void;
  onAbout(): void;
  /** Choix du mode (écran `mode` de la machine) : sur place, les commandes laissent la place aux trois modes (D9). */
  choix: boolean;
  /** Records par niveau et par mode ; `niveau` : le dernier niveau choisi (son record est affiché sur chaque mode). */
  best: Records;
  niveau: Niveau;
  onChoose(mode: Mode, niveau: Niveau): void;
  onBack(): void;
  /** Le mode choisi, l'accueil sort (0,3 s) pendant que le vol part. */
  sortie: boolean;
  /** BÊTA (28/11) : le mode Monuments, quatrième bouton marqué « bêta » ; il ouvre le choix Enfant ou Adulte. */
  onMonuments?(p: Public): void;
  /** La collection de tampons (spec 2026-12-04 §4) : pays réussis au moins une fois, sur le total. */
  passeport: { n: number; total: number };
  /** Le défi du jour (spec 2026-12-04 §5) : son mode, et son résultat s'il est déjà joué (le toucher le partage). */
  defi: { mode: Mode; fait: ResultatDefi | null };
  onDefi(): void;
  onPartagerDefi(): Promise<unknown> | void;
}

/**
 * Accueil (maquette H3 « lever de Terre ») et choix du mode, sur le même décor : le globe se lève en bas ; titre, FR/EN, nom,
 * « Jouer », Scores, À propos au-dessus. « Jouer » ne change pas d'écran (mise en scène du 24/10 : un écran entier pour un
 * seul choix retirait l'avion et les repères d'un coup) : les commandes glissent, les trois modes arrivent à leur place,
 * « ‹ Retour » les referme. Commandes en relief de pâte, comme le titre (retouche du 20/10).
 */
export function Home({ lang, m, name, onLang, onName, logo, entree, canPlay, onPlay, onScores, onAbout, choix, best, niveau, onChoose, onBack, sortie, onMonuments, passeport, defi, onDefi, onPartagerDefi }: Props) {
  const [draft, setDraft] = useState(name);
  // le choix Enfant / Adulte du mode Monuments, à la place des modes ; « ‹ Retour » y revient aux modes
  const [publics, setPublics] = useState(false);
  // le choix du niveau d'un mode classique (spec 2026-12-09), à la place des modes ; « ‹ Retour » y revient aux modes
  const [pourMode, setPourMode] = useState<Mode | null>(null);
  useEffect(() => { if (!choix) { setPublics(false); setPourMode(null); } }, [choix]);
  const [apparition] = useState(entree);
  // « Jouer » touché sans nom : l'étiquette le demande et le champ secoue, jusqu'à ce qu'un nom soit écrit
  const [manque, setManque] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  const commit = () => { const n = normalizeName(draft, ''); setDraft(n); onName(n); };
  const garder = (n: string) => { setDraft(n); if (n !== name) onName(n); };
  const signaler = () => { setManque(false); requestAnimationFrame(() => setManque(true)); champ.current?.focus(); };
  const sansNom = manque && !normalizeName(draft, '');
  const cls = `accueil accueil--${apparition}${logo.visible ? ' accueil--visible' : ''}${choix ? ' accueil--choix' : ''}${sortie ? ' accueil--sortie' : ''}`;
  return (
    <div className={cls}>
      <div className="accueil-lang" role="group" aria-label={m.home.language} inert={choix || sortie}>
        {(['fr', 'en'] as const).map((l) => (
          <button key={l} type="button" aria-pressed={lang === l} onClick={() => onLang(l)}>{l.toUpperCase()}</button>
        ))}
      </div>
      <p className="accueil-passeport" inert={choix || sortie}>{fill(m.home.passport, { n: passeport.n, total: passeport.total })}</p>
      <button type="button" className="ecran-retour accueil-retour" inert={!choix || sortie} onClick={() => (publics ? setPublics(false) : pourMode ? setPourMode(null) : onBack())}><span>{m.mode.back}</span></button>
      <LogoTitle angle={logo.angle} visible={logo.visible} entree={apparition === 'fondu' ? 'fondu' : apparition === 'pop' ? 'pop' : 'deja'} sur={logo.sur} fondu={logo.fondu} />
      <div className="accueil-commandes" inert={choix || sortie}>
        <label className={`accueil-nom${sansNom ? ' accueil-nom--manque' : ''}`}>
          <span className="accueil-nom-etiquette" aria-live="polite">{sansNom ? m.home.nameRequired : m.home.yourName}</span>
          <span className="accueil-nom-puits">
            <input ref={champ} value={draft} placeholder={m.home.namePrompt} maxLength={NAME_MAX * 4} autoComplete="nickname" spellCheck={false}
              onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
            <svg className="accueil-nom-crayon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25z" fill="currentColor" /><path d="M20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" fill="currentColor" opacity=".7" /></svg>
          </span>
        </label>
        <button type="button" className="accueil-jouer" disabled={!canPlay} onClick={() => jouer(draft, { onName: garder, onPlay, manque: signaler })}>
          <span className="accueil-jouer-3d"><span className="accueil-jouer-face">
            <span className="accueil-jouer-texte">{m.home.play}</span>
            <svg viewBox="0 0 66 43" aria-hidden="true"><path className="chevron chevron-3" fill="#fff" d="M40 0l26 21.5L40 43H30l26-21.5L30 0z" /><path className="chevron chevron-2" fill="#fff" opacity=".8" d="M20 0l26 21.5L20 43H10l26-21.5L10 0z" /><path className="chevron chevron-1" fill="#f7dc6f" d="M0 0l26 21.5L0 43h0l16-21.5L0 0z" /></svg>
          </span></span>
        </button>
        <div className="accueil-rang2">
          <button type="button" className="accueil-sec" onClick={onScores}><span>{m.home.scores}</span></button>
          <button type="button" className="accueil-sec" onClick={onAbout}><span>{m.home.about}</span></button>
        </div>
      </div>
      <div className="accueil-modes" inert={!choix || sortie}>
        {pourMode ? <ChoixNiveau m={m} mode={pourMode} retenu={niveau} best={best} onChoose={onChoose} /> : publics && onMonuments ? (['enfant', 'adulte'] as const).map((p, k) => (
          <button key={p} type="button" className="mode-bouton mode-bouton--public" style={{ '--k': k } as CSSProperties} onClick={() => onMonuments(p)}>
            <span className="mode-nom"><span>{p === 'enfant' ? (lang === 'fr' ? 'Enfant' : 'Kids') : (lang === 'fr' ? 'Adulte' : 'Adults')}</span></span>
            <span className="record"><small>{TEMPS[p] / 1000} s {lang === 'fr' ? 'par monument' : 'per landmark'}</small></span>
          </button>
        )) : [
          <button key="defi" type="button" className="mode-bouton mode-bouton--defi" style={{ '--k': 0 } as CSSProperties} onClick={defi.fait ? onPartagerDefi : onDefi}>
            <span className="mode-nom">
              <span>{m.mode.daily}</span>
              <small className="mode-defi-sous">{defi.fait ? m.mode.dailyShare : fill(m.mode.dailySub, { mode: m.modes[defi.mode] })}</small>
            </span>
            {defi.fait && <span className="record">{fill(m.mode.dailyDone, { score: defi.fait.score })}</span>}
          </button>,
          ...MODES.map((mode, k) => (
          <button key={mode} type="button" className="mode-bouton" style={{ '--k': k + 1 } as CSSProperties} onClick={() => setPourMode(mode)}>
            <span className="mode-nom">
              <span>{m.modes[mode]}</span>
              <span className="etoiles" aria-hidden="true">{'★'.repeat(STARS[mode])}<span className="etoiles-off">{'★'.repeat(3 - STARS[mode])}</span></span>
            </span>
            <Record_ m={m} best={best[niveau][mode]} />
          </button>
        ))]}
        {!publics && !pourMode && onMonuments && (
          <button type="button" className="mode-bouton mode-bouton--beta" style={{ '--k': MODES.length + 1 } as CSSProperties} onClick={() => setPublics(true)}>
            <span className="mode-nom"><span>{lang === 'fr' ? 'Monuments' : 'Landmarks'}</span></span>
            <span className="mode-beta">{lang === 'fr' ? 'bêta' : 'beta'}</span>
          </button>
        )}
      </div>
      <InstallOffer m={m} />
    </div>
  );
}
