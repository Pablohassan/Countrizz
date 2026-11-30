# Countrizz — le passeport : effets de réponse et récapitulatif de fin

**Date** : 29/11/2026 · **Statut** : approuvé le 30/11/2026 · **Prototype validé** : `web/public/essai-effets/index.html`, onglet « B · Passeport » (essai jetable servi par le serveur de dev, non commité ; copie de référence `2026-11-29-countrizz-passeport-prototype.html` à côté de cette spec)

## Intention

Donner aux réponses un retour qui ait une vraie direction artistique, dans l'univers de Countrizz (le voyage, le globe, les cartes crème à contour noir) : chaque pays deviné ou raté laisse une trace, et la partie se termine sur un objet qu'on a envie de regarder — son passeport tamponné.

Choisi par l'utilisateur le 29/11 après trois tours de prototypes. Rejeté en chemin : effets « sobres » (« trop ennuyeux ») ; épingle + fil + étiquette de bagage ; passeport ouvert à chaque réponse (« lourd ») ; explosions en étoile derrière les mots (« un peu naze ») ; tampons flous (textes sous 8 px). Les lettres en pâte du style C plaisaient ; elles ne sont pas retenues ici.

## Objectifs

1. **À chaque réponse** (révélation), un tampon d'entrée du pays s'imprime **sur la carte**, en entier, **sans fond ni bulle**, à gauche ou à droite du pays (le côté le plus libre), **légèrement au-dessus** de lui.
   - juste : le tampon du pays, encre verte (ou une encre de la famille du pays) ;
   - raté : le même tampon en rouge, barré d'un « REFUSÉ » frappé par-dessus ; la bonne réponse est entourée au feutre jaune dans la grille ;
   - temps écoulé (question sans réponse) : « VISA EXPIRÉ » en violet.
   Il reste environ 1,2 s, puis file en tournant dans une **icône passeport du HUD**, dont le compteur de tampons monte. L'étoile « +10 » vole au score.
2. **En fin de partie**, l'écran s'assombrit, un grand passeport monte et s'ouvre : page d'identité (nom du joueur, mode, date, numéro, ligne codée façon MRZ), puis **un tampon par pays de la partie, dans l'ordre**, vert pour les trouvés et rouge « REFUSÉ » pour les ratés ; les pages se tournent ; un **sceau doré** pose le bilan (bonnes réponses / total, score).
3. **Papier et encre crédibles** : papier de sécurité (rosaces guillochées violettes et turquoise, ondes fines, grain, micro-texte, numéros de page, couture, épaisseur des pages) ; encre à densité inégale, sans flou (paramètres validés : filtre `encre2` du prototype).
4. **Un tampon par pays, pour les 197**, inspiré de la typologie des vrais tampons d'entrée : forme, langue et écriture locales, mot « entrée », aéroport principal. Demande explicite de l'utilisateur (« idéalement une reprise de vrais tampons de chaque pays »).

## Non-objectifs

