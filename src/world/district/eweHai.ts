// Street fix, place 3: Ewe Hai Street (old town core), the street between the back of the Main Bazaar blocks and the
// Carpenter Street block. Pure geometry (no three.js): the chunk patch, the mesh builder (EweHaiMesh.ts) and the unit
// tests read the same numbers.
//
// WHAT IS REAL: the two rows' wall lines (OpenStreetMap footprints, unchanged): they stand 8.6 m apart.
// VERIFIED FORM (docs/research/street-photos/02-old-town-core.md section 5, oldtown-ewe-hai-04..10, Mapillary, filipb,
// 2024-09): the carriageway runs from five-foot way to five-foot way with parked cars on both kerbs and one lane
// between them; bays marked by white corner ticks; one way, eastbound, a straight arrow painted in the lane; a yellow
// box with a cross at the west mouth; strings of red lanterns across the street.
// The temple on the bend: red rendered walls under a swept tile roof with an ornate ridge (ewe-hai-04, -08): its
// footprint is the map's, its form is Verified form from those two photographs, its massing and front are Approximate.
// APPROXIMATE: the carriageway width (7.4 m of the 8.6 m between the walls), the bay length, where each arrow and each
// lantern string is, the number of lanterns on a string.
//
// The mapped centre line of the street hugs the north row (2.4 m from its wall, 6.5 m from the south row's), which put
// the carriageway under the north row's awnings and a 4.7 m footpath on the south side. EH_LINE is the line midway
// between the two wall lines.
import { CHUNK_SIZE, QUANT } from '../config.ts';
import { streetFixEnabled } from './streetfix.ts';

/** OSM way of Ewe Hai Street (chunk 1_0 holds all of it). */
export const EH_ROAD = 196054158;
export const EH_CHUNK = { cx: 1, cz: 0 } as const;
/** Carriageway, kerb to kerb, metres. */
export const EH_WIDTH = 7.4;
/** Depth of a parking bay from the kerb, and the length of one bay. */
export const EH_BAY = 2.0, EH_BAY_LEN = 5.2;
/**
 * Midway between the rows: the mapped junction at each end; between them the point level with the north row's west
 * corner and the kink where the north row turns (the walls are 8.6 m apart at the first, 9.0 m at the second).
 */
export const EH_LINE: [number, number][] = [[264, 57], [272.99, 60.3], [360.62, 95.77], [389, 111]];
/** Stations (metres from the west end) of the bay ticks' first and last, the arrows and the lantern strings. */
export const EH_BAYS: [number, number] = [9, 128];
export const EH_ARROWS = [10, 55, 100];
export const EH_LANTERNS = [27, 45, 63, 81, 99, 117];
/** Lanterns on one string, and the height of the string's ends above the road. */
export const EH_LANTERN_N = 13, EH_LANTERN_H = 6.3;

/** The red-walled Chinese temple on the bend (OSM way; a mapped place of worship without a model of its own). */
export const EH_TEMPLE = 269780570;

let off: boolean | null = null;
/**
 * Part of the street fix. `?ehfix=0` is a diagnostic (not a flag): it leaves this place out and keeps the rest of the
 * street fix, for the before | after shots.
 */
export function ehEnabled(): boolean {
  if (off === null) off = /[?&]ehfix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !off;
}
/** Tests and tools: leave this place out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setEweHaiOff(v: boolean | null): void { off = v; }

/** True for the mapped building the street fix draws itself in near chunks (EweHaiMesh.ts) instead of the generic one. */
export function ehReplaces(id: number): boolean { return id === EH_TEMPLE && ehEnabled(); }

/** Point and unit tangent at station s along EH_LINE (clamped to its ends). */
export function ehAt(s: number): { x: number; z: number; tx: number; tz: number } {
  let acc = 0;
  for (let i = 1; i < EH_LINE.length; i++) {
    const [ax, az] = EH_LINE[i - 1], [bx, bz] = EH_LINE[i], l = Math.hypot(bx - ax, bz - az);
    if (s <= acc + l || i === EH_LINE.length - 1) { const t = Math.max(0, Math.min(l, s - acc)) / l; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / l, tz: (bz - az) / l }; }
    acc += l;
  }
  return { x: EH_LINE[0][0], z: EH_LINE[0][1], tx: 1, tz: 0 };
}
export function ehLength(): number {
  let l = 0;
  for (let i = 1; i < EH_LINE.length; i++) l += Math.hypot(EH_LINE[i][0] - EH_LINE[i - 1][0], EH_LINE[i][1] - EH_LINE[i - 1][1]);
  return l;
}

/**
 * Street fix round 2: the width ambient traffic has on this street, or null away from it (and with the fix off). The
 * carriageway is EH_WIDTH kerb to kerb, but both kerbs are parking bays: what a moving car has is the one lane between
 * them. Without this the traffic kept a quarter of the kerb-to-kerb width to the left of the centre line, as on any
 * wide one-way street, which is inside the north bays.
 */
export function ehLaneWidth(x: number, z: number): number | null {
  if (!ehEnabled()) return null;
  for (let i = 1; i < EH_LINE.length; i++) {
    const [ax, az] = EH_LINE[i - 1], [bx, bz] = EH_LINE[i], vx = bx - ax, vz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
    if (Math.hypot(ax + vx * t - x, az + vz * t - z) < 1.5) return EH_WIDTH - 2 * EH_BAY;
  }
  return null;
}

/** Chunk correction at load (worker/chunkData.ts): the street's centre line and width. Nothing with the street fix off. */
export function patchEweHaiData(data: { cx: number; cz: number; roads: { id: number; w: number; rw?: number; p: number[] }[] }): void {
  if (data.cx !== EH_CHUNK.cx || data.cz !== EH_CHUNK.cz || !ehEnabled()) return;
  for (const r of data.roads) {
    if (r.id !== EH_ROAD) continue;
    r.p = EH_LINE.flatMap(([x, z]) => [Math.round((x - data.cx * CHUNK_SIZE) * QUANT), Math.round((z - data.cz * CHUNK_SIZE) * QUANT)]);
    r.w = r.rw = Math.round(EH_WIDTH * QUANT);
  }
}
