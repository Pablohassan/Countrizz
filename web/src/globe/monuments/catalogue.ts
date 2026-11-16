import type { Piece } from './papier';

/**
 * Maquettes du pilote (08/11) : dix pays, demandés par l'utilisateur (France, États-Unis, Chine, Égypte, Inde, Brésil…) et
 * complétés par des formes différentes (montagne, arène, tour d'horloge, coupoles). Unités libres : `construire` les ramène
 * à un encombrement 1. Face avant vers +z ; couleurs de papier (sRGB).
 */
const CREME = 0xfff8e7, OR = 0xd9a82e, SOMBRE = 0x3b3340;
const RAD = Math.PI / 180;
type P2 = [number, number];

/** Quatre positions (±a, ±b) autour du centre. */
const coins = (a: number, b = a): [number, number][] => [[-a, -b], [a, -b], [-a, b], [a, b]];

/** Profil d'arche : largeur `l`, montants de hauteur `h`, plein cintre en `n` segments. */
const arche = (l: number, h: number, n = 4): P2[] => [
  [-l / 2, 0], [l / 2, 0], [l / 2, h],
  ...Array.from({ length: n - 1 }, (_, k): P2 => { const a = (Math.PI * (k + 1)) / n; return [(l / 2) * Math.cos(a), h + (l / 2) * Math.sin(a)]; }),
  [-l / 2, h],
];
/** Rectangle de largeur `l` et de hauteur `h`, posé sur y = 0. */
const rect = (l: number, h: number): P2[] => [[-l / 2, 0], [l / 2, 0], [l / 2, h], [-l / 2, h]];

/** Plaque posée sur une face verticale : `a` degrés (0 : face avant, +z), à `d` du centre, décalée de `x` le long de la face. */
const surFace = (profil: P2[], a: number, d: number, y: number, couleur: number, x = 0, ep = 0.02, cx = 0, cz = 0): Piece => {
  const r = a * RAD;
  return { plaque: profil, ep, centre: [cx + x * Math.cos(r) - d * Math.sin(r), y, cz + x * Math.sin(r) + d * Math.cos(r)], tourne: a, couleur };
};

/** Barre de section `r` d'un point à un plus haut (treillis, poteaux penchés) : prisme à trois pans, centres décalés. */
const barre = ([x0, y0, z0]: [number, number, number], [x1, y1, z1]: [number, number, number], r: number, couleur: number): Piece => ({ tour: [[r, y0, x0, z0], [r, y1, x1, z1]], cotes: 3, couleur });

/** Arbre : conifère (`sapin`, deux étages) ou feuillu rond, posé en (x, z) à la hauteur `y`, de hauteur `h`. */
const arbre = (x: number, z: number, h: number, couleur: number, sapin = true, y = 0): Piece[] => sapin
  ? [{ tour: [[h * 0.3, y + h * 0.15, x, z], [0, y + h * 0.65, x, z]], cotes: 5, couleur }, { tour: [[h * 0.22, y + h * 0.45, x, z], [0, y + h, x, z]], cotes: 5, couleur }]
  : [{ tour: [[h * 0.06, y, x, z], [h * 0.06, y + h * 0.4, x, z]], cotes: 3, couleur: 0x6a4630 }, { tour: [[h * 0.22, y + h * 0.35, x, z], [h * 0.32, y + h * 0.6, x, z], [0, y + h, x, z]], cotes: 6, couleur }];

/** Palmier : tronc penché et palmes retombantes (bord dentelé). */
const palmier = (x: number, z: number, h: number, y = 0): Piece[] => [
  { tour: [[h * 0.04, y, x, z], [h * 0.03, y + h, x + h * 0.12, z]], cotes: 3, couleur: 0x8a6a45 },
  { tour: [[h * 0.3, y + h * 0.98, x + h * 0.12, z], [0, y + h * 1.06, x + h * 0.12, z]], cotes: 10, pointes: [h * 0.12, -h * 0.16], couleur: 0x3f8a3a },
];

