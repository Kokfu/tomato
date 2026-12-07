// Street fix, place 6: Lebuh Wayang (Theatre Street), the short street from Main Bazaar up to the Hong San Si Temple.
// Pure data (no three.js): the lot table (mainBazaar.ts), the mesh builder (WayangMesh.ts) and the unit tests read it.
//
// WHAT IS REAL: the footprints and the road (OpenStreetMap, unchanged). The street is named after the Chinese opera
// stage that faces the temple across the road.
// VERIFIED FORM (docs/research/street-photos/02-old-town-core.md section 6):
//  - oldtown-wayang-01 (Marufish, 2015, CC BY-SA 2.0): the stage, seen from the temple side: a green glazed tile roof
//    with a decorated ridge (two dragons and a pearl), a teal awning over an open front used as a cafe, a black tent
//    and potted shrubs on its north side, a string of red lanterns. oldtown-ewe-hai-08 and -04 (Mapillary, filipb,
//    2024-09, CC BY-SA 4.0) show the same green roof and teal awning still there, east of the temple.
//  - oldtown-wayang-02 (Marufish, 2015): the west row north of Jalan Ewe Hai, south to north: a two-storey lot with a
//    band of glass louvres under a flat top, a black lot, a salmon lot with two dark casements, a narrow white lot with
//    a balcony, a brown three-storey lot under a gable.
// The photographs carry no position. The row is placed by the hostel mapped at "1 Wayang Street" (OSM node 4506109859)
// whose sign the photograph shows; the stage by what stands behind it in the photograph (the multi-storey car park on
// the right, the park's trees on the left) and by the 2024 photographs. Both placements are Approximate.
// APPROXIMATE: which mapped lot is which (six equal lots on a 31 m wall), every paint (2015; the corner lot is yellow
// in the 2024 photograph of its other face and is drawn yellow), the stage's plan and heights, what stands behind it.
import { streetFixEnabled } from './streetfix.ts';

export const WY_CHUNK = { cx: 1, cz: 0 } as const;
/** The mapped block whose west end, at the kerb opposite the temple, is the stage (OSM way). */
export const WY_STAGE = 233691127;
/** Its wall edge on the street: the stage's front. */
export const WY_STAGE_EDGE = 3;
/** The west row north of Jalan Ewe Hai: building and wall edge (lot 0 at the Ewe Hai corner). */
export const WY_ROW = { b: 1380299000, e: 1, n: 6 } as const;

/** The stage: half width of the hall, depth of the open floor and of the hall, wall and ridge heights (metres). */
export const WY_HALL = { half: 5.3, floor: 5.0, depth: 9.4, wall: 4.3, ridge: 7.5, eave: 1.3 } as const;
/** The tent on the north side: how far it reaches, and the lanterns on the string above it. */
export const WY_TENT = 6.2, WY_LANTERN_N = 9;

let off: boolean | null = null;
/**
 * Part of the street fix. `?wyfix=0` is a diagnostic (not a flag): it leaves this place out and keeps the rest of the
 * street fix, for the before | after shots.
 */
export function wyEnabled(): boolean {
  if (off === null) off = /[?&]wyfix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !off;
}
/** Tests and tools: leave this place out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setWayangOff(v: boolean | null): void { off = v; }

/** True for the mapped building the street fix draws itself in near chunks (WayangMesh.ts) instead of the district row. */
export function wyReplaces(id: number): boolean { return id === WY_STAGE && wyEnabled(); }

/**
 * The stage's frame from the block's ring (world metres, x z pairs): origin at the middle of the street wall, `t` the
 * unit vector into the block (a), half the wall's length, and the block's depth. b runs to the right of `t`.
 */
export function wyStageFrame(ring: ArrayLike<number>): { x: number; z: number; tx: number; tz: number; half: number; depth: number } {
  const n = ring.length / 2, i = WY_STAGE_EDGE, j = (i + 1) % n;
  const ax = ring[i * 2], az = ring[i * 2 + 1], bx = ring[j * 2], bz = ring[j * 2 + 1];
  const x = (ax + bx) / 2, z = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az);
  let cx = 0, cz = 0;
  for (let k = 0; k < n; k++) { cx += ring[k * 2] / n; cz += ring[k * 2 + 1] / n; }
  // into the block: the wall's normal on the centroid's side
  let tx = -(bz - az) / L, tz = (bx - ax) / L;
  if (tx * (cx - x) + tz * (cz - z) < 0) { tx = -tx; tz = -tz; }
  let depth = 0;
  for (let k = 0; k < n; k++) depth = Math.max(depth, (ring[k * 2] - x) * tx + (ring[k * 2 + 1] - z) * tz);
  return { x, z, tx, tz, half: L / 2, depth };
}
