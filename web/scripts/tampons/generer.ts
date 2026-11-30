/**
 * La table des tampons d'entrée des 197 pays (spec 2026-11-29-countrizz-passeport-design.md, tâche 2 du plan) :
 * `src/ui/passeport/tampons.json` et `scripts/tampons/rapport-tampons.md` (à relire).
 *
 * Par pays, depuis Wikidata (une requête par seconde, réponses gardées dans `.cache`) : l'élément du pays (ISO 3166-1
 * alpha-3, P298), sa langue officielle (P37 → ISO 639-1, P218) choisie dans `mots-entree.json` (l'anglais en dernier),
 * son nom officiel dans cette langue (P1448, sinon le libellé), l'aéroport de la capitale (P36 ; aéroport desservant
 * la capitale, P931, avec un code IATA, P238 — le plus cité), sinon un aéroport international du pays.
 * Usage : `npm run tampons`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { claimIds, type Entite } from '../monuments/lib/wikidata';
import type { Famille, TamponDef } from '../../src/ui/passeport/tampon';
import { SCHENGEN } from '../../src/ui/passeport/schengen';

const here = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(here, '../..');
const CACHE = path.join(here, '.cache');
const API = 'https://www.wikidata.org/w/api.php?format=json&';
const UA = 'countrizz-geodata-bot/0.1 (https://countrizz.fr) node-fetch/24';
mkdirSync(CACHE, { recursive: true });

interface Pays { cca3: string; name: { fr: string; en: string }; capital: { en: string }; region: string; subregion: string }
const PAYS = JSON.parse(readFileSync(path.join(WEB, 'public/data/countries.json'), 'utf8')) as Pays[];
const MOTS = JSON.parse(readFileSync(path.join(here, 'mots-entree.json'), 'utf8')) as {
  langues: Record<string, { mot: string; motLatin: string }>; pays: Record<string, { mot: string; motLatin: string }>;
};
/** Éléments Wikidata imposés quand la recherche par code ISO ne trouve rien. */
const CORRECTIONS = JSON.parse(readFileSync(path.join(here, 'corrections.json'), 'utf8')) as Record<string, Partial<TamponDef> & { _pourquoi?: string }>;
const QID_IMPOSE: Record<string, string> = { XKX: 'Q1246', UNK: 'Q1246' };
const VERTICAL = new Set(['JPN', 'CHN', 'KOR', 'TWN', 'PRK']);
const ENCRES = ['#1b7a3a', '#1d5fa8', '#7a2f8f', '#2b6b5a'];

const tentatives = new Map<string, number>();
async function json<T>(url: string, file: string): Promise<T> {
  const p = path.join(CACHE, file);
  if (existsSync(p)) return JSON.parse(readFileSync(p, 'utf8')) as T;
  let res: Response;
  for (let essai = 0; ; essai++) {
    await new Promise((r) => setTimeout(r, 1000));
    res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.status !== 429 || essai === 4) break;
    await new Promise((r) => setTimeout(r, 1000 * Number(res.headers.get('retry-after') ?? 30)));
  }
  if (!res.ok) throw new Error(`Wikidata HTTP ${res.status} : ${url}`);
  const v = (await res.json()) as T & { error?: { code: string } };
  // « Search is currently too busy » : jamais gardé en cache ; on attend et on redemande (30/11, ARG)
  if (v.error) {
    if ((tentatives.get(url) ?? 0) >= 5) throw new Error(`Wikidata ${v.error.code} : ${url}`);
    tentatives.set(url, (tentatives.get(url) ?? 0) + 1);
    console.log(`  (${v.error.code}, nouvel essai dans 30 s)`);
    await new Promise((r) => setTimeout(r, 30_000));
    return json<T>(url, file);
  }
  writeFileSync(p, JSON.stringify(v));
  return v;
}
const cherche = async (requete: string, file: string) =>
  (await json<{ query: { search: { title: string }[] } }>(`${API}action=query&list=search&srnamespace=0&srlimit=10&srsearch=${encodeURIComponent(requete)}`, file)).query.search.map((s) => s.title);
async function entites(ids: string[], file: string, props = 'claims|labels|sitelinks'): Promise<Record<string, Entite & { sitelinks?: Record<string, unknown> }>> {
  if (!ids.length) return {};
  return (await json<{ entities: Record<string, Entite> }>(`${API}action=wbgetentities&ids=${ids.join('|')}&props=${props}`, file)).entities;
}
const texte = (e: Entite, p: string) => ((e.claims[p] ?? []).map((d) => d.mainsnak.datavalue?.value) as (string | { text: string; language: string } | undefined)[]);
const hachage = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

function famille(p: Pays, langue: string): Famille {
  if (SCHENGEN.has(p.cca3)) return 'schengen';
  if (VERTICAL.has(p.cca3)) return 'vertical';
  if (langue === 'ar') return 'double';
  const h = hachage(p.cca3) % 2;
  if (p.region === 'Americas' && p.subregion !== 'Northern America') return h ? 'coins' : 'arrondi';
  if (p.region === 'Africa') return h ? 'ovale' : 'police';
  return h ? 'hexagone' : 'police';
}
const court = (nom: string) => nom.replace(/\b(International|Airport|Aeropuerto|Aéroport|Aeroporto|Flughafen)\b/gi, '').replace(/\s+/g, ' ').trim();

