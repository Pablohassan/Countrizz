# Countrizz — direction artistique sonore (04/12/2026, revue le 05/12)

Demande de l'utilisateur, après un premier lot jugé « trop basique » : « de meilleurs effets […] une vraie direction
artistique qui colle à ce qu'on voit dans le jeu ».

**Revue du 05/12, après écoute.** Toutes les notes (marimba, glockenspiel, bloc de bois accordé) sont rejetées : « je
déteste tous ces sons clairs, on dirait un vieux téléphone » ; la réponse juste et fausse « lassantes », à rendre « plus
discrètes et moins casse-tête » ; le vol « totalement raté ». Validés : tampon ADMIS (4), REFUSÉ (1), feutre (2),
ouverture du passeport, bouton (1) ; au 2e tour : juste 2 (coche courte), faux 2 (gomme), série 3 (lu : cartes +
confettis, à confirmer), bonus, chrono 2 (horloge), vol 3 (léger), page 2. Nouvelle demande : un son pour l'animation de démarrage.

## Ce qu'on voit, donc ce qu'on entend

Le jeu superpose trois couches visuelles. **Tout ce qui s'entend est un objet ou de l'air** : aucune note, aucun bip,
aucun carillon. Référence : *Unpacking* (Witch Beam), des bruitages réels serrés et tactiles sous une image stylisée.

| Couche visuelle | Ce qu'elle montre | Famille sonore | Comment |
|---|---|---|---|
| **La papeterie du voyageur** | tampons encreurs (ADMIS, REFUSÉ), passeport, feutre jaune, avion en papier, autocollants | **Bruitages réels**, de près, secs : caoutchouc, encre, papier, carton, feutre | Woosh-Flow (texte → son), prises triées, recadrées sur leur attaque |
| **L'interface** (réponse, série, record, bonus, chrono, boutons) | boutons violets, jaune `#f7dc6f`, police Chango | **Les objets du bureau du voyageur**, discrets : coche au feutre, gomme, liasse tapée, cartes battues, horloge | Woosh-Flow ; un seul geste par son, découpé dans la prise (`attaques()`) |
| **Le ciel et le globe** ; **l'intro en pâte à modeler** | Terre photoréaliste, vol de la caméra ; Terre en pâte qui tombe et s'écrase | **De l'air qui bouge** ; **de la pâte et des petits objets** | souffles synthétiques (`souffle.py` : filtre qui balaie, Doppler, écho du sol), coups de pâte et pops réels |

## Règles

1. **Pas de note.** Le sens vient du geste : juste = un geste qui conclut (coche, pastille posée) ; faux = un geste mat
   et bas (tape sourde, coup de gomme), jamais un reproche.
2. **Discret.** Réponse juste −9 dB, fausse −10 dB : sous le tampon (−3 dB), qui reste le geste fort de la révélation.
3. **Court** : réponse < 0,4 s ; tic du chrono < 0,2 s.
4. **Hiérarchie des niveaux** (crête) : tampon −3 ; record −4 ; feutre −6 ; série −6 ; juste −9 ; faux −10 ; bonus −10 ;
   bouton −10 ; vol −12 ; tic −14. L'utilisateur réglera à l'oreille.
5. **Pas de répétition à l'identique** : bruitages lus à ±0,5 demi-ton et ±1,5 dB au hasard (rien n'est accordé : la
   hauteur au hasard est permise partout).
6. **Téléphone d'abord** : passe-haut 160 Hz, creux de 2 dB vers 4,5 kHz, crête −1 dBFS, aucune queue de silence ;
   mono, 48 kHz ; à vérifier avec le filtre « haut-parleur de téléphone » de la page d'écoute.
7. **Un souffle bouge** : un bruit qui monte et descend en volume n'est pas un souffle ; le filtre balaie, la hauteur
   glisse (Doppler), l'écho du sol fait le « whoosh ».

## Les sons

| Moment du jeu | Son | Recette |
|---|---|---|
| Réponse juste | `juste` (à choisir parmi 4) | coche au feutre · coche courte · pastille collée du pouce · bille de bois dans un bol |
| Réponse fausse | `faux` (à choisir parmi 4) | tape sur un carton · deux coups de gomme · papier froissé · tape sourde + gomme |
| Tampon ADMIS | `tampon-4` ✔ | coup de tampon réel, recadré sur l'attaque |
| Tampon REFUSÉ | `refuse-1` ✔ | le même coup, plus lourd (−2,5 demi-tons), plus sec |
| Feutre (entoure la bonne réponse) | `feutre-2` ✔ | feutre qui trace une boucle |
| Série ×3 / ×5 / record | `serie3`, `serie5`, `record` | liasse tapée sur le bureau · cartes battues · cartes + confettis |
| Bonus (+2 s, +20) | `bonus` | bouton de chronomètre |
| Chrono, 5 dernières s | `tic-1/2` ou `tic-3/4` | tic et tac d'une horloge, ou d'une montre |
| Boutons | `bouton-1` ✔ | clic de carton épais |
| Vol entre pays (6,3 à 9 s) | `vol` | **24/12 : petit monomoteur à hélice qui décolle** (choix de l'utilisateur après écoute de jets, bimoteur, moteur en étoile et d'enregistrements Woosh montés) : moteur synthétisé explosion par explosion (`web/scripts/sons/vol_helice.py`, variante `helice-a-pic`), pleins gaz avec un petit pic de régime (+12 %) puis stabilisé, l'avion s'éloigne, pétarades à la réduction des gaz, repasse au plus près à l'arrivée. Avant : souffle « avion en papier » (05/12), jugé « ne ressemble pas au décollage d'un avion » ; une hélice régulière (16/12) jugée « artificielle » |
| Fin : passeport | `passeport-ouvre` ✔, `page`, `sceau` | couverture, page tournée, gros tampon du bilan |
| Animation de démarrage (19,8 s) | `intro` (à choisir parmi 2) | façon film d'animation, calée sur les formules de `src/intro/timeline.ts`, sans fond continu : la Terre qui arrive s'entend (grondement, ou sifflet de chute en version cartoon) et grossit avec sa vitesse, silence de 50 ms, impact en quatre couches (choc, pâte écrasée, grave, poussière), petite retombée à 4,02 s, ondulation de la pâte (gelée ou boing piloté par la courbe d'écrasement) ; lettres qui sonnent à leur taille, hauteur qui monte ; bille sur Paris qui tremble, frontière, drapeau, bulles. Retours du 05/12 sur la 1re version : « souffle permanent », impact « pas assez puissant », « manque de synchro » |

## Contrainte de l'intro

L'intro démarre au chargement, avant tout geste : les navigateurs (Safari toujours, Chrome hors appli installée)
**bloquent le son sans geste de l'utilisateur**. Options à trancher par l'utilisateur : le son ne part qu'au premier
toucher, calé sur l'instant de la vidéo (on entend la suite) ; ou un écran « toucher pour commencer » avant l'intro.

## Hors champ

Musique de fond ; voix. Le branchement (Web Audio, préchargement, volume, coupure) vient après le choix des sons.

## Licence

Bruitages : Woosh-Flow (Sony AI), poids CC BY-NC 4.0 — crédit dans les mentions ; décision de l'utilisateur (04/12) :
regénérer avec un modèle libre si l'appli devient payante. Souffles : synthèse maison, sans licence tierce.
