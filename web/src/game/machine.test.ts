import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CountryRecord } from '../data/types';
import { remainingMs } from './clock';
import { DEFI_MANCHES, createGame, drawNext, initialState, type GameEvent, type GameState } from './machine';
import { memoireVide, noter, type Memoire } from './memoire';

const countries = JSON.parse(readFileSync('public/data/countries.json', 'utf8')) as CountryRecord[];
const reduce = createGame(countries);
const run = (events: GameEvent[], from: GameState = initialState('fr')) => events.reduce(reduce, from);

/** Jusqu'à la première question : le premier vol part au choix du mode et arrive à 4 s (plus de 3-2-1, 24/10). */
const toQuestion: GameEvent[] = [
  { type: 'PLAY' }, { type: 'CHOOSE_MODE', mode: 'country', seed: 42 }, { type: 'ARRIVED', flight: 1, now: 4_000 },
];

describe('machine d\'états du jeu', () => {
  it('accueil → mode → vol : la première manche est tirée et son vol part tout de suite (le vol tient lieu de 3-2-1)', () => {
    const s = run([{ type: 'PLAY' }, { type: 'CHOOSE_MODE', mode: 'flag', seed: 7 }]);
    expect(s.screen).toBe('flight');
    expect(s.flight).toBe(1);
    expect(s.question?.options).toHaveLength(4);
    expect(s.asked).toEqual([s.question!.cca3]);
  });

  it('premier vol arrivé : la question, chrono lancé à l’arrivée', () => {
    const s = run(toQuestion);
    expect(s.screen).toBe('question');
    expect(remainingMs(s.clock, 14_000)).toBe(50_000);
  });

  it('premier vol : chrono arrêté jusqu\'à l\'arrivée, quelle que soit sa durée', () => {
    const s = run([{ type: 'PLAY' }, { type: 'CHOOSE_MODE', mode: 'country', seed: 42 }]);
    expect(s.screen).toBe('flight');
    expect(remainingMs(s.clock, 9_000)).toBe(60_000);
    const q = reduce(s, { type: 'ARRIVED', flight: 1, now: 9_000 });
    expect(q.screen).toBe('question');
    expect(remainingMs(q.clock, 19_000)).toBe(50_000);
  });

  it('bonne réponse : révélation, +10, série +1, +2 s au chrono, chrono en pause ; puis manche suivante en vol', () => {
    const q = run(toQuestion);
    const r = reduce(q, { type: 'ANSWER', index: q.question!.answer, now: 10_000 });
    expect(r.screen).toBe('reveal');
    expect([r.tally.score, r.tally.correct, r.streak, r.picked]).toEqual([10, 1, 1, q.question!.answer]);
    expect(remainingMs(r.clock, 11_500)).toBe(56_000);
    const f = reduce(r, { type: 'REVEAL_DONE', now: 11_500 });
    expect(f.screen).toBe('flight');
    expect(f.asked).toHaveLength(2);
    expect(f.question!.cca3).not.toBe(q.question!.cca3);
    expect(remainingMs(f.clock, 14_000)).toBe(56_000);
  });

  it('série récompensée : la 5e bonne réponse d’affilée vaut 20 points', () => {
    const q = run(toQuestion);
    const r = reduce({ ...q, streak: 4 }, { type: 'ANSWER', index: q.question!.answer, now: 10_000 });
    expect([r.streak, r.tally.score]).toEqual([5, 20]);
  });

  it('mauvaise réponse : 0 point, série remise à zéro, pas de temps en plus', () => {
    const q = run(toQuestion);
    const wrong = (q.question!.answer + 1) % 4;
    const r = reduce({ ...q, streak: 5 }, { type: 'ANSWER', index: wrong, now: 10_000 });
    expect([r.tally.score, r.tally.correct, r.tally.rounds.length, r.streak]).toEqual([0, 0, 1, 0]);
    expect(remainingMs(r.clock, 10_000)).toBe(54_000);
  });

  it('temps écoulé pendant une question : fin, la question en cours n\'est pas comptée', () => {
    const q = run(toQuestion);
    expect(reduce(q, { type: 'TICK', now: 63_999 }).screen).toBe('question');
    const end = reduce(q, { type: 'TICK', now: 64_000 });
    expect(end.screen).toBe('end');
    expect(end.tally.rounds).toHaveLength(0);
  });

  it('onglet caché et téléphone tourné : chrono en pause, reprise exacte', () => {
    let s = run(toQuestion);
    s = reduce(s, { type: 'PAUSE', reason: 'hidden', now: 10_000 });
    s = reduce(s, { type: 'PAUSE', reason: 'rotate', now: 11_000 });
    s = reduce(s, { type: 'RESUME', reason: 'hidden', now: 30_000 });
    expect(reduce(s, { type: 'TICK', now: 70_000 }).screen).toBe('question');
    s = reduce(s, { type: 'RESUME', reason: 'rotate', now: 40_000 });
    expect(remainingMs(s.clock, 41_000)).toBe(53_000);
  });

  it('événements en double ou à contretemps : ignorés', () => {
    const q = run(toQuestion);
    const r = reduce(q, { type: 'ANSWER', index: q.question!.answer, now: 10_000 });
    expect(reduce(r, { type: 'ANSWER', index: q.question!.answer, now: 10_050 })).toBe(r);   // double appui
    const f = reduce(r, { type: 'REVEAL_DONE', now: 11_500 });
    expect(reduce(f, { type: 'REVEAL_DONE', now: 11_600 })).toBe(f);                         // fin de révélation en double
    expect(reduce(f, { type: 'ANSWER', index: 0, now: 11_700 })).toBe(f);                     // réponse pendant un vol
    const a = reduce(f, { type: 'ARRIVED', flight: 2, now: 13_000 });
    expect(reduce(a, { type: 'ARRIVED', flight: 2, now: 13_100 })).toBe(a);                              // arrivée en double
    expect(reduce(q, { type: 'ANSWER', index: 7, now: 10_000 })).toBe(q);                     // index hors grille
  });

  it('réponse reçue après zéro, sans TICK entre-temps : fin, la question n\'est pas comptée', () => {
    const q = run(toQuestion);
    const s = reduce(q, { type: 'ANSWER', index: q.question!.answer, now: 70_000 });
    expect(s.screen).toBe('end');
    expect(s.tally.rounds).toHaveLength(0);
  });

  it('arrivée d\'un ancien vol (partie quittée puis relancée pendant le vol) : ignorée', () => {
    let s = run([{ type: 'PLAY' }, { type: 'CHOOSE_MODE', mode: 'country', seed: 1 }]);
    expect([s.screen, s.flight]).toEqual(['flight', 1]);
    s = run([{ type: 'QUIT' }, { type: 'PLAY' }, { type: 'CHOOSE_MODE', mode: 'country', seed: 2 }], s);
    expect(s.flight).toBe(2);
    const stale = reduce(s, { type: 'ARRIVED', flight: 1, now: 5_000 });
    expect(stale).toBe(s);
    expect(reduce(s, { type: 'ARRIVED', flight: 2, now: 5_000 }).arrived).toBe(true);
  });

  it('Rejouer depuis l\'écran des scores, dans le mode de l\'onglet ; sans mode connu : rien', () => {
    const sc = run([{ type: 'SHOW_SCORES' }]);
    const g = reduce(sc, { type: 'REPLAY', seed: 5, mode: 'capital' });
    expect([g.screen, g.mode, g.seed]).toEqual(['flight', 'capital', 5]);
    expect(reduce(sc, { type: 'REPLAY', seed: 5 })).toBe(sc);
  });

  it('Quitter sans confirmation : retour à l\'accueil, langue gardée', () => {
    const s = run([...toQuestion, { type: 'QUIT' }], initialState('en'));
    expect(s.screen).toBe('home');
    expect(s.lang).toBe('en');
  });

  it('fin : Rejouer (nouvelle graine, même mode), Changer de mode, Scores puis Retour à l\'accueil (la fin ne se rejoue pas)', () => {
    const end = reduce(run(toQuestion), { type: 'TICK', now: 64_000 });
    const again = reduce(end, { type: 'REPLAY', seed: 99 });
    expect([again.screen, again.mode, again.seed, again.tally.rounds.length, again.asked.length]).toEqual(['flight', 'country', 99, 0, 1]);
    expect(reduce(end, { type: 'CHANGE_MODE' }).screen).toBe('mode');
    const scores = reduce(end, { type: 'SHOW_SCORES' });
    expect(scores.screen).toBe('scores');
    expect(reduce(scores, { type: 'BACK' }).screen).toBe('home');
  });

  it('accueil : langue changeable, Scores puis Retour à l\'accueil ; Retour depuis le choix du mode', () => {
    let s = reduce(initialState('fr'), { type: 'SET_LANG', lang: 'en' });
    expect(s.lang).toBe('en');
    s = reduce(s, { type: 'SHOW_SCORES' });
    expect(reduce(s, { type: 'BACK' }).screen).toBe('home');
    expect(run([{ type: 'PLAY' }, { type: 'BACK' }]).screen).toBe('home');
  });

  it('même graine et mêmes événements : même partie', () => {
    expect(run(toQuestion)).toEqual(run(toQuestion));
  });

  it('durée de partie réglable (crochet des e2e) : la partie dure gameMs nettes', () => {
    const short = createGame(countries, 8_000);
    const s = toQuestion.reduce(short, initialState('fr'));
    expect(s.screen).toBe('question');
    expect(remainingMs(s.clock, 4_000)).toBe(8_000);
    expect(short(s, { type: 'TICK', now: 11_999 }).screen).toBe('question');
    expect(short(s, { type: 'TICK', now: 12_000 }).screen).toBe('end');
  });
});

