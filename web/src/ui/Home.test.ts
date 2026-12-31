import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '../game/prefs';
import { openScoreBook } from '../game/scores';
import { fr } from '../i18n/fr';
import { bestScores, ChoixNiveau, Home, jouer, type EntreeAccueil } from './Home';

const memory = (): KeyValueStorage => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } }; };
const noop = () => {};
const book = openScoreBook(memory());
book.write('flag', [{ name: 'Lina', score: 18, at: 1 }]);
book.write('capital', [{ name: 'Lina', score: 0, at: 2 }]);
book.write('flag', [{ name: 'Zoé', score: 7, at: 3 }], 'facile');
const home = (p: { choix?: boolean; entree?: EntreeAccueil; visible?: boolean; sortie?: boolean; fait?: boolean } = {}) => renderToStaticMarkup(createElement(Home, {
  lang: 'fr', m: fr, name: 'Globetrotteur', onLang: noop, onName: noop, canPlay: true, onPlay: noop, onScores: noop, onAbout: noop,
  logo: { angle: null, visible: p.visible ?? true, sur: null, fondu: false }, entree: p.entree ?? 'fondu', choix: p.choix ?? false, sortie: p.sortie ?? false,
  best: { facile: bestScores(book, 'facile'), normal: bestScores(book, 'normal'), difficile: bestScores(book, 'difficile') }, niveau: 'difficile', onChoose: noop, onBack: noop,
  passeport: { n: 63, total: 197 }, onDefi: noop, onPartagerDefi: noop,
  defi: { mode: 'capital', fait: p.fait ? { jour: '2026-12-04', mode: 'capital', score: 80, bonnes: 8, cases: '' } : null },
}));
const panneau = (html: string, cls: string) => new RegExp(`<div class="${cls}"( inert="")?`).exec(html)?.[1] === undefined ? 'actif' : 'inerte';

