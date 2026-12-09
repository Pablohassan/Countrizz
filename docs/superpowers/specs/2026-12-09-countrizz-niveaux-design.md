# Countrizz — deux niveaux par mode : Facile et Difficile (09/12/2026)

## Pourquoi

Retours de joueurs rapportés par l'utilisateur : les enfants et ceux qui sont « nuls en géo » trouvent le jeu dur mais
aiment les temps actuels ; tous les autres trouvent qu'on met trop de temps entre deux pays. Un seul mode progressif ne
contente personne : on sépare deux niveaux, au choix du joueur.

## Décisions de l'utilisateur (09/12)

| | Facile | Difficile |
|---|---|---|
| Vol entre pays | réglages actuels : vol cinématique 6,3 à 9 s (`COUNTRY_FLIGHT`, 04/12) | anciens réglages (19/10 → 04/12, commit `0d67bef`) : durée naturelle 1,5 à 3,5 s × zoom (1,1 à 3), plafond 6 s (`FLIGHT`) |
| Mauvaises réponses | aucun voisin imposé : même continent hors pays proches (tirage d'avant la 1.31) | difficulté progressive actuelle : 1 voisin, 2 à la 3e bonne réponse d'affilée, 3 dès la 4e (`prochesPour`) |
| Chrono, pays « jamais trop près », dézoom | inchangés | inchangés |

« On ajustera une fois mis en route » : les réglages du Difficile restent ceux d'aujourd'hui.

## Mes choix, approuvés tels quels (« oui ça me va go »)

- **Choix du niveau** comme pour Monuments : Drapeau, Pays ou Capitale, puis Facile ou Difficile à la place des modes ;
  « ‹ Retour » revient aux modes. Le dernier niveau choisi est retenu (préférence `countrizz:niveau`) : il est marqué sur
  son bouton, et le record affiché sur chaque mode est celui de ce niveau. Rejouer (fin, scores) garde le niveau joué.
- **Top 10 séparé** par mode et par niveau. Les scores existants (`countrizz:scores:<mode>`) restent la table du Difficile
  (joués avec voisins imposés) ; le Facile écrit `countrizz:scores:<mode>:facile`. L'écran des scores a un choix
  Facile / Difficile sous les onglets des modes ; la fin affiche « Pays · Facile ».
- **Collection de tampons et mémoire des pays vus** : communes aux deux niveaux.
- **Défi du jour** : inchangé (vol actuel, voisins selon le numéro de la manche, mêmes questions pour tous).
- **Monuments** : garde Enfant / Adulte.

## Approches considérées

1. **Niveau dans l'état de la machine** (retenu) : `niveau` voyage avec la partie ; le tirage et les commandes du globe le
   lisent. Rejouer, scores et e2e le voient.
2. Deux jeux de modes (« Pays facile », « Pays difficile ») : six boutons à l'accueil, tables et mémoires dédoublées.
   Écarté : encombre l'accueil, et la mémoire des pays vus doit rester commune.
3. Un réglage global dans « À propos » : écarté, le joueur ne le verrait pas au moment de jouer.

## Laissé à l'implémentation

Textes des boutons (Facile : « vol lent, sans piège » ; Difficile : « vol rapide, voisins en piège »), mise en page des
boutons de niveau (celle d'Enfant / Adulte), mise à jour des e2e qui choisissent un mode.
