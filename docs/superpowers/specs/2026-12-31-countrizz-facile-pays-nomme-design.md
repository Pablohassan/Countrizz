# Countrizz — Facile : le pays est nommé en Drapeau et en Capitale (31/12/2026)

## Pourquoi

Retour d'une joueuse, rapporté par l'utilisateur le 31/12 : « trouver un drapeau quand tu sais même pas de quel pays il
s'agit… c'est chaud ! Pareil pour la capitale… sur le mode facile je pense que tu devrais indiquer quel est le pays et on
doit trouver le drapeau ou la capitale. […] Pour trouver le pays, t'as qu'une info à trouver, alors que pour les autres il
faut d'abord trouver le pays avant d'imaginer son drapeau ou sa capitale… ça fait trop d'infos à chercher. »

Constat dans le code : en Drapeau et en Capitale, le pays n'était montré que par son contour sur le globe, aux deux niveaux.
Il fallait donc le reconnaître (première inconnue), puis retrouver son drapeau ou sa capitale (seconde inconnue). Le mode
Pays n'a qu'une inconnue. L'accueil annonce pourtant Drapeau ★, Pays ★★, Capitale ★★★.

Demande de l'utilisateur : « est-ce qu'on peut faire un mode facile en intégrant les remarques ? »

## Ce qui change

| | Facile | Difficile | Défi du jour |
|---|---|---|---|
| Drapeau | **le nom du pays est posé sur lui pendant la question** | inchangé | inchangé |
| Capitale | **le nom du pays est posé sur lui pendant la question** | inchangé | inchangé |
| Pays | inchangé (le nom est la réponse) | inchangé | inchangé |

Le reste du Facile ne bouge pas : vol lent (6,3 à 9 s), aucun voisin imposé parmi les réponses, chrono, points, tampons.

## Mes choix (à valider par l'utilisateur)

- **Le Facile existant change, pas de troisième niveau.** Le Facile a été créé le 09/12 pour « les enfants et ceux qui sont
  nuls en géo » ; le retour dit qu'il reste trop dur dans deux modes sur trois.
- **Le nom est un autocollant posé sur le pays**, celui de la révélation (« Pays · capitale », habitants), réduit au nom.
  Il apparaît à l'arrivée du vol, quand la grille s'active et que le chrono repart ; à la réponse, l'étiquette complète le
  remplace. La question garde son texte (« Quel est son drapeau ? ») : « son » désigne le pays étiqueté.
- **Jamais la capitale ni les habitants avant la réponse** : la capitale est la réponse du mode Capitale, et le reste de
  l'étiquette reste la récompense de la révélation.
- **Le nom se lit toujours en entier** : au-delà de 290 px (ou de la largeur de l'écran moins 40 px) il passe sur deux
  lignes, la boîte resserrée sur le texte ; près d'un bord, l'étiquette est recalée dans l'écran et sa pointe reste sur
  le pays ; sur un petit écran, elle est poussée sous le HUD plutôt que de mordre sur le chrono. Mesure : 6 noms sur 197 dépassent un écran de 360 px sur une ligne (Saint-Vincent-et-les-Grenadines : 442 px).
- **Lecteur d'écran** : le nom est dit avant la question (« France. Quel est son drapeau ? »).
- **Bouton du niveau** : en Drapeau et en Capitale, le Facile annonce « Pays nommé, vol lent, sans piège » ; en Pays il
  garde « Vol lent, sans piège ».
- **Records** : la table du Facile (`countrizz:scores:<mode>:facile`) est gardée telle quelle. Les records Drapeau et
  Capitale d'avant ont été faits sans le nom : ils seront plus faciles à battre.
- **Défi du jour** : inchangé, mêmes questions et mêmes règles pour tous.

## Ajout hors demande, dans un commit à part

**Niveau marqué pour un nouveau joueur.** Sans choix encore, le niveau marqué (contour jaune, record affiché sur les modes)
était Difficile, « le niveau des records d'avant les niveaux » (09/12). Un joueur qui n'a aucun record voyait donc le
Difficile mis en avant à sa première partie. Désormais : Difficile seulement pour qui a déjà des records dans sa table,
Facile pour un nouveau joueur. Le niveau choisi reste retenu comme avant.

## Approches considérées

1. **Autocollant sur le pays** (retenu) : aucune mise en page à changer, la grille et la zone libre du globe gardent leur
   place ; le regard du joueur est déjà sur le pays à l'arrivée du vol ; le nom reste lié à la forme et à la place du pays,
   ce que le jeu veut faire apprendre.
2. Le nom dans la question (« Quel est le drapeau de la France ? ») : il faut l'article de chaque pays dans deux langues
   (de la France, du Japon, des Fidji, d'Haïti) ; les noms longs font passer la question sur deux lignes, ce qui déplace
   la grille et recadre le globe d'une question à l'autre. Écarté.
3. Un troisième niveau « Découverte » sous le Facile : un bouton et un top 10 de plus par mode, et le Facile reste trop dur.
   Écarté, à reprendre si l'utilisateur veut garder le Facile actuel.
4. Le nom en indice au bout de quelques secondes : à mi-chemin, plus compliqué, et la joueuse demande une seule chose à
   trouver. Écarté.

## Non fait, à décider

- Les étoiles de l'accueil (Drapeau ★, Pays ★★, Capitale ★★★) sont justes en Facile depuis ce changement ; en Difficile,
  Drapeau demande toujours deux choses et Pays une seule.
- L'étiquette complète de la révélation (« Pays · capitale ») n'est ni recalée ni coupée en deux lignes : pour les noms
  les plus longs elle dépasse de l'écran d'un téléphone, comme avant.
