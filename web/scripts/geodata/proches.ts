/**
 * `npm run geodata:proches` (spec 2026-12-04) : ajoute `near` et `population` au `countries.json` existant, sans rien
 * régénérer d'autre (le build complet, `npm run geodata`, fait la même chose à la fin).
 */
import path from 'node:path';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type { CountryRecord } from '../../src/data/types';
import { polygonsOf } from './lib/geometry';
import { readJson, writeJson } from './lib/io';
import { joinNaturalEarth, type NeProps, type Overrides } from './lib/join';
import { completerPays } from './lib/proches';
import { CACHE_DIR, DATA_SRC_DIR, OUT_DIR, OVERRIDES_PATH } from './paths';

const fichier = path.join(OUT_DIR, 'countries.json');
const pays = readJson<CountryRecord[]>(fichier);
const ne = readJson<FeatureCollection<Polygon | MultiPolygon, NeProps>>(path.join(CACHE_DIR, 'ne_10m_admin_0_countries.geojson'));
const join = joinNaturalEarth(ne, pays.map((p) => p.cca3), readJson<Overrides>(OVERRIDES_PATH));
if (join.unmatched.length) throw new Error(`Sans géométrie Natural Earth : ${join.unmatched.join(', ')}`);
const contours = new Map([...join.byCountry].map(([k, g]) => [k, polygonsOf(g)] as const));
const population = readJson<{ valeurs: Record<string, number> }>(path.join(DATA_SRC_DIR, 'population.json')).valeurs;
writeJson(fichier, completerPays(pays, contours, population));
console.log(`${pays.length} pays complétés`);