describe('manche suivante connue dès la révélation (préchargement des photos, 19/10)', () => {
  it('drawNext rend, pendant la révélation, le pays que REVEAL_DONE tirera — bonne ou mauvaise réponse', () => {
    for (const index of [0, 1, 2, 3]) {
      const reveal = run([...toQuestion, { type: 'ANSWER', index, now: 5_000 }]);
      expect(reveal.screen).toBe('reveal');
      const peek = drawNext(countries, reveal);
      const next = reduce(reveal, { type: 'REVEAL_DONE', now: 6_500 });
      expect(peek?.question.cca3, `réponse ${index}`).toBe(next.question!.cca3);
    }
  });
  it('hors de la révélation : rien', () => {
    expect(drawNext(countries, run(toQuestion))).toBeNull();
  });

  it('pays d\'abord (pilote des monuments) : première manche et manche suivante prises dans la liste', () => {
    const first = new Set(['EGY', 'IND']);
    const r = createGame(countries, undefined, first);
    let s = toQuestion.reduce(r, initialState('fr'));
    expect(first.has(s.question!.cca3)).toBe(true);
    s = r(s, { type: 'ANSWER', index: s.question!.answer, now: 5_000 });
    const next = drawNext(countries, s, first)!;
    expect(first.has(next.question.cca3)).toBe(true);
    expect(next.question.cca3).not.toBe(s.question!.cca3);
    expect(r(s, { type: 'REVEAL_DONE', now: 6_500 }).question!.cca3).toBe(next.question.cca3);
  });
});

