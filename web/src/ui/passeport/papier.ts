// Papier de sécurité des pages du passeport (prototype validé le 29/11) : rosaces de spirographe et ondes fines.
const pgcd = (a: number, b: number): number => (b ? pgcd(b, a % b) : a);

/**
 * L'impression guillochée d'une page, en `url(...)` CSS. Guillemets simples autour de l'URL et doubles dans le SVG : un
 * `url("…")` dans un attribut `style="…"` coupait l'attribut (prototype du 29/11, rosace invisible).
 */
export function guilloche(w: number, h: number, graine: number): string {
  let o = '';
  const rosace = (cx: number, cy: number, R: number, r: number, d: number, coul: string, ep: number) => {
    const tours = r / pgcd(R, r), n = 260 * tours;
    let dd = '';
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * 2 * Math.PI * tours;
      const x = cx + (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t), y = cy + (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
      dd += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    o += `<path d="${dd}" fill="none" stroke="${coul}" stroke-width="${ep}"/>`;
  };
  rosace(w / 2, h * 0.56, 60, 14, 24, 'rgba(98,37,230,.24)', 0.5);
  rosace(w / 2, h * 0.56, 44, 10, 17, 'rgba(18,130,140,.24)', 0.45);
  for (let j = 0; j < 9; j++) for (const [y0, A, L, c] of [[22, 3, 11, 'rgba(18,130,140,.14)'], [h - 34, 2.6, 9, 'rgba(98,37,230,.13)']] as const) {
    let dd = '';
    for (let x = 0; x <= w; x += 2) dd += `${x ? 'L' : 'M'}${x} ${(y0 + j * 2.4 + A * Math.sin(x / L + j * 0.55 + graine)).toFixed(1)}`;
    o += `<path d="${dd}" fill="none" stroke="${c}" stroke-width=".4"/>`;
  }
  return `url('data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${o}</svg>`)}')`;
}
