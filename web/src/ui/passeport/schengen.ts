// Espace Schengen (2026) : séparé de tampons.ts, que le script de la table (scripts/tampons/generer.ts) ne peut pas importer.
/** Les 29 pays de l'espace Schengen (2026) et le code de leurs tampons d'entrée (lettres du cercle d'étoiles). */
export const SCHENGEN: ReadonlyMap<string, string> = new Map([
  ['AUT', 'A'], ['BEL', 'B'], ['BGR', 'BG'], ['HRV', 'HR'], ['CZE', 'CZ'], ['DNK', 'DK'], ['EST', 'EST'], ['FIN', 'FIN'], ['FRA', 'F'], ['DEU', 'D'],
  ['GRC', 'GR'], ['HUN', 'H'], ['ISL', 'IS'], ['ITA', 'I'], ['LVA', 'LV'], ['LIE', 'FL'], ['LTU', 'LT'], ['LUX', 'L'], ['MLT', 'M'], ['NLD', 'NL'],
  ['NOR', 'N'], ['POL', 'PL'], ['PRT', 'P'], ['ROU', 'RO'], ['SVK', 'SK'], ['SVN', 'SLO'], ['ESP', 'E'], ['SWE', 'S'], ['CHE', 'CH'],
]);
