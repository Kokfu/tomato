// G1: separately maintained, reproducible OpenStreetMap turn-restriction extract for the Kuching data bbox.
//
// Fetches every restriction relation (type=restriction and type=restriction:*) inside DATA_BBOX, pinned with the
// Overpass `[date:"..."]` setting to the osmBaseTimestamp of the road cache (data-src/osm/kuching.meta.json), so the
// roads and the rules come from the same OSM moment. Also fetches the member ways (nodes + tags) and their nodes.
//
// Output (deterministic: stable element order, volatile Overpass header fields and editor names removed):
//   data-src/osm/kuching-restrictions.json       { datePin, elements: [relations..., ways..., nodes...] }
//   data-src/osm/kuching-restrictions.meta.json  source, endpoint, exact query, date pin, returned osm_base,
//                                                fetchedAt, element counts, sha256 of the data file, licence
// Usage: node tools/extract-map-data/fetch-restrictions.ts [--force]
// Only network use: POST to the same Overpass endpoints as fetch-osm.ts. The browser never talks to Overpass.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DATA_BBOX } from '../../src/world/config.ts';
import { normaliseOverpassElements } from '../generate-world/compile-restrictions.ts';

const OUT_DIR = 'data-src/osm';
const OUT = `${OUT_DIR}/kuching-restrictions.json`;
const OUT_META = `${OUT_DIR}/kuching-restrictions.meta.json`;
const force = process.argv.includes('--force');

if (existsSync(OUT) && !force) {
  console.log('Restriction extract exists. Use --force to refresh.');
  process.exit(0);
}

// Same endpoint list as fetch-osm.ts.
const endpoints = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const roadMeta = JSON.parse(readFileSync(`${OUT_DIR}/kuching.meta.json`, 'utf8')) as { osmBaseTimestamp: string };
const datePin = roadMeta.osmBaseTimestamp;
if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(datePin ?? '')) throw new Error(`bad osmBaseTimestamp in kuching.meta.json: ${datePin}`);

const bb = `${DATA_BBOX.south},${DATA_BBOX.west},${DATA_BBOX.north},${DATA_BBOX.east}`;
const query = [
  `[out:json][timeout:180][date:"${datePin}"];`,
  '(',
  `  relation["type"="restriction"](${bb});`,
  `  relation["type"~"^restriction:"](${bb});`,
  ')->.r;',
  '.r out meta;',
  'way(r.r)->.w;',
  '.w out body;',
  '(node(w.w); node(r.r););',
  'out skel;',
].join('\n');

async function run(q: string): Promise<{ json: any; endpoint: string }> {
  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const url = endpoints[attempt % endpoints.length];
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'osm-city-extract/0.1 (one-time cached fetch)' },
        body: 'data=' + encodeURIComponent(q),
        signal: AbortSignal.timeout(240000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
      const json = JSON.parse(await res.text());
      if (json.remark && /error|timed out/i.test(json.remark)) throw new Error(json.remark);
      return { json, endpoint: url };
    } catch (e) {
      lastErr = e as Error;
      console.warn(`    retry (${lastErr.message})`);
      await sleep(4000 + attempt * 4000);
    }
  }
  throw lastErr;
}

console.log(`Fetching restriction relations pinned to ${datePin} ...`);
const { json, endpoint } = await run(query);
const osmBase: string | null = json.osm3s?.timestamp_osm_base ?? null;

// Normalise: fixed key order, only the fields the compiler needs (no editor names / uids / changesets).
// (pure, tested function; keeps a malformed member as-is for the compiler to classify instead of throwing)
const elements = normaliseOverpassElements(json.elements as any[]);

const counts = { relations: 0, ways: 0, nodes: 0 };
for (const el of elements) counts[(el.type + 's') as keyof typeof counts]++;
if (!counts.relations) throw new Error('Overpass returned no restriction relations; refusing to write an empty extract');

const text = `{"datePin":${JSON.stringify(datePin)},"elements":[\n${elements.map((e) => JSON.stringify(e)).join(',\n')}\n]}\n`;
writeFileSync(OUT, text);
const sha256 = createHash('sha256').update(text).digest('hex');
writeFileSync(
  OUT_META,
  JSON.stringify(
    {
      source: 'OpenStreetMap via Overpass API',
      endpoint,
      endpoints,
      query,
      datePin,
      osmBase,
      fetchedAt: new Date().toISOString(),
      bbox: DATA_BBOX,
      elements: elements.length,
      counts,
      file: 'kuching-restrictions.json',
      sha256,
      license: 'ODbL 1.0 - (c) OpenStreetMap contributors',
    },
    null,
    2,
  ) + '\n',
);
console.log(`Saved ${counts.relations} relations, ${counts.ways} ways, ${counts.nodes} nodes (${(text.length / 1024).toFixed(0)} KiB). osm_base: ${osmBase}, sha256 ${sha256}`);
