import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CountryRecord } from '../data/types';
import { distanceKm, drawQuestion, FLAG_LOOKALIKES, labelOf, prochesPour, TROP_PRES_KM, tropPres } from './draw';
import { createRng } from './rng';
import { MODES, type Lang, type Mode, type Question } from './types';

const all = JSON.parse(readFileSync('public/data/countries.json', 'utf8')) as CountryRecord[];
const by = new Map(all.map((c) => [c.cca3, c]));
const codes = all.map((c) => c.cca3);

/** Une partie simulée : bonnes et mauvaises réponses tirées par une graine à part. */
function play(seed: number, rounds: number): { mode: Mode; lang: Lang; qs: { q: Question; streak: number }[] } {
  const meta = createRng(seed ^ 0x9e3779b9);
  const mode = MODES[Math.floor(meta.next() * 3)]!;
  const lang: Lang = meta.next() < 0.5 ? 'fr' : 'en';
  const rng = createRng(seed);
  const asked: string[] = [];
  const qs: { q: Question; streak: number }[] = [];
  let streak = 0;
  for (let i = 0; i < rounds; i++) {
    const q = drawQuestion(all, asked, prochesPour(streak), mode, lang, rng)!;
    qs.push({ q, streak });
    asked.push(q.cca3);
    streak = meta.next() < 0.75 ? streak + 1 : 0;
  }
  return { mode, lang, qs };
}

describe('difficulté : leurres proches selon la série (décision du 04/12)', () => {
  it('1 proche de 0 à 2 bonnes réponses d’affilée, 2 à la 3e, 3 dès la 4e', () => {
    expect([0, 1, 2, 3, 4, 5, 20].map(prochesPour)).toEqual([1, 1, 1, 2, 3, 3, 3]);
  });
});

describe('frontaliers d’abord (retour de l’utilisateur, 04/12 : « je ne vois pas forcément des pays frontaliers »)', () => {
  it('5 000 graines : autant de frontaliers terrestres que de proches voulus, tant que le pays en a (libellés distincts)', () => {
    let vus = 0;
    for (let seed = 1; seed <= 5000; seed++) {
      const { mode, lang, qs } = play(seed, 12);
      for (const { q, streak } of qs) {
        const t = by.get(q.cca3)!;
        const voisins = new Set(t.neighbors.filter((n) => by.has(n) && labelOf(by.get(n)!, mode, lang) !== labelOf(t, mode, lang)).map((n) => labelOf(by.get(n)!, mode, lang)));
        const attendus = Math.min(prochesPour(streak), voisins.size);
        const frontaliers = q.options.filter((o) => o !== q.cca3 && t.neighbors.includes(o)).length;
        expect(frontaliers, `${t.cca3}, série ${streak}`).toBeGreaterThanOrEqual(attendus);
        vus++;
      }
    }
    expect(vus).toBe(60000);
  }, 60_000);

  it('le Canada a toujours les États-Unis parmi ses réponses', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const q = drawQuestion(all, [], 1, 'country', 'fr', createRng(seed), { first: new Set(['CAN']) })!;
      expect(q.cca3).toBe('CAN');
      expect(q.options).toContain('USA');
    }
  });
});

describe('trop près du précédent', () => {
  it('voisin, même sous-région ou moins de 2 500 km entre les bords (09/12 : 2 000 avant)', () => {
    expect(TROP_PRES_KM).toBe(2500);
    // entre 2 000 et 2 500 km des bords : se suivaient jusqu'à la 1.33
    for (const [a, b] of [['DEU', 'EGY'], ['FRA', 'EGY'], ['BRA', 'CUB'], ['AUS', 'MYS'], ['ESP', 'FIN']]) expect(tropPres(by.get(a!)!, by.get(b!)!), `${a} – ${b}`).toBe(true);
    expect(tropPres(by.get('FRA')!, by.get('ESP')!)).toBe(true); // voisin
    expect(tropPres(by.get('FRA')!, by.get('NLD')!)).toBe(true); // Europe de l'Ouest
    expect(tropPres(by.get('MLT')!, by.get('TUN')!)).toBe(true); // 1 000 km environ
    expect(tropPres(by.get('FRA')!, by.get('JPN')!)).toBe(false);
    // 04/12 : la distance se mesure entre les bords (`close`), pas entre les centres
    for (const [a, b] of [['KAZ', 'MNG'], ['JPN', 'RUS'], ['CUB', 'USA'], ['DZA', 'ITA']]) {
      expect(tropPres(by.get(a!)!, by.get(b!)!), `${a} – ${b}`).toBe(true);
      expect(tropPres(by.get(b!)!, by.get(a!)!), `${b} – ${a}`).toBe(true);
    }
    expect(distanceKm(by.get('FRA')!, by.get('JPN')!)).toBeGreaterThan(9000);
  });
});

