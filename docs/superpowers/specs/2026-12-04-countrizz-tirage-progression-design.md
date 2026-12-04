# Countrizz — tirage plus juste, difficulté par les voisins, progression (spec du 04/12/2026)

## Intention

Retours de l'utilisateur (04/12) : le hasard du pays suivant donne des enchaînements trop proches, les mêmes pays reviennent
d'une partie à l'autre, et les premières questions sont trop faciles (« France, Fidji, Bolivie, Kenya »). Il valide aussi
les idées proposées pour donner envie de revenir : collection de tampons, défi du jour, série récompensée, une ligne
d'information à la révélation, les sons.

Mesuré le 04/12 sur le tirage d'alors : enchaînement à moins de 1 500 km dans 6,2 % des cas ; aux trois premières
questions, 0,05 pays frontalier en moyenne parmi les trois leurres ; aucune mémoire d'une partie à l'autre. 39 pays sans
frontière terrestre, 18 à un seul voisin.

## Décisions de l'utilisateur

1. **Jamais un pays trop proche du précédent** : le pays suivant est à 2 000 km au moins du précédent, mesurés entre
   leurs frontières (corps principal ; liste `close` de `countries.json`), n'est pas son voisin terrestre ni de sa
   sous-région. *Révisé le 04/12 par l'utilisateur* : d'abord 1 500 km entre les centres des calottes, jugé non respecté
   (Japon–Russie : 4 250 km entre centres, 57 km entre bords), puis « mettre un minimum à 2 000 km ».
2. **Poids d'une partie à l'autre** : le téléphone retient, par mode, les pays déjà vus ; un pays vu récemment revient
   très peu, un pays jamais vu ou vu il y a longtemps revient normalement. **Revanche** : un pays raté revient plus tôt.
   Pas d'équilibrage par continent (déconseillé, accepté).
3. **Au moins un pays proche dans les réponses, dans les trois modes** — modifié par l'utilisateur : « 1 frontalier au
   départ […] à partir de la 3e bonne réponse 2 frontaliers, à partir de 4 bonnes réponses d'affilée 3 » :

   | Série de bonnes réponses en cours | Leurres « proches » | Autres leurres |
   |---|---|---|
   | 0 à 2 | 1 | 2 du même continent |
   | 3 | 2 | 1 du même continent |
   | 4 et plus | 3 | — |

   « Proche » = voisin terrestre, sinon le plus proche par la mer (distance entre contours, pas entre centres : Taïwan doit
   avoir la Chine). Repli si un niveau manque : continent, puis monde.
4. **Collection de tampons** : le passeport garde, d'une partie à l'autre et tous modes confondus, chaque pays réussi au
   moins une fois ; l'accueil affiche « Passeport : N / 197 » ; la fin dit combien de nouveaux tampons.
5. **Défi du jour** : les mêmes 10 pays et les mêmes réponses pour tout le monde (graine = date locale), le mode change
   chaque jour (Drapeaux, Pays, Capitales) ; une seule tentative par jour ; résultat partageable (une case par manche).
6. **Série récompensée** : points doublés à partir de 5 bonnes réponses d'affilée ; +2 s au chrono par bonne réponse.
7. **Une ligne d'information à la révélation** : le nombre d'habitants sous « Pays · capitale ».
8. **Sons** : générés sur le M6 (Woosh-Flow), écoutés par l'utilisateur avant tout branchement — lot séparé, après celui-ci
   (GO pour travailler sur le M6, licence CC BY-NC des poids à trancher).

## Conception

### Données (`countries.json`)

- `near: string[]` : tous les voisins terrestres, puis les pays les plus proches par la distance entre contours (Natural
  Earth 10 m, échantillonné), jusqu'à **4 au moins**, triés par distance. Calcul : `scripts/geodata/lib/proches.ts` (pur,
  testé), appelé par `build.ts` et par `npm run geodata:proches` qui ne touche qu'à ces champs du fichier existant.
- `population: number` : Banque mondiale SP.POP.TOTL **2024** (`data-src/population.json`, source et date dedans) ;
  manquants : Taïwan et Vatican par Natural Earth (POP_EST, 2019, dit dans le fichier), Kosovo = `XKX` de la Banque mondiale.

### Tirage (`game/draw.ts`, pur)

- `drawQuestion(all, asked: readonly string[], proches: 1 | 2 | 3, mode, lang, rng, opts?: { first?, poids? })`.
- Pays demandé : parmi les non demandés (et `first` d'abord, inchangé), hors trop proches du **dernier** demandé ; si plus
  rien, l'exclusion tombe. Tirage pondéré par `poids(cca3)` (1 partout sans mémoire).
- Leurres : `proches` pris au hasard dans `near`, le reste dans le continent, repli monde ; règles inchangées : quatre
  libellés distincts, jamais deux drapeaux jumeaux.
- `prochesPour(serie)` : 1 / 2 / 3 selon le tableau ; au défi, `prochesPour(numéro de manche)` (même échelle, mêmes
  questions pour tous).

### Mémoire (`game/memoire.ts`)

- Par mode, `countrizz:vus:<mode>` = `{ n, vus: { cca3: [t, raté 0|1] } }` ; `n` compte les réponses données dans ce mode.
- `poids` : 1 jamais vu ; sinon `a = n − t − 1` (réponses données depuis) ; raté et `a ≥ 20` → 0,6 ; sinon `max(0,005, min(1, (a / 150)²))`.
- La machine reçoit la mémoire au lancement de la partie (événement) et la tient dans son état (réducteur pur) ;
  `useGame` l'écrit à chaque réponse. Stockage absent ou illisible : mémoire vide, rien ne plante.

### Score et chrono (`game/rules.ts`, `game/clock.ts`)

- Bonne réponse : 10 points, **20** si la série après cette réponse atteint 5 ou plus ; +2 000 ms à la durée du chrono.
- HUD : « +10 » / « +20 » à la révélation, et « +2 s » près des secondes.
- Les records existants restent (barème plus généreux désormais : accepté avec la série récompensée).

### Collection (`game/collection.ts`)

- `countrizz:collection` = liste triée des cca3 réussis. Ajout à chaque bonne réponse (une partie quittée compte).
- Accueil : « Passeport : N / 197 » sous « Jouer ». Fin : « +K nouveaux tampons » quand K > 0.

### Défi du jour

- Jour = date locale `AAAA-MM-JJ` ; graine = hachage du jour ; mode = `MODES[jours depuis 2026-01-01 mod 3]`.
- Bouton du choix des modes « Défi du jour · <mode> » ; fait : « ✓ <score> pts », le toucher partage le résultat.
- Machine : `CHOOSE_DEFI { jour, mode, seed }` ; 10 manches au plus (le chrono de 60 s et ses bonus restent) ; pas de poids.
- Fin : pas d'entrée au top 10 du mode ; résultat dans `countrizz:defi` ; « Partager » et « Accueil » à la place de
  « Rejouer » ; texte : `Countrizz · Défi du 4 décembre · Drapeaux`, une case 🟩/🟥 par manche (⬜ non répondue), score.

### Révélation

- `RevealLabel` : seconde ligne « 2,4 M d'habitants » / « 2.4M people » (2 chiffres significatifs sous 10 M, entier au-dessus ;
  sous le million : « 9 600 habitants »).

## Hors champ

Sons (lot suivant), équilibrage par continent, scores en ligne, défi des jours passés.
