import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { CountryRecord } from '../src/data/types';
import { FLAG_LOOKALIKES, labelOf, prochesPour, tropPres } from '../src/game/draw';
import type { Mode } from '../src/game/types';
import { gameState, openHome, startGame } from './game-helpers';

/**
 * Règles du jeu et de la caméra, vérifiées manche par manche sur le site (09/12, demande de l'utilisateur : « s'assurer que
 * les règles qu'on a mises en place soient respectées ») : tirage (quatre réponses distinctes, drapeaux jumeaux, pays jamais
 * redemandé), exclusion du pays suivant (ni voisin, ni même sous-région, ni à moins de `TROP_PRES_KM` des bords : `close`),
 * leurres proches selon le niveau, durée du vol selon le niveau, pays à l'écran à l'arrivée, dézoom au pincement.
 */
test.slow(true, 'SwiftShader : vols et globe lents');
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'fr-FR' });

const pays = JSON.parse(readFileSync('public/data/countries.json', 'utf8')) as CountryRecord[];
const par = new Map(pays.map((c) => [c.cca3, c]));
const rec = (k: string) => par.get(k)!;
const MANCHES = 8;

interface Manche { seed: number; streak: number; cca3: string; options: string[]; answer: number; volMs: number; ecran: [number, number] | null }

/** Joue `n` manches justes ; à chaque question : l'état, la durée prévue du vol, la position à l'écran du pays demandé. */
async function jouer(page: Page, n: number): Promise<Manche[]> {
  const out: Manche[] = [];
  for (let i = 0; i < n; i++) {
    await page.waitForFunction(() => ['question', 'end'].includes(window.__game?.state.screen ?? ''), null, { timeout: 120_000 });
    const s = await gameState(page);
    if (s.screen !== 'question') break;
    const q = s.question!;
    const c = rec(q.cca3).cap.center as [number, number];
    const [volMs, ecran] = await page.evaluate((p) => [window.__volMs ?? -1, window.__globe?.project(p) ?? null] as const, c);
    out.push({ seed: s.seed, streak: s.streak, cca3: q.cca3, options: q.options, answer: q.answer, volMs, ecran });
    await page.locator('.reponse, .reponse-drapeau').nth(q.answer).click();
    await page.waitForFunction(() => window.__game?.state.screen !== 'question', null, { timeout: 30_000 });
  }
  return out;
}

/** Règles communes à toute manche classique ; rend la liste des écarts (vide : tout est respecté). */
function ecartsCommuns(ms: Manche[], mode: Mode): string[] {
  const e: string[] = [];
  const vus = new Set<string>();
  ms.forEach((m, i) => {
    const t = `manche ${i + 1} (${m.cca3}, graine ${m.seed})`;
    if (new Set(m.options).size !== 4) e.push(`${t} : réponses en double ${m.options}`);
    if (m.options[m.answer] !== m.cca3) e.push(`${t} : la bonne réponse n'est pas le pays demandé`);
    if (new Set(m.options.map((k) => labelOf(rec(k), mode, 'fr'))).size !== 4) e.push(`${t} : deux libellés identiques ${m.options}`);
    if (mode === 'flag' && FLAG_LOOKALIKES.some(([a, b]) => m.options.includes(a) && m.options.includes(b))) e.push(`${t} : drapeaux jumeaux ensemble`);
    if (vus.has(m.cca3)) e.push(`${t} : pays déjà demandé dans la partie`);
    vus.add(m.cca3);
    const avant = ms[i - 1];
    if (avant && tropPres(rec(avant.cca3), rec(m.cca3))) e.push(`${t} : trop près de ${avant.cca3} (voisin, même sous-région ou bords à moins de la distance minimale)`);
    if (!m.ecran || m.ecran[0] < 0 || m.ecran[0] > 390 || m.ecran[1] < 0 || m.ecran[1] > 844) e.push(`${t} : pays hors de l'écran à l'arrivée ${JSON.stringify(m.ecran)}`);
  });
  return e;
}

const prochesDans = (m: Manche) => {
  const r = rec(m.cca3), p = new Set([...r.neighbors, ...r.near]);
  return { n: m.options.filter((k) => k !== m.cca3 && p.has(k)).length, dispo: p.size };
};

