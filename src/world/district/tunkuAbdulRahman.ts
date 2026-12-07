// Street fix round 2, place 13: Jalan Tunku Abdul Rahman's hotel side and the Tua Pek Kong temple's wall.
// From the street photographs east-tunku-abdul-rahman-02 .. -06 and -09 (docs/research/street-photos/03-padungan-east.md
// section 3; Mapillary, filipb, 2024-09-26, CC BY-SA 4.0). The research file calls the temple at the junction "Hong San
// Si"; the temple mapped there (way 269781302, where photographs -04 and -05 stand) is the Tua Pek Kong (Siew San Teng).
//
// WHAT IS REAL (OpenStreetMap): the south carriageway (way 68330050, one way, 7.2 m), the hotel's driveway and Jalan
// Borneo joining it, the temple's plot (a rectangle 15.5 by 27.8 m, its short north-west end towards the junction), the
// footway that climbs to the plot from the west, the hotel's footprint.
// VERIFIED (photographs): along the south kerb a footpath of red-brown pavers about 3 m wide behind a kerb painted in
// black and white blocks, a galvanised steel guard rail in panels at the kerb, a clipped hedge and a lawn behind the
// footpath, tall coconut palms on the lawn by the hotel's tower, slim posts with a solar panel on the footpath (-02,
// -03, -06, -09). The temple stands above the street behind a wall: a red base, a band of relief (dragons in gold and
// green over white waves and blue), a grey stone balustrade, pennants on poles; the wall turns a round corner; the
// ground in front of it is paved in red brick (-04, -05). The wall ends west of the junction face and the way in is
// beyond that end (-04).
// APPROXIMATE: every measure (the footpath's 3 m, the rail's panels, the hedge, the wall's 2.4 m and its bands), where
// the rail's gaps, the posts and the palms stand, the wall's line (0.5 m outside the mapped plot's north-west end and
// north-east side, a corner of 4.5 m radius that trims the plot's square north corner by 1.2 m), the dragons (a rule, not a copy of the relief).
// INFERRED: that the wall runs the whole north-east side (the photographs show its first metres), the stair on the
// plot's south-west side near its west corner (the mapped footway arrives there; no photograph shows the steps).
// NOT REPRODUCED: the relief's actual design, the pennants' devices, the hotel's and the mall's own fronts.
// No three.js: read by StreetEdges (the paver footpath), the place's mesh builder, VegetationBuilder (palms), the
// temple's landmark model and the unit tests.
import { CHUNK_SIZE } from '../config.ts';
import { streetFixEnabled } from './streetfix.ts';
import { elEnabled } from './eastLeftovers.ts';

let taOff: boolean | null = null;
/** `?tafix=0` is a diagnostic (not a flag): it leaves this place out and keeps the rest of the street fix. */
export function taEnabled(): boolean {
  if (taOff === null) taOff = /[?&]tafix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !taOff;
}
/** Tests and tools: leave place 13 out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setTunkuOff(v: boolean | null): void { taOff = v; }

/** The south carriageway (traffic runs west on it; the hotels are on its left, the south side) and half its width. */
export const TA_WAY = 68330050, TA_HW = 3.6;
export const TA_KEYS = ['1_0', '2_0'];
/** The way's mapped centre line from its west end at the temple junction eastwards, world metres. */
export const TA_LINE: [number, number][] = [
  [475.36, 139.07], [479.17, 134.33], [486.25, 126.32], [491.33, 124.24], [503.27, 124.1], [512, 126.17], [520.24, 128.13],
  [528.91, 130.26], [540.73, 130.93], [555.8, 131.96], [569.23, 130.18], [582.37, 122.91], [592.96, 115.05], [640.86, 78],
  [654.3, 68.07], [671.46, 58.73], [701.01, 46.57], [735.93, 35.45], [756.14, 30.99], [768, 29.84],
];
/**
 * Stations, metres along TA_LINE from its west end. PAVE: the red paver footpath (round the temple's corner and along
 * the hotel, up to Jalan Borneo). RAIL, HEDGE: the hotel's frontage, from its driveway (station 61) to Jalan Borneo
 * (258). DOOR: the path from the footpath to the tower's door, where rail and hedge are open (-06).
 */