describe('mémoire d’une partie à l’autre (spec 2026-12-04 §2)', () => {
  it('reçue au lancement, tenue à chaque réponse ; sans mémoire : rien', () => {
    const m = noter(memoireVide(), 'XXX', true);
    let s = run([{ type: 'PLAY' }, { type: 'CHOOSE_MODE', mode: 'country', seed: 42, memoire: m }, { type: 'ARRIVED', flight: 1, now: 4_000 }]);
    expect(s.memoire).toEqual(m);
    const cible = s.question!.cca3;
    s = reduce(s, { type: 'ANSWER', index: (s.question!.answer + 1) % 4, now: 5_000 });
    expect(s.memoire!.n).toBe(2);
    expect(s.memoire!.vus[cible]).toEqual([1, 1]);
    expect(run(toQuestion).memoire).toBeNull();
  });

  it('les pays vus à l’instant reviennent très peu : la première manche tombe presque toujours sur les autres', () => {
    const libres = new Set(countries.slice(0, 10).map((c) => c.cca3));
    // tous les autres vus à la dernière réponse (poids plancher, 0,005)
    const m: Memoire = { n: 1_000, vus: Object.fromEntries(countries.filter((c) => !libres.has(c.cca3)).map((c) => [c.cca3, [999, 0] as const])) };
    let dedans = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const s = run([{ type: 'PLAY' }, { type: 'CHOOSE_MODE', mode: 'flag', seed, memoire: m }]);
      if (libres.has(s.question!.cca3)) dedans++;
    }
    expect(dedans).toBeGreaterThanOrEqual(75);
  });
});