describe('drawQuestion', () => {
  it('libellé : drapeau, nom ou capitale dans la langue jouée', () => {
    expect(labelOf(by.get('FRA')!, 'flag', 'fr')).toBe('flags/fra.svg');
    expect(labelOf(by.get('COD')!, 'country', 'fr')).toBe('RD Congo');
    expect(labelOf(by.get('UKR')!, 'capital', 'en')).toBe('Kyiv');
  });

  it('5 000 graines : jamais deux fois, jamais trop près du précédent, quatre réponses distinctes, proches au nombre voulu', () => {
    for (let seed = 1; seed <= 5_000; seed++) {
      const { mode, lang, qs } = play(seed, 25);
      const seen = new Set<string>();
      let prev: string | null = null;
      for (const { q, streak } of qs) {
        expect(seen.has(q.cca3), `graine ${seed} : ${q.cca3} deux fois`).toBe(false);
        seen.add(q.cca3);
        const target = by.get(q.cca3)!;
        if (prev) expect(tropPres(by.get(prev)!, target), `graine ${seed} : ${prev} → ${q.cca3}`).toBe(false);
        prev = q.cca3;
        expect(q.options).toHaveLength(4);
        expect(q.options[q.answer]).toBe(q.cca3);
        const labels = q.options.map((k) => labelOf(by.get(k)!, mode, lang));
        expect(new Set(labels).size, `graine ${seed} : ${labels.join(' | ')}`).toBe(4);
        const others = q.options.filter((k) => k !== q.cca3);
        const proches = others.filter((k) => target.near.includes(k));
        expect(proches.length, `graine ${seed} : ${q.cca3} [${others.join(' ')}] série ${streak}`).toBe(prochesPour(streak));
        for (const k of others.filter((o) => !target.near.includes(o))) expect(by.get(k)!.region, `graine ${seed}`).toBe(target.region);
      }
    }
  }, 60_000);

  it('même graine, même partie', () => {
    expect(play(77, 30)).toEqual(play(77, 30));
  });

  it('mode Drapeau : jamais deux drapeaux jumeaux ensemble', () => {
    for (let seed = 1; seed <= 2_000; seed++) {
      const rng = createRng(seed);
      for (const target of ['IDN', 'MCO', 'ROU', 'TCD']) {
        const asked = codes.filter((k) => k !== target);
        const q = drawQuestion(all, asked, 3, 'flag', 'fr', rng)!;
        for (const [a, b] of FLAG_LOOKALIKES) expect(q.options.includes(a) && q.options.includes(b), `${a}/${b}`).toBe(false);
      }
    }
  });

  it('plus aucun pays à demander : null', () => {
    expect(drawQuestion(all, codes, 1, 'country', 'fr', createRng(1))).toBeNull();
  });

  it('ne restent que des pays trop près du précédent : on en prend un quand même', () => {
    const asked = [...codes.filter((k) => k !== 'FRA' && k !== 'BEL' && k !== 'DEU'), 'DEU'];
    const q = drawQuestion(all, asked, 1, 'country', 'fr', createRng(2))!;
    expect(['FRA', 'BEL']).toContain(q.cca3);
  });

  it('pays isolé : on élargit au lieu d’échouer', () => {
    const asked = codes.filter((k) => k !== 'AUS');
    const q = drawQuestion(all, asked, 3, 'country', 'fr', createRng(5))!;
    expect(q.cca3).toBe('AUS');
    expect(new Set(q.options).size).toBe(4);
  });

  it('poids : un pays de poids nul ne sort pas tant qu’un autre pèse', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const q = drawQuestion(all, [], 1, 'country', 'fr', createRng(seed), { poids: (k) => (k === 'PER' || k === 'KEN' ? 1 : 0) })!;
      expect(['PER', 'KEN']).toContain(q.cca3);
    }
  });

  it('poids : la fréquence suit le poids (×10 → environ ×10)', () => {
    const lourds = new Set(codes.slice(0, 20));
    let n = 0;
    for (let seed = 1; seed <= 4_000; seed++) {
      const q = drawQuestion(all, [], 1, 'country', 'fr', createRng(seed), { poids: (k) => (lourds.has(k) ? 10 : 1) })!;
      if (lourds.has(q.cca3)) n++;
    }
    // attendu : 200 / (200 + 177) ≈ 53 %
    expect(n / 4_000).toBeGreaterThan(0.48);
    expect(n / 4_000).toBeLessThan(0.58);
  });

  it('poids tous nuls : tirage uniforme plutôt que rien', () => {
    expect(drawQuestion(all, [], 1, 'country', 'fr', createRng(9), { poids: () => 0 })).not.toBeNull();
  });

  it('pays d’abord : la cible vient de la liste tant qu’il en reste, puis du monde', () => {
    const first = new Set(['FRA', 'JPN', 'BRA']);
    const rng = createRng(3), asked: string[] = [], cibles: string[] = [];
    for (let i = 0; i < 6; i++) {
      const q = drawQuestion(all, asked, 1, 'country', 'fr', rng, { first })!;
      cibles.push(q.cca3);
      asked.push(q.cca3);
    }
    expect(new Set(cibles.slice(0, 3))).toEqual(first);
    for (const c of cibles.slice(3)) expect(first.has(c)).toBe(false);
  });
});