export const TA_PAVE: [number, number] = [3, 251], TA_RAIL: [number, number] = [69, 245], TA_HEDGE: [number, number] = [71, 243], TA_DOOR = 220;
export const TA_PATH_W = 3.0;

/**
 * Street fix round 3, priority 3 (GAPS row 11): the edge line along the south kerb is yellow (-02, -06: no stopping),
 * not the generator's white. The way's node order runs west (traffic's way), so its kerb side, the south, is the right
 * of its offsets: the side whose edge line is yellow, as the sign of the lane-marking offset (negative = right), or 0
 * for every other way.
 */
export function taYellowEdge(id: number): -1 | 0 { return id === TA_WAY && taEnabled() && elEnabled() ? -1 : 0; }

export interface TaPoint { x: number; z: number; tx: number; tz: number }
const segLen = (i: number) => Math.hypot(TA_LINE[i + 1][0] - TA_LINE[i][0], TA_LINE[i + 1][1] - TA_LINE[i][1]);
/** Point and unit tangent (eastwards) at station s along TA_LINE (clamped to its ends). */
export function taAt(s: number): TaPoint {
  let acc = 0;
  for (let i = 0; i < TA_LINE.length - 1; i++) {
    const l = segLen(i);
    if (s <= acc + l || i === TA_LINE.length - 2) {
      const t = Math.max(0, Math.min(l, s - acc)) / l, [ax, az] = TA_LINE[i], [bx, bz] = TA_LINE[i + 1];
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / l, tz: (bz - az) / l };
    }
    acc += l;
  }
  return { x: TA_LINE[0][0], z: TA_LINE[0][1], tx: 1, tz: 0 };
}
/** World point at station s, d metres to the south (the hotels' side) of the centre line. */
export function taPoint(s: number, d: number): [number, number] { const p = taAt(s); return [p.x - p.tz * d, p.z + p.tx * d]; }
/** Station along TA_LINE of the point nearest to (x, z) and its signed distance from the line (+ = the hotels' side). */
export function taStation(x: number, z: number): { s: number; d: number } {
  let best = { s: 0, d: Infinity }, acc = 0;
  for (let i = 0; i < TA_LINE.length - 1; i++) {
    const [ax, az] = TA_LINE[i], [bx, bz] = TA_LINE[i + 1], vx = bx - ax, vz = bz - az, l = Math.hypot(vx, vz);
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (l * l))), d = Math.hypot(ax + vx * t - x, az + vz * t - z);
    if (d < Math.abs(best.d)) best = { s: acc + t * l, d: d * (Math.sign(vx * (z - az) - vz * (x - ax)) || 1) };
    acc += l;
  }
  return best;
}
const inBox = (x: number, z: number): boolean => x >= 440 && x <= 780 && z >= 0 && z <= 200;
const inChunk = (cx: number, cz: number, x: number, z: number) => Math.floor(x / CHUNK_SIZE) === cx && Math.floor(z / CHUNK_SIZE) === cz;
export const taHash = (a: number, b: number): number => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
export const chunkInTunku = (cx: number, cz: number): boolean => TA_KEYS.includes(`${cx}_${cz}`);

/** True at a kerb point of the south carriageway's hotel side, where the footpath is 3 m of red pavers and no drain. */
export function taPaver(wx: number, wz: number): boolean {
  if (!taEnabled() || !inBox(wx, wz)) return false;
  const q = taStation(wx, wz);
  return q.s >= TA_PAVE[0] && q.s <= TA_PAVE[1] && q.d > TA_HW - 0.5 && q.d < TA_HW + 0.9;
}

/**
 * The guard rail: groups of three panels with a short gap between groups, on the footpath 0.35 m behind the kerb's
 * face; open at the hotel's door path. Each group: start station, panel length, panel count.
 */
