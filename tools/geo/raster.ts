// Generic single-band raster helpers for the data tools (R1, docs/realism/r1/NOTES.md).
//
// Made to be reused by any step that samples a projected GeoTIFF: Open Buildings heights (R1), canopy heights for
// trees later. Nothing in here knows about buildings or about Kuching:
//   - lonLatToUtm():   WGS84 degrees -> UTM metres (the CRS of most global rasters cut in UTM zones)
//   - readGeoTiff():   one band of a local GeoTIFF file as a Raster (nodata and georeference read from the file)
//   - writeGeoTiff():  a north-up Int16 / Float32 Raster as a deflate-compressed GeoTIFF that GDAL and geotiff.js read
//   - sampleRing():    the pixels whose centres fall inside a polygon ring, optionally only those a given distance
//                      inside its edge (with fallbacks for footprints smaller than a few pixels)
//   - samplePoint():   the pixel under one point
//   - quantile():      a robust statistic of the sampled values
// The raster's CRS is whatever the caller projects into; a ring is given as [x0, y0, x1, y1, ...] in that CRS.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fromArrayBuffer } from 'geotiff';

/** A north-up raster: pixel (col, row) covers x0 + col*res .. +res, y1 - row*res .. -res. */
export interface Raster {
  width: number;
  height: number;
  /** West edge and north edge of the raster, in CRS units. */
  x0: number;
  y1: number;
  /** Pixel size in CRS units (square pixels). */
  res: number;
  data: Int16Array | Float32Array | Uint8Array | Uint16Array;
  /** Stored value meaning "no data" (compared exactly), or null. */
  nodata: number | null;
  /** Multiply stored values by this to get physical units (e.g. 0.1 for decimetres). */
  scale: number;
  /** EPSG code of the CRS, when known. */
  epsg?: number;
}

// ---- projection --------------------------------------------------------------------------------------------------

const A = 6378137, F = 1 / 298.257223563, K0 = 0.9996;
const E2 = F * (2 - F), EP2 = E2 / (1 - E2);

/** UTM zone of a longitude (no Norway / Svalbard exceptions). */
export const utmZone = (lon: number): number => Math.floor((lon + 180) / 6) + 1;
/** EPSG code of a WGS84 / UTM zone. */
export const utmEpsg = (zone: number, north: boolean): number => (north ? 32600 : 32700) + zone;

/** WGS84 degrees -> UTM [easting, northing] in metres (Snyder's series, sub-millimetre within a zone). */
export function lonLatToUtm(lat: number, lon: number, zone = utmZone(lon)): [number, number] {
  const phi = (lat * Math.PI) / 180, lam = (lon * Math.PI) / 180, lam0 = (((zone - 1) * 6 - 180 + 3) * Math.PI) / 180;
  const s = Math.sin(phi), c = Math.cos(phi), t = Math.tan(phi);
  const N = A / Math.sqrt(1 - E2 * s * s), T = t * t, C = EP2 * c * c, a = c * (lam - lam0);
  const e4 = E2 * E2, e6 = e4 * E2;
  const M = A * ((1 - E2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * phi - ((3 * E2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * phi)
    + ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * phi) - ((35 * e6) / 3072) * Math.sin(6 * phi));
  const x = K0 * N * (a + ((1 - T + C) * a ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * EP2) * a ** 5) / 120) + 500000;
  let y = K0 * (M + N * t * ((a * a) / 2 + ((5 - T + 9 * C + 4 * C * C) * a ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * EP2) * a ** 6) / 720));
  if (lat < 0) y += 10000000;
  return [x, y];
}

/** WGS84 degrees -> web mercator (EPSG:3857) [x, y] in projected metres (true metres x 1/cos(latitude)). */
export function lonLatToMercator(lat: number, lon: number): [number, number] {
  return [(A * lon * Math.PI) / 180, A * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))];
}

/** The quadkey of the web-mercator tile at `zoom` that holds a point (the naming of many global tile sets). */
export function mercatorQuadkey(lat: number, lon: number, zoom: number): string {
  const n = 2 ** zoom, [x, y] = lonLatToMercator(lat, lon), half = Math.PI * A;
  const tx = Math.floor(((x + half) / (2 * half)) * n), ty = Math.floor(((half - y) / (2 * half)) * n);
  let q = '';
  for (let i = zoom - 1; i >= 0; i--) q += ((tx >> i) & 1) + 2 * ((ty >> i) & 1);
  return q;
}

// ---- GeoTIFF in and out ------------------------------------------------------------------------------------------

