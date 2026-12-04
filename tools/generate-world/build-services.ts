// E1-prep (PLAN_ECONOMY.md): the places of the economy as one small file for the game,
// public/data/kuching/services.json: petrol stations, workshops, spray and detailing shops, dealers, clothes shops,
// blocks of flats, terrace streets, cargo sources, courier depots and jetties; E3a's malls and E3c's bus stops.
//
// Sources: OpenStreetMap (data-src/osm/kuching.json for ways, which also has unnamed ones, pois.json for named
// nodes and, E3c, street.json for bus stops), Overture Maps Places, the owner's data/places-overrides.json, and for terrace streets the building
// classifier on the chunk files. Rules: services.ts. No name is written: only position, group and street.
// Usage: node tools/generate-world/build-services.ts [--report]   (after data:streetscape and data:graph)
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { CHUNK_SIZE, DATA_BBOX, DATA_ROOT } from '../../src/world/config.ts';
import { geoToWorld } from '../../src/world/GeoProjection.ts';
import { typedBuildings } from '../../src/world/arch/buildingType.ts';
import type { ChunkData } from '../../src/world/types.ts';
import type { PlaceOverrides } from '../../src/world/places/types.ts';
import { RouteGraph } from '../../src/ui/Router.ts';
import { cleanRing, isClosedWay, project } from './osm.ts';
import type { OsmEl } from './osm.ts';
import { ringCentroid } from './overture.ts';
import {
  MIN_CONFIDENCE, ROAD_MAX_M, SERVICE_GROUPS, TERRACE_MIN_HOUSES, dedupe, encodeServices, mainComponent, nearPublicRoad,
  osmGroups, overtureGroups, streetAt, terraceStreets,
} from './services.ts';
import type { Candidate, House, ServiceGroup, ServiceSite } from './services.ts';

const ROOT = `public/${DATA_ROOT}`;
const OSM_WAYS = 'data-src/osm/kuching.json';
const OSM_POIS = 'data-src/osm/pois.json';
// (E3c: the bus stops, fetched by tools/extract-map-data/fetch-street.ts; the same file placed the shelters in the chunks)
const OSM_STREET = 'data-src/osm/street.json';
const OVERTURE = 'data-src/overture/places.geojsonl';
const OVERRIDES = 'data/places-overrides.json';
for (const f of [OSM_WAYS, OSM_POIS, OVERTURE]) if (!existsSync(f)) throw new Error(`${f} is missing: run npm run data:fetch first`);
if (!existsSync(OSM_STREET)) throw new Error(`${OSM_STREET} is missing: run node tools/extract-map-data/fetch-street.ts first`);

const inBbox = (lat: number, lon: number) => lat >= DATA_BBOX.south && lat <= DATA_BBOX.north && lon >= DATA_BBOX.west && lon <= DATA_BBOX.east;
const overrides: PlaceOverrides = existsSync(OVERRIDES) ? JSON.parse(readFileSync(OVERRIDES, 'utf8')) : { upsert: [], remove: [] };

const zero = () => Object.fromEntries(SERVICE_GROUPS.map((g) => [g, 0])) as Record<ServiceGroup, number>;
const rawOsm = zero(), rawOverture = zero(), confidentOverture = zero(), deduped = zero(), kept = zero();
const candidates: Candidate[] = [];

// ---- OpenStreetMap (one entry per element: a way can be in both extracts) ----------------------------------------
const seen = new Set<string>();
for (const file of [OSM_POIS, OSM_WAYS, OSM_STREET]) {
  for (const el of JSON.parse(readFileSync(file, 'utf8')).elements as (OsmEl & { center?: { lat: number; lon: number } })[]) {
    const id = `osm:${el.type}/${el.id}`;
    const groups = osmGroups(el.tags);
    if (!groups.length || seen.has(id)) continue;
    let at: [number, number] | null = null;
    const point = el.lat !== undefined ? { lat: el.lat, lon: el.lon! } : el.center;
    if (point) {
      if (inBbox(point.lat, point.lon)) at = geoToWorld(point.lat, point.lon);
    } else if (el.geometry?.length) {
      const pts = project(el.geometry);
      at = ringCentroid(isClosedWay(el) ? cleanRing(pts) : pts);
    }
    if (!at) continue;
    seen.add(id);
    for (const group of groups) {
      rawOsm[group]++;
      candidates.push({ id, src: 'osm', group, x: at[0], z: at[1], name: el.tags?.name });
    }
  }
}

