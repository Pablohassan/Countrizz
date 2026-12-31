import type { Mode, Niveau } from '../game/types';

/** Formes du pluriel, choisies par `plural` (Intl.PluralRules : en français, 0 et 1 au singulier). */
export interface Plural { one: string; other: string }

/** Tous les textes de l'interface ; `{nom}` = emplacement rempli par `fill`. Même type pour chaque langue (spec 2A §1). */
export interface Messages {
  modes: Record<Mode, string>;
  prompts: Record<Mode, string>;
  home: { yourName: string; defaultName: string; namePrompt: string; nameRequired: string; play: string; scores: string; about: string; language: string; soon: string; later: string; passport: string };
  /** `videoLabel` : la vidéo pour les lecteurs d'écran (les questions, décoratives, prennent `modes.*` : intro/questions.ts). */
  intro: { skip: string; videoLabel: string };
  /** Niveaux d'un mode classique (spec 2026-12-09) : leur nom, et ce qui les distingue sur leur bouton. */
  /** Ce qui distingue chaque niveau, sous son nom : le Facile de Drapeau et Capitale (pays nommé), celui du mode Pays (réponses lointaines), le Normal, le Difficile. */
  level: Record<Niveau, string> & { easySubNamed: string; easySubFar: string; normalSub: string; hardSub: string };
  mode: { back: string; player: string; choose: string; record: string; new: string; daily: string; dailySub: string; dailyDone: string; dailyShare: string };
  hud: { quit: string; score: string; secondsLeft: Plural; paused: string; bonus: string };
  reveal: { label: string; correct: string; wrong: string };
  /** Le passeport (spec 2026-11-29) : icône du HUD, série de bonnes réponses, passeport de fin. */
  passport: { label: string; streak: string; name: string; mode: string; date: string; number: string; newRecord: string; skip: string };
  end: { timeUp: string; modeLine: string; newRecord: string; points: Plural; correctOf: Plural; previousRecord: string; replay: string; changeMode: string; scores: string; notSaved: string; daily: string; share: string; copied: string; newStamps: Plural };
  scores: { title: string; you: string; replay: string; back: string; empty: string };
  about: { title: string; back: string; install: string; installText: string; iosTip: string; share: string; shareText: string; linkCopied: string; legal: string; vibrations: string; sounds: string };
  loading: { text: string };
  errors: { oops: string; loadTitle: string; loadText: string; retry: string; loadHint: string; ohNo: string; unsupportedTitle: string; unsupportedText: string; unsupportedHint: string };
  rotate: { title: string; text: string; paused: string };
}