/** Read one band (default the first) of a north-up GeoTIFF file. `scale` is applied by the sampling helpers. */
export async function readGeoTiff(path: string, band = 0, scale = 1): Promise<Raster> {
  const buf = readFileSync(path);
  const tiff = await fromArrayBuffer(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const img = await tiff.getImage();
  const [x0, y1] = img.getOrigin();
  const [rx, ry] = img.getResolution();
  if (Math.abs(rx + ry) > 1e-9 * Math.abs(rx)) throw new Error(`${path}: only north-up square pixels are supported (res ${rx}, ${ry})`);
  const ras = (await img.readRasters({ samples: [band] })) as unknown as Raster['data'][];
  const keys = img.getGeoKeys() as { ProjectedCSTypeGeoKey?: number } | null;
  return { width: img.getWidth(), height: img.getHeight(), x0, y1, res: rx, data: ras[0], nodata: img.getGDALNoData(), scale, epsg: keys?.ProjectedCSTypeGeoKey };
}

/**
 * Write a Raster as a strip-organised, deflate-compressed (horizontal predictor for integers) classic GeoTIFF with
 * its EPSG code, pixel scale, tie point and GDAL_NODATA. Int16, Uint8, Uint16 and Float32 data.
 */
export function writeGeoTiff(path: string, r: Raster, description = ''): void {
  const { width: W, height: H, data } = r;
  const bytes = data.BYTES_PER_ELEMENT;
  const isFloat = data instanceof Float32Array, signed = data instanceof Int16Array;
  const predictor = isFloat ? 1 : 2;
  const ROWS = 32;
  const strips: Buffer[] = [];
  for (let r0 = 0; r0 < H; r0 += ROWS) {
    const rows = Math.min(ROWS, H - r0);
    const raw = Buffer.alloc(rows * W * bytes);
    for (let rr = 0; rr < rows; rr++) {
      const off = (r0 + rr) * W;
      let prev = 0;
      for (let c = 0; c < W; c++) {
        const v = data[off + c];
        const o = (rr * W + c) * bytes;
        if (isFloat) raw.writeFloatLE(v, o);
        else {
          const d = predictor === 2 ? v - prev : v;
          prev = v;
          if (bytes === 1) raw.writeUInt8(d & 0xff, o);
          else raw.writeUInt16LE(d & 0xffff, o);
        }
      }
    }
    strips.push(deflateSync(raw, { level: 9 }));
  }
  // IFD entries: [tag, type, count, value(s)]; types 2 ASCII, 3 SHORT, 4 LONG, 12 DOUBLE
  type Entry = [number, number, number, number[] | string];
  const nStrips = strips.length;
  const ascii = (s: string) => s + '\0';
  const entries: Entry[] = [
    [256, 4, 1, [W]], [257, 4, 1, [H]], [258, 3, 1, [bytes * 8]], [259, 3, 1, [8]], [262, 3, 1, [1]],
    [273, 4, nStrips, new Array(nStrips).fill(0)], [277, 3, 1, [1]], [278, 4, 1, [ROWS]], [279, 4, nStrips, strips.map((s) => s.length)],
    [284, 3, 1, [1]], [317, 3, 1, [predictor]], [339, 3, 1, [isFloat ? 3 : signed ? 2 : 1]],
    [33550, 12, 3, [r.res, r.res, 0]], [33922, 12, 6, [0, 0, 0, r.x0, r.y1, 0]],
    [34735, 3, 16, [1, 1, 0, 3, 1024, 0, 1, 1, 1025, 0, 1, 1, 3072, 0, 1, r.epsg ?? 32767]],
  ];
  if (description) entries.push([270, 2, ascii(description).length, ascii(description)]);
  if (r.nodata !== null) entries.push([42113, 2, ascii(String(r.nodata)).length, ascii(String(r.nodata))]);
  entries.sort((a, b) => a[0] - b[0]);
  const size = (t: number) => (t === 2 ? 1 : t === 3 ? 2 : t === 4 ? 4 : 8);
  // layout: header 8 | IFD | out-of-line values | strips
  const ifdLen = 2 + entries.length * 12 + 4;
  let extra = 0;
  const extraOff: number[] = [];
  for (const e of entries) {
    const len = size(e[1]) * e[2];
    extraOff.push(len > 4 ? 8 + ifdLen + extra : -1);
    if (len > 4) extra += len + (len % 2);
  }
  let stripPos = 8 + ifdLen + extra;
  const offsets = strips.map((s) => { const o = stripPos; stripPos += s.length; return o; });
  entries.find((e) => e[0] === 273)![3] = offsets;
  const out = Buffer.alloc(stripPos);
  out.write('II', 0, 'ascii');
  out.writeUInt16LE(42, 2);
  out.writeUInt32LE(8, 4);
  let p = 8;
  out.writeUInt16LE(entries.length, p); p += 2;
  const put = (buf: Buffer, at: number, e: Entry) => {
    const [, type, count, v] = e;
    if (type === 2) { buf.write(v as string, at, 'latin1'); return; }
    const vals = v as number[];
    for (let i = 0; i < count; i++) {
      if (type === 3) buf.writeUInt16LE(vals[i], at + i * 2);
      else if (type === 4) buf.writeUInt32LE(vals[i], at + i * 4);
      else buf.writeDoubleLE(vals[i], at + i * 8);
    }
  };
  entries.forEach((e, i) => {
    out.writeUInt16LE(e[0], p); out.writeUInt16LE(e[1], p + 2); out.writeUInt32LE(e[2], p + 4);
    if (extraOff[i] < 0) put(out, p + 8, e);
    else { out.writeUInt32LE(extraOff[i], p + 8); put(out, extraOff[i], e); }
    p += 12;
  });
  out.writeUInt32LE(0, p);
  strips.forEach((s, i) => s.copy(out, offsets[i]));
  writeFileSync(path, out);
}

// ---- sampling ----------------------------------------------------------------------------------------------------

export interface RingSample {
  /** Valid values (scaled to physical units), in raster order. */
  values: number[];
  /** Pixel centres inside the ring (before the inset rule) and how many of the used ones were nodata. */
  inside: number;
  nodata: number;
  /** Which pixels were used: those at least `inset` inside the edge, all inside, or the one under the centroid. */
  mode: 'inset' | 'inside' | 'centroid' | 'none';
}

const valueAt = (r: Raster, col: number, row: number): number | null => {
  if (col < 0 || row < 0 || col >= r.width || row >= r.height) return null;
  const v = r.data[row * r.width + col];
  return v === r.nodata || Number.isNaN(v) ? null : v * r.scale;
};

/** The pixel under a point (x, y in the raster's CRS), or null outside the raster or on nodata. */
export function samplePoint(r: Raster, x: number, y: number): number | null {
  return valueAt(r, Math.floor((x - r.x0) / r.res), Math.floor((r.y1 - y) / r.res));
}

function distToRing(px: number, py: number, ring: ArrayLike<number>): number {
  let best = Infinity;
  for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
    const ax = ring[j], ay = ring[j + 1], bx = ring[i], by = ring[i + 1];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy));
  }
  return best;
}

