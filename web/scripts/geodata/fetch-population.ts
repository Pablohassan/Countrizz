/**
 * Population des 197 pays (spec 2026-12-04 §7) : Banque mondiale, SP.POP.TOTL 2024 ; Kosovo sous `XKX` ; Taïwan et Vatican,
 * absents de la Banque mondiale : POP_EST de Natural Earth (2019). Écrit `data-src/population.json`, lu par `proches.ts`.
 */
import path from 'node:path';
import type { CountryRecord } from '../../src/data/types';
import { readJson, writeJson } from './lib/io';
import { CACHE_DIR, DATA_SRC_DIR, OUT_DIR } from './paths';

const ANNEE = 2024;
const URL = `https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?date=${ANNEE}&format=json&per_page=400`;
const CODE_BM: Record<string, string> = { UNK: 'XKX' };
const PAR_NE: Record<string, string> = { TWN: 'TWN', VAT: 'VAT' };

async function main(): Promise<void> {
  const r = await fetch(URL);
  if (!r.ok) throw new Error(`Banque mondiale : HTTP ${r.status}`);
  const [meta, lignes] = (await r.json()) as [{ lastupdated: string }, { countryiso3code: string; value: number | null }[]];
  const bm = new Map(lignes.filter((l) => l.value).map((l) => [l.countryiso3code, l.value!]));
  const ne = readJson<{ features: { properties: { ADM0_A3: string; POP_EST: number; POP_YEAR: number } }[] }>(path.join(CACHE_DIR, 'ne_10m_admin_0_countries.geojson'));
  const neParCode = new Map(ne.features.map((f) => [f.properties.ADM0_A3, f.properties]));
  const pays = readJson<CountryRecord[]>(path.join(OUT_DIR, 'countries.json'));
  const valeurs: Record<string, number> = {};
  const autres: Record<string, string> = {};
  for (const { cca3 } of pays) {
    const v = bm.get(CODE_BM[cca3] ?? cca3);
    if (v) { valeurs[cca3] = v; continue; }
    const p = PAR_NE[cca3] ? neParCode.get(PAR_NE[cca3]) : undefined;
    if (!p) throw new Error(`${cca3} : population introuvable`);
    valeurs[cca3] = p.POP_EST;
    autres[cca3] = `Natural Earth 10 m, POP_EST ${p.POP_YEAR}`;
  }
  writeJson(path.join(DATA_SRC_DIR, 'population.json'), {
    source: `Banque mondiale, SP.POP.TOTL ${ANNEE} (mise à jour ${meta.lastupdated}) ; Kosovo = XKX`, autres, valeurs,
  });
  console.log(`${Object.keys(valeurs).length} pays, ${Object.keys(autres).length} hors Banque mondiale`);
}

void main();
