// R1: building heights from Google Open Buildings 2.5D Temporal (v1), cut to the prepared area.
//
// The dataset is public in the Google Cloud Storage bucket `open-buildings-temporal-data` (no Earth Engine account,
// no key): v1/manifests/<s2cell>_EPSG_<utm>_<yyyy>_06_30.json list the Cloud-Optimised GeoTIFF tiles of one S2 cell
// for one year (3 bands: building_fractional_count, building_height, building_presence; 0.5 m pixels, effective
// resolution about 4 m, nodata -99). This step reads only band 1, building_height (metres above ground), from each
// tile's 1 m overview (a 2x2 mean of the 0.5 m pixels), over the prepared area plus a margin, with HTTP range
// requests, and writes one Int16 GeoTIFF in decimetres (nodata -1) to data-src/openbuildings/.
// Where two S2 cells' tiles overlap, the larger value wins: a 1 m pixel that straddles a cell's edge mixes the
// -99 nodata into its mean and comes out too low (or negative, which is treated as nodata).
//
// Usage: node tools/extract-map-data/fetch-openbuildings.ts [--year=2023] [--force]
// Licence: CC BY 4.0 (Google); see docs/ASSETS.md and docs/GEOGRAPHIC_SOURCES.md.
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { fromUrl } from 'geotiff';
import { DATA_BBOX } from '../../src/world/config.ts';
import { lonLatToUtm, utmEpsg, utmZone, writeGeoTiff } from '../geo/raster.ts';

const BUCKET = 'open-buildings-temporal-data';
const API = `https://storage.googleapis.com/storage/v1/b/${BUCKET}/o`;
const HTTP = `https://storage.googleapis.com/${BUCKET}`;
const year = Number(process.argv.find((a) => a.startsWith('--year='))?.slice(7) ?? 2023);
const OUT_DIR = 'data-src/openbuildings';
const OUT = `${OUT_DIR}/building_height_${year}_1m.tif`;
const MARGIN = 60; // metres around the prepared area
const BAND = 1; // building_height
const DM = 10; // stored as decimetres

if (existsSync(OUT) && !process.argv.includes('--force')) {
  console.log(`Open Buildings heights exist (${OUT}, ${(statSync(OUT).size / 1e6).toFixed(1)} MB). Use --force to refresh.`);
  process.exit(0);
}

const zone = utmZone((DATA_BBOX.west + DATA_BBOX.east) / 2);
const epsg = utmEpsg(zone, DATA_BBOX.south >= 0);
const corners = [[DATA_BBOX.south, DATA_BBOX.west], [DATA_BBOX.south, DATA_BBOX.east], [DATA_BBOX.north, DATA_BBOX.west], [DATA_BBOX.north, DATA_BBOX.east]]
  .map(([la, lo]) => lonLatToUtm(la, lo, zone));
const X0 = Math.floor(Math.min(...corners.map((c) => c[0])) - MARGIN), X1 = Math.ceil(Math.max(...corners.map((c) => c[0])) + MARGIN);
const Y0 = Math.floor(Math.min(...corners.map((c) => c[1])) - MARGIN), Y1 = Math.ceil(Math.max(...corners.map((c) => c[1])) + MARGIN);
const W = X1 - X0, H = Y1 - Y0;
console.log(`area in EPSG:${epsg}: x ${X0}..${X1}, y ${Y0}..${Y1} (${W} x ${H} px at 1 m)`);

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return (await res.json()) as T;
}

// 1. The manifests of this UTM zone and year (the bucket lists about 1,200 manifests in all).
const manifests: string[] = [];
for (let token: string | undefined, page = 0; page < 50; page++) {
  const r = await json<{ items?: { name: string }[]; nextPageToken?: string }>(`${API}?prefix=v1/manifests/&fields=items(name),nextPageToken&maxResults=1000${token ? `&pageToken=${token}` : ''}`);
  for (const it of r.items ?? []) if (it.name.endsWith(`_EPSG_${epsg}_${year}_06_30.json`)) manifests.push(it.name);
  token = r.nextPageToken;
  if (!token) break;
}
if (!manifests.length) throw new Error(`no manifest for EPSG:${epsg} ${year} in gs://${BUCKET}/v1/manifests/`);

