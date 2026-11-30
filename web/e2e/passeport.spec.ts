import { expect, test, type Locator, type Page } from '@playwright/test';
import { answer, openHome, startGame } from './game-helpers';

// Le passeport (spec 2026-11-29-countrizz-passeport-design.md) : tampon sur la carte à chaque révélation, compteur du HUD.
test.use({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'fr-FR' });

const boite = async (l: Locator) => (await l.boundingBox())!;
const coupe = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
const compteur = (page: Page) => page.locator('.hud-pp b');
interface R { x0: number; y0: number; x1: number; y1: number }

test.describe('tampon de la révélation', () => {
  test.setTimeout(240_000);

  test('juste : tampon admis à côté du pays, hors de la grille et de l’étiquette, puis il rejoint le passeport', async ({ page }) => {
    await openHome(page, '&graine=13&revelation=6000');
    await startGame(page, /Pays/);
    await expect(compteur(page)).toHaveText('0');
    expect(await answer(page, true)).toBe(true);
    const t = page.locator('.tampon-carte');
    await expect(t).toBeVisible({ timeout: 3000 });
    await expect(t).not.toContainText('REFUSÉ');
    // ce que le tampon a mesuré en se posant (sous le rendu logiciel des e2e, l'étiquette se recale encore ensuite) : sa boîte
    // inclinée ne touche ni le pays, ni l'étiquette, et reste entre le HUD et la grille
    const m = await page.evaluate(() => (window as unknown as { __tampon: { pays: R; zone: R; obstacles: R[]; place: { cx: number; cy: number; echelle: number; rot: number } } }).__tampon);
    const svg = await t.locator('svg').evaluate((e) => ({ w: Number(e.getAttribute('width')), h: Number(e.getAttribute('height')) }));
    const a = (Math.abs(m.place.rot) * Math.PI) / 180, W = svg.w * m.place.echelle, H = svg.h * m.place.echelle;
    const w = (W * Math.cos(a) + H * Math.sin(a)) / 2, h = (H * Math.cos(a) + W * Math.sin(a)) / 2;
    const r = { x: m.place.cx - w, y: m.place.cy - h, width: 2 * w, height: 2 * h };
    const enBoite = (q: R) => ({ x: q.x0, y: q.y0, width: q.x1 - q.x0, height: q.y1 - q.y0 });
    expect(coupe(r, enBoite(m.pays))).toBe(false);
    for (const o of m.obstacles) expect(coupe(r, enBoite(o))).toBe(false);
    expect(r.y).toBeGreaterThanOrEqual(m.zone.y0);
    expect(r.y + r.height).toBeLessThanOrEqual(m.zone.y1);
    // le rendu logiciel des e2e tient quelques images par seconde : le vol (560 ms) y dure plusieurs secondes
    await expect(compteur(page)).toHaveText('1', { timeout: 15_000 });
    await expect(t).toHaveCount(0);
  });

  test('raté : tampon REFUSÉ, la bonne réponse entourée au feutre', async ({ page }) => {
    await openHome(page, '&graine=13&revelation=6000');
    await startGame(page, /Pays/);
    expect(await answer(page, false)).toBe(true);
    await expect(page.locator('.tampon-carte')).toContainText('REFUSÉ', { timeout: 3000 });
    const f = await boite(page.locator('.feutre')), ok = await boite(page.locator('.reponse--ok'));
    expect(f.x).toBeLessThanOrEqual(ok.x);
    expect(f.x + f.width).toBeGreaterThanOrEqual(ok.x + ok.width);
    await expect(compteur(page)).toHaveText('1', { timeout: 15_000 });
  });

  test('trois bonnes réponses de suite : « ×3 de suite ! » sous le passeport', async ({ page }) => {
    await openHome(page, '&graine=13&revelation=2500');
    await startGame(page, /Pays/);
    for (let i = 0; i < 3; i++) expect(await answer(page, true)).toBe(true);
    await expect(page.locator('.hud-serie')).toHaveText('×3 de suite !', { timeout: 3000 });
  });
});