const table: Record<string, TamponDef> = {}, rapport: string[] = [];
for (const p of PAYS) {
  const notes: string[] = [];
  const qid = QID_IMPOSE[p.cca3] ?? (await cherche(`haswbstatement:P298=${p.cca3}`, `s_${p.cca3}.json`))[0];
  if (!qid) throw new Error(`${p.cca3} : aucun élément Wikidata (ajouter à QID_IMPOSE)`);
  const pays = (await entites([qid], `p_${qid}.json`, 'claims|labels'))[qid]!;
  // langues officielles → codes ISO 639-1 ; la première du dictionnaire, l'anglais en dernier
  const langIds = claimIds(pays, 'P37');
  const langEnt = await entites(langIds.slice(0, 40), `l_${p.cca3}.json`, 'claims');
  // ISO 639-1 (P218), sinon ISO 639-3 (P220 : le dari, « prs », n'a pas de code à deux lettres)
  const codes = langIds.map((id) => { const e = langEnt[id] ?? { claims: {} }; return ((texte(e, 'P218')[0] ?? texte(e, 'P220')[0]) as string | undefined) ?? ''; }).filter(Boolean);
  const langue = [...codes.filter((c) => c !== 'en'), 'en'].find((c) => MOTS.langues[c]) ?? 'en';
  if (!codes.includes(langue)) notes.push(`langue ${langue} par défaut (officielles : ${codes.join(', ') || 'aucune'})`);
  const mot = MOTS.pays[p.cca3] ?? MOTS.langues[langue]!;
  // nom officiel dans cette langue, sinon libellé, sinon anglais
  const officiel = texte(pays, 'P1448').find((v) => typeof v === 'object' && v.language === langue) as { text: string } | undefined;
  const titre = (officiel?.text ?? pays.labels?.[langue]?.value ?? p.name.en).toLocaleUpperCase(langue);
  if (!officiel) notes.push('sans nom officiel (libellé)');
  // aéroport : celui de la capitale le plus cité, sinon un aéroport international du pays
  const capitale = claimIds(pays, 'P36')[0];
  let aeroports = capitale ? await cherche(`haswbstatement:P931=${capitale} haswbstatement:P238`, `a_${p.cca3}.json`) : [];
  if (!aeroports.length) { aeroports = await cherche(`haswbstatement:P17=${qid} haswbstatement:P238 haswbstatement:P31=Q644371`, `b_${p.cca3}.json`); notes.push('aéroport hors capitale'); }
  const ae = await entites(aeroports, `e_${p.cca3}.json`);
  const meilleur = Object.values(ae).filter((e) => texte(e, 'P238')[0]).sort((a, b) => Object.keys(b.sitelinks ?? {}).length - Object.keys(a.sitelinks ?? {}).length)[0];
  const iata = meilleur ? (texte(meilleur, 'P238')[0] as string) : '';
  const nomAe = meilleur ? court(meilleur.labels?.en?.value ?? '') : '';
  const lieu = meilleur ? `${(nomAe || p.capital.en).toUpperCase()} · ${iata}` : `${p.capital.en.toUpperCase()} · IMMIGRATION`;
  if (!meilleur) notes.push('aucun aéroport trouvé');
  const f = famille(p, langue);
  const { _pourquoi: pourquoi, ...corr } = CORRECTIONS[p.cca3] ?? {};
  if (pourquoi) notes.push(`corrigé : ${pourquoi}`);
  const t: TamponDef = { famille: f, titre, mot: mot.mot, motLatin: mot.motLatin, lieu, ...(SCHENGEN.has(p.cca3) ? { code: SCHENGEN.get(p.cca3)! } : {}), encre: ENCRES[hachage(p.cca3 + 'e') % ENCRES.length]!, ...corr };
  table[p.cca3] = t;
  rapport.push(`| ${p.cca3} | ${p.name.fr} | ${t.famille} | ${t.titre} | ${t.mot} / ${t.motLatin} | ${t.lieu} | ${notes.join(' ; ')} |`);
  console.log(p.cca3, f, titre, '|', mot.mot, '|', lieu, notes.length ? `(${notes.join(' ; ')})` : '');
}
writeFileSync(path.join(WEB, 'src/ui/passeport/tampons.json'), `${JSON.stringify(table, null, 1)}\n`);
writeFileSync(path.join(here, 'rapport-tampons.md'), `# Tampons des 197 pays — à relire\n\nProduit par \`npm run tampons\` le ${new Date().toISOString().slice(0, 10)}. Colonnes : famille, titre (nom officiel dans la langue retenue), mot « entrée » (local / latin), lieu (aéroport · IATA), remarques.\n\n| Pays | Nom | Famille | Titre | Mot | Lieu | Remarques |\n|---|---|---|---|---|---|---|\n${rapport.join('\n')}\n`);
console.log(`${Object.keys(table).length} tampons écrits`);