export const TA_RAIL_SPEC = { d: TA_HW + 0.42, panel: 2.2, n: 3, gap: 1.3, h: 1.05 } as const;
export function taRails(cx: number, cz: number): { s: number; n: number }[] {
  const out: { s: number; n: number }[] = [];
  if (!taEnabled() || !chunkInTunku(cx, cz)) return out;
  const R = TA_RAIL_SPEC, period = R.panel * R.n + R.gap;
  for (let s = TA_RAIL[0]; s + R.panel * R.n <= TA_RAIL[1]; s += period) {
    if (Math.abs(s + (R.panel * R.n) / 2 - TA_DOOR) < R.panel * R.n * 0.5 + 0.6) continue;
    const [x, z] = taPoint(s + (R.panel * R.n) / 2, R.d);
    if (inChunk(cx, cz, x, z)) out.push({ s, n: R.n });
  }
  // the short rail on the brick paving by the junction's crossing (-04)
  const [jx, jz] = taPoint(TA_JUNCTION_RAIL, R.d);
  if (inChunk(cx, cz, jx, jz)) out.push({ s: TA_JUNCTION_RAIL, n: 3 });
  return out;
}
export const TA_JUNCTION_RAIL = 24;

/** The clipped hedge behind the footpath: pieces along the line; open at the door path. */
export const TA_HEDGE_SPEC = { d: TA_HW + 0.16 + TA_PATH_W + 0.75, half: 0.6, h: 0.85, piece: 4 } as const;
export function taHedges(cx: number, cz: number): { s: number; len: number }[] {
  const out: { s: number; len: number }[] = [];
  if (!taEnabled() || !chunkInTunku(cx, cz)) return out;
  const n = Math.floor((TA_HEDGE[1] - TA_HEDGE[0]) / TA_HEDGE_SPEC.piece), len = (TA_HEDGE[1] - TA_HEDGE[0]) / n;
  for (let i = 0; i < n; i++) {
    const s = TA_HEDGE[0] + (i + 0.5) * len;
    if (Math.abs(s - TA_DOOR) < 2.6) continue;
    const [x, z] = taPoint(s, TA_HEDGE_SPEC.d);
    if (inChunk(cx, cz, x, z)) out.push({ s, len });
  }
  return out;
}

/** Slim posts with a solar panel, at the footpath's back edge (-03, -06): stations. */
export function taSolarPosts(cx: number, cz: number): number[] {
  const out: number[] = [];
  if (!taEnabled() || !chunkInTunku(cx, cz)) return out;
  for (let s = TA_HEDGE[0] + 13; s < TA_HEDGE[1] - 6; s += 29) {
    const [x, z] = taPoint(s, TA_SOLAR_D);
    if (inChunk(cx, cz, x, z)) out.push(Math.abs(s - TA_DOOR) < 3 ? s + 4 : s);
  }
  return out;
}
export const TA_SOLAR_D = TA_HW + 0.16 + TA_PATH_W - 0.3;

/**
 * Coconut palms on the lawn (-02, -06): a group by the tower's east end, two by its door. Station, offset south of the
 * centre line, height of the crown's top.
 */
export const TA_PALMS: [number, number, number][] = [
  [206, 13, 15], [210, 17.5, 17], [214, 12, 14], [226, 15, 16], [230, 11.5, 14.5],
  [236, 16.5, 17], [239, 12.5, 15.5], [243, 19, 16.5], [246.5, 14.5, 14], [234, 21, 15],
];
export function taPalms(cx: number, cz: number): { x: number; z: number; top: number; k: number }[] {
  if (!taEnabled() || !chunkInTunku(cx, cz)) return [];
  return TA_PALMS.map(([s, d, top], k) => { const [x, z] = taPoint(s, d); return { x, z, top, k }; }).filter((p) => inChunk(cx, cz, p.x, p.z));
}

// --- The Tua Pek Kong temple's wall --------------------------------------------------------------------------------

/**
 * The temple's mapped plot (way 269781302, chunk 1_0), world metres: D its north corner (nearest the street), A its
 * west corner, C its east corner, B its south corner. D-A is the short end that faces the junction.
 */