const eiffel = (): Piece[] => {
  const fer = 0x9a6040, plateau = 0x6a3f2a;
  // grand arc sous la première plateforme, d'un pied à l'autre : bande de cercle en six quadrilatères
  const arc: P2[][] = Array.from({ length: 6 }, (_, k) => {
    const u = (25 + (130 * k) / 6) * RAD, v = (25 + (130 * (k + 1)) / 6) * RAD, o = 0.2;
    return [[0.4 * Math.cos(u), o + 0.4 * Math.sin(u)], [0.34 * Math.cos(u), o + 0.34 * Math.sin(u)], [0.34 * Math.cos(v), o + 0.34 * Math.sin(v)], [0.4 * Math.cos(v), o + 0.4 * Math.sin(v)]];
  });
  return [
    // pieds courbes, qui se rejoignent sous la première plateforme
    ...coins(0.55).map(([x, z]): Piece => ({ tour: [[0.13, 0, x, z], [0.1, 0.3, x * 0.72, z * 0.72], [0.085, 0.62, x * 0.5, z * 0.5]], cotes: 4, tourne: 45, couleur: fer })),
    ...[0, 90, 180, 270].flatMap((a) => arc.map((q) => surFace(q, a, 0.4, 0, fer, 0, 0.04))),
    { boite: [0, 0.66, 0], taille: [0.82, 0.09, 0.82], couleur: plateau },
    // deuxième étage : quatre montants séparés, on voit le jour entre eux
    ...coins(0.27).map(([x, z]): Piece => ({ tour: [[0.075, 0.7, x, z], [0.055, 1.3, x * 0.68, z * 0.68]], cotes: 4, tourne: 45, couleur: fer })),
    ...[0, 90, 180, 270].map((a) => surFace(rect(0.42, 0.05), a, 0.24, 0.96, fer, 0, 0.03)),
    { boite: [0, 1.34, 0], taille: [0.6, 0.08, 0.6], couleur: plateau },
    { tour: [[0.22, 1.38], [0.07, 2.75]], cotes: 4, tourne: 45, couleur: fer },
    // ceintures du fût : le treillis, de loin
    { tour: [[0.185, 1.7], [0.185, 1.74]], cotes: 4, tourne: 45, couleur: plateau },
    { tour: [[0.14, 2.1], [0.14, 2.14]], cotes: 4, tourne: 45, couleur: plateau },
    // treillis : croisillons sur les quatre faces du fût (demi-largeur r / √2, la face rentre en montant)
    ...[0, 90, 180, 270].flatMap((a) => [1.42, 1.72, 2.02, 2.32].flatMap((ya, k) => {
      const yb = [1.72, 2.02, 2.32, 2.6][k]!, w = (y: number) => (0.22 + ((0.07 - 0.22) * (y - 1.38)) / 1.37) / Math.SQRT2 + 0.008;
      const r = a * RAD, at = (x: number, y: number): [number, number, number] => [x * Math.cos(r) - w(y) * Math.sin(r), y, x * Math.sin(r) + w(y) * Math.cos(r)];
      return [barre(at(-w(ya) + 0.01, ya), at(w(yb) - 0.01, yb), 0.012, plateau), barre(at(w(ya) - 0.01, ya), at(-w(yb) + 0.01, yb), 0.012, plateau)];
    })),
    // croisillons entre les montants du deuxième étage
    ...[0, 90, 180, 270].flatMap((a) => {
      const r = a * RAD, at = (x: number, y: number, d: number): [number, number, number] => [x * Math.cos(r) - d * Math.sin(r), y, x * Math.sin(r) + d * Math.cos(r)];
      return [barre(at(-0.25, 0.72, 0.25), at(0.18, 1.28, 0.19), 0.014, plateau), barre(at(0.25, 0.72, 0.25), at(-0.18, 1.28, 0.19), 0.014, plateau)];
    }),
    { boite: [0, 2.8, 0], taille: [0.14, 0.1, 0.14], couleur: plateau },
    { tour: [[0.035, 2.85], [0, 3.15]], cotes: 4, tourne: 45, couleur: plateau },
  ];
};