describe('niveaux Facile et Normal : aucun voisin imposé (09/12)', () => {
  it('Facile en mode Pays (31/12) : avec `ailleurs`, les trois mauvaises réponses sont d\'un autre continent ; le pays demandé ne change pas', () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const lang: Lang = seed % 2 ? 'fr' : 'en';
      const q = drawQuestion(all, [], 0, 'country', lang, createRng(seed), { ailleurs: true })!;
      const t = by.get(q.cca3)!;
      for (const o of q.options) if (o !== q.cca3) expect(by.get(o)!.region, `graine ${seed} : ${q.cca3} / ${o}`).not.toBe(t.region);
      // un voisin d'en face (l'Espagne pour le Maroc) est d'un autre continent, mais reste un piège : jamais non plus
      expect(q.options.filter((o) => o !== q.cca3 && (t.near.includes(o) || t.neighbors.includes(o))), `graine ${seed} : ${q.cca3}`).toEqual([]);
      expect(new Set(q.options.map((o) => labelOf(by.get(o)!, 'country', lang))).size).toBe(4);
      expect(q.options[q.answer]).toBe(q.cca3);
      expect(drawQuestion(all, [], 0, 'country', lang, createRng(seed))!.cca3).toBe(q.cca3);
    }
  });

  it('5 000 graines à 0 proche : aucun leurre parmi les pays proches, quatre réponses distinctes, jamais de drapeaux jumeaux', () => {
    for (let seed = 1; seed <= 5000; seed++) {
      const meta = createRng(seed ^ 0x51ed);
      const mode = MODES[Math.floor(meta.next() * 3)]!;
      const lang: Lang = meta.next() < 0.5 ? 'fr' : 'en';
      const q = drawQuestion(all, [], 0, mode, lang, createRng(seed))!;
      const t = by.get(q.cca3)!;
      const leurres = q.options.filter((o) => o !== q.cca3);
      // un pays au continent trop petit peut puiser plus loin, jamais dans ses proches tant qu'il reste mieux
      expect(leurres.filter((o) => t.near.includes(o)), `graine ${seed} : ${q.cca3} [${leurres.join(' ')}]`).toEqual([]);
      expect(new Set(q.options.map((o) => labelOf(by.get(o)!, mode, lang))).size).toBe(4);
      if (mode === 'flag') for (const [a, b] of FLAG_LOOKALIKES) expect(q.options.includes(a) && q.options.includes(b)).toBe(false);
    }
  });
});