const MODES: [Mode, RegExp][] = [['flag', /Drapeau/], ['country', /Pays/], ['capital', /Capitale/]];

for (const [mode, bouton] of MODES) {
  for (const niveau of ['facile', 'normal', 'difficile'] as const) {
    test(`${mode} ${niveau} : ${MANCHES} manches, règles du tirage, de l'exclusion, des leurres et du vol`, async ({ page }) => {
      const erreurs: string[] = [];
      page.on('pageerror', (x) => erreurs.push(String(x)));
      await openHome(page, '&partie=600000');
      await startGame(page, bouton, niveau);
      const ms = await jouer(page, MANCHES);
      expect((await gameState(page)).niveau).toBe(niveau);
      const e = ecartsCommuns(ms, mode);
      ms.forEach((m, i) => {
        const t = `manche ${i + 1} (${m.cca3}, graine ${m.seed})`;
        const { n, dispo } = prochesDans(m);
        if (niveau !== 'difficile') {
          if (n > 0) e.push(`${t} : ${n} leurre(s) voisin(s) en ${niveau}`);
          if (m.volMs < 6300) e.push(`${t} : vol de ${m.volMs} ms en ${niveau} (6 300 au moins)`);
          // Facile, mode Pays (31/12) : les mauvaises réponses viennent d'autres continents
          const memes = m.options.filter((k) => k !== m.cca3 && rec(k).region === rec(m.cca3).region);
          if (niveau === 'facile' && mode === 'country' && memes.length > 0) e.push(`${t} : réponse(s) du même continent en Facile ${memes}`);
        } else {
          const attendu = Math.min(prochesPour(m.streak), dispo);
          if (n !== attendu) e.push(`${t} : ${n} leurre(s) voisin(s) à la série ${m.streak} (attendu ${attendu})`);
          if (m.volMs > 7500) e.push(`${t} : vol de ${m.volMs} ms en Difficile (7 500 au plus, 13/12)`);
        }
      });
      console.log(`${mode} ${niveau}`, JSON.stringify(ms.map((m) => [m.cca3, m.streak, prochesDans(m).n, Math.round(m.volMs)])));
      expect(ms.length).toBe(MANCHES);
      expect(e).toEqual([]);
      expect(erreurs).toEqual([]);
    });
  }
}

test('défi du jour : 10 manches, vol lent, leurres selon le numéro de la manche, mêmes questions pour tous', async ({ page, browser }) => {
  test.setTimeout(480_000);
  await openHome(page, '&partie=600000');
  await page.getByRole('button', { name: /^(Jouer|Play)/ }).click();
  await page.locator('.mode-bouton--defi').click();
  const s0 = await gameState(page);
  expect(s0.niveau).toBeNull();
  const ms = await jouer(page, 10);
  expect(ms.length).toBe(10);
  const e = ecartsCommuns(ms, s0.mode!);
  ms.forEach((m, i) => {
    const { n, dispo } = prochesDans(m), attendu = Math.min(prochesPour(i), dispo);
    if (n !== attendu) e.push(`manche ${i + 1} (${m.cca3}) : ${n} leurre(s) voisin(s), attendu ${attendu}`);
    if (m.volMs < 6300) e.push(`manche ${i + 1} (${m.cca3}) : vol de ${m.volMs} ms (6 300 au moins)`);
  });
  // un autre joueur, le même jour : les mêmes trois premières manches
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'fr-FR', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: new URL(page.url()).origin, localStorage: [{ name: 'countrizz:e2e', value: '1' }, { name: 'countrizz:name', value: 'Testeur' }] }] } });
  const autre = await ctx.newPage();
  await openHome(autre, '&partie=600000');
  await autre.getByRole('button', { name: /^(Jouer|Play)/ }).click();
  await autre.locator('.mode-bouton--defi').click();
  const ms2 = await jouer(autre, 3);
  await ctx.close();
  console.log('défi', JSON.stringify(ms.map((m) => [m.cca3, prochesDans(m).n, Math.round(m.volMs)])));
  expect(ms2.map((m) => [m.cca3, m.options])).toEqual(ms.slice(0, 3).map((m) => [m.cca3, m.options]));
  expect(e).toEqual([]);
});

