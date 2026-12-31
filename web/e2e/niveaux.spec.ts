import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { answer, gameState, openHome, startGame } from './game-helpers';

/**
 * Niveaux (spec 2026-12-09 ; trois depuis le 31/12) : Facile et Normal, vol lent (6,3–9 s) ; Difficile, vol d'avant le 04/12 (7,5 s au plus
 * depuis le 13/12) ; chaque niveau a son top 10 ; le dernier niveau choisi est retenu.
 */
test.slow(true, 'SwiftShader : vols et globe lents');
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'fr-FR' });

const lent = (ms: number) => expect(ms).toBeGreaterThanOrEqual(6300);
for (const [niveau, borne] of [['facile', lent], ['normal', lent], ['difficile', (ms: number) => expect(ms).toBeLessThanOrEqual(7500)]] as const) {
  test(`${niveau} : la durée du vol vers le premier pays, niveau gardé dans la partie et retenu`, async ({ page }) => {
    await openHome(page, '&graine=11');
    await startGame(page, /Pays/, niveau);
    await page.waitForFunction(() => window.__game?.state.screen === 'flight' && typeof window.__volMs === 'number');
    expect((await gameState(page)).niveau).toBe(niveau);
    borne((await page.evaluate(() => window.__volMs))!);
    expect(await page.evaluate(() => localStorage.getItem('countrizz:niveau3'))).toBe(niveau);
  });
}

const pays = new Map((JSON.parse(readFileSync('public/data/countries.json', 'utf8')) as { cca3: string; region: string; name: { fr: string }; capital: { fr: string } }[]).map((c) => [c.cca3, c]));
const question = (page: import('@playwright/test').Page) => page.waitForFunction(() => window.__game?.state.screen === 'question', null, { timeout: 120_000 });

/**
 * Pays nommé (31/12, retour d'une joueuse) : en Facile, Drapeau et Capitale posent le nom du pays sur lui pendant la question.
 * Graine 36 : Saint-Vincent-et-les-Grenadines d'abord, le nom le plus long (442 px sur une ligne, plus que l'écran).
 */
for (const [bouton, mode, texte] of [[/Drapeau/, 'flag', 'Quel est son drapeau ?'], [/Capitale/, 'capital', 'Quelle est sa capitale ?']] as const) {
  test(`facile, ${mode} : le nom du pays posé sur lui pendant la question, entier à l'écran, puis l'étiquette complète`, async ({ page }) => {
    await openHome(page, '&graine=36');
    await startGame(page, bouton, 'facile');
    await question(page);
    const p = pays.get((await gameState(page)).question!.cca3)!;
    expect(p.cca3).toBe('VCT');
    const nom = page.locator('.etiquette--nom');
    await expect(nom).toBeVisible();
    await expect(nom).toHaveText(p.name.fr);
    await expect(page.locator('.etiquette')).toHaveCount(1);
    await expect(page.locator('.jeu-question')).toContainText(texte);
    // entier : dans l'écran, sous le HUD, au-dessus de la question
    const [b, hud, bas] = await Promise.all([nom.boundingBox(), page.locator('.hud').boundingBox(), page.locator('.jeu-bas').boundingBox()]);
    expect(b!.x).toBeGreaterThanOrEqual(0);
    expect(b!.x + b!.width).toBeLessThanOrEqual(390);
    expect(b!.y).toBeGreaterThanOrEqual(hud!.y + hud!.height);
    expect(b!.y + b!.height).toBeLessThanOrEqual(bas!.y);
    expect(await answer(page, true)).toBe(true);
    await expect(page.locator('.etiquette--nom')).toHaveCount(0);
    await expect(page.locator('.etiquette')).toContainText(`${p.name.fr} · ${p.capital.fr}`);
  });
}

for (const [bouton, niveau] of [[/Drapeau/, 'normal'], [/Capitale/, 'normal'], [/Drapeau/, 'difficile'], [/Pays/, 'facile'], [/Pays/, 'normal']] as const) {
  test(`${niveau}, ${bouton.source} : le pays n'est pas nommé pendant la question`, async ({ page }) => {
    await openHome(page, '&graine=36');
    await startGame(page, bouton, niveau);
    await question(page);
    await expect(page.locator('.jeu-bas:not(.jeu-bas--cache)')).toHaveCount(1);
    await expect(page.locator('.etiquette')).toHaveCount(0);
    await expect(page.locator('.jeu-question .sr')).toHaveCount(0);
    if (bouton.source !== 'Pays') return;
    // mode Pays (31/12) : en Facile les mauvaises réponses sont d'autres continents, en Normal du continent du pays
    const q = (await gameState(page)).question!;
    const memes = q.options.filter((o) => o !== q.cca3 && pays.get(o)!.region === pays.get(q.cca3)!.region).length;
    if (niveau === 'facile') expect(memes).toBe(0); else expect(memes).toBeGreaterThanOrEqual(1);
  });
}

test.describe('petit écran', () => {
  test.use({ viewport: { width: 360, height: 640 } });
  test('facile, Drapeau, 360 × 640 : un nom sur deux lignes ne mord ni sur le chrono ni sur la question (graine 149 : Saint-Christophe-et-Niévès)', async ({ page }) => {
    await openHome(page, '&graine=149');
    await startGame(page, /Drapeau/, 'facile');
    await question(page);
    expect((await gameState(page)).question!.cca3).toBe('KNA');
    const nom = page.locator('.etiquette--nom');
    await expect(nom).toHaveText('Saint-Christophe-et-Niévès');
    const [b, hud, bas] = await Promise.all([nom.boundingBox(), page.locator('.hud').boundingBox(), page.locator('.jeu-bas').boundingBox()]);
    expect(b!.height).toBeGreaterThan(60);   // deux lignes
    expect(b!.x).toBeGreaterThanOrEqual(0);
    expect(b!.x + b!.width).toBeLessThanOrEqual(360);
    expect(b!.y).toBeGreaterThanOrEqual(hud!.y + hud!.height);
    expect(b!.y + b!.height).toBeLessThanOrEqual(bas!.y);
  });
});
