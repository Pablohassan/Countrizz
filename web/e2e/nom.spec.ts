import { expect, test } from '@playwright/test';
import { E2E_TARGET } from '../playwright.config';
import { openHome } from './game-helpers';

// Un visiteur qui n'a jamais écrit de nom (la configuration en donne un d'office aux autres tests).
test.use({ storageState: { cookies: [], origins: [{ origin: new URL(E2E_TARGET).origin, localStorage: [{ name: 'countrizz:e2e', value: '1' }] }] } });

test('16/12 : pas de nom par défaut ; « Jouer » sans nom ne lance rien et demande le nom ; avec un nom, les modes arrivent', async ({ page }) => {
  await openHome(page);
  const champ = page.locator('.accueil-nom input');
  await expect(champ).toHaveValue('');
  await expect(champ).toHaveAttribute('placeholder', /Écris ton nom|Type your name/);

  await page.getByRole('button', { name: /^(Jouer|Play)/ }).click();
  await expect(page.locator('.accueil-nom--manque')).toBeVisible();
  await expect(page.locator('.accueil-nom-etiquette')).toHaveText(/Ton nom pour jouer|Your name to play/);
  await expect(champ).toBeFocused();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__game!.state.screen)).toBe('home');

  await champ.fill('  Lina ');
  await expect(page.locator('.accueil-nom--manque')).toHaveCount(0);
  await page.getByRole('button', { name: /^(Jouer|Play)/ }).click();
  await expect(page.locator('.mode-bouton')).toHaveCount(5);
  expect(await page.evaluate(() => localStorage.getItem('countrizz:name'))).toBe('Lina');
});