for (const pub of ['enfant', 'adulte'] as const) {
  test(`monuments ${pub} : dix pays différents, quatre réponses distinctes, la bonne parmi elles`, async ({ page }) => {
    await openHome(page);
    await page.getByRole('button', { name: /^(Jouer|Play)/ }).click();
    await page.locator('.mode-bouton', { hasText: /Monuments/ }).click();
    await page.locator('.mode-bouton--public').nth(pub === 'enfant' ? 0 : 1).click();
    await page.waitForFunction(() => (window.__essaiMM?.manches.length ?? 0) > 0, null, { timeout: 60_000 });
    const manches = await page.evaluate(() => window.__essaiMM!.manches);
    expect(manches.length).toBe(10);
    expect(new Set(manches.map((m) => m.cca3)).size).toBe(10);
    for (const m of manches) {
      expect(new Set(m.options).size).toBe(4);
      expect(m.answer).toBeGreaterThanOrEqual(0);
      if (pub === 'adulte') expect(m.options[m.answer]).toBe(rec(m.cca3).name.fr);
    }
    // relevé, pas une règle du mode Monuments (bêta) : les pays qui se suivent de trop près
    const pres = manches.slice(1).map((m, i) => [manches[i]!.cca3, m.cca3] as const).filter(([a, b]) => tropPres(rec(a), rec(b))).map(([a, b]) => `${a}→${b}`);
    console.log(`monuments ${pub}`, JSON.stringify(manches.map((m) => m.cca3)), 'trop près :', JSON.stringify(pres));
  });
}

/** Échelle à l'écran autour du pays demandé : écart projeté entre son centre et un point 1° plus au nord. */
const echelle = (page: Page, c: [number, number]) => page.evaluate((p) => {
  const a = window.__globe!.project(p), b = window.__globe!.project([p[0], p[1] + 1]);
  return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : NaN;
}, c);

/** Deux doigts de `d0` à `d1` px d'écart (centrés), en `pas` mouvements ; `lever` : relâchés à la fin. */
const pincer = (page: Page, d0: number, d1: number, lever: boolean) => page.evaluate(async ([d0, d1, lever]) => {
  const cx = innerWidth / 2, cy = innerHeight / 2;
  const doigts = (d: number) => [new Touch({ identifier: 1, target: document.body, clientX: cx - d / 2, clientY: cy }), new Touch({ identifier: 2, target: document.body, clientX: cx + d / 2, clientY: cy })];
  dispatchEvent(new TouchEvent('touchstart', { touches: doigts(d0), cancelable: true }));
  for (let k = 1; k <= 10; k++) {
    await new Promise((r) => requestAnimationFrame(r));
    dispatchEvent(new TouchEvent('touchmove', { touches: doigts(d0 + ((d1 - d0) * k) / 10), cancelable: true }));
  }
  if (lever) dispatchEvent(new TouchEvent('touchend', { touches: [], cancelable: true }));
}, [d0, d1, lever] as const);

test('caméra : pendant la question, pas de zoom avant ; le pincement recule nettement, et la vue revient en relâchant', async ({ page }) => {
  await openHome(page, '&partie=600000&graine=7');
  await startGame(page, /Pays/, 'facile');
  await page.waitForFunction(() => window.__game?.state.screen === 'question', null, { timeout: 120_000 });
  const c = rec((await gameState(page)).question!.cca3).cap.center as [number, number];
  await page.waitForTimeout(800);
  const e0 = await echelle(page, c);
  // doigts écartés (zoom avant) : refusé
  await pincer(page, 100, 250, true);
  await page.waitForTimeout(600);
  const eAvant = await echelle(page, c);
  // doigts rapprochés ×2,5 (pincement complet), gardés posés
  await pincer(page, 250, 100, false);
  await page.waitForTimeout(1000);
  const eRecul = await echelle(page, c);
  await page.evaluate(() => dispatchEvent(new TouchEvent('touchend', { touches: [], cancelable: true })));
  await page.waitForTimeout(1500);
  const eRetour = await echelle(page, c);
  console.log('échelle (px par degré)', JSON.stringify({ e0, eAvant, eRecul, eRetour, recul: e0 / eRecul }));
  expect(eAvant / e0).toBeLessThan(1.02);
  expect(e0 / eRecul).toBeGreaterThan(1.12);
  expect(Math.abs(eRetour / e0 - 1)).toBeLessThan(0.03);
});