const liberte = (): Piece[] => {
  const cuivre = 0x6fb59b, pli = 0x5a9e86, pierre = 0xd8c9a3, granit = 0xc9b48a, ombre = 0xa8987a;
  return [
    // Liberty Island : pelouse, allée vers l'avant, arbres sur les côtés
    { tour: [[1.05, -0.05], [1.05, 0]], cotes: 14, ech: [1, 0.85], couleur: 0x6fa85a },
    { boite: [0, 0.004, 0.82], taille: [0.16, 0.012, 0.42], couleur: 0xe8dcc0 },
    ...[[-0.82, 0.2], [-0.7, 0.55], [0.8, 0.3], [0.62, 0.62], [-0.55, -0.6], [0.6, -0.55]].flatMap(([x, z]) => arbre(x!, z!, 0.22, 0x3f7a40, false)),
    // fort Wood : l'étoile à onze branches sous le socle
    { tour: [[0.62, 0], [0.62, 0.12]], cotes: 11, couleur: granit },
    ...Array.from({ length: 11 }, (_, i): Piece => { const a = (360 * i) / 11, r = a * RAD; return { tour: [[0.2, 0, 0.66 * Math.cos(r), 0.66 * Math.sin(r)], [0.2, 0.12, 0.66 * Math.cos(r), 0.66 * Math.sin(r)]], cotes: 3, tourne: a, couleur: granit }; }),
    { tour: [[0.44, 0.12], [0.38, 0.26], [0.31, 0.26], [0.29, 1.0], [0.35, 1.04], [0.35, 1.1]], cotes: 4, tourne: 45, couleur: pierre },
    // socle : panneau en retrait et loggia sur chaque face
    ...[0, 90, 180, 270].flatMap((a) => [
      surFace(rect(0.3, 0.4), a, 0.215, 0.32, ombre),
      ...[-0.08, 0, 0.08].map((x) => surFace(arche(0.05, 0.08, 3), a, 0.208, 0.82, SOMBRE, x)),
    ]),
    { tour: [[0.25, 1.1], [0.23, 1.4], [0.21, 1.6], [0.15, 1.85], [0.07, 1.95]], cotes: 9, couleur: cuivre, rayures: pli },
    { tour: [[0.06, 1.93], [0.085, 2.01], [0.07, 2.09], [0, 2.13]], cotes: 6, couleur: cuivre },
    // couronne à sept rayons
    ...[-3, -2, -1, 0, 1, 2, 3].map((i): Piece => ({ tour: [[0.02, 2.07, 0.04 * Math.sin(i * 0.45), 0.03], [0, 2.2, 0.15 * Math.sin(i * 0.45), 0.05]], cotes: 3, couleur: cuivre })),
    // bras droit levé (à gauche vu de face), torche et flamme ; tablette au bras gauche
    { tour: [[0.05, 1.72, -0.12, 0], [0.035, 2.36, -0.21, 0]], cotes: 5, couleur: cuivre },
    { tour: [[0.035, 2.34, -0.21, 0], [0.065, 2.42, -0.21, 0]], cotes: 6, couleur: 0xc79a3a },
    { tour: [[0.055, 2.42, -0.21, 0], [0, 2.58, -0.21, 0]], cotes: 5, couleur: 0xf5b833 },
    { boite: [0.16, 1.55, 0.09], taille: [0.09, 0.24, 0.05], couleur: cuivre, tourne: -15 },
    { boite: [0.17, 1.45, 0.12], taille: [0.05, 0.03, 0.06], couleur: pli, tourne: -15 },
  ];
};

const muraille = (): Piece[] => {
  const pierre = 0xcdb98f, tour = 0xb9a274, tuile = 0x9a4a32;
  // ligne de crête : x, z, hauteur du chemin de ronde
  const crete: [number, number, number][] = [[-1.3, 0.25, 0.12], [-0.65, -0.1, 0.3], [0, 0.18, 0.5], [0.65, -0.15, 0.36], [1.3, 0.12, 0.6]];
  const out: Piece[] = [];
  crete.slice(1).forEach(([x1, z1, y1], i) => {
    const [x0, z0, y0] = crete[i]!, y = (y0 + y1) / 2, dx = x1 - x0, dz = z1 - z0, a = (Math.atan2(dz, dx) * 180) / Math.PI;
    const len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    out.push({ boite: [(x0 + x1) / 2, y / 2, (z0 + z1) / 2], taille: [len, y, 0.12], couleur: pierre, tourne: a });
    // chemin de ronde dallé, plus clair
    out.push({ boite: [(x0 + x1) / 2, y + 0.004, (z0 + z1) / 2], taille: [len - 0.2, 0.008, 0.07], couleur: 0xe6d6b0, tourne: a });
    // créneaux des deux côtés du chemin de ronde
    for (let k = 1; k < 7; k++) {
      const f = k / 7;
      for (const o of [-0.05, 0.05]) out.push({ boite: [x0 + dx * f + nx * o, y + 0.03, z0 + dz * f + nz * o], taille: [0.055, 0.06, 0.025], couleur: pierre, tourne: a });
    }
  });
  for (const [x, z, y] of crete) {
    out.push({ boite: [x, (y + 0.22) / 2, z], taille: [0.24, y + 0.22, 0.24], couleur: tour });
    out.push(surFace(arche(0.06, 0.05, 3), 0, 0.12, y + 0.04, SOMBRE, -0.05, 0.02, x, z), surFace(arche(0.06, 0.05, 3), 0, 0.12, y + 0.04, SOMBRE, 0.05, 0.02, x, z));
    out.push(surFace(arche(0.08, 0.06, 3), 0, 0.12, 0.02, SOMBRE, 0, 0.02, x, z));
    out.push({ tour: [[0.2, y + 0.22, x, z], [0, y + 0.4, x, z]], cotes: 4, tourne: 45, couleur: tuile });
  }
  // pins des deux côtés du mur
  for (const [x, z, h] of [[-1.0, 0.55, 0.26], [-0.55, 0.4, 0.2], [-0.25, 0.62, 0.3], [0.35, 0.42, 0.22], [0.75, 0.48, 0.28], [1.05, 0.5, 0.2], [-0.95, -0.25, 0.24], [-0.3, -0.3, 0.3], [0.3, -0.42, 0.24], [0.95, -0.3, 0.3]] as const) out.push(...arbre(x, z, h, 0x3d6b3f));
  return out;
};

