# Countrizz — trois niveaux : Facile, Normal, Difficile (31/12/2026)

## Pourquoi

Retour d'une joueuse, rapporté par l'utilisateur le 31/12 : « trouver un drapeau quand tu sais même pas de quel pays il
s'agit… c'est chaud ! Pareil pour la capitale… sur le mode facile je pense que tu devrais indiquer quel est le pays et on
doit trouver le drapeau ou la capitale. […] Pour trouver le pays, t'as qu'une info à trouver, alors que pour les autres il
faut d'abord trouver le pays avant d'imaginer son drapeau ou sa capitale… ça fait trop d'infos à chercher. »

Constat dans le code : en Drapeau et en Capitale, le pays n'était montré que par son contour sur le globe, aux deux niveaux.
Il fallait donc le reconnaître (première inconnue), puis retrouver son drapeau ou sa capitale (seconde inconnue). Le mode
Pays n'a qu'une inconnue. L'accueil annonce pourtant Drapeau ★, Pays ★★, Capitale ★★★.

## Décisions de l'utilisateur (31/12)

- « Est-ce qu'on peut faire un mode facile en intégrant les remarques ? »
- « Il faut 3 modes : un facile, un normal et un difficile. »

## Les trois niveaux

| | Facile (nouveau) | Normal (l'ancien Facile) | Difficile (inchangé) |
|---|---|---|---|
| Drapeau, Capitale | **le nom du pays est posé sur lui pendant la question** | pays à reconnaître | pays à reconnaître |
| Pays | **mauvaises réponses d'autres continents** | mauvaises réponses du continent du pays | voisins en piège |
| Mauvaises réponses, Drapeau et Capitale | du continent du pays, aucun voisin imposé | du continent du pays, aucun voisin imposé | 1 voisin, 2 à la 3e bonne réponse d'affilée, 3 dès la 4e |
| Vol entre pays | lent (6,3 à 9 s) | lent (6,3 à 9 s) | rapide (plafond 7,5 s) |

Chrono, points, tampons, mémoire des pays vus, pays « jamais trop près » : communs aux trois niveaux. Défi du jour :
inchangé, mêmes questions et mêmes règles pour tous.

## Mes choix (à valider par l'utilisateur)

- **Le Normal est l'ancien Facile, sans rien y changer** : mêmes questions pour une même graine. Le Facile est un niveau
  nouveau, placé en dessous.
- **Un seul levier sépare le Facile du Normal dans chaque mode.** En Drapeau et en Capitale, c'est le nom du pays (la
  demande de la joueuse). En mode Pays le nom est la réponse : sans autre levier, Facile et Normal y seraient identiques ;
  j'y mets des mauvaises réponses d'autres continents (Tchad, Pérou, Norvège, Laos). Jamais un voisin d'en face non plus
  (l'Espagne pour le Maroc, l'Indonésie pour la Papouasie-Nouvelle-Guinée), qui resterait un piège.
- **Le nom est un autocollant posé sur le pays**, celui de la révélation (« Pays · capitale », habitants), réduit au nom.
  Il apparaît à l'arrivée du vol, quand la grille s'active et que le chrono repart ; à la réponse, l'étiquette complète le
  remplace. La question garde son texte (« Quel est son drapeau ? ») : « son » désigne le pays étiqueté.
- **Jamais la capitale ni les habitants avant la réponse** : la capitale est la réponse du mode Capitale, et le reste de
  l'étiquette reste la récompense de la révélation.
- **Le nom se lit toujours en entier** : au-delà de 290 px (ou de la largeur de l'écran moins 40 px) il passe sur deux
  lignes, la boîte resserrée sur le texte ; près d'un bord, l'étiquette est recalée dans l'écran et sa pointe reste sur
  le pays ; sur un petit écran, elle est poussée sous le HUD plutôt que de mordre sur le chrono. Mesure : 6 noms sur 197
  dépassent un écran de 360 px sur une ligne (Saint-Vincent-et-les-Grenadines : 442 px).
- **Lecteur d'écran** : le nom est dit avant la question (« France. Quel est son drapeau ? »).
- **Boutons des niveaux** : Facile « Pays nommé, vol lent, sans piège » (Drapeau, Capitale) ou « Vol lent, réponses
  d'autres continents » (Pays) ; Normal « Vol lent, sans piège » ; Difficile « Vol rapide, voisins en piège ».

## Records et préférences : chacun garde ce qu'il a fait à ses règles

- **Tables de scores.** Le Difficile garde `countrizz:scores:<mode>` ; le Normal reprend `countrizz:scores:<mode>:facile`,
  la table de l'ancien Facile dont il a gardé les règles ; le Facile écrit `countrizz:scores:<mode>:debutant`. Aucun score
  n'est déplacé ni effacé.
- **Niveau marqué à l'ouverture.** Le choix des trois niveaux a sa clé (`countrizz:niveau3`). Sans choix encore : celui de
  l'ancienne clé (`countrizz:niveau`), où « facile » désignait les règles du Normal ; sinon Difficile pour qui a des records
  dans sa table ; sinon Facile. Un nouveau joueur voyait le Difficile marqué d'office : c'est maintenant le Facile.
- **Statistiques.** Les événements portent `niveau=facile|normal|difficile`. Avant cette version, `facile` désignait les
  règles du Normal : les comparer de part et d'autre de la mise en ligne n'a pas de sens.

## Approches considérées

1. **Trois niveaux dans l'état de la machine** (retenu, décision de l'utilisateur) : le type `Niveau` gagne `normal` ; le
   tirage, le globe, les scores et l'accueil le lisent déjà.
2. Changer le Facile existant sans troisième niveau (ma première proposition) : écartée par l'utilisateur ; elle enlevait
   à ceux qui aimaient l'ancien Facile leur niveau et leurs records.
3. Le nom dans la question (« Quel est le drapeau de la France ? ») : il faut l'article de chaque pays dans deux langues
   (de la France, du Japon, des Fidji, d'Haïti) ; les noms longs font passer la question sur deux lignes, ce qui déplace
   la grille et recadre le globe d'une question à l'autre. Écarté.
4. Le nom en indice au bout de quelques secondes : à mi-chemin, plus compliqué, et la joueuse demande une seule chose à
   trouver. Écarté.

## Non fait, à décider

- Les étoiles de l'accueil (Drapeau ★, Pays ★★, Capitale ★★★) sont justes en Facile ; en Normal et en Difficile, Drapeau
  demande toujours deux choses et Pays une seule.
- L'étiquette complète de la révélation (« Pays · capitale ») n'est ni recalée ni coupée en deux lignes : pour les noms
  les plus longs elle dépasse de l'écran d'un téléphone, comme avant.
