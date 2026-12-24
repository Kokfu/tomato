// N3-M1 (flag `people`): where people walk in the hand-built streets. Pure TypeScript (no three.js, no DOM).
//
// - A five-foot way has goods, cafe tables and columns in it (district/frontLayout.ts, and a V5 section's own). The walk
//   keeps to the middle and steps round them, as a person does, where the old straight line ended at the first one.
// - India Street is a mapped area, not a way, so no road of the data leads along it: walks are laid along its spine, three
//   abreast each side of the canopy's columns, between them and the stalls.
import { ARCADE_DEPTH } from '../world/arch/frontage.ts';
import { INDIA_KEY, POST_R, STALL_OUT, indiaSpine } from '../world/district/indiaStreet.ts';
import { m5Enabled } from '../world/district/m5.ts';

/** Metres between two points of a lane, and how far sideways it may step from one to the next. */
export const LANE_STEP = 1, SIDESTEP = 0.3;
/** Depths behind the street face a five-foot way is walked at, the best first (m). */
const DEPTHS = [0.5, 0.43, 0.57, 0.36, 0.64].map((k) => k * ARCADE_DEPTH);
/** The same for the ledge in front of the columns, on the street's side of them (a V5 section's drain cover is 0.24-0.78 m out). */
export const LEDGE = [-0.45, -0.55, -0.7];

/**
 * The longest walk along a five-foot way: from (ax, az), `len` metres along the unit direction (ux, uz), at a depth behind
 * the street face ((nx, nz) points to the street) that keeps clear of what stands there. World metres [x, z, ...], or null
 * when no stretch is `least` metres long.
 */
export function arcadeLane(ax: number, az: number, ux: number, uz: number, nx: number, nz: number, len: number, clear: (x: number, z: number) => boolean, least: number, depths = DEPTHS): number[] | null {
  const n = Math.floor((len - 2) / LANE_STEP);
  let best: number[] = [], cur: number[] = [], d = depths[0];
  for (let i = 0; i <= n; i++) {
    const s = 1 + i * LANE_STEP, x = ax + ux * s, z = az + uz * s;
    // the depth nearest the middle that can be reached from the last one (any, at the start of a stretch)
    const at = depths.find((q) => (!cur.length || Math.abs(q - d) <= SIDESTEP) && clear(x - nx * q, z - nz * q));
    if (at === undefined) {
      if (cur.length > best.length) best = cur;
      cur = [];
      continue;
    }
    d = at; cur.push(x - nx * at, z - nz * at);
  }
  if (cur.length > best.length) best = cur;
  return (best.length / 2 - 1) * LANE_STEP >= least ? best : null;
}

/** The walks of one side of India Street are this far apart (m), so that people pass each other. */
const ABREAST = [-0.65, 0, 0.65];

/** The walks along India Street in this chunk (none elsewhere, or with `?m5=0`): world metres [x, z, ...], west to east. */
export function indiaLanes(cx: number, cz: number): number[][] {
  if (!m5Enabled() || `${cx}_${cz}` !== INDIA_KEY) return [];
  const out: number[][] = Array.from({ length: 6 }, () => []);
  for (const a of indiaSpine()) {
    // half-way between the columns on the middle line and the stalls' street edge (0.45 m from their middle)
    const post = a.w / 2 - POST_R, stall = STALL_OUT + 0.45, d = (post + stall) / 2;
    ABREAST.forEach((off, i) => {
      out[i].push(a.x + a.nx * (d + off), a.z + a.nz * (d + off));
      out[i + 3].push(a.x + a.nx * (a.w - d - off), a.z + a.nz * (a.w - d - off));
    });
  }
  return out;
}
