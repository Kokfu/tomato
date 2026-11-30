// One-time OpenStreetMap extraction of named businesses / points of interest for the shop identity
// system (see docs/SHOP_IDENTITY.md). Cached in data-src/osm/pois.json; the browser never talks to
// Overpass. Element metadata (`out meta`) is kept so every place carries its source update date.
// Usage: node tools/extract-map-data/fetch-pois.ts [--force]
import { mkdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { DATA_BBOX } from '../../src/world/config.ts';
import { overpass, poiQuery } from './overpass-queries.ts';

const OUT_DIR = 'data-src/osm';
const OUT = `${OUT_DIR}/pois.json`;
if (existsSync(OUT) && !process.argv.includes('--force')) {
  console.log(`POI cache exists (${(statSync(OUT).size / 1e6).toFixed(2)} MB). Use --force to refresh.`);
  process.exit(0);
}
const b = DATA_BBOX;
const bbox = `${b.south},${b.west},${b.north},${b.east}`;
const query = poiQuery(bbox);

const json = await overpass(query, { attempts: 6, timeoutMs: 240000 });
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT, JSON.stringify(json));
writeFileSync(`${OUT_DIR}/pois.meta.json`, JSON.stringify({
  source: 'OpenStreetMap via Overpass API', fetchedAt: new Date().toISOString(), osmBaseTimestamp: json.osm3s?.timestamp_osm_base ?? null,
  bbox: DATA_BBOX, elements: json.elements.length, license: 'ODbL 1.0 - (c) OpenStreetMap contributors',
}, null, 2));
console.log(`Saved ${json.elements.length} elements to ${OUT}`);