interface Source { uris: string[]; affineTransform: { scaleX: number; translateX: number; scaleY: number; translateY: number }; dimensions: { width: number; height: number } }
interface Manifest { name: string; uriPrefix: string; properties: Record<string, number | string>; tilesets: { sources: Source[]; crs: string }[]; bands: { id: string; tilesetBandIndex?: number }[] }
const tiles: { url: string; x0: number; y1: number; w: number; h: number; manifest: string }[] = [];
const imagery: Record<string, unknown>[] = [];
for (const name of manifests) {
  const m = await json<Manifest>(`${HTTP}/${name}`);
  const bi = m.bands.findIndex((b) => b.id === 'building_height');
  if ((m.bands[bi]?.tilesetBandIndex ?? 0) !== BAND) throw new Error(`${name}: building_height is not band ${BAND}`);
  let used = 0;
  for (const ts of m.tilesets) {
    if (ts.crs !== `EPSG:${epsg}`) continue;
    for (const s of ts.sources) {
      const t = s.affineTransform, w = s.dimensions.width * t.scaleX, h = s.dimensions.height * -t.scaleY;
      if (t.translateX + w <= X0 || t.translateX >= X1 || t.translateY <= Y0 || t.translateY - h >= Y1) continue;
      tiles.push({ url: `${m.uriPrefix.replace(`gs://${BUCKET}`, HTTP)}${s.uris[0]}`, x0: t.translateX, y1: t.translateY, w, h, manifest: name });
      used++;
    }
  }
  if (used) imagery.push({ manifest: name, ...m.properties });
}
console.log(`${manifests.length} manifests for EPSG:${epsg} ${year}; ${tiles.length} tiles cross the area`);

// 2. Band 1 of each tile's 1 m overview over the area; the larger valid value wins where tiles overlap.
const out = new Int16Array(W * H).fill(-1);
let px = 0;
for (const t of tiles) {
  const t0 = Date.now();
  const tiff = await fromUrl(t.url);
  const n = await tiff.getImageCount();
  const full = await tiff.getImage(0);
  let img = null, res = 0;
  for (let i = 0; i < n; i++) {
    const im = await tiff.getImage(i);
    const r = (full.getWidth() / im.getWidth()) * full.getResolution()[0];
    if (Math.abs(r - 1) < 1e-6) { img = im; res = r; break; }
  }
  if (!img) throw new Error(`${t.url}: no 1 m overview`);
  const ax = Math.max(X0, t.x0), bx = Math.min(X1, t.x0 + t.w), ay = Math.max(Y0, t.y1 - t.h), by = Math.min(Y1, t.y1);
  const c0 = Math.round((ax - t.x0) / res), c1 = Math.round((bx - t.x0) / res), r0 = Math.round((t.y1 - by) / res), r1 = Math.round((t.y1 - ay) / res);
  const ras = (await img.readRasters({ window: [c0, r0, c1, r1], samples: [BAND] })) as unknown as Float32Array[];
  const v = ras[0], ww = c1 - c0;
  let valid = 0;
  for (let rr = r0; rr < r1; rr++) {
    const oy = Y1 - (t.y1 - rr * res) ; // output row of this tile row
    for (let cc = c0; cc < c1; cc++) {
      const h = v[(rr - r0) * ww + (cc - c0)];
      if (!(h >= 0)) continue;
      const o = oy * W + (t.x0 + cc * res - X0);
      const d = Math.min(32767, Math.round(h * DM));
      if (d > out[o]) out[o] = d;
      valid++;
    }
  }
  px += valid;
  console.log(`  ${t.url.split('/').slice(-2).join('/')}: window ${c1 - c0} x ${r1 - r0}, ${valid} valid px, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

// 3. Write.
let covered = 0, built = 0;
for (let i = 0; i < out.length; i++) { if (out[i] >= 0) covered++; if (out[i] >= 20) built++; }
mkdirSync(OUT_DIR, { recursive: true });
writeGeoTiff(OUT, { width: W, height: H, x0: X0, y1: Y1, res: 1, data: out, nodata: -1, scale: 0.1, epsg }, `Google Open Buildings 2.5D Temporal v1 building_height ${year}, decimetres`);
writeFileSync(`${OUT_DIR}/openbuildings.meta.json`, JSON.stringify({
  source: 'Google Open Buildings 2.5D Temporal Dataset v1 (Earth Engine id GOOGLE/Research/open-buildings-temporal/v1)',
  licence: 'CC BY 4.0', attribution: 'Google Open Buildings 2.5D Temporal Dataset',
  bucket: `gs://${BUCKET}`, year, band: 'building_height (metres above ground)', file: OUT,
  pixel: '1 m (the tiles\' 1 m overview: 2x2 mean of 0.5 m pixels; effective resolution about 4 m)',
  stored: 'Int16 decimetres, nodata -1', crs: `EPSG:${epsg}`, bounds: { x0: X0, x1: X1, y0: Y0, y1: Y1 },
  tiles: tiles.map((t) => t.url), imagery, fetchedAt: new Date().toISOString(),
  pixels: { total: W * H, covered, atLeast2m: built },
}, null, 2));
console.log(`wrote ${OUT} (${(statSync(OUT).size / 1e6).toFixed(1)} MB): ${covered} of ${W * H} px covered, ${built} px at 2 m or more; ${px} valid tile px read`);
