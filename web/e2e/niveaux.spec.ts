import { expect, test } from '@playwright/test';
import { gameState, openHome, startGame } from './game-helpers';

/**
 * Niveaux (spec 2026-12-09) : Facile, vol lent (6,3–9 s) ; Difficile, vol d'avant le 04/12 (7,5 s au plus depuis le 13/12) ; chaque niveau a
 * son top 10 ; le dernier niveau choisi est retenu.
 */
test.slow(true, 'SwiftShader : vols et globe lents');
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'fr-FR' });

for (const [niveau, borne] of [['facile', (ms: number) => expect(ms).toBeGreaterThanOrEqual(6300)], ['difficile', (ms: number) => expect(ms).toBeLessThanOrEqual(7500)]] as const) {
  test(`${niveau} : la durée du vol vers le premier pays, niveau gardé dans la partie et retenu`, async ({ page }) => {
    await openHome(page, '&graine=11');
    await startGame(page, /Pays/, niveau);
    await page.waitForFunction(() => window.__game?.state.screen === 'flight' && typeof window.__volMs === 'number');
    expect((await gameState(page)).niveau).toBe(niveau);
    borne((await page.evaluate(() => window.__volMs))!);
    expect(await page.evaluate(() => localStorage.getItem('countrizz:niveau'))).toBe(niveau);
  });
}
