import { expect, test, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { NUIT } from '../src/globe/nuit';

/**
 * Le ciel du globe est la nuit de la vidéo et de l'interface (mise en scène du 24/10) : au fondu de l'intro, rien ne doit
 * changer de couleur sous l'accueil. Médiane d'un carré de ciel en haut à gauche (les étoiles n'y pèsent pas).
 * Depuis le 14/12, la voûte céleste (étoiles, Voie lactée : ciel.ts) s'y ajoute APRÈS le fondu, en fondu : le fond de base se
 * mesure sans elle (`?sansciel`) ; à la fin de l'intro, elle n'a pas commencé ; une fois là, des étoiles se voient.
 */
test.slow(true, 'SwiftShader');
test.use({ viewport: { width: 390, height: 844 } });

async function ciel(page: Page) {
  await page.waitForFunction(() => (window.__globe?.frames ?? 0) > 5 && window.__globe!.skyReady(), null, { timeout: 180_000 });
  const png = PNG.sync.read(await page.screenshot());
  const k = png.width / page.viewportSize()!.width, px: number[][] = [[], [], []];
  for (let y = Math.round(20 * k); y < Math.round(60 * k); y++) for (let x = Math.round(12 * k); x < Math.round(72 * k); x++) {
    const i = (y * png.width + x) * 4;
    for (let c = 0; c < 3; c++) px[c]!.push(png.data[i + c]!);
  }
  return px.map((v) => v.sort((a, b) => a - b)[v.length >> 1]!);
}

/**
 * Pixels nettement plus clairs que la nuit (somme des canaux > nuit + 45) dans la bande du haut, au-dessus des badges
 * (390 × 50) : sans voûte céleste, aucun (bande vide d'interface, fond uni) ; avec, ses étoiles (28 à 29 mesurés le 14/12).
 */
async function claires(page: Page): Promise<number> {
  const png = PNG.sync.read(await page.screenshot({ clip: { x: 0, y: 0, width: 390, height: 50 } }));
  let n = 0;
  for (let i = 0; i < png.data.length; i += 4) if (png.data[i]! + png.data[i + 1]! + png.data[i + 2]! > NUIT[0] + NUIT[1] + NUIT[2] + 45) n++;
  return n;
}

for (const backend of ['webgpu', 'webgl2'] as const) {
  test(`${backend} : le ciel au-dessus du globe est la nuit de la vidéo`, async ({ page }) => {
    await page.route('**/video/videos.json', (r) => r.abort());
    await page.goto(backend === 'webgl2' ? '/?webgl&sansciel' : '/?sansciel');
    await expect(page.locator('.intro')).toHaveCount(0, { timeout: 180_000 });
    await page.waitForFunction(() => !!window.__globe, null, { timeout: 120_000 });
    test.skip(await page.evaluate(() => window.__globe!.backend) !== backend, `${backend} indisponible`);
    const c = await ciel(page);
    console.log(backend, 'ciel', JSON.stringify(c));
    c.forEach((v, i) => expect(Math.abs(v - NUIT[i]!), `canal ${i} : ${v} contre ${NUIT[i]}`).toBeLessThanOrEqual(3));
    expect(await claires(page), 'bande du haut, sans voûte céleste : fond uni').toBe(0);
  });
}

for (const backend of ['webgpu', 'webgl2'] as const) {
  test(`${backend} : la voûte céleste attend la fin de l’intro, puis des étoiles se voient au-dessus du globe`, async ({ page }) => {
    await page.route('**/video/videos.json', (r) => r.abort());
    await page.goto(backend === 'webgl2' ? '/?webgl' : '/');
    await page.locator('.intro').waitFor({ timeout: 60_000 });
    // pendant l'intro (fondu compris), rien : l'échantillon s'arrête quand elle quitte la page
    const pendant = await page.evaluate(() => new Promise<number>((ok) => {
      let max = 0;
      const f = () => { max = Math.max(max, window.__globe?.ciel() ?? 0); if (document.querySelector('.intro')) requestAnimationFrame(f); else ok(max); };
      requestAnimationFrame(f);
    }));
    expect(pendant, 'voûte céleste pendant l’intro').toBe(0);
    await page.waitForFunction(() => !!window.__globe, null, { timeout: 120_000 });
    test.skip(await page.evaluate(() => window.__globe!.backend) !== backend, `${backend} indisponible`);
    await page.waitForFunction(() => window.__globe!.ciel() === 1, null, { timeout: 120_000 });
    const n = await claires(page);
    console.log(backend, 'pixels d’étoiles', n);
    expect(n, 'étoiles au-dessus du globe').toBeGreaterThan(8);
  });
}
