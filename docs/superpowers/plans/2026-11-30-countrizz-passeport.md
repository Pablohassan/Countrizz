# Le passeport — plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** À chaque révélation, le tampon d'entrée du pays s'imprime sur la carte à côté du pays puis file dans un passeport du HUD ; en fin de partie, le passeport tamponné remplace la carte de fin, boutons dessous ; idem dans le mode Monuments.

**Architecture:** Calque DOM + SVG au-dessus du globe (approche A de la spec), comme le prototype validé. Les tampons sont des SVG générés par gabarits (une douzaine de familles) à partir d'une table `tampons.json` des 197 pays ; l'encre et le papier sont des filtres/motifs SVG partagés. Le passeport de fin est chargé à la demande.

**Tech Stack:** React 19 + TypeScript, Vite, vitest (projet `unit`), Playwright (`e2e:local`, `budget:local`), Web Animations API.

**Spec:** `docs/superpowers/specs/2026-11-29-countrizz-passeport-design.md` — prototype de référence : `docs/superpowers/specs/2026-11-29-countrizz-passeport-prototype.html` (onglet « B · Passeport » ; fonctions `DESSINS`, `tamponPays`, `tamponCarte`, `guilloche`, `papier`, filtre `encre2`, `P2.fin`).

## Global Constraints

- Budget de démarrage Fast 4G : médiane ≤ 1 300 ms (`npm run budget:local`) ; tout le code du passeport hors du fichier `main` (chargé par `import()`), et **sans nouveau point d'entrée dynamique vers un module déjà chargé ailleurs** (leçon du 28/11 : +240 ms).
- Aucun texte de tampon sous ~8 px à l'écran (Pixel 9, 412 × 915).
- Le tampon ne couvre jamais la boîte écran du pays, la grille de réponses, le HUD ni l'étiquette « Pays · capitale ».
- Pas de copie de tampons officiels : typologie seulement (forme, langue, mot « entrée », aéroport).
- Trois modes (Drapeau, Pays, Capitale) et mode Monuments ; textes d'interface FR et EN (fichiers `src/i18n`).
- `prefers-reduced-motion: reduce` : tampons posés sans frappe ni vol, passeport ouvert directement.
- Encre : filtre `encre2` du prototype tel quel (densité `.7 … .52`, grain `-3 … 2.95`, déplacement `1.1`, **sans flou**).
- Révélation : `REVEAL_MS = 1500` ; frappe au début, envol à +1 200 ms (le vol finit pendant le départ de la manche suivante).

## Review Focus

