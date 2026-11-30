// One-time OpenStreetMap extraction of mapped street equipment that the first POI fetch did not ask for: bus stops
// (N1-M4). Cached in data-src/osm/street.json; the browser never talks to Overpass. tools/generate-world/
// build-streetscape.ts reads the cache when it exists and places no bus stop when it does not.
// Usage: node tools/extract-map-data/fetch-street.ts [--force]
import { mkdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { DATA_BBOX } from '../../src/world/config.ts';
import { overpass, streetQuery } from './overpass-queries.ts';

const OUT_DIR = 'data-src/osm';
const OUT = `${OUT_DIR}/street.json`;
if (existsSync(OUT) && !process.argv.includes('--force')) {
  console.log(`Street cache exists (${(statSync(OUT).size / 1e3).toFixed(1)} kB). Use --force to refresh.`);
  process.exit(0);
}
const b = DATA_BBOX;
const bbox = `${b.south},${b.west},${b.north},${b.east}`;
const query = streetQuery(bbox);

const json = await overpass(query, { attempts: 4, timeoutMs: 60000, backoffMs: 3000 });
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT, JSON.stringify(json));
writeFileSync(`${OUT_DIR}/street.meta.json`, JSON.stringify({ fetchedAt: new Date().toISOString(), query, timestamp: json.osm3s?.timestamp_osm_base ?? null, elements: json.elements.length }, null, 2));
console.log(`street: ${json.elements.length} elements, OSM data of ${json.osm3s?.timestamp_osm_base}`);
