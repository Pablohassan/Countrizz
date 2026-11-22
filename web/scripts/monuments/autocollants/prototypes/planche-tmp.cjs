// Planche de captures entières côte à côte : node planche-grand.cjs <dossier> <sortie> <noms...>
const { chromium } = require('@playwright/test');
const fs = require('fs');
const [dir, out, ...noms] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  const W = 330, H = 733, cols = 5, rows = Math.ceil(noms.length / cols);
  const p = await b.newPage({ viewport: { width: cols * W, height: rows * H } });
  const html = `<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(${cols},${W}px)">` + noms.map((n) =>
    `<div style="position:relative"><img src="data:image/png;base64,${fs.readFileSync(`${dir}/${n}.png`).toString('base64')}" style="width:${W}px;height:${H}px;object-fit:cover;display:block"><b style="position:absolute;top:4px;left:4px;background:#000c;color:#fff;font:bold 15px sans-serif;padding:2px 6px">${n}</b></div>`).join('') + '</body>';
  await p.setContent(html);
  await p.screenshot({ path: out });
  await b.close();
})();