describe('défi du jour (spec 2026-12-04 §5)', () => {
  const defi = (seed: number, bonnes: boolean) => {
    let s = run([{ type: 'PLAY' }, { type: 'CHOOSE_DEFI', jour: '2026-12-04', mode: 'capital', seed }]);
    const pays: string[][] = [];
    let t = 0;
    while (s.screen === 'flight') {
      s = reduce(s, { type: 'ARRIVED', flight: s.flight, now: (t += 1_000) });
      pays.push([...s.question!.options]);
      const i = bonnes ? s.question!.answer : (s.question!.answer + 1) % 4;
      s = reduce(s, { type: 'ANSWER', index: i, now: (t += 500) });
      s = reduce(s, { type: 'REVEAL_DONE', now: (t += 100) });
    }
    return { s, pays };
  };

  it('10 manches, puis la fin ; jour et mode gardés', () => {
    const { s, pays } = defi(7, true);
    expect(DEFI_MANCHES).toBe(10);
    expect(pays).toHaveLength(10);
    expect([s.screen, s.defi, s.mode, s.tally.rounds.length]).toEqual(['end', '2026-12-04', 'capital', 10]);
  });

  it('mêmes questions et mêmes réponses pour tous, quelles que soient les réponses données', () => {
    expect(defi(7, true).pays).toEqual(defi(7, false).pays);
  });

  it('seulement depuis le choix du mode ; Rejouer lance une partie classique', () => {
    expect(reduce(initialState('fr'), { type: 'CHOOSE_DEFI', jour: '2026-12-04', mode: 'flag', seed: 1 }).screen).toBe('home');
    const again = reduce(defi(7, true).s, { type: 'REPLAY', seed: 3 });
    expect([again.screen, again.defi]).toEqual(['flight', null]);
  });
});

