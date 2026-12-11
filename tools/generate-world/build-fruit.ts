// E12b (PLAN_ECONOMY.md): the fruit sellers durian loads come from, as one small file the game bundles,
// src/play/fruitSellers.json: OpenStreetMap greengrocers (shop=greengrocer) and Overture Maps farmers' markets
// (taxonomy `farmers_market`, `fruit_and_vegetable_store`), de-duplicated and kept only near an open public road of the
// main road network, as services.json's places are. Position and mapped street only: never a name.
// The game adds services.json's `market` places (mapped marketplaces) to these.
// Usage: node tools/generate-world/build-fruit.ts   (after data:graph; reads data-src/osm and data-src/overture)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { DATA_BBOX, DATA_ROOT } from '../../src/world/config.ts';
import { geoToWorld } from '../../src/world/GeoProjection.ts';
import { RouteGraph } from '../../src/ui/Router.ts';
import { MIN_CONFIDENCE, dedupe, mainComponent, nearPublicRoad, streetAt } from './services.ts';
import type { Candidate } from './services.ts';

const OSM_POIS = 'data-src/osm/pois.json', OSM_WAYS = 'data-src/osm/kuching.json', OVERTURE = 'data-src/overture/places.geojsonl';
for (const f of [OSM_POIS, OSM_WAYS, OVERTURE]) if (!existsSync(f)) throw new Error(`${f} is missing: run npm run data:fetch first`);
const OUT = 'src/play/fruitSellers.json';
const OVERTURE_FRUIT = ['farmers_market', 'fruit_and_vegetable_store'];

const inBbox = (lat: number, lon: number) => lat >= DATA_BBOX.south && lat <= DATA_BBOX.north && lon >= DATA_BBOX.west && lon <= DATA_BBOX.east;
// (dedupe's rules are by service group: a fruit seller is a shopfront, as a cargo source is)
const candidates: Candidate[] = [], seen = new Set<string>();
let osm = 0, overture = 0;
for (const file of [OSM_POIS, OSM_WAYS]) {
  for (const el of JSON.parse(readFileSync(file, 'utf8')).elements as { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[]) {
    const id = `osm:${el.type}/${el.id}`;
    if (seen.has(id) || !el.tags?.shop?.split(';').some((v) => v.trim() === 'greengrocer')) continue;
    const p = el.lat !== undefined ? { lat: el.lat, lon: el.lon! } : el.center;
    if (!p || !inBbox(p.lat, p.lon)) continue;
    seen.add(id);
    const [x, z] = geoToWorld(p.lat, p.lon);
    candidates.push({ id, src: 'osm', group: 'cargo', x, z, name: el.tags.name });
    osm++;
  }
}
for (const line of readFileSync(OVERTURE, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const f = JSON.parse(line), p = f.properties ?? {}, [lon, lat] = f.geometry?.coordinates ?? [];
  if (lat === undefined || !inBbox(lat, lon) || (p.operating_status && p.operating_status !== 'open')) continue;
  const cat = p.taxonomy?.primary ?? p.categories?.primary ?? p.basic_category;
  if (!OVERTURE_FRUIT.includes(cat) || (p.confidence ?? 0) < MIN_CONFIDENCE) continue;
  const [x, z] = geoToWorld(lat, lon);
  candidates.push({ id: `overture:${f.id ?? p.id}`, src: 'overture', group: 'cargo', x, z, name: p.names?.primary, conf: p.confidence });
  overture++;
}

const graph = new RouteGraph(JSON.parse(readFileSync(`public/${DATA_ROOT}/drive-graph.json`, 'utf8')));
const main = mainComponent(graph), streets: string[] = [], sites: number[] = [];
for (const c of dedupe(candidates)) {
  if (!nearPublicRoad(graph, main, c.x, c.z)) continue;
  const street = streetAt(graph, main, c.x, c.z);
  let si = -1;
  if (street) { si = streets.indexOf(street); if (si < 0) si = streets.push(street) - 1; }
  sites.push(Math.round(c.x), Math.round(c.z), si);
}
writeFileSync(OUT, `${JSON.stringify({ v: 1, sites, streets })}\n`);
console.log(`${OUT}: ${sites.length / 3} fruit sellers (OSM ${osm}, Overture ${overture} before de-duplication and the road check)`);