const pyramides = (): Piece[] => {
  const sable = 0xd9b066, calcaire = 0xf1e2b8;
  // pyramide à degrés : n gradins
  const gradins = (r: number, h: number, n: number, x: number, z: number): Piece[] => Array.from({ length: n }, (_, k) => ({ tour: [[r * (1 - k / n), (h * k) / n, x, z], [r * (1 - k / n), (h * (k + 1)) / n, x, z]], cotes: 4, tourne: 45, couleur: sable }));
  // pyramide en assises : bandes de deux teintes, de (x, z), rayon de base r, hauteur h ; `sommet` : parement clair au-dessus
  const assises = (r: number, h: number, x: number, z: number, n: number, sommet = 1): Piece[] => Array.from({ length: n }, (_, k): Piece => {
    const y0 = (h * k) / n, y1 = (h * (k + 1)) / n, fin = k === n - 1;
    return { tour: [[r * (1 - y0 / h), y0, x, z], [fin ? 0 : r * (1 - y1 / h), y1, x, z]], cotes: 4, tourne: 45, couleur: y0 >= h * sommet ? calcaire : k % 2 ? 0xdcb46c : 0xe6c27a };
  });
  const sx = 0.62, sz = 1.0, nemes = 0xe8cf8a, bleu = 0x4f74a0;
  return [
    ...assises(1, 0.9, 0, 0, 7),
    // Khéphren garde son parement au sommet
    ...assises(0.62, 0.56, -1.15, -0.75, 6, 0.66),
    ...assises(0.3, 0.27, 0.95, -0.9, 3),
    // pyramides des reines, à degrés
    ...gradins(0.2, 0.2, 3, 1.0, 0.25), ...gradins(0.17, 0.17, 3, 1.4, 0.3),
    // le Sphinx, devant à droite, qui regarde vers nous : corps couché, croupe, poitrail, pattes, tête au némès rayé
    { boite: [sx, 0.08, sz], taille: [0.17, 0.16, 0.5], couleur: sable },
    { boite: [sx, 0.1, sz - 0.24], taille: [0.2, 0.2, 0.14], couleur: sable },
    { boite: [sx, 0.15, sz + 0.2], taille: [0.15, 0.22, 0.1], couleur: sable },
    ...[-0.05, 0.05].map((dx): Piece => ({ boite: [sx + dx, 0.025, sz + 0.34], taille: [0.05, 0.05, 0.24], couleur: sable })),
    { tour: [[0.085, 0.2, sx, sz + 0.17], [0.075, 0.33, sx, sz + 0.17], [0.035, 0.37, sx, sz + 0.17]], cotes: 8, couleur: nemes, rayures: bleu },
    { boite: [sx, 0.28, sz + 0.24], taille: [0.08, 0.11, 0.06], couleur: sable },
    // palmiers devant
    ...palmier(0.1, 1.15, 0.26), ...palmier(-0.12, 1.3, 0.2), ...palmier(1.0, 1.05, 0.22), ...palmier(-0.5, 1.05, 0.24),
  ];
};

