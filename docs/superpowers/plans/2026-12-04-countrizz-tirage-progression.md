# Tirage et progression — plan d'implémentation

> Exécution : en ligne dans la session (pas d'agents, consigne de l'utilisateur), TDD, worktree `.superpowers/wt-tirage`
> (branche `tirage`, depuis `newcountri`), les essais non commités du dépôt principal restent hors de ce travail.

**Spec :** `docs/superpowers/specs/2026-12-04-countrizz-tirage-progression-design.md`

## Contraintes globales

- Valeurs : 1 500 km ; proches 1 / 2 / 3 aux séries 0–2 / 3 / ≥4 ; `near` ≥ 4 ; poids `(a/150)²` plancher 0,005, revanche
  0,6 dès `a ≥ 20` ; ×2 dès la série 5 ; +2 000 ms ; défi 10 manches, modes tournants depuis 2026-01-01.
- Réducteur pur ; tout stockage passe par `KeyValueStorage` et survit à un stockage absent, refusé ou corrompu.
- Budget de démarrage : `countries.json` grossit (near, population) — à remesurer (`budget:local`).

## Points d'attention (non couverts par la logique pure)

1. Un pays dont tous les candidats sont exclus (fin de partie longue) : l'exclusion de distance tombe, jamais d'erreur.
2. Mémoire corrompue (JSON faux, valeurs non numériques) : ignorée.
3. Défi joué, puis page rechargée le même jour : bouton « fait », pas de seconde tentative.
4. Défi lancé avant minuit, fini après : le résultat reste au jour de départ.
5. e2e qui supposaient un tirage précis par graine : à recaler sans affaiblir ce qu'ils vérifient.

## Tâches

1. **Données** — `scripts/geodata/lib/proches.ts` (`prochesDe(contours, voisins, min=4)`), `fetch-population.ts`,
   `data-src/population.json`, `proches.ts` (script), appel dans `build.ts`, `CountryRecord.near/population`, tests unitaires
   et tests `data` (197 pays, `near` ≥ 4, voisins en tête, TWN→CHN, population > 0).
2. **Tirage** — `prochesPour`, `drawQuestion` (signature ci-dessus) : tests d'abord (aucun enchaînement < 1 500 km ni voisin
   ni même sous-région sur 2 000 tirages ; nombre de proches par niveau ; repli ; poids respectés ; défi identique à graine égale).
3. **Mémoire** — `memoire.ts` (`memoireVide`, `poids`, `noter`, `ouvrirMemoires(storage)`), tests.
4. **Règles et machine** — `pointsPour(serie)`, `addTime`, machine : mémoire dans l'état, `CHOOSE_DEFI`, fin à 10 manches,
   bonus ; tests de la machine.
5. **Collection et branchement** — `collection.ts`, `useGame` (écritures mémoire et collection, nouveaux tampons),
   accueil et fin ; tests.
6. **Défi : interface et partage** — `defi.ts` (jour, graine, mode, texte de partage, résultat stocké), bouton, fin.
7. **Révélation** — `habitants(n, lang)` et seconde ligne de l'étiquette.
8. **Vérification** — `npm run check`, e2e locaux, budget, captures au format téléphone envoyées à l'utilisateur.
