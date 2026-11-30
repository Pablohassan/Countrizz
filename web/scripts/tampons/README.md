# Tampons d'entrée des 197 pays

`npm run tampons` (`generer.ts`) écrit `src/ui/passeport/tampons.json` et `rapport-tampons.md`.

- **Wikidata** (une requête par seconde, réponses dans `.cache/` ; une réponse « trop occupé » n'est jamais gardée) : élément du
  pays par son code ISO 3166-1 alpha-3, langue officielle (ISO 639-1, sinon 639-3), nom officiel dans cette langue, aéroport à
  code IATA desservant la capitale (le plus cité), sinon un aéroport international du pays.
- **`mots-entree.json`** : le mot « entrée » par langue, écrit à la main ; `pays` prime pour quelques pays.
- **`corrections.json`** : corrections relues à la main, appliquées en dernier (raison dans `_pourquoi`).
- **Familles** : Schengen (`src/ui/passeport/schengen.ts`), Asie de l'Est en vertical, monde arabe en double filet, Amérique
  latine et Afrique alternées, le reste en rond « police » ou hexagone (spec `docs/superpowers/specs/2026-11-29-countrizz-passeport-design.md`).

Typologie des vrais tampons (forme, langue, aéroport), jamais une copie. Toute la table se relit sur une planche avant d'entrer
dans le jeu.
