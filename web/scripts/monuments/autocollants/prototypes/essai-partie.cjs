// node essai-partie.cjs <dossier> <graine> <n> : écrans de question et de révélation (Pixel 9), modèles 3D bloqués
const { chromium } = require('@playwright/test');
const fs = require('fs');
const [dir, graine, n, coordsF] = process.argv.slice(2);
const coords = coordsF ? JSON.parse(fs.readFileSync(coordsF, 'utf8')) : {};

// haut du pays à l'écran : texels du patch SDF dans le pays (R > 128), repassés en lng/lat (azimutale équidistante inverse), projetés
const HAUT_PAYS = async (cca3) => {
  const rec = (await (await fetch('/data/countries.json')).json()).find((c) => c.cca3 === cca3);
  const pm = rec.patch, img = new Image(); img.src = `/data/${pm.sdf}`; await img.decode();
  const cv = document.createElement('canvas'); cv.width = cv.height = pm.size; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, pm.size, pm.size).data, R = Math.PI / 180, [l0, f0] = pm.center.map((v) => v * R);
  let top = Infinity, gauche = Infinity, droite = -Infinity; const cases = new Set();
  for (let j = 0; j < pm.size; j += 2) for (let i = 0; i < pm.size; i += 2) {
    if (d[(j * pm.size + i) * 4] <= 128) continue;
    const x = ((i + 0.5) / pm.size * 2 - 1) * pm.extentRad, y = -((j + 0.5) / pm.size * 2 - 1) * pm.extentRad, c = Math.hypot(x, y);
    const f = c < 1e-9 ? f0 : Math.asin(Math.cos(c) * Math.sin(f0) + (y * Math.sin(c) * Math.cos(f0)) / c);
    const l = c < 1e-9 ? l0 : l0 + Math.atan2(x * Math.sin(c), c * Math.cos(f0) * Math.cos(c) - y * Math.sin(f0) * Math.sin(c));
    const p = window.__globe.project([l / R, f / R]);
    if (p) { top = Math.min(top, p[1]); gauche = Math.min(gauche, p[0]); droite = Math.max(droite, p[0]); cases.add(`${Math.floor(p[0] / 3)},${Math.floor(p[1] / 3)}`); }
  }
  return { top, gauche, droite, cases: [...cases] };
};
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-angle=metal'] });
  const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, locale: 'fr-FR' });
  await p.route('**/video/videos.json', (r) => r.abort());
  await p.route('**/monuments/*.glb', (r) => r.abort());
  await p.goto(`http://localhost:5174/?monuments&graine=${graine}&revelation=9000`);
  await p.locator('.accueil .accueil-titre').waitFor({ timeout: 90000 });
  await p.locator('.intro').waitFor({ state: 'detached', timeout: 180000 });
  await p.getByRole('button', { name: /^(Jouer|Play)/ }).click();
  await p.locator('.mode-bouton', { hasText: /Pays/ }).click();
  const infos = [];
  for (let i = 0; i < Number(n); i++) {
    await p.waitForFunction(() => window.__game?.state.screen === 'question', null, { timeout: 120000 });
    await p.waitForTimeout(3200);
    const s = await p.evaluate(() => window.__game.state);
    const cca3 = s.question.cca3;
    const pays = await p.evaluate(`(${HAUT_PAYS.toString()})('${cca3}')`);
    const lieuQ = coords[cca3] ? await p.evaluate((c) => window.__globe.project(c), coords[cca3]) : null;
    await p.screenshot({ path: `${dir}/${cca3}-q.png` });
    await p.locator('.reponse').nth(s.question.answer).click();
    await p.waitForFunction(() => window.__game?.state.screen === 'reveal', null, { timeout: 30000 });
    await p.waitForTimeout(2200);
    const box = await p.locator('.etiquette').boundingBox().catch(() => null);
    const lieuR = coords[cca3] ? await p.evaluate((c) => window.__globe.project(c), coords[cca3]) : null;
    await p.screenshot({ path: `${dir}/${cca3}-r.png` });
    infos.push({ cca3, etiquette: box, lieuQ, lieuR, pays });
    console.log(cca3, pays.top, pays.cases.length, lieuQ);
    await p.waitForFunction(() => window.__game?.state.screen !== 'reveal', null, { timeout: 30000 });
  }
  fs.writeFileSync(`${dir}/infos.json`, JSON.stringify(infos, null, 1));
  await b.close();
})();