- Les **sons** : étape suivante, calée sur ces animations (Woosh-Flow sur le Mac mini M6, chaque son écouté par l'utilisateur avant branchement).
- Feuilleter le passeport à la main (glisser les pages) : non, il se déroule seul ; un toucher accélère jusqu'au bilan.
- Garder les passeports des parties précédentes (collection) : plus tard.

## Anti-objectifs

- Le tampon ne doit **jamais couvrir le pays** ni la grille, ni rester assez longtemps pour gêner la manche suivante.
- Pas de copie de tampons officiels réels (photos de vrais passeports = données personnelles ; tampons = marques officielles) : on reprend la typologie, pas l'objet.
- Aucun texte de tampon sous ~8 px à l'écran (leçon du prototype : illisible et « flou » sur téléphone).
- Ne pas alourdir le démarrage (budget Fast 4G 1 300 ms, aujourd'hui 1 234 ms) : tout le code du passeport est chargé à la demande.

## Contraintes

- Les trois modes (Drapeau, Pays, Capitale) : le tampon est toujours celui du pays de la manche.
- Une partie se joue au temps : 10 à 30 pays, parfois plus. Le récapitulatif doit rester court : **6 tampons par double page** de passeport (3 par page), pages tournées vite (~250 ms par tampon, ~0,5 s par page), soit environ 2 s pour 10 pays et 6 s pour 30 ; un toucher saute au bilan.
- Téléphone d'abord (Pixel 9 de référence) ; `prefers-reduced-motion` : tampons posés sans vol, passeport ouvert directement.
- La révélation existante (étiquette « Pays · capitale », monument en papier derrière `?monuments`) garde sa place : le tampon évite l'étiquette comme le monument le fait (`GlobeHandle.eviter`).

## Approches envisagées

| | Approche | Pour | Contre |
|---|---|---|---|
| **A (recommandée)** | **Calque DOM + SVG** au-dessus du globe, comme le prototype ; tampons générés en SVG à partir d'une table de données par pays ; position calculée par `globe.project` sur la boîte du pays | Identique au prototype validé ; net à toutes les tailles ; textes dans toutes les écritures (polices système) ; pas de coût GPU | Le tampon ne suit pas la rotation du globe (inutile : il ne reste que 1,2 s pendant que la caméra est arrêtée) |
| B | Tampon peint **sur le globe** (décalcomanie WebGPU) | Collé à la Terre | Lourd ; textes non latins à rasteriser ; rien de mieux à l'œil sur 1,2 s |
| C | **Images** pré-rendues par pays (PNG/WebP) | Rendu figé, contrôlable à l'œil | 197 images × 3 encres à produire et télécharger ; moins net ; refaire une image pour corriger un mot |

## Conception (décidée avec l'utilisateur)

- Tampon sur la carte : côté le plus libre autour de la boîte projetée du pays, centre ~4 px au-dessus du bord haut du pays ; frappe en 250 ms (arrive à ×1,9, se plaque), petit choc d'écran, gouttes d'encre ; ombre sombre très fine pour lire sur l'imagerie satellite ; vol vers l'icône du HUD après 1,2 s.
- Icône passeport dans le HUD (entre le chrono et le score), compteur jaune ; série de 3 : vignette « ×3 de suite ! » sous l'icône.
- Passeport de fin : couverture violette aux dorures (globe, « PASSEPORT », « COUNTRIZZ ») ; page d'identité ; tampons dans l'ordre ; sceau doré du bilan ; confettis.

## À décider par le constructeur (mes choix, à vérifier)

- **Familles de tampons** : une douzaine de gabarits (Schengen avec cercle d'étoiles et code pays ; rond « police aux frontières » ; ovale ; rectangle à double filet ; hexagone ; japonais vertical…), remplis par pays depuis une table `tampons.json` : `famille`, `mots` (« entrée » dans la langue et l'écriture du pays), `lieu` (aéroport principal, code IATA), `encre`. Table produite par script (Wikidata pour l'aéroport et la langue), **relue** comme les phrases du mode Monuments.
- Polices des écritures locales : polices système (Hiragino, Noto, Geeza Pro…) ; repli latin si le glyphe manque.
## Décidé le 30/11 (réponses de l'utilisateur)

- **Le passeport remplace la carte crème de l'écran de fin** ; les boutons (Rejouer, Changer de mode, Scores) se placent **dessous** (« les boutons devraient se positionner dessous »). Titre « Temps écoulé ! » et ligne mode/joueur au-dessus ; score et bonnes réponses sur le sceau du bilan ; « Nouveau record » devient un tampon doré sur la page d'identité ; « ancien record » et « score non enregistré » en petit sous les boutons. Les boutons apparaissent dès l'ouverture du passeport (on peut rejouer sans attendre le bilan).
- **Mode Monuments (bêta)** : même tampon à la révélation, et son carnet de fin devient le passeport (« oui ça me paraît bien »).

## Tests

- Unitaires : placement du tampon (côté libre, au-dessus, jamais sur la boîte du pays ni sur la grille), pagination du récapitulatif (6 par double page), table des tampons complète pour les 197 pays.
- e2e : un tampon apparaît puis rejoint l'icône à chaque révélation ; le passeport de fin compte autant de tampons que de manches ; budget de démarrage inchangé (Fast 4G sous 1 300 ms).
- Visuel : captures agrandies au format du Pixel 9 (tampons lisibles), validées par l'utilisateur avant déploiement.