export const TA_TEMPLE = {
  way: 269781302, key: '1_0',
  D: [502.82, 135.35] as [number, number], A: [489.37, 143.21] as [number, number],
  C: [516.99, 159.3] as [number, number], B: [503.54, 167.16] as [number, number],
  /** the terrace's floor above the mean ground of the plot, metres: the wall's red base and relief band together */
  floor: 2.4, base: 1.15, rail: 0.95,
  /** the wall's face stands this far outside the plot's line; the round corner's radius */
  out: 0.5, radius: 4.5,
  /** the stair on the south-west side: its middle is this far from A towards B, its width, its steps */
  stairAt: 3.4, stairW: 3.2, steps: 8, run: 0.4,
} as const;

export interface TaWallPoint { x: number; z: number; nx: number; nz: number; u: number }
export interface TaWall {
  /** the wall's outer face from its east end round the north corner to its west end; n points outwards, u is metres along */
  path: TaWallPoint[];
  /** the terrace's outline (the wall's face, then the plot's other two sides), flat [x, z, ...] */
  ring: number[];
  /** unit vectors: e1 along the north-west end from D to A, e2 along the north-east side from D to C */
  e1: [number, number]; e2: [number, number];
  /** the stair: the middle of its top edge on the plot's south-west side, and the direction it descends */
  stair: { x: number; z: number; ox: number; oz: number };
  length: number;
}
export function taWall(): TaWall {
  const T = TA_TEMPLE, [dx, dz] = T.D;
  const w = Math.hypot(T.A[0] - dx, T.A[1] - dz), l = Math.hypot(T.C[0] - dx, T.C[1] - dz);
  const e1: [number, number] = [(T.A[0] - dx) / w, (T.A[1] - dz) / w], e2: [number, number] = [(T.C[0] - dx) / l, (T.C[1] - dz) / l];
  const at = (a: number, b: number): [number, number] => [dx + e1[0] * a + e2[0] * b, dz + e1[1] * a + e2[1] * b];
  const o = T.out, R = T.radius, raw: [number, number, number, number][] = [];
  // the north-east side, from C to the corner's start (outward normal -e1)
  for (const b of [l, l * 0.75, l * 0.5, l * 0.25 + (R - o) * 0.75, R - o]) { const [x, z] = at(-o, b); raw.push([x, z, -e1[0], -e1[1]]); }
  // the round corner about (R - o, R - o)
  const N = 7;
  for (let i = 1; i <= N; i++) {
    const t = ((i / N) * Math.PI) / 2, ca = R - o - R * Math.cos(t), cb = R - o - R * Math.sin(t), [x, z] = at(ca, cb);
    const nx = -Math.cos(t) * e1[0] - Math.sin(t) * e2[0], nz = -Math.cos(t) * e1[1] - Math.sin(t) * e2[1];
    raw.push([x, z, nx, nz]);
  }
  // the north-west end, to the plot's west corner (outward normal -e2)
  for (const a of [R - o + (w - R + o) * 0.34, R - o + (w - R + o) * 0.67, w]) { const [x, z] = at(a, -o); raw.push([x, z, -e2[0], -e2[1]]); }
  const path: TaWallPoint[] = [];
  let u = 0;
  raw.forEach(([x, z, nx, nz], i) => { if (i) u += Math.hypot(x - raw[i - 1][0], z - raw[i - 1][1]); path.push({ x, z, nx, nz, u }); });
  const ring: number[] = [];
  for (const p of path) ring.push(p.x, p.z);
  ring.push(...T.A, ...T.B, ...T.C);
  const [sx, sz] = at(w, T.stairAt);
  return { path, ring, e1, e2, stair: { x: sx, z: sz, ox: e1[0], oz: e1[1] }, length: u };
}
/** Point and outward normal on the wall's face at u metres along it. */
export function taWallAt(wall: TaWall, u: number): TaWallPoint {
  const p = wall.path;
  for (let i = 0; i < p.length - 1; i++) {
    if (u <= p[i + 1].u || i === p.length - 2) {
      const t = Math.max(0, Math.min(1, (u - p[i].u) / (p[i + 1].u - p[i].u)));
      // on a straight piece the normal is the piece's own; on the corner it turns with the arc
      const nx = p[i].nx + (p[i + 1].nx - p[i].nx) * t, nz = p[i].nz + (p[i + 1].nz - p[i].nz) * t, nl = Math.hypot(nx, nz) || 1;
      return { x: p[i].x + (p[i + 1].x - p[i].x) * t, z: p[i].z + (p[i + 1].z - p[i].z) * t, nx: nx / nl, nz: nz / nl, u };
    }
  }
  return p[0];
}

