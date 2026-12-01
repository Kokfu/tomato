// R2: canopy heights from the Meta / WRI High Resolution Canopy Height Maps, version 2 (CHMv2), cut to the area.
//
// The dataset is public on AWS Open Data (no account, no key): s3://dataforgood-fb-data/forests/v2/global/
// dinov3_global_chm_v2_ml3/chm/<quadkey>.tif is one zoom-10 web-mercator tile as a Cloud-Optimised GeoTIFF (EPSG:3857,
// 32,768 px of 1.194 m, 512 px blocks): image 0 is the canopy height in whole metres (uint8), image 1 the same size
// 1-bit mask (0 = no observation, e.g. cloud in the source imagery). This step reads only the blocks over the prepared
// area plus a margin, with HTTP range requests, and writes to data-src/canopy/ one uint8
// GeoTIFF of the heights (metres, as published, also under the mask) and one of the mask (1 observed, 0 masked), plus
// the imagery dates over the area from the tile's metadata file.
//
// Usage: node tools/extract-map-data/fetch-canopy.ts [--force]
// Licence: CC BY 4.0 (Meta and World Resources Institute; source imagery © Vantor); see docs/GEOGRAPHIC_SOURCES.md.
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { fromUrl } from 'geotiff';
import { DATA_BBOX } from '../../src/world/config.ts';
import { lonLatToMercator, mercatorQuadkey, writeGeoTiff } from '../geo/raster.ts';

const BASE = 'https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3';
const OUT_DIR = 'data-src/canopy';
const OUT = `${OUT_DIR}/canopy_height_v2.tif`;
const OUT_MASK = `${OUT_DIR}/canopy_mask_v2.tif`;
const MARGIN = 60; // metres around the prepared area
const ZOOM = 10;
const NODATA = 255;

if (existsSync(OUT) && existsSync(OUT_MASK) && !process.argv.includes('--force')) {
  console.log(`canopy heights exist (${OUT}, ${(statSync(OUT).size / 1e6).toFixed(1)} MB). Use --force to refresh.`);
  process.exit(0);
}

const [ax, ay] = lonLatToMercator(DATA_BBOX.south, DATA_BBOX.west), [bx, by] = lonLatToMercator(DATA_BBOX.north, DATA_BBOX.east);
const X0 = ax - MARGIN, X1 = bx + MARGIN, Y0 = ay - MARGIN, Y1 = by + MARGIN;
const keys = new Set<string>();
for (const [la, lo] of [[DATA_BBOX.south, DATA_BBOX.west], [DATA_BBOX.south, DATA_BBOX.east], [DATA_BBOX.north, DATA_BBOX.west], [DATA_BBOX.north, DATA_BBOX.east]]) keys.add(mercatorQuadkey(la, lo, ZOOM));
console.log(`area in EPSG:3857: x ${X0.toFixed(0)}..${X1.toFixed(0)}, y ${Y0.toFixed(0)}..${Y1.toFixed(0)}; tiles ${[...keys].join(', ')}`);

