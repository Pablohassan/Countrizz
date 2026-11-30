/**
 * Filtres SVG du passeport, montés une fois par l'appli : l'encre des tampons (densité inégale, grain fin, bords qui bavent
 * un peu, sans flou — réglages validés le 29/11 : le flou rendait les tampons illisibles) et le grain du papier.
 */
export function Encre() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <filter id="encre2" x="-12%" y="-12%" width="124%" height="124%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={11} result="dens" />
          <feColorMatrix in="dens" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  .7 0 0 0 .52" result="densite" />
          <feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves={1} seed={3} result="fin" />
          <feColorMatrix in="fin" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -3 0 0 0 2.95" result="grain" />
          <feComposite in="SourceGraphic" in2="densite" operator="arithmetic" k1={1} result="a" />
          <feComposite in="a" in2="grain" operator="in" result="b" />
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves={2} seed={5} result="v" />
          <feDisplacementMap in="b" in2="v" scale={1.1} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="grain-papier">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves={3} seed={2} />
          <feColorMatrix values="0 0 0 0 .45  0 0 0 0 .35  0 0 0 0 .2  0 0 0 .22 0" />
        </filter>
      </defs>
    </svg>
  );
}
