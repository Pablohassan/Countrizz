// node capture.cjs <dossier> nom=requête ... : sonde au format Pixel 9 (412×915, densité 2,625)
const { chromium } = require('@playwright/test');
const [dir, ...paires] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-features=Vulkan'] });
  const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625 });
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  for (const paire of paires) {
    const i = paire.indexOf('='), nom = paire.slice(0, i), q = paire.slice(i + 1);
    await p.goto(`http://localhost:5174/probe.html?${q}&dpr=2.625&ecran=2.625`);
    try { await p.waitForFunction(() => window.__probe, null, { timeout: 90000 }); } catch { console.log(nom, 'pas prêt', erreurs.slice(-1)); continue; }
    await p.screenshot({ path: `${dir}/${nom}.png` });
    console.log(nom, 'ok', await p.evaluate(() => window.__probe.backend));
  }
  if (erreurs.length) console.log('erreurs :', erreurs.slice(0, 3));
  await b.close();
})();