const taj = (): Piece[] => {
  const marbre = 0xf6f1e6, socle = 0xe6d8bd, cadre = 0xeee4cc, creux = 0xa8957a;
  const ap = 0.62 * Math.cos(22.5 * RAD);
  return [
    { boite: [0, 0.08, 0], taille: [2.2, 0.16, 2.2], couleur: socle },
    { tour: [[0.62, 0.16], [0.62, 0.76]], cotes: 8, tourne: 22.5, couleur: marbre },
    // pishtaq : grande arche encadrée sur les quatre faces principales, deux petites sur les pans coupés
    ...[0, 90, 180, 270].flatMap((a) => [surFace(rect(0.32, 0.54), a, ap, 0.18, cadre), surFace(arche(0.2, 0.24), a, ap + 0.015, 0.2, creux)]),
    ...[45, 135, 225, 315].flatMap((a) => [surFace(arche(0.13, 0.08), a, ap, 0.22, creux), surFace(arche(0.13, 0.08), a, ap, 0.48, creux)]),
    { tour: [[0.3, 0.76], [0.3, 0.9]], cotes: 12, couleur: marbre },
    { tour: [[0.31, 0.88], [0.31, 0.91]], cotes: 12, couleur: OR },
    { tour: [[0.32, 0.9], [0.42, 1.05], [0.4, 1.2], [0.28, 1.35], [0.12, 1.47], [0, 1.55]], cotes: 12, couleur: marbre },
    { tour: [[0.025, 1.53], [0.02, 1.68], [0, 1.74]], cotes: 4, couleur: OR },
    ...coins(0.42).map(([x, z]): Piece => ({ tour: [[0.08, 0.76, x, z], [0.1, 0.86, x, z], [0, 1.0, x, z]], cotes: 8, couleur: marbre })),
    ...coins(0.95).flatMap(([x, z]): Piece[] => [
      { tour: [[0.08, 0.16, x, z], [0.06, 1.1, x, z], [0.09, 1.12, x, z], [0.09, 1.18, x, z], [0, 1.3, x, z]], cotes: 8, couleur: marbre },
      { tour: [[0.085, 0.5, x, z], [0.085, 0.53, x, z]], cotes: 8, couleur: cadre },
      { tour: [[0.08, 0.8, x, z], [0.08, 0.83, x, z]], cotes: 8, couleur: cadre },
    ]),
    // arcades du soubassement, devant et sur les côtés
    ...[0, 90, 270].flatMap((a) => [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].map((x) => surFace(arche(0.09, 0.04, 3), a, 1.1, 0.025, creux, x))),
    // le jardin : pelouses de part et d'autre du bassin, cyprès
    ...[-0.36, 0.36].map((x): Piece => ({ boite: [x, 0.165, 0.93], taille: [0.44, 0.012, 0.3], couleur: 0x6fa85a })),
    { boite: [0, 0.17, 0.93], taille: [0.12, 0.02, 0.32], couleur: 0x5aa6d6 },
    ...[0.82, 0.95, 1.06].flatMap((z) => [-0.14, 0.14].map((x): Piece => ({ tour: [[0.035, 0.16, x, z], [0.03, 0.24, x, z], [0, 0.32, x, z]], cotes: 5, couleur: 0x2e6b3a }))),
  ];
};