// ---- Overture Maps Places ----------------------------------------------------------------------------------------
for (const line of readFileSync(OVERTURE, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const f = JSON.parse(line);
  const p = f.properties ?? {};
  const [lon, lat] = f.geometry?.coordinates ?? [];
  if (lat === undefined || !inBbox(lat, lon) || (p.operating_status && p.operating_status !== 'open')) continue;
  const groups = overtureGroups(p.taxonomy?.primary ?? p.categories?.primary ?? p.basic_category);
  const [x, z] = geoToWorld(lat, lon);
  for (const group of groups) {
    rawOverture[group]++;
    if ((p.confidence ?? 0) < MIN_CONFIDENCE) continue;
    confidentOverture[group]++;
    candidates.push({ id: `overture:${f.id ?? p.id}`, src: 'overture', group, x, z, name: p.names?.primary, conf: p.confidence });
  }
}

// ---- the owner's corrections (as in build-places.ts) -------------------------------------------------------------
const removed = new Set(overrides.remove ?? []);
let list = candidates.filter((c) => !removed.has(c.id));
for (const u of overrides.upsert ?? []) {
  const old = list.filter((c) => c.id === u.id);
  list = list.filter((c) => c.id !== u.id);
  const groups = u.cat ? overtureGroups(u.cat) : old.map((c) => c.group);
  const at = u.lat !== undefined && u.lon !== undefined ? geoToWorld(u.lat, u.lon) : old[0] ? [old[0].x, old[0].z] : null;
  if (at) for (const group of groups) list.push({ id: u.id, src: 'osm', group, x: at[0], z: at[1], name: u.name ?? old[0]?.name });
}

// ---- de-duplicate, then keep what a car can reach ----------------------------------------------------------------
const graph = new RouteGraph(JSON.parse(readFileSync(`${ROOT}/drive-graph.json`, 'utf8')));
const main = mainComponent(graph);
const sites: ServiceSite[] = [];
for (const c of dedupe(list)) {
  deduped[c.group]++;
  if (!nearPublicRoad(graph, main, c.x, c.z)) continue;
  sites.push({ x: c.x, z: c.z, group: c.group, street: streetAt(graph, main, c.x, c.z) });
}

// ---- terrace streets (inferred by the building classifier) -------------------------------------------------------
const houses: House[] = [];
let terraceFootprints = 0;
for (const f of readdirSync(`${ROOT}/chunks`).sort()) {
  const d = JSON.parse(readFileSync(`${ROOT}/chunks/${f}`, 'utf8')) as ChunkData;
  const typed = typedBuildings(d);
  for (const b of d.buildings) {
    const t = typed.get(b.id);
    if (t?.type !== 'terrace' || b.lm) continue;
    terraceFootprints++;
    const x = d.cx * CHUNK_SIZE + t.fp.cx, z = d.cz * CHUNK_SIZE + t.fp.cz;
    const street = streetAt(graph, main, x, z, ROAD_MAX_M, 'residential');
    if (street) houses.push({ x, z, street });
  }
}
const streets = terraceStreets(houses);
deduped.terrace = streets.length;
for (const h of streets) {
  if (!nearPublicRoad(graph, main, h.x, h.z)) continue;
  sites.push({ ...h, group: 'terrace' });
}

for (const s of sites) kept[s.group]++;
const text = JSON.stringify(encodeServices(sites));
writeFileSync(`${ROOT}/services.json`, text);

console.log(`services.json: ${sites.length} places, ${(Buffer.byteLength(text) / 1000).toFixed(1)} kB`);
console.log(`terrace: ${terraceFootprints} terrace footprints, ${houses.length} on a named residential street, ${streets.length} streets with ${TERRACE_MIN_HOUSES} or more`);
if (process.argv.includes('--report')) {
  console.log(`| group | OSM | Overture (all) | Overture (confidence >= ${MIN_CONFIDENCE}) | after de-duplication | after road filter |\n|---|---|---|---|---|---|`);
  for (const g of SERVICE_GROUPS) console.log(`| ${g} | ${rawOsm[g]} | ${rawOverture[g]} | ${confidentOverture[g]} | ${deduped[g]} | ${kept[g]} |`);
} else console.log(kept);
