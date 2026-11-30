// One-time OpenStreetMap extraction for the Kuching data bbox via the Overpass API.
// The bbox is split into tiles and feature groups so each request stays small; results are
// de-duplicated and cached in data-src/osm/kuching.json. The browser never talks to Overpass.
// Usage: node tools/extract-map-data/fetch-osm.ts [--force] [--resume]
// Tiles are about 2.2 x 2.4 km (S2: 3 x 5 over the grown map). Each tile is cached under a name that carries its own
// bbox, so parts of an older, smaller bbox are never mistaken for the new tiles; --resume reuses this bbox's parts
// (to continue after an Overpass time-out) instead of fetching them again.
import { mkdirSync, existsSync, writeFileSync, readFileSync, statSync } from 'node:fs';
import { DATA_BBOX } from '../../src/world/config.ts';
import { ENDPOINTS as endpoints, GROUPS, groupQuery, minBase, overpass } from './overpass-queries.ts';

const OUT_DIR = 'data-src/osm';
const PART_DIR = `${OUT_DIR}/parts`;
const OUT = `${OUT_DIR}/kuching.json`;
const force = process.argv.includes('--force');
const resume = process.argv.includes('--resume');

if (existsSync(OUT) && !force && !resume) {
  console.log(`OSM cache exists (${(statSync(OUT).size / 1e6).toFixed(1)} MB). Use --force to refresh.`);
  process.exit(0);
}

// Tile size kept near the original 3 x 2 tiles of the 1.535-1.580 N map (0.0217 x 0.0225 degrees).
const NX = Math.max(1, Math.ceil((DATA_BBOX.east - DATA_BBOX.west) / 0.0217 - 1e-6));
const NY = Math.max(1, Math.ceil((DATA_BBOX.north - DATA_BBOX.south) / 0.0225 - 1e-6));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MIN_BASE = minBase(process.argv);
const run = (query: string) => overpass(query, { min: MIN_BASE });

mkdirSync(PART_DIR, { recursive: true });
const seen = new Set<string>();
const elements: any[] = [];
let osmBase: string | null = null, oldestBase: string | null = null;
const dLat = (DATA_BBOX.north - DATA_BBOX.south) / NY;
const dLon = (DATA_BBOX.east - DATA_BBOX.west) / NX;
for (const group of Object.keys(GROUPS)) {
  for (let iy = 0; iy < NY; iy++) {
    for (let ix = 0; ix < NX; ix++) {
      const s = DATA_BBOX.south + iy * dLat, w = DATA_BBOX.west + ix * dLon;
      const bb = `${s.toFixed(6)},${w.toFixed(6)},${(s + dLat).toFixed(6)},${(w + dLon).toFixed(6)}`;
      const part = `${PART_DIR}/${group}_${bb.replace(/,/g, '_')}.json`;
      let json: any;
      const cached = existsSync(part) && resume ? JSON.parse(readFileSync(part, 'utf8')) : null;
      if (cached && !((cached.osm3s?.timestamp_osm_base ?? '') < MIN_BASE)) {
        json = cached;
      } else {
        const q = groupQuery(group, bb);
        console.log(`Fetching ${group} tile ${ix},${iy} ...`);
        json = await run(q);
        writeFileSync(part, JSON.stringify(json));
        await sleep(1500);
      }
      osmBase = json.osm3s?.timestamp_osm_base ?? osmBase;
      if (json.osm3s?.timestamp_osm_base) { const t = json.osm3s.timestamp_osm_base; oldestBase = !oldestBase || t < oldestBase ? t : oldestBase; }
      for (const el of json.elements) {
        const k = el.type[0] + el.id;
        if (seen.has(k)) continue;
        seen.add(k);
        elements.push(el);
      }
      console.log(`  ${group} ${ix},${iy}: ${json.elements.length} elements (total unique ${elements.length})`);
    }
  }
}
const text = JSON.stringify({ osm3s: { timestamp_osm_base: osmBase }, elements });
writeFileSync(OUT, text);
writeFileSync(
  `${OUT_DIR}/kuching.meta.json`,
  JSON.stringify(
    {
      source: 'OpenStreetMap via Overpass API',
      endpoints,
      fetchedAt: new Date().toISOString(),
      osmBaseTimestamp: osmBase,
      oldestTileBaseTimestamp: oldestBase,
      bbox: DATA_BBOX,
      tiles: { nx: NX, ny: NY, groups: Object.keys(GROUPS) },
      elements: elements.length,
      license: 'ODbL 1.0 - (c) OpenStreetMap contributors',
    },
    null,
    2,
  ),
);
console.log(`Saved ${elements.length} elements, ${(text.length / 1e6).toFixed(1)} MB. OSM base: ${osmBase}`);