const painDeSucre = (): Piece[] => {
  const roche = 0xa49c8c, faille = 0x8c8475, foret = 0x5f9a4f, eau = 0x4f8fc0, blanc = 0xf4f1ea;
  return [
    // la baie de Guanabara
    { tour: [[1.25, 0, -0.35, 0.1], [1.25, 0.02, -0.35, 0.1]], cotes: 14, ech: [1, 0.75], couleur: eau },
    { tour: [[0.58, 0.02], [0.6, 0.25, 0.04, 0], [0.52, 0.6, 0.1, 0], [0.38, 0.9, 0.15, 0], [0.17, 1.06, 0.18, 0], [0, 1.1, 0.18, 0]], cotes: 11, ech: [0.8, 1], couleur: roche, rayures: faille },
    { tour: [[0.74, 0.02], [0.62, 0.2], [0, 0.24]], cotes: 9, ech: [0.85, 1], couleur: foret },
    { tour: [[0.5, 0.02, -1.05, 0.3], [0.44, 0.24, -1.05, 0.3], [0.25, 0.42, -1.0, 0.3], [0, 0.46, -1.0, 0.3]], cotes: 9, couleur: foret },
    // le téléphérique, du morro da Urca au sommet : il fait le Pain de Sucre ; une gare à chaque bout
    { tour: [[0.012, 0.45, -0.98, 0.3], [0.012, 1.07, 0.12, 0]], cotes: 3, couleur: SOMBRE },
    { boite: [-0.42, 0.72, 0.16], taille: [0.1, 0.08, 0.07], couleur: 0xd6493f },
    { boite: [-0.98, 0.47, 0.3], taille: [0.12, 0.06, 0.1], couleur: blanc },
    { boite: [0.14, 1.1, 0], taille: [0.12, 0.06, 0.1], couleur: blanc },
    // voiliers dans la baie
    ...([[-0.6, 0.85, 20], [-0.1, 0.72, -10], [0.5, 0.55, 30]] as const).flatMap(([x, z, a]): Piece[] => [
      { boite: [x, 0.04, z], taille: [0.16, 0.04, 0.05], couleur: 0x8a5a3a, tourne: a },
      surFace([[-0.05, 0], [0.05, 0], [-0.05, 0.18]], a, 0, 0.06, blanc, 0, 0.01, x, z),
    ]),
    // Urca boisé : quelques arbres sur le morro
    ...([[-1.05, 0.72], [-0.72, 0.55], [-1.38, 0.55], [-0.66, 0.2]] as const).flatMap(([x, z]) => arbre(x, z, 0.16, 0x4b8a40, false, 0.22)),
    // la plage et la ville au pied (Botafogo) : immeubles blancs et pastel
    { tour: [[0.42, 0, -1.2, 0.95], [0.42, 0.025, -1.2, 0.95]], cotes: 10, ech: [1, 0.45], couleur: 0xe8d6a4 },
    ...([[-1.45, 0.98, 0.16, blanc], [-1.32, 1.04, 0.24, 0xf2d7a0], [-1.2, 0.96, 0.12, 0xf4c9b0], [-1.08, 1.02, 0.2, blanc], [-0.96, 0.95, 0.14, 0xcfe0e8], [-1.38, 0.88, 0.1, 0xf2d7a0]] as const).map(([x, z, h, c]): Piece => ({ boite: [x, 0.025 + h / 2, z], taille: [0.09, h, 0.08], couleur: c })),
  ];
};

// pentes concaves, plus raides vers le sommet : vu de trois quarts d'en haut, un cône bas se lisait comme un abat-jour
const fuji = (): Piece[] => {
  const rouge = 0xc8402f, toit = 0x4a3a3a, rose = 0xf2a7c3;
  // la pagode Chureito, au premier plan : cinq toits qui rapetissent
  const pagode = (x: number, z: number): Piece[] => [0, 1, 2, 3, 4].flatMap((k): Piece[] => {
    const y = 0.02 + k * 0.11, r = 0.11 - k * 0.013;
    return [
      { boite: [x, y + 0.035, z], taille: [r * 1.2, 0.07, r * 1.2], couleur: rouge },
      { tour: [[r * 1.45, y + 0.07, x, z], [r * 0.6, y + 0.11, x, z]], cotes: 4, tourne: 45, couleur: toit },
    ];
  }).concat([{ tour: [[0.012, 0.57, x, z], [0, 0.68, x, z]], cotes: 4, couleur: OR }]);
  const cerisier = (x: number, z: number): Piece[] => [
    { tour: [[0.018, 0, x, z], [0.018, 0.09, x, z]], cotes: 4, couleur: 0x6a4630 },
    { tour: [[0.06, 0.07, x, z], [0.11, 0.13, x, z], [0.075, 0.2, x, z], [0, 0.23, x, z]], cotes: 6, couleur: rose },
  ];
  return [
    { tour: [[1, 0], [0.62, 0.2], [0.36, 0.44], [0.2, 0.64], [0.13, 0.76], [0.11, 0.79]], cotes: 12, couleur: 0x5a6e9c, rayures: 0x52658f },
    // neige à bord dentelé : un sommet sur deux descend le long de la pente
    { tour: [[0.37, 0.45], [0.215, 0.64], [0.145, 0.76], [0.125, 0.81]], cotes: 24, pointes: [0.11, -0.11], couleur: 0xf7f7f2 },
    // forêt au pied
    { tour: [[1.03, 0], [0.86, 0.08], [0.7, 0.12]], cotes: 12, couleur: 0x3f6b45 },
    ...pagode(-0.5, 0.85),
    ...cerisier(-0.78, 0.72), ...cerisier(-0.25, 0.98), ...cerisier(-0.72, 1.0),
  ];
};

