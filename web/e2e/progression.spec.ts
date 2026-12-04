import { expect, test } from '@playwright/test';
import { answer, gameState, openHome, startGame } from './game-helpers';

/**
 * Progression (spec 2026-12-04) : mémoire du mode et collection de tampons écrites pendant la partie ; défi du jour de dix
 * manches, résultat partagé, une seule tentative par jour.
 */
test.slow(true, 'SwiftShader : vols et globe lents');
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'fr-FR' });

const lire = (page: import('@playwright/test').Page, k: string) => page.evaluate((key) => localStorage.getItem(key), k);

test('partie classique : la mémoire du mode et la collection de tampons sont écrites à chaque réponse', async ({ page }) => {
  await openHome(page, '&partie=15000&graine=11');
  await expect(page.locator('.accueil-passeport')).toHaveText('Passeport : 0 / 197 tampons');
  await startGame(page, /Pays/);
  expect(await answer(page, true)).toBe(true);
  await expect(page.locator('.hud-bonus')).toHaveText('+2 s');
  expect(await answer(page, false)).toBe(true);
  const s = await gameState(page);
  const vus = JSON.parse((await lire(page, 'countrizz:vus:country'))!) as { n: number; vus: Record<string, [number, number]> };
  expect(vus.n).toBe(2);
  expect(vus.vus[s.tally.rounds[0]!.cca3]).toEqual([0, 0]);
  expect(vus.vus[s.tally.rounds[1]!.cca3]).toEqual([1, 1]);
  expect(JSON.parse((await lire(page, 'countrizz:collection'))!)).toEqual([s.tally.rounds[0]!.cca3]);
  // l'étiquette de la révélation porte les habitants
  await expect(page.locator('.etiquette-pop')).toContainText(/habitants/);
});

test('défi du jour : dix manches, « Partager le résultat », puis le bouton dit « fait » et partage', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    // pas de partage natif sous Chromium de bureau : la copie, interceptée
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => { (window as unknown as { __copie: string }).__copie = t; } } });
  });
  await openHome(page, '&partie=180000');
  await page.getByRole('button', { name: /^(Jouer|Play)/ }).click();
  const bouton = page.locator('.mode-bouton--defi');
  await expect(bouton).toContainText('Défi du jour');
  await bouton.click();
  const debut = await gameState(page);
  expect(debut.defi).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(debut.memoire).toBeNull();
  let manches = 0;
  while (await answer(page, manches % 3 !== 2)) manches++;
  expect(manches).toBe(10);
  await expect(page.getByRole('heading', { name: 'Défi du jour' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Rejouer' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Partager le résultat' }).click();
  await expect(page.getByRole('button', { name: 'Résultat copié !' })).toBeVisible();
  const copie = await page.evaluate(() => (window as unknown as { __copie: string }).__copie);
  expect(copie).toMatch(/^Countrizz · Défi du \d+ \S+ · (Drapeau|Pays|Capitale)\n(🟩|🟥){10}\n\d+ points · 7\/10\nhttps:\/\/countrizz\.fr$/u);
  expect(await lire(page, 'countrizz:vus:flag') ?? await lire(page, 'countrizz:vus:country') ?? await lire(page, 'countrizz:vus:capital')).toBeNull();
  await page.getByRole('button', { name: 'Changer de mode' }).click();
  await expect(page.locator('.mode-bouton--defi')).toContainText('✓');
  expect(errors).toEqual([]);
});
