# Countrizz — vol cinématique entre pays (04/12/2026)

**Intention.** Les vols entre pays étaient jugés trop rapides, avec trop peu de recul (retours joueurs du 30/11). L'essai du
30/11 (vol en trois temps : monter, tourner, descendre, vitesses de pointe bornées) a servi de garde-fou. Depuis le tirage du
04/12, deux pays successifs sont à plus de 1 500 km l'un de l'autre : l'utilisateur juge ces garde-fous inutiles et demande
de revenir au vol « cinématique » d'origine (van Wijk & Nuij : on recule en tournant, puis on plonge), en gardant une hauteur
minimale au recul.

**Décisions de l'utilisateur (essai sur téléphone, 04/12).**
- Vol de van Wijk d'origine, sans borne de vitesse.
- Durée : la naturelle (facteur de zoom de la spec zoom §3 compris) à **0,9** de sa vitesse, bornée à **[6,3 s ; 9 s]**.
- Hauteur minimale au point haut du recul : **3/4 de l'altitude de vue d'ensemble** (2,2 en portrait → 1,65).

**Réalisation.**
- `planFlight` : option `cinematic.minPeakAltitude`.
  - La durée = naturelle × `timeScale` × facteur de zoom, bornée à [minMs ; maxMs], sans le plafond `capMs`.
  - Si van Wijk culmine plus bas que le plancher, l'altitude est multipliée par un relèvement lissé : 1 aux deux bouts avec une pente nulle, et maximal là où van Wijk culmine, qui y porte le sommet au plancher.
  - Sinon, le trajet est inchangé.
- `CameraDirector` : option `countryFlight` (`COUNTRY_FLIGHT` dans `config.ts`), appliquée à `flyTo` seulement. La remontée à la vue d'ensemble, l'accueil et le recadrage gardent `FLIGHT`.
- Mouvement réduit : inchangé (coupe).

**Non-buts.** Le zoom au pincement pendant la question (essai du 30/11) n'en fait pas partie. *Ajouté ensuite le 04/12
à la demande de l'utilisateur* (« garder le dézoom uniquement, au pinch uniquement, 15 % possible ») : pendant la
question, rapprocher deux doigts recule la caméra de 15 % au plus, jamais de zoom avant, pas de molette ; retour au
cadrage en 800 ms doigts levés ou réponse donnée (`PINCH`, `CameraDirector.pinch`).

**Effets connus.**
- Sur les trajets vers les antipodes, van Wijk recule jusqu'à environ 3 fois la vue d'ensemble (6,9 rayons terrestres mesurés sur Vatican → Nouvelle-Zélande). C'est le comportement d'origine, que l'utilisateur a validé.
- Les vols, qui durent de 6,3 à 9 s au lieu de 1,5 à 6 s, allongent les e2e.
