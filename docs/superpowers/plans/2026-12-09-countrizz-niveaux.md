# Niveaux Facile / Difficile — plan

> Exécution : en ligne, dans cette session (préférence de l'utilisateur : pas d'agents). Cases à cocher.

**Goal :** chaque mode classique se joue en Facile ou en Difficile.
**Architecture :** `Niveau` dans l'état de la machine ; le tirage, le vol et les scores le lisent ; l'accueil le choisit.
**Spec :** `docs/superpowers/specs/2026-12-09-countrizz-niveaux-design.md`

## Global Constraints

- Facile : `COUNTRY_FLIGHT` (6,3–9 s) ; 0 leurre proche imposé. Difficile : `FLIGHT` (1,5–3,5 s × zoom, ≤ 6 s) ; `prochesPour(série)`.
- Défi du jour inchangé : `COUNTRY_FLIGHT`, `prochesPour(numéro de manche)`.
- Scores Difficile = clés existantes `countrizz:scores:<mode>` ; Facile = `countrizz:scores:<mode>:facile`.

## Review Focus

1. Rejouer depuis la fin ou les scores garde le bon niveau (pas de retour silencieux au Difficile).
2. Un ancien top 10 apparaît en Difficile, rien en Facile.
3. Le défi du jour ne prend pas le vol rapide.
4. Le Facile en mode Drapeau garde l'exclusion des drapeaux jumeaux et quatre réponses distinctes avec 0 proche.
5. « ‹ Retour » depuis le choix du niveau revient aux modes, pas à l'accueil.

### Task 1 : tirage et machine
- [ ] `Proches = 0|1|2|3` ; test : `drawQuestion(..., 0, ...)` sur 5 000 graines → aucun leurre dans `target.near`, 4 libellés distincts.
- [ ] `type Niveau = 'facile' | 'difficile'` (`types.ts`) ; `GameState.niveau: Niveau | null` (null : défi) ; `CHOOSE_MODE`
  et `REPLAY` portent `niveau` (REPLAY : celui de l'état sinon) ; tests : Facile → 0 proche quelle que soit la série,
  Difficile → `prochesPour(série)`, REPLAY garde le niveau, défi → `niveau: null`.

### Task 2 : vol selon le niveau
- [ ] `CameraDirector.flyTo(target, { rapide?: boolean })` : rapide → sans `countryFlight` ; test : Japon rapide ≤ 6 s, sinon ≥ 6,3 s.
- [ ] `GlobeController.flyTo(rec, opts?)`, `GlobeHandle.flyTo(rec, opts?)` ; `globeCommands` met `rapide` sur `fly`
  (niveau Difficile) ; test dans `globeCommands.test.ts`.

### Task 3 : scores par niveau
- [ ] `ScoreBook.read(mode, niveau = 'difficile')`, `write(mode, list, niveau = 'difficile')` ; tests : clés, ancienne table = Difficile.
- [ ] `finishGame(book, mode, niveau, …)` ; `GameResult.niveau` ; `useGame` passe `state.niveau ?? 'difficile'`… sauf défi (hors top 10).

### Task 4 : accueil, scores, fin, textes
- [ ] i18n `level: { easy, hard, easySub, hardSub }` FR/EN ; Home : choix du niveau après un mode classique, dernier
  niveau marqué, record du niveau retenu ; `bestScores(book, niveau)` ; préférence `countrizz:niveau`.
- [ ] ScoresScreen : choix Facile / Difficile (`initialNiveau`), `onReplay(mode, niveau)` ; EndScreen : « Pays · Facile ».
- [ ] tests de rendu (Home, screens).

### Task 5 : e2e, vérification, handoff
- [ ] helpers e2e : choisir un niveau après le mode ; un test e2e : Difficile → vol < 6,3 s, Facile ≥ 6,3 s (`window.__game`).
- [ ] `npm run check`, e2e locaux concernés ; HANDOFF ; commit.
