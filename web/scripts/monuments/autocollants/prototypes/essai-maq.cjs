// node capture.cjs <dossier> <noms...> : maquettes HTML au format Pixel 9 ; « nom@t » : image de l'animation à t ms
const { chromium } = require('@playwright/test');
const [dir, ...noms] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625 });
  for (const n of noms) {
    const [nom, t] = n.split('@');
    await p.goto(`file://${dir}/${nom}.html`); await p.waitForLoadState('load');
    if (t !== undefined) await p.evaluate((ms) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ms; }), Number(t));
    await p.screenshot({ path: `${dir}/${t !== undefined ? `${nom}-${String(t).padStart(4, '0')}` : nom}.png` });
  }
  await b.close();
})();
