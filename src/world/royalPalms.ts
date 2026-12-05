// Street fix round 2 (flag `trees`): rows of royal palms (Roystonea regia) where the street photographs show them.
// Pure (no three.js): the chunk builder and the unit tests read the same rows.
//
// VERIFIED (docs/research/street-photos, Mapillary, CC BY-SA 4.0): a single row of royal palms on the grass median of
// Jalan Tun Abdul Rahman Yakub in Petra Jaya (north-petra-jaya-02, -03) and of the approach to it from the river
// (north-jalan-petra-jaya-approach-01, -02); a row on the north verge of Jalan Padungan's far east end, in front of the
// office towers (east-padungan-13, -14).
// APPROXIMATE: the spacing (about 11 m on the medians, 8 m on the verge, judged from the photographs), how far along
// each mapped way the row runs (Petra Jaya: the whole mapped way, 418 m; the approach: from the way's west end to
// 200 m east of the eastern photograph, of a way 2.6 km long; Padungan: in front of the towers), each palm's height.
import { CHUNK_SIZE, QUANT } from './config.ts';

export interface RoyalRow {
  /** OSM way the row runs beside. */
  way: number;
  /** Metres from the way's centre line, positive to the right of its direction. */
  off: number;
  /** Metres between palms, measured along `axis`. */
  step: number;
  /** The way's general direction (a unit vector; tools/dev/street-fix/tr-row-axis.mts). */
  axis: [number, number];
  /** World x range the row is planted in (all of the way without it). */
  x?: [number, number];
}
export const ROYAL_ROWS: readonly RoyalRow[] = [
  { way: 647453016, off: -6.2, step: 8, axis: [0.997, -0.074], x: [2400, 2700] }, // Jalan Padungan, far east: north verge of the eastbound carriageway
  { way: 234058852, off: 10.2, step: 11, axis: [0.619, 0.785] },                  // Petra Jaya: the median, right of the north-west-bound carriageway
  { way: 110703932, off: 8.5, step: 11, axis: [0.953, 0.304], x: [1340, 1800] },  // the approach: the median, right of the westbound carriageway
];
/** No other tree is drawn this close to a royal palm of a row. */
export const ROYAL_CLEAR = 4;

/**
 * The royal palms of a chunk's rows, chunk-local metres. `s` numbers the palm along its row (the same in every chunk).
 * A palm stands where the way's centre line crosses a line of the row's grid: lines across `axis`, `step` apart, fixed
 * in the world. So every chunk and every segment agree on each palm, and the spacing does not jump where the way bends.
 */
export function royalPalmSites(data: { cx: number; cz: number; roads: { id: number; p: number[] }[] }): { x: number; z: number; s: number }[] {
  const out: { x: number; z: number; s: number }[] = [], ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  for (const row of ROYAL_ROWS) {
    for (const r of data.roads) {
      if (r.id !== row.way) continue;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const ax = ox + r.p[i] / QUANT, az = oz + r.p[i + 1] / QUANT, bx = ox + r.p[i + 2] / QUANT, bz = oz + r.p[i + 3] / QUANT;
        const l = Math.hypot(bx - ax, bz - az);
        if (l < 0.01) continue;
        const tx = (bx - ax) / l, tz = (bz - az) / l;
        const ua = ax * row.axis[0] + az * row.axis[1], ub = bx * row.axis[0] + bz * row.axis[1];
        if (Math.abs(ub - ua) < 1e-6) continue;
        // a line through a shared end belongs to the segment it is the lower end of
        for (let k = Math.ceil(Math.min(ua, ub) / row.step); k * row.step < Math.max(ua, ub); k++) {
          const t = (k * row.step - ua) / (ub - ua), x = ax + (bx - ax) * t - tz * row.off, z = az + (bz - az) * t + tx * row.off;
          if (row.x && (x < row.x[0] || x > row.x[1])) continue;
          // (a palm the offset puts just over the chunk's edge still belongs to this chunk: the next one does not hold this segment)
          out.push({ x: x - ox, z: z - oz, s: k });
        }
      }
    }
  }
  return out;
}