describe('niveaux Facile, Normal et Difficile (09/12 ; trois depuis le 31/12)', () => {
  const proches = (s: GameState) => s.question!.options.filter((o) => o !== s.question!.cca3 && byCca3.get(s.question!.cca3)!.near.includes(o)).length;
  const byCca3 = new Map(countries.map((c) => [c.cca3, c]));
  /** Une partie entière de bonnes réponses : le nombre de leurres proches à chaque manche. */
  const partie = (niveau: 'facile' | 'normal' | 'difficile', seed: number, mode: 'flag' | 'country' | 'capital' = 'country') => {
    let s = run([{ type: 'PLAY' }, { type: 'CHOOSE_MODE', mode, niveau, seed }]);
    const vus: number[] = [], qs: NonNullable<GameState['question']>[] = [];
    let t = 0;
    for (let i = 0; i < 8 && s.screen === 'flight'; i++) {
      s = reduce(s, { type: 'ARRIVED', flight: s.flight, now: (t += 1_000) });
      vus.push(proches(s));
      qs.push(s.question!);
      s = reduce(s, { type: 'ANSWER', index: s.question!.answer, now: (t += 500) });
      s = reduce(s, { type: 'REVEAL_DONE', now: (t += 100) });
    }
    return { s, vus, qs };
  };

  it('le niveau choisi voyage avec la partie ; sans niveau : Difficile', () => {
    expect(run([{ type: 'PLAY' }, { type: 'CHOOSE_MODE', mode: 'flag', niveau: 'facile', seed: 1 }]).niveau).toBe('facile');
    expect(run([{ type: 'PLAY' }, { type: 'CHOOSE_MODE', mode: 'flag', niveau: 'normal', seed: 1 }]).niveau).toBe('normal');
    expect(run([{ type: 'PLAY' }, { type: 'CHOOSE_MODE', mode: 'flag', seed: 1 }]).niveau).toBe('difficile');
  });

  it('Facile et Normal : jamais de leurre proche, même sur une longue série', () => {
    for (const niveau of ['facile', 'normal'] as const) for (const mode of ['flag', 'country', 'capital'] as const) {
      for (let seed = 1; seed <= 40; seed++) expect(partie(niveau, seed, mode).vus.every((n) => n === 0), `${niveau} ${mode} ${seed}`).toBe(true);
    }
  });

  it('mode Pays (31/12) : en Facile, les mauvaises réponses viennent d\'autres continents ; en Normal, du continent du pays', () => {
    const memes = (q: NonNullable<GameState['question']>) => q.options.filter((o) => o !== q.cca3 && byCca3.get(o)!.region === byCca3.get(q.cca3)!.region).length;
    for (let seed = 1; seed <= 40; seed++) {
      for (const q of partie('facile', seed).qs) expect(memes(q), `facile ${seed} ${q.cca3}`).toBe(0);
      for (const q of partie('normal', seed).qs) expect(memes(q), `normal ${seed} ${q.cca3}`).toBeGreaterThanOrEqual(1);
    }
  });

  it('Drapeau et Capitale (31/12) : Facile et Normal tirent les mêmes questions (seul le nom du pays, affiché en Facile, les sépare)', () => {
    for (const mode of ['flag', 'capital'] as const) for (let seed = 1; seed <= 20; seed++) {
      expect(partie('facile', seed, mode).qs, `${mode} ${seed}`).toEqual(partie('normal', seed, mode).qs);
    }
  });

  it('Difficile : la difficulté progressive (1, puis 2 à la 3e bonne réponse d’affilée, 3 dès la 4e)', () => {
    let monte = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { vus } = partie('difficile', seed);
      expect(vus[0]).toBeGreaterThanOrEqual(1);
      if ((vus[4] ?? 0) >= 3) monte++;
    }
    expect(monte).toBeGreaterThan(30);
  });

  it('Rejouer garde le niveau ; depuis les scores, celui de l’onglet', () => {
    const end = reduce(partie('facile', 3).s, { type: 'TICK', now: 999_000 });
    expect(reduce(end, { type: 'REPLAY', seed: 9 }).niveau).toBe('facile');
    const sc = run([{ type: 'SHOW_SCORES' }]);
    expect(reduce(sc, { type: 'REPLAY', seed: 5, mode: 'flag', niveau: 'facile' }).niveau).toBe('facile');
  });

  it('défi du jour : hors niveaux', () => {
    expect(run([{ type: 'PLAY' }, { type: 'CHOOSE_DEFI', jour: '2026-12-09', mode: 'flag', seed: 1 }]).niveau).toBeNull();
  });
});