interface Part { key: string; url: string; bytes: number; col: number; row: number; w: number; h: number }
let res = 0, gx0 = 0, gy1 = 0, W = 0, H = 0;
let out: Uint8Array | null = null, seen = new Uint8Array(0);
const parts: Part[] = [];
for (const key of keys) {
  const url = `${BASE}/chm/${key}.tif`;
  const head = await fetch(url, { method: 'HEAD' });
  if (!head.ok) throw new Error(`HTTP ${head.status} for ${url}`);
  const tiff = await fromUrl(url);
  const img = await tiff.getImage(0), maskImg = await tiff.getImage(1);
  const [tx0, ty1] = img.getOrigin(), r = img.getResolution()[0];
  if (maskImg.getWidth() !== img.getWidth() || maskImg.getBitsPerSample() !== 1) throw new Error(`${url}: image 1 is not the full-size mask`);
  if (!out) {
    res = r;
    // the output grid is the tiles' own pixel grid
    gx0 = tx0 + Math.floor((X0 - tx0) / res) * res;
    gy1 = ty1 - Math.floor((ty1 - Y1) / res) * res;
    W = Math.ceil((X1 - gx0) / res);
    H = Math.ceil((gy1 - Y0) / res);
    out = new Uint8Array(W * H).fill(NODATA);
    seen = new Uint8Array(W * H);
    console.log(`grid ${W} x ${H} px of ${res.toFixed(4)} m`);
  }
  const col = Math.round((gx0 - tx0) / res), row = Math.round((ty1 - gy1) / res);
  const win: [number, number, number, number] = [Math.max(0, col), Math.max(0, row), Math.min(img.getWidth(), col + W), Math.min(img.getHeight(), row + H)];
  if (win[0] >= win[2] || win[1] >= win[3]) continue;
  const w = win[2] - win[0], h = win[3] - win[1];
  const t0 = Date.now();
  // Read in bands of block rows, so a dropped request does not lose the whole window.
  const read = async (image: typeof img): Promise<Uint8Array> => {
    const all = new Uint8Array(w * h);
    for (let y = win[1]; y < win[3];) {
      const next = Math.min(win[3], (Math.floor(y / 512) + 4) * 512);
      for (let attempt = 1; ; attempt++) {
        try {
          const ras = (await image.readRasters({ window: [win[0], y, win[2], next], samples: [0] })) as unknown as Uint8Array[];
          all.set(ras[0], (y - win[1]) * w);
          break;
        } catch (e) {
          if (attempt >= 4) throw e;
          console.warn(`  retry ${attempt} (rows ${y}..${next}): ${(e as Error).message}`);
        }
      }
      y = next;
    }
    return all;
  };
  const chm = await read(img), mask = await read(maskImg);
  let masked = 0;
  for (let rr = 0; rr < h; rr++) {
    for (let cc = 0; cc < w; cc++) {
      const o = (win[1] - row + rr) * W + (win[0] - col + cc), i = rr * w + cc;
      out[o] = Math.min(NODATA - 1, chm[i]);
      if (mask[i]) seen[o] = 1;
      else masked++;
    }
  }
  parts.push({ key, url, bytes: Number(head.headers.get('content-length')), col: win[0], row: win[1], w, h });
  console.log(`  ${key}: window ${w} x ${h}, ${(100 * masked / (w * h)).toFixed(2)} % masked, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
if (!out) throw new Error('no tile covers the area');

// Imagery dates: the tile's metadata is a GeoJSON of observation polygons (longitude / latitude) with `acq_date`.
// Reported as the share of a 200 m grid of points over the area that each date's polygons cover.
const grid: { lon: number; lat: number; date: string | null }[] = [];
for (let lat = DATA_BBOX.south + 0.0009; lat < DATA_BBOX.north; lat += 0.0018) for (let lon = DATA_BBOX.west + 0.0009; lon < DATA_BBOX.east; lon += 0.0018) grid.push({ lon, lat, date: null });
for (const p of parts) {
  const r = await fetch(`${BASE}/metadata/${p.key}.geojson`);
  if (!r.ok) { console.warn(`  no metadata for ${p.key} (HTTP ${r.status})`); continue; }
  const gj = (await r.json()) as { features: { properties: { acq_date?: string }; geometry: { type: string; coordinates: unknown } }[] };
  for (const f of gj.features) {
    const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as [number, number][][][];
    for (const poly of polys) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of poly[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 < DATA_BBOX.west || x0 > DATA_BBOX.east || y1 < DATA_BBOX.south || y0 > DATA_BBOX.north) continue;
      for (const g of grid) {
        if (g.lon < x0 || g.lon > x1 || g.lat < y0 || g.lat > y1) continue;
        let inside = false;
        for (const ring of poly) {
          for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [ax2, ay2] = ring[i], [bx2, by2] = ring[j];
            if ((ay2 > g.lat) !== (by2 > g.lat) && g.lon < ax2 + ((g.lat - ay2) / (by2 - ay2)) * (bx2 - ax2)) inside = !inside;
          }
        }
        if (inside) g.date = f.properties.acq_date ?? 'unknown';
      }
    }
  }
}
const dates: Record<string, number> = {};
for (const g of grid) dates[g.date ?? 'none'] = (dates[g.date ?? 'none'] ?? 0) + 1;
for (const k of Object.keys(dates)) dates[k] = +(dates[k] / grid.length).toFixed(4);

let covered = 0, tall = 0, tallMasked = 0;
for (let i = 0; i < out.length; i++) { if (seen[i]) { covered++; if (out[i] >= 3) tall++; } else if (out[i] !== NODATA && out[i] >= 3) tallMasked++; }
mkdirSync(OUT_DIR, { recursive: true });
writeGeoTiff(OUT, { width: W, height: H, x0: gx0, y1: gy1, res, data: out, nodata: NODATA, scale: 1, epsg: 3857 }, 'Meta/WRI High Resolution Canopy Height Map v2, metres');
writeGeoTiff(OUT_MASK, { width: W, height: H, x0: gx0, y1: gy1, res, data: seen, nodata: null, scale: 1, epsg: 3857 }, 'Meta/WRI CHMv2 observation mask: 1 observed, 0 masked');
writeFileSync(`${OUT_DIR}/canopy.meta.json`, JSON.stringify({
  source: 'High Resolution Canopy Height Maps v2 (CHMv2), Meta and World Resources Institute',
  licence: 'CC BY 4.0', attribution: 'Meta and World Resources Institute (WRI), High Resolution Canopy Height Maps v2; source imagery © Vantor',
  registry: 'https://registry.opendata.aws/dataforgood-fb-forestsv2/', tiles: parts, file: OUT,
  pixel: `${res} m (EPSG:3857)`, stored: `uint8 metres, nodata 255 outside the tiles; ${OUT_MASK}: 0 where the source mask is 0`, bounds: { x0: gx0, x1: gx0 + W * res, y0: gy1 - H * res, y1: gy1 },
  imageryDates: Object.fromEntries(Object.entries(dates).sort()), fetchedAt: new Date().toISOString(),
  pixels: { total: W * H, observed: covered, atLeast3m: tall, atLeast3mUnderMask: tallMasked },
}, null, 2));
console.log(`wrote ${OUT} (${(statSync(OUT).size / 1e6).toFixed(1)} MB): ${covered} of ${W * H} px observed, ${tall} px of 3 m or more (${(100 * tall / covered).toFixed(1)} %), under the mask ${(100 * tallMasked / (W * H - covered)).toFixed(1)} %`);
console.log('imagery dates:', Object.keys(dates).sort().slice(0, 20).join(' | '));
