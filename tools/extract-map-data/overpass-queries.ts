// The Overpass queries and endpoints shared by fetch-osm.ts, fetch-pois.ts, fetch-street.ts and grow-strips.ts (S1: one
// definition, so a strip grown onto the map asks for exactly what the whole-map fetch asked for).

export const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter', // S2: the others were at capacity on 2026-11-28
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

/** fetch-osm.ts's feature groups (one request per group and tile). */
export const GROUPS: Record<string, string[]> = {
  roads: ['way["highway"]', 'way["bridge"]', 'way["railway"]', 'node["highway"~"crossing|traffic_signals"]'],
  buildings: ['way["building"]', 'relation["building"]', 'way["building:part"]'],
  nature: [
    'way["natural"]', 'relation["natural"]', 'way["waterway"]', 'relation["waterway"]',
    'way["landuse"]', 'relation["landuse"]', 'way["leisure"]', 'relation["leisure"]', 'node["natural"="tree"]',
  ],
  poi: [
    'way["man_made"]', 'way["amenity"]', 'way["tourism"]', 'way["historic"]', 'relation["tourism"]', 'relation["historic"]',
    'node["tourism"]', 'node["historic"]', 'node["amenity"="place_of_worship"]', 'node["place"]',
    // S2: the airport's runway, taxiways, apron, terminal and gates, for S3
    'way["aeroway"]', 'relation["aeroway"]', 'node["aeroway"]',
  ],
};

export interface BBox { south: number; west: number; north: number; east: number }

/** `s,w,n,e` as Overpass wants it (6 decimals, as the cached part names carry). */
export const bboxText = (b: BBox): string => `${b.south.toFixed(6)},${b.west.toFixed(6)},${b.north.toFixed(6)},${b.east.toFixed(6)}`;

export const groupQuery = (group: string, bb: string): string =>
  `[out:json][timeout:180];\n(\n${GROUPS[group].map((f) => `  ${f}(${bb});`).join('\n')}\n);\nout body geom;`;

const POI_KEYS = ['shop', 'amenity', 'tourism', 'office', 'craft', 'leisure', 'healthcare'];
/** fetch-pois.ts: named businesses and street equipment, with element metadata. */
export const poiQuery = (bbox: string): string =>
  `[out:json][timeout:180];(${POI_KEYS.map((k) => `nwr["${k}"]["name"](${bbox});`).join('')}node["highway"="traffic_signals"](${bbox});node["highway"="street_lamp"](${bbox});node["amenity"="bench"](${bbox});node["barrier"="bollard"](${bbox});node["highway"="crossing"](${bbox}););out center meta;`;

/** fetch-street.ts: bus stops. */
export const streetQuery = (bbox: string): string =>
  `[out:json][timeout:120];(node["highway"="bus_stop"](${bbox});node["public_transport"="platform"]["bus"="yes"](${bbox}););out meta;`;

/** Oldest acceptable OSM base timestamp: --min-base=ISO, default three days before now (S2: mirrors can lag months). */
export const minBase = (argv: string[]): string =>
  argv.find((a) => a.startsWith('--min-base='))?.slice(11) ?? new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 19) + 'Z';

/** POST one query, trying the endpoints in turn; refuses error remarks and (when `min` is given) stale bases. */
export async function overpass(query: string, opts: { attempts?: number; timeoutMs?: number; min?: string; backoffMs?: number } = {}): Promise<any> {
  const attempts = opts.attempts ?? 6;
  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const url = ENDPOINTS[attempt % ENDPOINTS.length];
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'osm-city-extract/0.1 (one-time cached fetch)' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 240000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
      const json = JSON.parse(await res.text());
      if (json.remark && /error|timed out/i.test(json.remark)) throw new Error(json.remark);
      const base = json.osm3s?.timestamp_osm_base;
      if (opts.min && base && base < opts.min) throw new Error(`stale data (OSM base ${base}) from ${url}`);
      return json;
    } catch (e) {
      lastErr = e as Error;
      console.warn(`    retry (${lastErr.message})`);
      const back = opts.backoffMs ?? 4000;
      await new Promise((r) => setTimeout(r, back + attempt * back));
    }
  }
  throw lastErr ?? new Error('Overpass request failed on every endpoint');
}