/**
 * The relief band, by rule: dragons end to end, alternately gold and green, each a wavy body of short pieces with a
 * head at its leading end; white wave crests along the band's foot. Positions along the wall (u) and up the band
 * (v, 0 at its foot to 1 at its top).
 */
export interface TaDragon { u0: number; u1: number; gold: boolean; flip: boolean }
export function taDragons(length: number): TaDragon[] {
  const out: TaDragon[] = [], n = Math.max(1, Math.round((length - 1.2) / 7.2)), span = (length - 1.2) / n;
  for (let i = 0; i < n; i++) out.push({ u0: 0.6 + i * span + 0.5, u1: 0.6 + (i + 1) * span - 0.5, gold: i % 2 === 0, flip: i % 2 === 1 });
  return out;
}
/** Height of a dragon's body (0..1 of the band) at t = 0..1 along it. */
export const taDragonWave = (t: number, k: number): number => 0.56 + 0.2 * Math.sin(t * Math.PI * 3.2 + k * 1.7);

/** Pennant poles along the balustrade: u along the wall, and which of the two colours. */
export function taFlags(length: number): { u: number; red: boolean }[] {
  const out: { u: number; red: boolean }[] = [], n = Math.round(length / 5.2);
  for (let i = 0; i <= n; i++) out.push({ u: 0.4 + ((length - 0.8) * i) / n, red: i % 3 === 1 });
  return out;
}

/**
 * The red brick paving in front of the wall (-04, -05): for points along the wall, how far out from its face the
 * paving reaches: up to 7 m, and never onto the carriageway's footpath (it stops 0.2 m short of the paver footpath's
 * back edge, which is drawn by the street's own edge).
 */
export function taBrickReach(x: number, z: number, nx: number, nz: number): number {
  const lim = TA_HW + 0.16 + TA_PATH_W - 0.25;
  let r = 0;
  for (let d = 0.5; d <= 7; d += 0.5) {
    const q = taStation(x + nx * d, z + nz * d);
    if (Math.abs(q.d) < lim) break;
    r = d;
  }
  return r;
}

// --- The hotel's tower ---------------------------------------------------------------------------------------------

/**
 * The white tower with stacked balconies that stands on the mapped hotel footprint (way 353439661, chunk 2_0), drawn
 * as a 15 m slab by the generator. VERIFIED (photographs -03, -06): a tall white slab along the street with a balcony to
 * every storey over a lower podium, and a plain white stair core with a column of windows at its east end.
 * APPROXIMATE: where on the footprint it stands (behind the footprint's two street-facing edges that the photographs'
 * bearings point at: the west 21 m of edge 7-8 and edge 9-10), its depth, its 15 storeys of 3.2 m over a 9 m podium
 * (the storeys are counted off -03 and -06; there is no measured height for the tower: the height map gives the whole
 * footprint's mean, 15.1 m).
 * Each block: the street-facing edge from `a` to `b` (world metres), `core` metres of plain wall at its `a` end.
 */
export const TA_TOWER = {
  way: 353439661, key: '2_0', depth: 17, podium: 9, floors: 15, storey: 3.2, balcony: 1.3,
  blocks: [
    { a: [675.94, 82.02] as [number, number], b: [657.6, 92.71] as [number, number], core: 5.5 },
    { a: [655.51, 103.97] as [number, number], b: [627.46, 122.95] as [number, number], core: 0 },
  ],
  /** a point inside the footprint: the blocks stand on that side of their edges */
  inside: [645, 150] as [number, number],
} as const;
export const taTowerTop = (): number => TA_TOWER.podium + TA_TOWER.floors * TA_TOWER.storey;
