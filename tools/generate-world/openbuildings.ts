// R1: a measured height for each footprint from Google Open Buildings 2.5D Temporal (2023, band building_height).
//
// The raster is fetched by tools/extract-map-data/fetch-openbuildings.ts (1 m pixels in UTM 49N, decimetres).
//
// 1. Co-registration. The raster and the footprints do not line up: the raster's buildings sit 3.5-6.5 m north of the
//    OSM and Overture outlines, by an amount that differs between the footprint sources (each was traced on its own
//    imagery) and across the city (tools/dev/r1-offset.mts). So the shift is estimated per REG_CELL-metre cell and per
//    source, as the one that puts the most built pixels (>= MIN_BUILT) inside that cell's footprints (a 2 m search
//    over REG_RANGE, refined to 1 m); a cell with fewer than REG_MIN footprints of a source takes that source's
//    citywide shift, and so does a cell whose shift is more than REG_MAX_DEV metres from it (a cell of few, odd
//    footprints, or the edge of the search). The footprints are moved onto the raster only to read it: their positions in the world do not
//    change.
// 2. Sampling. Each footprint is projected into the raster's CRS, shifted, and the pixels whose centres lie at least
//    INSET inside its outline are read (all inside pixels for a footprint too small for that; the pixel under the
//    centroid for one smaller than a pixel). Edge pixels are left out: the model's effective resolution is about 4 m,
//    so next to a wall they mix the roof with the ground or the neighbour.
// 3. Validity: pixels under MIN_BUILT are "no building here"; a footprint where fewer than MIN_COVER of its pixels are
//    built gets no measured height (Open Buildings does not see a building there in 2023: demolished, not yet built,
//    under trees, or a footprint that is not a building). The height is the QUANTILE of the built pixels (the median:
//    chosen against the OSM-tagged buildings, docs/realism/r1/NOTES.md; one tall neighbour or a crane does not move
//    it). It must be plausible: MIN_H..MAX_H metres and at most MAX_SLENDER times the square root of the footprint
//    area (a 20 m2 kiosk read as 25 m is a neighbour's tower bleeding in, not a 25 m kiosk).
// The rounding to storeys happens at run time with the building type (src/world/arch/buildingType.ts), so the facade
// atlas stays one storey per row.
import { existsSync } from 'node:fs';
import { worldToGeo } from '../../src/world/GeoProjection.ts';
import { lonLatToUtm, quantile, readGeoTiff, sampleRing, type Raster } from '../geo/raster.ts';

export const OB_FILE = 'data-src/openbuildings/building_height_2023_1m.tif';
export const OB_RULES = {
  INSET: 1.5, MIN_PIXELS: 4, MIN_BUILT: 1.5, MIN_COVER: 0.5, QUANTILE: 0.5, MIN_H: 2.5, MAX_H: 100, MAX_SLENDER: 5,
  REG_CELL: 512, REG_MIN: 25, REG_MAX_DEV: 4, REG_SAMPLE: 80, REG_RANGE: { x: [-8, 8], y: [-4, 12] }, REG_AREA: [60, 3000],
} as const;

export interface ObRaster { raster: Raster; zone: number }

/** The fetched raster, or null when it was never fetched (the build then keeps the old heights). */
export async function loadOpenBuildings(file = OB_FILE): Promise<ObRaster | null> {
  if (!existsSync(file)) return null;
  const raster = await readGeoTiff(file, 0, 0.1);
  if (!raster.epsg || Math.floor(raster.epsg / 100) !== 326) throw new Error(`${file}: expected a WGS84 / UTM north CRS, got EPSG:${raster.epsg}`);
  return { raster, zone: raster.epsg - 32600 };
}

/** World-metre rings ([x, z] points) -> flat rings in the raster's CRS. */
export function ringsToRaster(ob: ObRaster, rings: [number, number][][]): number[][] {
  return rings.map((r) => {
    const out = new Array<number>(r.length * 2);
    r.forEach(([x, z], i) => { const [lat, lon] = worldToGeo(x, z); const [e, n] = lonLatToUtm(lat, lon, ob.zone); out[i * 2] = e; out[i * 2 + 1] = n; });
    return out;
  });
}

const shifted = (ring: number[], dx: number, dy: number) => ring.map((v, i) => v + (i % 2 ? dy : dx));

/** Share of built pixels inside a footprint moved by (dx, dy). */
function builtShare(ob: ObRaster, ring: number[], dx: number, dy: number): number {
  const s = sampleRing(ob.raster, shifted(ring, dx, dy), { inset: 0 });
  if (!s.values.length) return 0;
  let b = 0;
  for (const v of s.values) if (v >= OB_RULES.MIN_BUILT) b++;
  return b / s.values.length;
}