/**
 * Pixels whose centres lie inside `ring` (even-odd; holes may be passed as `holes`). With `inset` > 0 only the
 * pixels at least that far inside the edge are used, unless fewer than `minPixels` of them are valid; then every
 * inside pixel is used; with none inside (a footprint smaller than a pixel) the pixel under the ring's centroid.
 */
export function sampleRing(r: Raster, ring: ArrayLike<number>, opts: { inset?: number; minPixels?: number; holes?: ArrayLike<number>[] } = {}): RingSample {
  const inset = opts.inset ?? 0, minPixels = opts.minPixels ?? 3;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < ring.length; i += 2) {
    minX = Math.min(minX, ring[i]); maxX = Math.max(maxX, ring[i]);
    minY = Math.min(minY, ring[i + 1]); maxY = Math.max(maxY, ring[i + 1]);
  }
  const rings = [ring, ...(opts.holes ?? [])];
  const c0 = Math.max(0, Math.floor((minX - r.x0) / r.res)), c1 = Math.min(r.width - 1, Math.floor((maxX - r.x0) / r.res));
  const r0 = Math.max(0, Math.floor((r.y1 - maxY) / r.res)), r1 = Math.min(r.height - 1, Math.floor((r.y1 - minY) / r.res));
  const all: number[] = [], deep: number[] = [];
  let inside = 0, ndAll = 0, ndDeep = 0;
  const xs: number[] = [];
  for (let row = r0; row <= r1; row++) {
    const py = r.y1 - (row + 0.5) * r.res;
    xs.length = 0;
    for (const rg of rings) {
      for (let i = 0, n = rg.length, j = n - 2; i < n; j = i, i += 2) {
        const ay = rg[j + 1], by = rg[i + 1];
        if ((ay > py) !== (by > py)) xs.push(rg[j] + ((py - ay) / (by - ay)) * (rg[i] - rg[j]));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const ca = Math.max(c0, Math.ceil((xs[k] - r.x0) / r.res - 0.5)), cb = Math.min(c1, Math.floor((xs[k + 1] - r.x0) / r.res - 0.5));
      for (let col = ca; col <= cb; col++) {
        inside++;
        const v = valueAt(r, col, row);
        if (v === null) ndAll++; else all.push(v);
        if (inset > 0) {
          const px = r.x0 + (col + 0.5) * r.res;
          let d = Infinity;
          for (const rg of rings) d = Math.min(d, distToRing(px, py, rg));
          if (d >= inset) { if (v === null) ndDeep++; else deep.push(v); }
        }
      }
    }
  }
  if (inset > 0 && deep.length >= minPixels) return { values: deep, inside, nodata: ndDeep, mode: 'inset' };
  if (all.length > 0) return { values: all, inside, nodata: ndAll, mode: 'inside' };
  let cx = 0, cy = 0;
  const n = ring.length / 2;
  for (let i = 0; i < ring.length; i += 2) { cx += ring[i]; cy += ring[i + 1]; }
  const v = samplePoint(r, cx / n, cy / n);
  return v === null ? { values: [], inside, nodata: ndAll, mode: 'none' } : { values: [v], inside, nodata: ndAll, mode: 'centroid' };
}

/** Linear-interpolated quantile (q in 0..1) of unsorted values; NaN for an empty list. */
export function quantile(values: readonly number[], q: number): number {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const p = (s.length - 1) * q, i = Math.floor(p), f = p - i;
  return i + 1 < s.length ? s[i] * (1 - f) + s[i + 1] * f : s[i];
}