describe('accueil : le choix du mode sur place (mise en scène du 24/10)', () => {
  it('« Jouer » : les commandes laissent la place aux trois modes, dans l’accueil (titre, décor gardés) ; l’inactif est inerte', () => {
    const a = home();
    expect([panneau(a, 'accueil-commandes'), panneau(a, 'accueil-modes')]).toEqual(['actif', 'inerte']);
    const c = home({ choix: true });
    expect([panneau(c, 'accueil-commandes'), panneau(c, 'accueil-modes')]).toEqual(['inerte', 'actif']);
    expect(c).toContain('accueil--choix');
    expect(c).toContain('aria-label="Countrizz"');   // le titre reste
    expect(c).toMatch(/<button type="button" class="ecran-retour accueil-retour"[^>]*><span>‹ Retour<\/span><\/button>/);
  });

  it('les modes : trois boutons, étoiles 1 à 3, record en pastille, « Nouveau » si jamais joué', () => {
    expect(bestScores(book, 'difficile')).toEqual({ flag: 18, country: null, capital: 0 });
    expect(bestScores(book, 'facile')).toEqual({ flag: 7, country: null, capital: null });
    const c = home({ choix: true });
    expect(c.match(/class="mode-bouton"/g)).toHaveLength(3);
    expect(c).toContain('<small>Record</small> 18');
    expect(c).toContain('record record--nouveau');
    expect(c).toContain('★<span class="etoiles-off">★★</span>');
  });

  it('entrées : une seule fois (fondu depuis la vidéo, ou accueil direct), aucune ensuite ; sortie vers la partie', () => {
    expect(home({ visible: false })).toMatch(/class="accueil accueil--fondu"/);
    expect(home()).toMatch(/class="accueil accueil--fondu accueil--visible"/);
    expect(home({ entree: 'deja' })).toMatch(/class="accueil accueil--deja accueil--visible"/);
    expect(home({ entree: 'deja', sortie: true })).toContain('accueil--sortie');
  });

  it('home.css : les commandes montent toutes du même côté (plus d’entrées par quatre côtés), seulement à la première apparition', () => {
    const css = readFileSync(new URL('./home.css', import.meta.url), 'utf8');
    expect(css).not.toMatch(/accueil-gauche|accueil-entree-droite|accueil-haut/);
    expect(css).toMatch(/\.accueil--visible:not\(\.accueil--deja\) \.accueil-commandes > \* \{ animation: accueil-monte /);
  });

  it('le passeport (collection de tampons) : pastille hors des commandes, inerte au choix du mode', () => {
    expect(home()).toContain('<p class="accueil-passeport">Passeport 63/197</p>');
    expect(home({ choix: true })).toContain('<p class="accueil-passeport" inert="">Passeport 63/197</p>');
  });

  it('le défi du jour, premier des modes : son mode ; fait, son score (le toucher partage)', () => {
    const c = home({ choix: true });
    expect(c).toMatch(/class="mode-bouton mode-bouton--defi"[^>]*><span class="mode-nom"><span>Défi du jour<\/span><small class="mode-defi-sous">Capitale · 10 pays<\/small>/);
    expect(c.indexOf('mode-bouton--defi')).toBeLessThan(c.indexOf('class="mode-bouton"'));
    expect(c).not.toContain('✓');
    const fait = home({ choix: true, fait: true });
    expect(fait).toContain('✓ 80 pts');
    expect(fait).toContain('Fait · toucher pour partager');
  });

  it('niveaux (09/12 ; trois depuis le 31/12) : après un mode classique, Facile, Normal ou Difficile, chacun avec son record ; le dernier choisi marqué', () => {
    const best = { facile: bestScores(book, 'facile'), normal: bestScores(book, 'normal'), difficile: bestScores(book, 'difficile') };
    const choix = renderToStaticMarkup(createElement(ChoixNiveau, { m: fr, mode: 'flag', retenu: 'facile', best, onChoose: noop }));
    expect(choix.match(/class="mode-bouton mode-bouton--niveau/g)).toHaveLength(3);
    expect(choix.indexOf('<span>Facile</span>')).toBeLessThan(choix.indexOf('<span>Normal</span>'));
    expect(choix.indexOf('<span>Normal</span>')).toBeLessThan(choix.indexOf('<span>Difficile</span>'));
    expect(choix).toMatch(/mode-bouton--niveau mode-bouton--retenu"[^>]*><span class="mode-nom"><span>Facile<\/span>/);
    expect(choix.match(/mode-bouton--retenu/g)).toHaveLength(1);
    expect(choix).toContain('<small>Record</small> 7');
    expect(choix).toContain('<small>Record</small> 18');
    // ce qui distingue chaque niveau, mode par mode (31/12) : en Facile, Drapeau et Capitale nomment le pays, le mode Pays
    // propose des réponses d'autres continents ; le Normal est l'ancien Facile
    const sous = (mode: 'flag' | 'country' | 'capital') => renderToStaticMarkup(createElement(ChoixNiveau, { m: fr, mode, retenu: 'normal', best, onChoose: noop }));
    const textes = [fr.level.easySubNamed, fr.level.easySubFar, fr.level.normalSub, fr.level.hardSub];
    expect(new Set(textes).size).toBe(4);
    for (const mode of ['flag', 'capital'] as const) {
      expect(sous(mode), mode).toContain(fr.level.easySubNamed);
      expect(sous(mode), mode).not.toContain(fr.level.easySubFar);
    }
    expect(sous('country')).toContain(fr.level.easySubFar);
    expect(sous('country')).not.toContain(fr.level.easySubNamed);
    for (const mode of ['flag', 'country', 'capital'] as const) {
      expect(sous(mode), mode).toContain(fr.level.normalSub);
      expect(sous(mode), mode).toContain(fr.level.hardSub);
      expect(sous(mode), mode).toMatch(/mode-bouton--niveau mode-bouton--retenu"[^>]*><span class="mode-nom"><span>Normal<\/span>/);
    }
  });
});

describe('accueil : un nom avant de jouer (16/12)', () => {
  it('pas de nom par défaut dans le champ : une invite à l\'écrire', () => {
    const html = home();
    expect(html).toContain('placeholder="Écris ton nom"');
    expect(html).not.toContain('placeholder="Globetrotteur"');
  });

  it('« Jouer » sans nom : la partie ne part pas, le champ du nom est désigné ; avec un nom : il est gardé, la partie part', () => {
    const appels: string[] = [];
    const h = { onName: (n: string) => appels.push(`nom:${n}`), onPlay: () => appels.push('jouer'), manque: () => appels.push('manque') };
    expect(jouer('   ', h)).toBe(false);
    expect(appels).toEqual(['manque']);
    appels.length = 0;
    expect(jouer('  Lina  B ', h)).toBe(true);
    expect(appels).toEqual(['nom:Lina B', 'jouer']);
  });
});