function bestShift(ob: ObRaster, rings: number[][]): [number, number] {
  const score = (dx: number, dy: number) => { let s = 0; for (const r of rings) s += builtShare(ob, r, dx, dy); return s; };
  const { x, y } = OB_RULES.REG_RANGE;
  let best: [number, number] = [0, 0], bs = -1;
  for (let dy = y[0]; dy <= y[1]; dy += 2) for (let dx = x[0]; dx <= x[1]; dx += 2) { const s = score(dx, dy); if (s > bs) { bs = s; best = [dx, dy]; } }
  const [cx, cy] = best;
  for (let dy = cy - 1; dy <= cy + 1; dy++) for (let dx = cx - 1; dx <= cx + 1; dx++) { if (dx === cx && dy === cy) continue; const s = score(dx, dy); if (s > bs) { bs = s; best = [dx, dy]; } }
  return best;
}

export interface Footprint { src: number; ring: number[]; area: number }
export interface Registration {
  shiftOf(src: number, x: number, y: number): [number, number];
  /** Citywide shift per source and every cell's own (cells that had enough footprints), for the report. */
  global: Record<number, [number, number]>;
  cells: { src: number; cell: string; n: number; shift: [number, number]; kept: boolean }[];
}

/** Estimate the raster-minus-footprint shift per cell and source (see the header). Deterministic. */
export function register(ob: ObRaster, fps: Footprint[]): Registration {
  const C = OB_RULES.REG_CELL;
  const cellOf = (x: number, y: number) => `${Math.floor(x / C)}_${Math.floor(y / C)}`;
  const groups = new Map<string, number[][]>(), all = new Map<number, number[][]>();
  // every k-th usable footprint, so a cell's sample spreads over the cell
  for (const f of fps) {
    if (f.area < OB_RULES.REG_AREA[0] || f.area > OB_RULES.REG_AREA[1]) continue;
    const key = `${f.src}|${cellOf(f.ring[0], f.ring[1])}`;
    const g = groups.get(key) ?? []; g.push(f.ring); groups.set(key, g);
  }
  const thin = (a: number[][], n: number) => (a.length <= n ? a : a.filter((_, i) => i % Math.ceil(a.length / n) === 0));
  for (const [key, g] of groups) { const src = Number(key.split('|')[0]); const a = all.get(src) ?? []; a.push(...thin(g, 20)); all.set(src, a); }
  const global: Record<number, [number, number]> = {};
  for (const [src, a] of all) global[src] = bestShift(ob, thin(a, 600));
  const cells: Registration['cells'] = [];
  const table = new Map<string, [number, number]>();
  for (const [key, g] of [...groups].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (g.length < OB_RULES.REG_MIN) continue;
    const [src, cell] = key.split('|');
    const shift = bestShift(ob, thin(g, OB_RULES.REG_SAMPLE)), gl = global[Number(src)];
    const kept = Math.abs(shift[0] - gl[0]) <= OB_RULES.REG_MAX_DEV && Math.abs(shift[1] - gl[1]) <= OB_RULES.REG_MAX_DEV;
    if (kept) table.set(key, shift);
    cells.push({ src: Number(src), cell, n: g.length, shift, kept });
  }
  return { global, cells, shiftOf: (src, x, y) => table.get(`${src}|${cellOf(x, y)}`) ?? global[src] ?? [0, 0] };
}

export interface ObSample {
  /** Measured height in metres, or null when the sample is not valid. */
  h: number | null;
  /** Why there is no height: 'none' (no pixel), 'unbuilt' (Open Buildings sees no building), 'implausible'. */
  reason?: 'none' | 'unbuilt' | 'implausible';
  /** Pixels used, the share of them built, and which pixels were used. */
  n: number;
  cover: number;
  mode: string;
  /** The built pixels' heights, for analysis (only with `keepValues`). */
  values?: number[];
}

/** One footprint (rings already in the raster's CRS, see ringsToRaster) moved by `shift` -> its measured height. */
export function measureFootprint(ob: ObRaster, rings: number[][], area: number, shift: [number, number], keepValues = false, q: number = OB_RULES.QUANTILE): ObSample {
  const [dx, dy] = shift;
  const s = sampleRing(ob.raster, shifted(rings[0], dx, dy), { inset: OB_RULES.INSET, minPixels: OB_RULES.MIN_PIXELS, holes: rings.slice(1).map((r) => shifted(r, dx, dy)) });
  if (!s.values.length) return { h: null, reason: 'none', n: 0, cover: 0, mode: s.mode };
  const built = s.values.filter((v) => v >= OB_RULES.MIN_BUILT);
  const cover = built.length / s.values.length;
  const base: ObSample = { h: null, n: s.values.length, cover, mode: s.mode, ...(keepValues ? { values: built } : {}) };
  if (cover < OB_RULES.MIN_COVER) return { ...base, reason: 'unbuilt' };
  const h = quantile(built, q);
  if (!(h >= OB_RULES.MIN_H && h <= OB_RULES.MAX_H) || h > OB_RULES.MAX_SLENDER * Math.sqrt(Math.max(area, 1))) return { ...base, reason: 'implausible' };
  return { ...base, h };
}