1. **Grand pays qui remplit l'écran** (Russie, Canada, Brésil) : pas de côté libre → le tampon se réduit (échelle ≥ 0,75) au-dessus, ou ne s'imprime pas et le compteur monte quand même. Test dans la tâche 3.
2. **Pays minuscule ou au limbe** (Vatican, Monaco, pays à moitié derrière l'horizon) : emprise vide ou d'un seul point → boîte de repli autour de `rec.beacon` projeté (± 20 px). Test dans la tâche 3.
3. **Partie de 30 pays et plus** : le passeport pagine (3 par page, 6 par double page), un toucher saute au bilan, les boutons sont utilisables avant la fin de l'animation. Tests dans la tâche 5.
4. **Écritures non latines sans police sur l'appareil** : le mot local est doublé de sa forme latine sur le tampon, jamais seul. Test dans la tâche 1.
5. **Partie à zéro manche répondue** (temps écoulé pendant la première question) : passeport avec la seule page d'identité, sceau « 0/0 », boutons présents. Test dans la tâche 5.

---

### Task 1: Gabarits de tampons

**Files:**
- Create: `web/src/ui/passeport/tampon.ts`
- Test: `web/src/ui/passeport/tampon.test.ts`

**Interfaces:**
- Produces:
  - `type Famille = 'schengen' | 'police' | 'ovale' | 'double' | 'hexagone' | 'coins' | 'vertical' | 'arrondi'`
  - `interface TamponDef { famille: Famille; titre: string; mot: string; motLatin: string; lieu: string; code?: string; encre: string }` — `titre` : autorité/pays dans la langue locale ; `mot` : « entrée » local ; `motLatin` : sa forme latine (ENTRY, ENTRADA…) ; `lieu` : « AÉROPORT · IATA » ; `code` : lettres Schengen.
  - `tamponSvg(def: TamponDef, o: { manche: number; date: Date; etat: 'admis' | 'refuse' }): string` — SVG en `currentColor`, viewBox centré, largeur 100 à 124.
  - `visaExpireSvg(lang: Lang): string`

- [ ] **Step 1: tests** — pour chaque famille : le SVG contient `def.titre`, `def.motLatin`, `def.lieu`, la date `jj.mm.aa`, `MANCHE n` (ou le numéro de série) ; `etat: 'refuse'` ajoute `REFUSÉ` ; famille `schengen` contient 12 étoiles et `def.code` ; un `def.mot` non latin (`'دخول'`) est toujours accompagné de `def.motLatin` ; aucune taille de police < 6 dans le SVG (×0,74 à l'écran ≥ ~4,5 px pour les mentions secondaires, ≥ 8 px pour `motLatin` : taille ≥ 11).
- [ ] **Step 2:** `npx vitest run --project unit src/ui/passeport/tampon.test.ts` → échec (module absent).
- [ ] **Step 3:** porter les dessins du prototype (`DESSINS.schengen`, `bresil`→`police`, `kenya`→`ovale`, `vietnam`→`double`, `mexique`→`coins`, `perou`→`arrondi`, `japon`→`vertical`, et l'hexagone de `visa('expire')`) en gabarits paramétrés par `TamponDef` ; polices `'Arial Narrow','Roboto Condensed','Helvetica Neue',Arial,sans-serif` (700) et `'Courier New',monospace` pour la date ; « REFUSÉ » = cadre incliné de −14° frappé par-dessus (comme `tamponPays(…, true)`).
- [ ] **Step 4:** tests au vert.
- [ ] **Step 5:** commit `passeport : gabarits de tampons (8 familles)`.

### Task 2: La table des 197 tampons

**Files:**
- Create: `web/scripts/tampons/generer.ts` (script, `npm run tampons`), `web/scripts/tampons/mots-entree.json` (langue → `{ mot, motLatin }`, écrit à la main), `web/src/ui/passeport/tampons.json` (sortie), `web/scripts/tampons/README.md`
- Modify: `web/package.json` (script `tampons`)
- Test: `web/src/ui/passeport/tampons.test.ts`

**Interfaces:**
- Consumes: `TamponDef`, `Famille` (tâche 1)
- Produces: `tamponDe(cca3: string): TamponDef` dans `web/src/ui/passeport/tampons.ts` (repli : famille `police`, titre = nom anglais du pays, mot `ENTRY`).

- [ ] **Step 1: tests** — `tampons.json` a une entrée pour chacun des 197 `cca3` de `public/data/countries.json` ; chaque entrée a `famille` valide, `motLatin` et `lieu` non vides ; les 29 pays Schengen sont en `schengen` avec un `code` ; `JPN`, `CHN`, `KOR`, `TWN` en `vertical`.
- [ ] **Step 2:** échec attendu.
- [ ] **Step 3:** script : Wikidata (une requête par seconde, réponses en `.cache`, comme `scripts/monuments`) — langue officielle (P37) → `mots-entree.json` ; aéroport : élément avec code IATA (P238) desservant la capitale (P931), sinon le plus grand du pays ; famille par règle (Schengen → `schengen` ; Asie de l'Est → `vertical` ; monde arabe → `double` ; Amérique latine → `coins`/`arrondi` ; Afrique → `ovale`/`police` ; sinon `police`/`hexagone`, alternés par `cca3` pour varier) ; encre parmi `#1b7a3a #1d5fa8 #7a2f8f #2b6b5a`. Le script écrit aussi `rapport-tampons.md` (pays sans aéroport trouvé, langue sans mot).
- [ ] **Step 4:** tests au vert ; **relecture** : envoyer `rapport-tampons.md` et une planche des 197 tampons à l'utilisateur (comme les phrases du mode Monuments) avant de continuer.
- [ ] **Step 5:** commit `passeport : tampons des 197 pays (script, table relue)`.

### Task 3: Emprise du pays à l'écran et placement du tampon

**Files:**
- Create: `web/src/ui/passeport/emprise.ts`, `web/src/ui/passeport/placer.ts`
- Test: `web/src/ui/passeport/placer.test.ts`

**Interfaces:**
- Produces:
  - `interface Rect { x0: number; y0: number; x1: number; y1: number }`
  - `empriseEcran(globe: GlobeHandle, rec: CountryRecord): Promise<Rect>` — texels « dedans » du patch SDF projetés (algorithme d'`empreinte` de `EssaiAutocollant.tsx`, sans la grille), boîte englobante ; repli `beacon` projeté ± 20 px si aucun texel visible.
  - `placerTampon(pays: Rect, taille: { w: number; h: number }, zone: Rect, obstacles: Rect[]): { cx: number; cy: number; echelle: number; rot: number } | null`

- [ ] **Step 1: tests de `placerTampon`** — côté le plus libre choisi (pays à droite de l'écran → tampon à gauche, `rot` < 0 ; à gauche → à droite, `rot` > 0) ; `cy` = `pays.y0 − 4` (borné à la zone) ; la boîte du tampon (× `echelle`) n'intersecte ni `pays`, ni aucun obstacle, et reste dans `zone` ; pays de 380 px de large dans un écran de 412 → tampon centré au-dessus, `echelle` ≥ 0,75, ou `null` si rien ne tient ; minuscule pays (boîte de 4 × 4 px) → tampon à côté, échelle 1.
- [ ] **Step 2:** échec attendu.
- [ ] **Step 3:** candidats dans l'ordre : côté libre, autre côté, au-dessus centré ; chacun à l'échelle 1 puis 0,75 ; premier qui tient.
- [ ] **Step 4:** tests au vert.
- [ ] **Step 5:** commit `passeport : emprise du pays et placement du tampon`.

### Task 4: Le tampon de la révélation et le passeport du HUD

**Files:**
- Create: `web/src/ui/passeport/TamponCarte.tsx`, `web/src/ui/passeport/Encre.tsx` (défs SVG `encre2` et `grain-papier`, montées une fois), `web/src/ui/passeport/passeport.css`, `web/src/ui/Feutre.tsx`
- Modify: `web/src/ui/Hud.tsx` (prop `passeport?: number` → `.hud-pp` entre le chrono et le score, compteur jaune), `web/src/ui/GameScreen.tsx`, `web/src/ui/game.css`, `web/src/i18n/{fr,en,types}.ts` (`passport.refused`, `passport.expired`, `passport.streak` : « ×3 de suite ! » / « 3 in a row! »)
- Test: `web/e2e/passeport.spec.ts`

**Interfaces:**
- Consumes: `tamponSvg`, `tamponDe`, `empriseEcran`, `placerTampon`
- Produces: `<TamponCarte globe rec etat manche lang obstacles onArrive />` (`etat: 'admis' | 'refuse' | 'expire'`, `obstacles: Rect[]`, `onArrive(): void` appelé quand le tampon touche `.hud-pp`) ; `<Feutre cible={HTMLElement} />` (cercle tracé à la main autour d'un bouton, `cercleMain` du prototype).

- [ ] **Step 1: e2e** (`?graine=13`, `?revelation=6000`) : après une bonne réponse, `.tampon-carte` visible, sa boîte n'intersecte ni la grille ni l'étiquette ; puis `.hud-pp b` passe de `n` à `n + 1` ; après une mauvaise réponse, le tampon contient `REFUSÉ` et `.feutre` entoure `.reponse--ok` ; trois bonnes réponses de suite → `.hud-serie` « ×3 de suite ! ».
- [ ] **Step 2:** `npm run e2e:local -- e2e/passeport.spec.ts` → échec.
- [ ] **Step 3:** `GameScreen` monte `<TamponCarte>` à la révélation (`key={state.flight}`), obstacles = grille, HUD, rectangle de l'étiquette ; compteur HUD = `tally.rounds.length − (révélation en cours et pas encore arrivé ? 1 : 0)` ; frappe 250 ms (×1,9 → ×1), gouttes d'encre, envol à +1 200 ms (560 ms, vers `.hud-pp`) ; ombre `drop-shadow(0 0 1.2px rgba(0,0,0,.9)) drop-shadow(1px 2px 1px rgba(0,0,0,.55))` ; encres de la carte : `#35d05c` (admis), `#ff4b3e` (refusé), `#c3a2ff` (expiré). `TamponCarte` et `Feutre` sont chargés avec le code du jeu (pas d'`import()` d'un module déjà dans `GlobeView`).
- [ ] **Step 4:** e2e au vert ; `npm run check` au vert.
- [ ] **Step 5:** commit `passeport : tampon sur la carte à la révélation, passeport du HUD`.

### Task 5: Le passeport de fin

**Files:**
- Create: `web/src/ui/passeport/Passeport.tsx`, `web/src/ui/passeport/papier.ts`, `web/src/ui/passeport/paginer.ts`
- Test: `web/src/ui/passeport/paginer.test.ts`, `web/e2e/passeport.spec.ts` (suite)

**Interfaces:**
- Consumes: `tamponSvg`, `tamponDe`, `Encre`
- Produces:
  - `paginer<T>(items: T[], parPage: number): T[][]`
  - `guilloche(w: number, h: number, graine: number): string` (url CSS, guillemets simples, SVG à guillemets doubles — leçon du prototype)
  - `<Passeport rounds={Round[]} records lang name mode date score correct total record onFini? />` — export par défaut, chargé par `lazy(() => import('./passeport/Passeport'))`.

- [ ] **Step 1: tests** — `paginer` : 0 → `[]`, 7 par 3 → `[[3],[3],[1]]` ; e2e : partie courte (`&partie=8000`) → `.passeport .pp-tampon` compte `rounds.length` tampons, autant de `.refuse` que de manches ratées ; un toucher sur le passeport → sceau présent en < 300 ms ; partie à 0 manche → page d'identité + sceau `0/0`.
- [ ] **Step 2:** échec attendu.
- [ ] **Step 3:** porter `P2.fin` du prototype : couverture, page d'identité (nom, mode, date, `CTZ` + 6 chiffres, ligne MRZ, tampon doré « NOUVEAU RECORD » si `record`), pages par `paginer(…, 3)` avec la feuille qui tourne (fin à `rotateY(-180deg) translateZ(-2px)`, leçon du prototype), tampons à l'échelle 0,74 aux positions `[[2,24],[70,52],[18,132]]` ± 3 px, ~250 ms par tampon et ~500 ms par page, sceau doré `correct/total` et `★ score`, confettis ; `papier()` sur chaque page (guilloché, grain, micro-texte, numéro, couture).
- [ ] **Step 4:** tests au vert.
- [ ] **Step 5:** commit `passeport : passeport de fin`.

### Task 6: L'écran de fin

**Files:**
- Modify: `web/src/ui/EndScreen.tsx`, `web/src/ui/screens.css`, `web/src/i18n/{fr,en,types}.ts` (libellés de la page d'identité : NOM, MODE, DATE, NOUVEAU RECORD), références de la fin dans `web/e2e/visual.spec.ts-snapshots/`
- Test: `web/e2e/game.spec.ts` (fin de partie)

**Interfaces:**
- Consumes: `Passeport` (tâche 5)

- [ ] **Step 1: tests** — fin de partie : titre « Temps écoulé ! », ligne mode/joueur, `.passeport` à la place de `.fin-carte`, puis Rejouer / Changer de mode / Scores **dessous** et cliquables dès l'ouverture ; « ancien record » et « score non enregistré » sous les boutons.
- [ ] **Step 2:** échec attendu.
- [ ] **Step 3:** remplacer `.fin-carte` par `<Suspense><Passeport …/></Suspense>` ; `.fin-escales` retiré (le passeport le remplace).
- [ ] **Step 4:** `npm run check` et `npm run e2e:local -- e2e/game.spec.ts e2e/mise-en-scene.spec.ts` au vert ; régénérer les références visuelles de la fin (`--update-snapshots` sur les seuls tests de fin), les regarder agrandies avant de les garder.
- [ ] **Step 5:** commit `fin de partie : le passeport remplace la carte, boutons dessous`.

### Task 7: Le mode Monuments

**Files:**
- Modify: `web/src/ui/ModeMonument.tsx`, `web/src/ui/mode-monument.css`

**Interfaces:**
- Consumes: `TamponCarte` (obstacles : rectangle du monument posé et du fil, carte de révélation), `Passeport` (rounds construits depuis `manches` et `etat.bons`)

- [ ] **Step 1:** jouer une partie Enfant et une Adulte (`scratchpad/partie/jouer-mm.cjs`) : tampon `admis`/`refuse` à la révélation, `expire` si `picked === -1`, sans chevaucher le monument ni la carte ; fin = passeport avec Rejouer / Accueil dessous.
- [ ] **Step 2:** brancher ; retirer `.emm-fin` (carnet).
- [ ] **Step 3:** captures au format du Pixel 9 envoyées à l'utilisateur.
- [ ] **Step 4:** commit `mode Monuments : tampon à la révélation, passeport en fin`.

### Task 8: Vérification d'ensemble

- [ ] `npm run check` ; `npm run e2e:local` complet (tout échec intermittent se compare à la tête d'avant le passeport, dans la même passe, par `git stash -u`) ; `npm run budget:local` (Fast 4G ≤ 1 300 ms) ; `e2e/pwa.spec.ts` sous `vite preview --port 5175`.
- [ ] Planche et film au format du Pixel 9 (révélation juste / ratée, série, fin à 8 et à 25 manches, mode Monuments) envoyés à l'utilisateur ; HANDOFF et mémoire à jour.
- [ ] Commit ; image et déploiement **sur GO de l'utilisateur**.