const colisee = (): Piece[] => {
  const n = 24, ech: [number, number] = [1, 0.82], creux = 0x6b4a33, gradins = 0xe4cfa6;
  const etage = (base: number, h: number, couleur: number, ruine = false): Piece => ({
    // la ruine du côté avant gauche : l'attique manque sur quelques segments
    anneau: { R: 1, r: 0.86, base, hauts: Array.from({ length: n }, (_, i) => (ruine && i >= 5 && i <= 10 ? base + 0.06 : h)) }, couleur, ech,
  });
  // arcades des trois premiers étages, sur les segments tournés vers la caméra (le dos ne se voit pas)
  const arcades: Piece[] = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n, b = (2 * Math.PI * (i + 1)) / n;
    if (Math.sin((a + b) / 2) < -0.3) continue;
    const pa = [Math.cos(a) * ech[0], Math.sin(a) * ech[1]], pb = [Math.cos(b) * ech[0], Math.sin(b) * ech[1]];
    const nx = pb[1]! - pa[1]!, nz = -(pb[0]! - pa[0]!), t = (Math.atan2(-nx, nz) * 180) / Math.PI;
    const centre = (y: number): [number, number, number] => [(pa[0]! + pb[0]!) / 2, y, (pa[1]! + pb[1]!) / 2];
    for (const y of [0.02, 0.2, 0.38]) arcades.push({ plaque: arche(0.1, 0.06, 3), ep: 0.02, centre: centre(y), tourne: t, couleur: creux });
    if (i % 2 === 0 && !(i >= 5 && i <= 10)) arcades.push({ plaque: rect(0.05, 0.04), ep: 0.02, centre: centre(0.61), tourne: t, couleur: creux });
  }
  return [
    { tour: [[0.62, 0], [0.62, 0.04]], cotes: n, ech, couleur: 0xc2a070 },
    // l'hypogée : couloirs sous l'arène
    ...[-0.24, -0.08, 0.08, 0.24].map((z): Piece => ({ boite: [0, 0.045, z * ech[1]], taille: [0.9, 0.012, 0.035], couleur: creux })),
    // gradins de la cavea, en marches vers l'arène
    { anneau: { R: 0.74, r: 0.62, hauts: Array(n).fill(0.3) }, couleur: gradins, ech },
    { anneau: { R: 0.86, r: 0.74, hauts: Array(n).fill(0.48) }, couleur: 0xd6bf94, ech },
    etage(0, 0.18, 0xdcb98a), etage(0.18, 0.36, 0xc9a374), etage(0.36, 0.54, 0xdcb98a), etage(0.54, 0.72, 0xc9a374, true),
    ...arcades,
  ];
};

const bigBen = (): Piece[] => {
  const pierre = 0xd2b27a, cadran = 0xf8f2dc, lancette = 0x5c4a3a, toit = 0x3e4c63;
  const faces = [0, 90, 180, 270];
  // cadran à douze pans dans son cadre doré
  const dodeca: P2[] = Array.from({ length: 12 }, (_, k): P2 => [0.12 * Math.cos((k * Math.PI) / 6), 0.12 + 0.12 * Math.sin((k * Math.PI) / 6)]);
  return [
    { boite: [0, 0.15, 0], taille: [0.46, 0.3, 0.46], couleur: pierre },
    { boite: [0, 0.95, 0], taille: [0.36, 1.3, 0.36], couleur: pierre },
    // fenêtres en lancette, deux par face et par niveau
    ...faces.flatMap((a) => [0.45, 0.8, 1.15].flatMap((y) => [-0.07, 0.07].map((x) => surFace(arche(0.05, 0.12, 3), a, 0.18, y, lancette, x)))),
    { boite: [0, 1.95, 0], taille: [0.44, 0.34, 0.44], couleur: pierre },
    ...faces.flatMap((a) => [surFace(rect(0.32, 0.32), a, 0.22, 1.79, OR), surFace(dodeca, a, 0.232, 1.83, cadran)]),
    { boite: [0, 1.99, 0.248], taille: [0.022, 0.1, 0.006], couleur: SOMBRE },
    { boite: [0.03, 1.95, 0.248], taille: [0.07, 0.022, 0.006], couleur: SOMBRE },
    // pinacles aux angles du cadran
    ...coins(0.21).map(([x, z]): Piece => ({ tour: [[0.025, 2.12, x, z], [0, 2.24, x, z]], cotes: 4, couleur: pierre })),
    { boite: [0, 2.23, 0], taille: [0.38, 0.22, 0.38], couleur: pierre },
    // beffroi : arcades sur chaque face
    ...faces.flatMap((a) => [-0.1, 0, 0.1].map((x) => surFace(arche(0.06, 0.07, 3), a, 0.19, 2.15, SOMBRE, x))),
    { tour: [[0.29, 2.34], [0.14, 2.6], [0.05, 2.8], [0, 2.95]], cotes: 4, tourne: 45, couleur: toit },
    ...faces.map((a) => surFace([[-0.04, 0], [0.04, 0], [0, 0.1]], a, 0.2, 2.42, OR)),
    ...coins(0.17).map(([x, z]): Piece => ({ tour: [[0.03, 2.34, x, z], [0, 2.52, x, z]], cotes: 4, tourne: 45, couleur: OR })),
    // l'aile du palais de Westminster, au pied de la tour
    { boite: [0.72, 0.22, 0.02], taille: [1.0, 0.44, 0.34], couleur: pierre },
    ...[0.32, 0.52, 0.72, 0.92, 1.12].flatMap((x): Piece[] => [
      surFace(arche(0.06, 0.1, 3), 0, 0.19, 0.06, lancette, x),
      surFace(arche(0.06, 0.08, 3), 0, 0.19, 0.25, lancette, x),
      { tour: [[0.02, 0.44, x + 0.1, 0.17], [0, 0.56, x + 0.1, 0.17]], cotes: 4, couleur: pierre },
    ]),
    { tour: [[0.2, 0.44, 0.72, 0.02], [0, 0.56, 0.72, 0.02]], cotes: 4, tourne: 45, ech: [2.4, 0.8], couleur: toit },
  ];
};

