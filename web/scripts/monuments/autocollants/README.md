# Autocollants des monuments (21–22/11/2026)

L'indice du mode facile, à la révélation : le monument du pays en **petit autocollant**, relié par un fil à une épingle posée
sur son vrai lieu. Ce dossier fabrique les images ; leur affichage dans le jeu reste à spécifier puis à construire (voir
« Suite » plus bas). Les 71 autocollants de `v9/auto/` sont validés par l'utilisateur (planches du 22/11).

## Fabriquer

```bash
cd web/scripts/monuments/autocollants
python3 rendre.py                 # tout : rendus Blender (v9/brut, ~110 Mo, ignoré par git), autocollants, planches
python3 rendre.py ISL MMR         # quelques clés
```

- `rendus.json` : pour chaque clé, le modèle source (`../.cache/peints/<clé>.glb` s'il a été peint d'après photo, sinon
  `../.cache/modeles/<sketchfab>.glb`), les arguments de `rendu9.py` (`az z x0 x1 y0 y1 résolution élévation`) et les
  réglages d'environnement des cas particuliers (`env`).
- `regles.py` : `R` (angle, coupe, palette de 4 tons, `tout`, `sans_vert`) et `EXCLUS` (paysages, illisibles en petit,
  monuments écartés par l'utilisateur).
- `rendu9.py` : rendu EEVEE (soleil de trois quarts, ciel), coupe du sol et de l'emprise. Options d'environnement :
  `RETIRER` (pièces), `OR` / `ACIER` (`ACIER_RUG`, `ACIER_SOL`, `ACIER_ENV`, `ACIER_CHROME`) pour les métaux, mélanges de
  teinte qui gardent la texture (`TOIT`, `COLONNES`, `FRONTON`, `TOIT_OCT`, `INTERIEUR`, `MELANGE_TOUT`), `SOLEIL`, `FOND`.
- `autocollants9.py` (+ `couleurs.py`) : image finale à 2× la densité du Pixel 9 (cadre 67 × 84 px CSS au plus), réduction
  Lanczos en alpha prémultiplié, couleurs « cartoon » (palette sur les parties grises), liseré crème de 1 px CSS.
- `environnement-ciel.jpg` : ce que reflète l'acier de l'Atomium (photo du Taj Mahal, Yann / Jim Carter, CC BY-SA 4.0).
- `noms.json`, `planche.css` : noms affichés et style des planches.
- `remplacants.md` : modèles et photos de chaque monument retravaillé (crédits) ; `examen-monuments.md` : revue du 21/11.

Les modèles du jeu (`../modeles.json`, `public/monuments/*.glb`) sont éclairés par le jeu lui-même : l'or de la Shwedagon,
l'acier de l'Atomium, les éclaircissements du Parthénon ou le toit gris du Dôme du Rocher n'existent que sur les autocollants.

## Décisions de design (utilisateur, 21–22/11)

- **Le monument est l'indice du mode facile**, petit, pour ne pas devenir la pièce maîtresse. Mode capitale : seulement les
  monuments situés dans la capitale. Mode difficile : aucun monument.
- **Objets bien définis**, sans sol ni paysage (dix paysages exclus).
- **Style autocollant** (v7, validé) : liseré crème très fin (1 px), contour noir 1,2 px et ombre dure de 3 px (« j'aime bien
  le côté jeux d'ombres épais »), inclinaison −4°, 67 px de haut (84 → 67, −20,2 %).
- **Rien sur le pays** : épingle sur le vrai lieu du monument, fil de pointillés crème fins au départ qui grossissent en
  courbe jusqu'à l'autocollant (pas droit). Le fil sort du pays par le plus court (gauche, droite, haut), longueur à peu près
  constante ; l'autocollant évite le pays, l'étiquette, le HUD (y < 122) et l'interface du bas (y > 566) ; le monument au
  plus près de la dernière bulle du fil.
- **Balancement lent de ±25°** (validé). Proposé : images précalculées (21 vues) plutôt que la 3D en direct.
- **Couleurs** exagérées, traits lissés ; monuments blancs peints d'après photo (Taj Mahal, Faisal, Neuschwanstein,
  Cheikh Zayed) ; Atomium en acier foncé reflétant un ciel nuageux ; tour Eiffel en jaune-brun de 1907/2024.
- Médaillon (socle crème, pastille, épingle) : **refusé** le 21/11.

## Prototypes (`prototypes/`, non branchés au jeu)

Scripts des essais du 21/11, à lire pour la spécification ; ils pointent encore vers le dossier temporaire de la session :
`maquettes6.py` (placement de l'autocollant et tracé du fil : directions de −90° à 270° par 5°, distances 24 à 240, score
= |d − 42| + 1,6 × longueur dans le pays + 0,12 × |angle − 90| + 25 vers le bas), `tour-gif.py` / `tour.py` (balancement :
144 vues, indice = round(10·sin(2πt/4 s)) mod 144), `figures6.py`, `figurine.py`, et les captures Playwright au format du
Pixel 9 (`essai-partie.cjs` : partie réelle, haut du pays à l'écran ; `essai-maq.cjs` : maquettes HTML ; `essai-capture.cjs` :
sonde). Le médaillon refusé : `src/globe/monuments/essai-medaillon.ts` et l'import d'essai de `src/probe/main.ts`, à retirer.

## Suite

Spécification de l'affichage dans le jeu (`docs/superpowers/specs/…-design.md`, skill de brainstorming), puis plan et
réalisation : où vivent les images (`public/monuments/autocollants/` ?), épingle et fil en SVG ou canvas au-dessus du globe,
placement (repris de `maquettes6.py`), balancement, accessibilité (mouvement réduit), crédits.