const saintBasile = (): Piece[] => {
  const brique = 0xb8443a, blanc = 0xf3ead8;
  const coupole = (x: number, z: number, h: number, r: number, couleur: number, rayures: number): Piece[] => [
    { tour: [[r * 0.75, 0.24, x, z], [r * 0.75, h, x, z]], cotes: 8, couleur: brique },
    { tour: [[r * 0.78, h - 0.03, x, z], [r * 0.78, h, x, z]], cotes: 8, couleur: blanc },
    { tour: [[r * 0.65, h, x, z], [r, h + 0.09, x, z], [r * 0.9, h + 0.2, x, z], [r * 0.42, h + 0.28, x, z], [0, h + 0.37, x, z]], cotes: 8, couleur, rayures },
    { tour: [[0.012, h + 0.36, x, z], [0, h + 0.46, x, z]], cotes: 4, couleur: OR },
  ];
  return [
    { boite: [0, 0.12, 0], taille: [1.6, 0.24, 1.2], couleur: brique },
    ...[0, 180].flatMap((a) => [-0.6, -0.3, 0, 0.3, 0.6].map((x) => surFace(arche(0.1, 0.06, 3), a, 0.6, 0.04, blanc, x))),
    { tour: [[0.25, 0.24], [0.25, 0.92], [0.19, 0.96]], cotes: 8, couleur: brique },
    // kokochniks : pignons en arc au pied de la flèche
    ...[0, 45, 90, 135, 180, 225, 270, 315].map((a) => surFace(arche(0.14, 0.04, 4), a, 0.235, 0.84, blanc)),
    { tour: [[0.2, 0.96], [0.05, 1.55]], cotes: 8, couleur: CREME, rayures: 0x4f9a6a },
    { tour: [[0.05, 1.55], [0.07, 1.6], [0, 1.72]], cotes: 8, couleur: OR },
    // quatre grands bulbes dans les axes, quatre petits en diagonale, chacun à ses rayures
    ...coupole(-0.56, 0, 0.66, 0.19, 0xe9c33f, 0x2f8f5b), ...coupole(0.56, 0, 0.66, 0.19, 0x3a6fb5, blanc),
    ...coupole(0, 0.42, 0.62, 0.17, 0xd6493f, 0x2f8f5b), ...coupole(0, -0.42, 0.8, 0.19, 0x2f8f5b, 0xe9c33f),
    ...coupole(-0.4, -0.3, 0.5, 0.13, 0xd6493f, blanc), ...coupole(0.4, -0.3, 0.5, 0.13, 0xe9c33f, 0xd6493f),
    ...coupole(-0.4, 0.3, 0.42, 0.12, 0x3a6fb5, 0xe9c33f), ...coupole(0.4, 0.3, 0.42, 0.12, 0x2f8f5b, blanc),
  ];
};

/** Maquette de chaque pays du pilote (cca3) : l'élément retenu de `lieux.json`. */
export const MAQUETTES: Record<string, () => Piece[]> = {
  FRA: eiffel, USA: liberte, CHN: muraille, EGY: pyramides, IND: taj, BRA: painDeSucre, JPN: fuji, ITA: colisee, GBR: bigBen, RUS: saintBasile,
};
