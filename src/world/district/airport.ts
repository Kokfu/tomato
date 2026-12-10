// S3c: Kuching International Airport (pure data and rules: the ground painter, the model builders, the collision world,
// the tree rule, the sign pass and the parked-vehicle rule read it). Method: kuching-district; references, OSM facts,
// element tables and the honesty labels in docs/south/s3c/NOTES.md. `?airport=0` is S2's rendering.
//
// WHAT IS REAL (OpenStreetMap, data of 2026-11-28; tools/dev/s3c-airport.mts writes airportData.ts):
//   the aerodrome outline (way 166193383), runway 07/25 (way 34932822, its centreline), 81 taxiways (refs A-L where
//   mapped), the aprons (Main, Cargo, General Aviation, Military, Remote) and turn pads, the ten gate nodes (R, 1-9), the
//   13 jet bridges (footway bridges at level 2), the terminal outlines ("KIA Main Terminal (Landside)" 166193440,
//   "KIA Airside" 233136282, "VVIP Terminal"), the tower building (1359331041) and the "ATC Tower" node, the car park
//   (233133939) with its ten parking aisles (Lane A1-A5 and five unnamed), the kerb roads (the Departure Hall viaduct,
//   the Arrival Hall road and the inner arrival lane) and the footways from the car park to the doors.
// FROM LICENSED PHOTOGRAPHS (Wikimedia Commons, CC BY-SA 4.0 / CC BY 2.0; public/reference/manifest.json): the kerb
//   front is a row of leaf-shaped umbrella roofs (dark slatted undersides, pale grey rims) on round columns, rising
//   outward over the departure deck and the arrival lanes; grey panel cladding, a glazed ground floor; the control tower
//   is a pale shaft with a slot of windows, a flared grey head, a glazed cab under an overhanging roof and antennas;
//   the apron is pale concrete with yellow lead-in lines, red-hatched areas by the bridges and black-backed stand labels.
// APPROXIMATE: every height (none is mapped), the runway's width (45 m, OSM has none) and its paint (the ICAO pattern for
//   a 45 m runway), taxiway widths, the facade line of the hall, the leaf spacing, the fence (the aerodrome outline with
//   its approach strip cut off at the neck; no fence is mapped), the gates in it, the bays (rule), the aircraft (generic,
//   plain white, no airline markings: the owner's decision).
import { CHUNK_SIZE, QUANT } from '../config.ts';
import { FURN, type ChunkData } from '../types.ts';
import { getFlags } from '../../flags.ts';
import { hash3 } from '../arch/frontage.ts';
import { SBAY, baysOverlap, polyDist, sBayCar, type SBay } from './saradise.ts';
import { BAY_PLACES } from './airportBayData.ts';
import { AERODROME, APRONS, BOUNDARY_CROSSINGS, CAR_PARK, GATES, PARKING_INSIDE, PARK_ROADS, RUNWAY, TAXIWAYS, TERMINAL_IDS, TERMINAL_RINGS, TOWER } from './airportData.ts';

let override: boolean | null = null;
/** Explicit override (tests). Pass null to follow the URL again. */
export function setAirport(v: boolean | null): void { override = v; }
export function airportEnabled(): boolean { return override !== null ? override : getFlags().airport; }

// ---------------------------------------------------------------------------------------------------------- geometry
export const inRing = (x: number, z: number, r: ArrayLike<number>): boolean => {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
};
const bboxOf = (p: ArrayLike<number>, m = 0) => {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 1]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 1]); }
  b[0] -= m; b[1] -= m; b[2] += m; b[3] += m;
  return b;
};
const inBox = (b: number[], x: number, z: number) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3];
const chunkOf = (x: number, z: number) => `${Math.floor(x / CHUNK_SIZE)}_${Math.floor(z / CHUNK_SIZE)}`;
/** The chunk keys a world box touches. */
function chunksOfBox(b: number[]): string[] {
  const out: string[] = [];
  for (let cx = Math.floor(b[0] / CHUNK_SIZE); cx <= Math.floor(b[2] / CHUNK_SIZE); cx++) for (let cz = Math.floor(b[1] / CHUNK_SIZE); cz <= Math.floor(b[3] / CHUNK_SIZE); cz++) out.push(`${cx}_${cz}`);
  return out;
}
/** Clip a ring (flat x, z) to the half-plane a*x + b*z >= c (Sutherland-Hodgman). */
export function clipHalf(r: number[], a: number, b: number, c: number): number[] {
  const out: number[] = [];
  const n = r.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, px = r[i * 2], pz = r[i * 2 + 1], qx = r[j * 2], qz = r[j * 2 + 1];
    const dp = a * px + b * pz - c, dq = a * qx + b * qz - c;
    if (dp >= 0) out.push(px, pz);
    if ((dp >= 0) !== (dq >= 0)) { const t = dp / (dp - dq); out.push(px + (qx - px) * t, pz + (qz - pz) * t); }
  }
  return out;
}

export const AERODROME_BOX = bboxOf(AERODROME, 60);
/** True on the airfield (inside the aerodrome outline): no tree is planted there. */
export function onAirfield(x: number, z: number): boolean {
  return inBox(AERODROME_BOX, x, z) && inRing(x, z, AERODROME);
}

// ------------------------------------------------------------------------------------------------------- the surfaces
/** Runway width, metres. APPROXIMATE: OSM gives none; KCH's runway takes wide-bodies (code E, 45 m). */
export const RUNWAY_W = 45;
/** Taxiway widths: the lettered ones 23 m, the unnamed links and lead-ins 18 m. APPROXIMATE (none mapped). */
export const taxiwayWidth = (ref: string): number => (ref ? 23 : 18);
/** Ground colours (the terrain shader reads the hue: green = grass, grey = paving). */
export const AIRFIELD_TINT = { grass: '#6a8c40', taxiway: '#5e6062', runway: '#57585a', apron: '#a7a59e', pavement: '#b4b0a6', layby: '#5a5c5e', verge: '#4f7433' };
const APRON_PAVED = APRONS.filter((a) => !a.name.startsWith('turn_pad') && !a.stop);
const TURN_PADS = APRONS.filter((a) => a.name.startsWith('turn_pad') || a.stop);

/**
 * Paint the airfield into a chunk's ground texture (TerrainBuilder.groundTexture, after the mapped land use and before
 * the roads): mown grass inside the aerodrome outline, asphalt taxiways (stroked, so their joins merge), the runway and
 * its turn pads, then the concrete aprons over the taxiway lines that run across them. Same on both threads (data only).
 */
export function paintAirfield(g: CanvasRenderingContext2D, cx: number, cz: number, s: number): void {
  if (!airportEnabled()) return;
  const ox = cx * CHUNK_SIZE, oz = cz * CHUNK_SIZE;
  if (ox > AERODROME_BOX[2] || ox + CHUNK_SIZE < AERODROME_BOX[0] || oz > AERODROME_BOX[3] || oz + CHUNK_SIZE < AERODROME_BOX[1]) return;
  const k = QUANT * s;
  const trace = (p: ArrayLike<number>, close: boolean) => {
    g.moveTo((p[0] - ox) * k, (p[1] - oz) * k);
    for (let i = 2; i < p.length; i += 2) g.lineTo((p[i] - ox) * k, (p[i + 1] - oz) * k);
    if (close) g.closePath();
  };
  g.save();
  g.lineJoin = 'round';
  // mown grass, except under the terminal and its kerb (the landside outline as mapped), the tower building and the
  // mapped car parks inside the outline: those keep their land use (the holes do not overlap, so even-odd cuts them)
  g.fillStyle = AIRFIELD_TINT.grass;
  g.beginPath(); trace(AERODROME, true);
  for (const r of [...Object.values(TERMINAL_RINGS), TOWER.r, ...PARKING_INSIDE]) trace(r, true);
  g.fill('evenodd');
  g.strokeStyle = AIRFIELD_TINT.taxiway; g.lineCap = 'round';
  for (const t of TAXIWAYS) { g.lineWidth = taxiwayWidth(t.ref) * k; g.beginPath(); trace(t.p, false); g.stroke(); }
  g.fillStyle = g.strokeStyle = AIRFIELD_TINT.runway; g.lineCap = 'butt';
  g.lineWidth = RUNWAY_W * k;
  g.beginPath(); trace(RUNWAY.p, false); g.stroke();
  g.beginPath(); for (const a of TURN_PADS) trace(a.r, true); g.fill();
  g.fillStyle = AIRFIELD_TINT.apron;
  g.beginPath(); for (const a of APRON_PAVED) trace(a.r, true); g.fill();
  // the arrival kerb: pale pavement from the inner lane to the doors, the lay-by's asphalt, a darker mown verge
  const quad = (t0: number, t1: number, s0: number, s1: number) => trace([...frontXZ(t0, s0), ...frontXZ(t1, s0), ...frontXZ(t1, s1), ...frontXZ(t0, s1)], true);
  g.fillStyle = AIRFIELD_TINT.pavement; g.beginPath(); quad(-14, 172, KERB.roadS, FACADE_S + 3.5); g.fill();
  g.fillStyle = AIRFIELD_TINT.layby; g.beginPath(); quad(KERB.t0, KERB.t1, KERB.roadS - 0.3, KERB.kerbS); g.fill();
  if (getFlags().airportfix) {
    g.fillStyle = AIRFIELD_TINT.layby;
    g.beginPath(); quad(KERB.t1, WEST_PICKUP_END, KERB.roadS, 0.1); g.fill();
  }
  g.fillStyle = AIRFIELD_TINT.verge; g.beginPath(); quad(VERGE.t0 - 6, VERGE.t1 + 14, -34.6, -18.8); g.fill();
  g.restore();
}

// -------------------------------------------------------------------------------------------------- the kerb frontage
/**
 * The kerb frame: origin at the east end of the covered Departure Hall viaduct (way 842851036), `t` along it (west-
 * north-west), `s` across it, positive toward the terminal (south-south-west). The mapped north face of the landside
 * outline is at s = -13.5: it is the edge of the leaf roofs over the arrival lanes (both arrival roads run inside the
 * mapped outline), so the enclosed hall starts further back.
 */
const VIADUCT = PARK_ROADS.find((r) => r.id === 842851036)!;
export const FRONT = (() => {
  const [ax, az, bx, bz] = VIADUCT.p, l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l;
  return { ox: ax, oz: az, dx, dz, nx: dz, nz: -dx, len: l };
})();
export const frontT = (x: number, z: number) => (x - FRONT.ox) * FRONT.dx + (z - FRONT.oz) * FRONT.dz;
export const frontS = (x: number, z: number) => (x - FRONT.ox) * FRONT.nx + (z - FRONT.oz) * FRONT.nz;
export const frontXZ = (t: number, s: number): [number, number] => [FRONT.ox + FRONT.dx * t + FRONT.nx * s, FRONT.oz + FRONT.dz * t + FRONT.nz * s];
/** Hall facade: 20 m behind the viaduct's centreline (the mapped footways from the car park end at the doors 21-23 m in). APPROXIMATE. */
export const FACADE_S = 20;
/** The leaf roofs: rim at the mapped outline edge, columns on the hall side of the deck, one leaf every 16 m along the whole
 *  covered deck and its east ramp (the photographs show them to the hall's west end). Spacing and extent APPROXIMATE. */
export const LEAF = { rimS: -13.5, hubS: 5.5, step: 16, t0: -10, n: 11, rise: 6.5, hubAboveDeck: 8 };
/** Leaf centres along t (the columns stand between them, at t0 + k * step). */
export const leafCentres = (): number[] => Array.from({ length: LEAF.n - 1 }, (_, k) => LEAF.t0 + LEAF.step * (k + 0.5));
/** Departure deck elevation along t (the viaduct's chunk data: 31.3 m at its east end, 29.5 m at its west end). */
export const deckY = (t: number): number => 31.3 + (29.47 - 31.3) * Math.max(0, Math.min(1, t / FRONT.len));
/** Heights above the kerb's ground (APPROXIMATE): hall roof, airside piers, the tower building. */
export const HALL_H = 21, AIRSIDE_H = 14, TOWER_BASE_H = 9;
/** The control tower above its ground (APPROXIMATE, the photograph's proportions against the deck railing): shaft, flare, cab, roof. */
export const TOWER_H = { shaft: 27, flare: 32, cab: 36.2, roof: 37.4, mast: 42 };

// ------------------------------------------------------------------------------------- the arrival kerb (S3c fix round)
/**
 * The arrival kerb under the deck. APPROXIMATE, by rule (photograph 2024 03 shows kerb stones, a pavement and the verge;
 * no photograph shows the lay-by, the bollards or the beds): the inner arrival lane's edge at s = -3.9, a 2.6 m drop-off
 * lay-by beside it (clear of the lane's traffic where the lane bends toward the hall), a raised kerb with steel bollards
 * at s = -1.25 (clear of the deck's piers on its centre line), then the pavement to the doors (s = 20). Cars wait in the
 * lay-by facing west (+t: left-hand traffic, the hall on their left), travellers stand on the pavement behind the piers,
 * and the mapped footways from the car park cross the inner lane by zebras too.
 */
export const KERB = { roadS: -3.9, kerbS: -1.25, carS: -2.5, t0: 4, t1: 146 };
/** Where the mapped footways from the car park (1104438585/6) cross the arrival roads, t. */
export const CROSSINGS = [21, 71];
/** The arrival doors along the facade, t (two at the footways' ends). APPROXIMATE. */
export const DOORS = [21, 46, 71, 96, 121];
const nearCrossing = (t: number, pad: number) => CROSSINGS.some((c) => Math.abs(t - c) < pad);
const INNER_LANE = 998305622;

export interface KerbCar { x: number; z: number; tx: number; tz: number; seed: number }
// The west ramp continues beyond the covered viaduct. Pickup spaces between its piers
// use the pavement side of the inner arrival lane, beyond the original lay-by.
export const WEST_PICKUP_END = 178.5;
export const WEST_BEDS = [[135.1, 146.8], [149, 161.2], [163.3, 174.9], [177.8, 182.15]] as const;

/** Restore the west lawn after the general road and building aprons have been painted.
 * Its road-side edge falls under the pavers, which provide the sharp visible boundary. */
export function paintWestLawn(g: CanvasRenderingContext2D, cx: number, cz: number, scale: number): void {
  if (cx !== -2 || cz !== 30 || !airportEnabled() || !getFlags().airportfix) return;
  g.beginPath();
  for (const [i, [t, s]] of [[135, -32], [196, -32], [196, -18.95], [135, -18.95]].entries()) {
    const [x, z] = frontXZ(t, s);
    const u = (x - cx * CHUNK_SIZE) * scale, v = (z - cz * CHUNK_SIZE) * scale;
    if (i === 0) g.moveTo(u, v); else g.lineTo(u, v);
  }
  g.closePath();
  g.fillStyle = '#74944a';
  g.fill();
}
export const WEST_PICKUP_CARS: KerbCar[] = [149.15, 154.2, 159.1, 170, 175.6].map((t, i) => {
  // The first bay follows the tapered transition into the west lay-by.
  const [x, z] = frontXZ(t, i === 0 ? -1.67 : -1.25);
  return { x, z, tx: FRONT.dx, tz: FRONT.dz, seed: [69, 26, 14, 147, 10][i] };
});
let KCARS_: KerbCar[] | null = null;
/** Cars waiting nose to tail in the lay-by (the shared parked car, static props), with a few gaps. */
export function kerbCars(): KerbCar[] {
  if (KCARS_) return KCARS_;
  const out: KerbCar[] = [];
  // (clear of the hatched ends, 4.5 m at each end of the lay-by)
  for (let t = KERB.t0 + 6.9; t <= KERB.t1 - 6.9; t += 5.6) {
    if (nearCrossing(t, 6.5)) continue;
    const h = hash3(4207, Math.round(t * 10), 11);
    if (h % 100 < 20) continue;
    const [x, z] = frontXZ(t + ((h >>> 8) % 5) / 10, KERB.carS);
    out.push({ x, z, tx: FRONT.dx, tz: FRONT.dz, seed: h });
  }
  return (KCARS_ = out);
}
/** Steel bollards along the kerb, every 3 m, none at the crossings. */
export function kerbBollards(): [number, number][] {
  const out: [number, number][] = [];
  for (let t = KERB.t0; t <= KERB.t1; t += 3) if (!nearCrossing(t, 3)) out.push(frontXZ(t, KERB.kerbS));
  return out;
}
/** Travellers waiting on the pavement (standing walkers, drawn by the life system), each with a suitcase beside. */
export function kerbTravellers(): { x: number; z: number; heading: number; bx: number; bz: number }[] {
  const road = Math.atan2(-FRONT.nx, -FRONT.nz), west = Math.atan2(FRONT.dx, FRONT.dz), east = Math.atan2(-FRONT.dx, -FRONT.dz);
  const spots: [number, number, number][] = [
    [139.5, 1.7, road], [140.6, 2.6, west], [128.2, 1.8, road], [126.9, 2.7, east], [117.5, 1.9, road],
    [108.8, 1.8, road], [109.9, 2.9, road], [96.5, 3.0, west],
  ];
  // The first three poses serve both the S3c standing-walker queue and its
  // static representation when ambient life is off.
  if (getFlags().airportfix) spots.unshift([156.6, 1.8, road], [158.8, 2.12, east], [159.8, 2.25, west]);
  return spots.map(([t, s, heading], i) => {
    const [x, z] = frontXZ(t, s), [bx, bz] = frontXZ(t + (i % 2 ? -0.5 : 0.5), s + 0.15);
    return { x, z, heading, bx, bz };
  });
}

/** The verge between the Arrival Hall road and the car park road: a clipped hedge, kerbed planter beds and palms. */
export const VERGE = { hedge: [-20.1, -21.2], bed: [-23.6, -28.4], palmS: -31.6, t0: -24, t1: 176 };
/** Runs of the verge along t between the mapped footways (each footway keeps 2.5 m clear either side). */
export function vergeRuns(): [number, number][] {
  const out: [number, number][] = [];
  let a = VERGE.t0;
  for (const c of [...CROSSINGS, Infinity]) { const b = Math.min(c - 2.5, VERGE.t1); if (b - a > 3) out.push([a, b]); a = c + 2.5; if (a >= VERGE.t1) break; }
  return out;
}
/** Planter beds [t0, t1] along the verge (10 m long, 2.5 m apart). */
export function vergeBeds(): [number, number][] {
  const out: [number, number][] = [];
  for (const [a, b] of vergeRuns()) for (let t = a + 1; t + 4 <= b - 1; t += 12.5) out.push([t, Math.min(t + 10, b - 1)]);
  return out;
}
/** Palms between the beds and the car park road. */
export function vergePalms(): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const [a, b] of vergeRuns()) for (let t = a + 3; t <= b - 2; t += 10) { const [x, z] = frontXZ(t, VERGE.palmS); out.push([x, z, hash3(9241, Math.round(t * 10), 3)]); }
  return out;
}

/** The landside outline with the kerb strip (s < FACADE_S) cut off: the enclosed hall. World metres. */
export function hallRing(r = TERMINAL_RINGS[TERMINAL_IDS.landside]): number[] {
  return clipHalf(r, FRONT.nx, FRONT.nz, FACADE_S + FRONT.nx * FRONT.ox + FRONT.nz * FRONT.oz);
}

/**
 * Corrections to a chunk's data (both threads, worker/chunkData.ts): the landside outline loses its kerb strip (so the
 * arrival lanes under the deck are walkable and the minimap shows the hall), and the terminal buildings get the drawn
 * heights (collision, minimap).
 */
export function patchAirportData(data: ChunkData): void {
  if (!airportEnabled()) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  // machine-detected footprints in the kerb strip (under the deck and the leaf roofs) are not buildings: drop them
  data.buildings = data.buildings.filter((b) => {
    if (!b.s) return true;
    let x = 0, z = 0;
    const r = b.r[0], n = r.length / 2;
    for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; }
    x = ox + x / n / QUANT; z = oz + z / n / QUANT;
    const t = frontT(x, z), sv = frontS(x, z);
    return !(t > -30 && t < FRONT.len + 30 && sv > -20 && sv < FACADE_S);
  });
  for (const b of data.buildings) {
    if (b.id === TERMINAL_IDS.landside) {
      const w = b.r[0].map((v, i) => v / QUANT + (i % 2 ? oz : ox));
      b.r[0] = hallRing(w).map((v, i) => Math.round((v - (i % 2 ? oz : ox)) * QUANT));
      b.h = HALL_H * QUANT;
    } else if (b.id === TERMINAL_IDS.airside) b.h = AIRSIDE_H * QUANT;
    else if (b.id === TOWER.id) b.h = TOWER_BASE_H * QUANT;
  }
  // zebras on the inner arrival lane where the mapped footways cross it (the Arrival Hall road has its own mapped ones)
  const key = `${data.cx}_${data.cz}`, f = (data.furn ??= []);
  for (const z of laneZebras()) {
    if (chunkOf(z.x, z.z) !== key) continue;
    const lx = Math.round((z.x - ox) * QUANT), lz = Math.round((z.z - oz) * QUANT);
    let had = false;
    for (let i = 0; i + 4 < f.length; i += 5) if (f[i] === FURN.zebra && f[i + 1] === lx && f[i + 2] === lz) had = true;
    if (!had) f.push(FURN.zebra, lx, lz, z.deg, Math.round(z.w * QUANT));
  }
}

let ZEBRAS_: { x: number; z: number; deg: number; w: number }[] | null = null;
/** The inner lane's zebras: the lane's centre line at each crossing, turned along the lane (furniture rotation, degrees). */
export function laneZebras(): { x: number; z: number; deg: number; w: number }[] {
  if (ZEBRAS_) return ZEBRAS_;
  const lane = PARK_ROADS.find((r) => r.id === INNER_LANE)!;
  return (ZEBRAS_ = CROSSINGS.map((tc) => {
    let best = Infinity, bx = 0, bz = 0;
    for (let s = -12; s <= 0; s += 0.1) { const [x, z] = frontXZ(tc, s), d = polyDist(x, z, lane.p); if (d < best) { best = d; bx = x; bz = z; } }
    // the direction of the lane's segment nearest that point
    let dx = FRONT.dx, dz = FRONT.dz, near = Infinity;
    for (let i = 2; i < lane.p.length; i += 2) {
      const d = polyDist(bx, bz, [lane.p[i - 2], lane.p[i - 1], lane.p[i], lane.p[i + 1]]);
      if (d < near) { near = d; const L = Math.hypot(lane.p[i] - lane.p[i - 2], lane.p[i + 1] - lane.p[i - 1]); dx = (lane.p[i] - lane.p[i - 2]) / L; dz = (lane.p[i + 1] - lane.p[i - 1]) / L; }
    }
    return { x: bx, z: bz, deg: Math.round(((Math.atan2(dx, dz) * 180) / Math.PI + 3600) % 360), w: lane.w };
  }));
}

/**
 * No kerb, drain or footpath strip on the inner lane's hall side along the lay-by (StreetEdges): the lay-by's asphalt
 * meets the lane there (S2's strip would run under the lay-by and the waiting cars where the lane bends toward the hall).
 */
export function airportNoKerb(roadId: number, x: number, z: number): boolean {
  if (roadId !== INNER_LANE || !airportEnabled()) return false;
  const t = frontT(x, z);
  return t > KERB.t0 - 1 && t < (getFlags().airportfix ? WEST_PICKUP_END : KERB.t1) + 1 && frontS(x, z) > -6;
}

/** The kerb roads and the car park's ring roads: their drains are covered end to end (StreetEdges), as at the malls. APPROXIMATE. */
const COVERED = new Set([233113972, 998305622, 233114328, 897016915, 897016916, 897016917, 897016918, 897016919, 897016920, 233113696]);
export function airportCoveredDrain(roadId: number): boolean { return COVERED.has(roadId) && airportEnabled(); }

// ------------------------------------------------------------------------------------------------------------ fence
/**
 * The perimeter fence: the aerodrome outline, with the approach-light strip to the east cut off at its neck (vertices
 * 6 and 12, 5 m apart; a public road crosses the strip). Not drawn where the outline runs along the terminal buildings
 * and the tower building (their walls are the barrier there). APPROXIMATE: no fence is mapped.
 */
export const FENCE_RING: number[] = [...AERODROME.slice(0, 14), ...AERODROME.slice(24)];
export const FENCE_H = 2.4;
const WALLED = [TERMINAL_IDS.landside, TERMINAL_IDS.airside, TERMINAL_IDS.vvip].map((id) => TERMINAL_RINGS[id]).concat([TOWER.r]);
const walled = (x: number, z: number) => WALLED.some((r) => inRing(x, z, r) || polyDist(x, z, r, true) < 0.4);
export interface FencePiece { ax: number; az: number; bx: number; bz: number }
/** Closed gates where a mapped way meets the fence (one per place), with the way's direction. */
let GATES_: { x: number; z: number; dx: number; dz: number }[] | null = null;
export function fenceGates(): { x: number; z: number; dx: number; dz: number }[] {
  if (GATES_) return GATES_;
  const out: { x: number; z: number; dx: number; dz: number }[] = [];
  for (const c of BOUNDARY_CROSSINGS) {
    if (out.some((g) => Math.hypot(g.x - c.x, g.z - c.z) < 8) || walled(c.x, c.z)) continue;
    if (polyDist(c.x, c.z, FENCE_RING, true) > 0.5) continue; // on the cut-off strip
    out.push({ x: c.x, z: c.z, dx: c.dx, dz: c.dz });
  }
  return (GATES_ = out);
}
const FENCE_BOX = bboxOf(FENCE_RING, 2);
/** The fence's pieces in one chunk (world metres): the outline's edges clipped to the chunk square, walled parts left out. */
export function fencePieces(cx: number, cz: number): FencePiece[] {
  const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE, x1 = x0 + CHUNK_SIZE, z1 = z0 + CHUNK_SIZE;
  if (x0 > FENCE_BOX[2] || x1 < FENCE_BOX[0] || z0 > FENCE_BOX[3] || z1 < FENCE_BOX[1]) return [];
  const out: FencePiece[] = [];
  const r = FENCE_RING, n = r.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    let ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1];
    // Liang-Barsky against the chunk square
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dz = bz - az;
    const clip = (p: number, q: number) => { if (p === 0) return q >= 0; const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } return true; };
    if (!clip(-dx, ax - x0) || !clip(dx, x1 - ax) || !clip(-dz, az - z0) || !clip(dz, z1 - az)) continue;
    [ax, az, bx, bz] = [ax + dx * t0, az + dz * t0, ax + dx * t1, az + dz * t1];
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 0.05) continue;
    // split where it enters or leaves a walled stretch (2 m steps)
    const steps = Math.max(1, Math.ceil(L / 2));
    let start = -1;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, x = ax + (bx - ax) * t, z = az + (bz - az) * t, w = k < steps ? walled(x + (bx - ax) / steps / 2, z + (bz - az) / steps / 2) : true;
      if (!w && start < 0) start = k;
      if (w && start >= 0) { out.push({ ax: ax + (bx - ax) * (start / steps), az: az + (bz - az) * (start / steps), bx: ax + (bx - ax) * t, bz: az + (bz - az) * t }); start = -1; }
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------------- the car park
/** True in the airport car park: the takeable parked vehicles (play/parked.ts) leave it to the bays. */
const PARK_BOX = bboxOf(CAR_PARK.r, 1);
export function inAirportCarPark(x: number, z: number): boolean {
  return inBox(PARK_BOX, x, z) && airportEnabled() && inRing(x, z, CAR_PARK.r);
}
/** Each carriageway's segments with boxes grown by w/2 + 1.2 m (more than any clearance below), so a point outside a
 *  segment's box is farther from it than the clearance and the segment can be skipped: the same answer as polyDist over
 *  the whole road, without its cost (S3c: the layout ran on the main thread when the collision world first reached the
 *  car park, 29 ms under node and a 250 ms frame on the phone). Built on first use. */
type RoadSeg = { id: number; aisle: boolean; hw: number; s: number[]; bb: number[] };
/** The segments in 16 m cells (each in every cell its grown box touches). */
let ROAD_SEGS: Map<string, RoadSeg[]> | null = null;
const SEG_CELL = 16;
function roadSegs(): Map<string, RoadSeg[]> {
  if (ROAD_SEGS) return ROAD_SEGS;
  const out = new Map<string, RoadSeg[]>();
  for (const r of PARK_ROADS) if (r.t <= 10) for (let i = 2; i < r.p.length; i += 2) {
    const s = [r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]], g: RoadSeg = { id: r.id, aisle: !!r.aisle, hw: r.w / 2, s, bb: bboxOf(s, r.w / 2 + 1.2) };
    for (let cx = Math.floor(g.bb[0] / SEG_CELL); cx <= Math.floor(g.bb[2] / SEG_CELL); cx++) for (let cz = Math.floor(g.bb[1] / SEG_CELL); cz <= Math.floor(g.bb[3] / SEG_CELL); cz++) {
      const k = `${cx}_${cz}`, c = out.get(k);
      if (c) c.push(g); else out.set(k, [g]);
    }
  }
  return (ROAD_SEGS = out);
}
const NO_SEGS: RoadSeg[] = [];
const segDist = (px: number, pz: number, s: number[]) => polyDist(px, pz, s);
const BAY_PTS = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1]];
let allBays: SBay[] | null = null;
/** The bay at a place: the k-th 2.5 m step along segment i (the index of its end in `p`) of aisle PARK_ROADS[ri], on
 *  side sd (0: the left of the aisle's direction, 1: the right). */
function bayAt(ri: number, i: number, sd: number, k: number): SBay {
  const road = PARK_ROADS[ri], hw = road.w / 2, D = SBAY.d;
  const ax = road.p[i - 2], az = road.p[i - 1], bx = road.p[i], bz = road.p[i + 1], L = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / L, uz = (bz - az) / L, side = sd ? 1 : -1;
  const nx = -uz * side, nz = ux * side, off = hw + SBAY.gapAisle + D / 2, t = SBAY.w / 2 + 0.5 + k * SBAY.w;
  const x = ax + ux * t + nx * off, z = az + uz * t + nz * off;
  const seed = hash3(road.id, i * 2 + sd, Math.round(t * 4));
  // the rows nearest the terminal fill first: 55 % there, 38 % at the far end (fewer than a busy midday: each car
  // is ~110 triangles and the car park lies in the phone's full-detail ring at the kerb)
  const fill = 0.38 + 0.17 * Math.max(0, Math.min(1, (frontS(x, z) + 60) / 40));
  return { x, z, ux, uz, nx, nz, d: D, taken: (seed % 1000) / 1000 < fill, seed, road: road.id };
}
/**
 * Every bay (world): rows of 2.5 x 5 m bays at right angles to the ten mapped parking aisles, on both sides, kept when
 * the whole bay lies in the mapped car park, clear of every road and footway (aisles 0.35 m, others 1 m) and of the bays
 * already kept (separating-axis test). The S3b rule (district/saradise.ts). APPROXIMATE (OSM maps no bays).
 * The layout itself (`layoutAirportBays`) is run by the generator (`tools/dev/s3c-airport.mts --bays`), which stores
 * each kept bay's place in airportBayData.ts; at run time the bays are rebuilt from those places (well under 1 ms):
 * laying them out took 29 ms under node and a 250 ms frame on the phone, on the main thread, when the collision world
 * first reached the car park (S3c bench, scenario G). A unit test checks the table against the layout.
 */
export function layoutAirportBays(): { bays: SBay[]; places: number[] } {
  const out: SBay[] = [], places: number[] = [];
  const grid = new Map<string, SBay[]>(); // 8 m cells: earlier bays near a candidate (overlaps need centres < 5.5 m apart)
  const segs = roadSegs();
  PARK_ROADS.forEach((road, ri) => {
    if (!road.aisle) return;
    const ok = (x: number, z: number) => inRing(x, z, CAR_PARK.r) && polyDist(x, z, CAR_PARK.r, true) > 0.4
      && (segs.get(`${Math.floor(x / SEG_CELL)}_${Math.floor(z / SEG_CELL)}`) ?? NO_SEGS)
        .every((g) => !inBox(g.bb, x, z) || segDist(x, z, g.s) > g.hw + (g.id === road.id ? SBAY.gapAisle - 0.05 : g.aisle ? SBAY.gapAisle : 1.0));
    const hw2 = SBAY.w / 2 - 0.05, hd = SBAY.d / 2;
    for (let i = 2; i < road.p.length; i += 2) {
      const L = Math.hypot(road.p[i] - road.p[i - 2], road.p[i + 1] - road.p[i - 1]);
      if (L < SBAY.w + 1) continue;
      for (const sd of [0, 1]) {
        for (let k = 0; SBAY.w / 2 + 0.5 + k * SBAY.w <= L - SBAY.w / 2 - 0.5; k++) {
          const bay = bayAt(ri, i, sd, k), { x, z, ux, uz, nx, nz } = bay;
          const gx = Math.floor(x / 8), gz = Math.floor(z / 8);
          let hit = false;
          for (let a = -1; a <= 1 && !hit; a++) for (let b = -1; b <= 1 && !hit; b++) {
            for (const q of grid.get(`${gx + a}_${gz + b}`) ?? []) if (Math.hypot(q.x - x, q.z - z) < SBAY.d + 0.5 && baysOverlap(q, bay)) { hit = true; break; }
          }
          if (hit) continue;
          if (!BAY_PTS.every(([a, b]) => ok(x + ux * a * hw2 + nx * b * hd, z + uz * a * hw2 + nz * b * hd))) continue;
          out.push(bay); places.push(ri, i, sd, k);
          const key = `${gx}_${gz}`, cell = grid.get(key);
          if (cell) cell.push(bay); else grid.set(key, [bay]);
        }
      }
    }
  });
  return { bays: out, places };
}
/** Every bay (world), rebuilt from the stored places. */
export function airportBays(): SBay[] {
  if (allBays) return allBays;
  const out: SBay[] = [];
  for (let j = 0; j < BAY_PLACES.length; j += 4) out.push(bayAt(BAY_PLACES[j], BAY_PLACES[j + 1], BAY_PLACES[j + 2], BAY_PLACES[j + 3]));
  return (allBays = out);
}
/** The chunks the car-park builder runs in (those holding a bay's centre; a unit test checks it against airportBays). */
export const AIRPORT_PARK_CHUNKS = ['-1_29', '-1_30', '-2_29', '-2_30'];
export const airportParkChunkList = (): string[] => [...new Set(airportBays().map((b) => chunkOf(b.x, b.z)))].sort();
export function chunkAirportBays(data: { cx: number; cz: number }): SBay[] {
  if (!airportEnabled()) return [];
  const k = `${data.cx}_${data.cz}`;
  if (!AIRPORT_PARK_CHUNKS.includes(k)) return [];
  return airportBays().filter((b) => chunkOf(b.x, b.z) === k);
}
/** True when (x, z) is within `m` of a parked car's box (lamp posts keep clear of the cars). */
export function nearAirportCar(x: number, z: number, m: number): boolean {
  if (!inBox(PARK_BOX, x, z)) return false;
  for (const b of airportBays()) {
    if (!b.taken || Math.abs(b.x - x) > 6 || Math.abs(b.z - z) > 6) continue;
    const c = sBayCar(b), dx = x - c.x, dz = z - c.z, a = dx * c.tx + dz * c.tz, s = -dx * c.tz + dz * c.tx;
    if (Math.abs(a) < c.ha + m && Math.abs(s) < c.hb + m) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------------------- aircraft
export interface Aircraft { x: number; z: number; hx: number; hz: number; wide: boolean; gate: string }
/** Where the airside pier faces the apron nearest a point: the outward normal of its nearest edge. */
function pierNormal(x: number, z: number): [number, number] {
  const r = TERMINAL_RINGS[TERMINAL_IDS.airside];
  let best = Infinity, nx = 0, nz = 1;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const d = polyDist(x, z, [r[j], r[j + 1], r[i], r[i + 1]]);
    if (d >= best) continue;
    const ex = r[i] - r[j], ez = r[i + 1] - r[j + 1], l = Math.hypot(ex, ez) || 1, mx = (r[i] + r[j]) / 2, mz = (r[i + 1] + r[j + 1]) / 2;
    // the side of the edge away from the pier's inside
    const sg = inRing(mx + (ez / l) * 0.5, mz - (ex / l) * 0.5, r) ? -1 : 1;
    best = d; nx = (ez / l) * sg; nz = (-ex / l) * sg;
  }
  return [nx, nz];
}
/**
 * Parked airliners, plain white with no airline markings (the owner's decision): nose-in at five of the mapped gates,
 * a wide-body at gate 9 (the photograph of 2026 shows one there), narrow-bodies at 2, 4, 6 and 7. The nose stands
 * 7 m out from the pier, the fuselage straight out along the pier's normal. Places by gate verified, the stands approximate.
 */
let AIRCRAFT_: Aircraft[] | null = null;
export function aircraft(): Aircraft[] {
  if (AIRCRAFT_) return AIRCRAFT_;
  const pick: Record<string, boolean> = { '9': true, '7': false, '6': false, '4': false, '2': false };
  const out: Aircraft[] = [];
  for (const g of GATES) {
    if (!(g.ref in pick)) continue;
    const [nx, nz] = pierNormal(g.x, g.z), wide = pick[g.ref], len = wide ? 63.7 : 37.6, nose = 7;
    out.push({ x: g.x + nx * (nose + len / 2), z: g.z + nz * (nose + len / 2), hx: -nx, hz: -nz, wide, gate: g.ref });
  }
  return (AIRCRAFT_ = out);
}

// ------------------------------------------------------------------------------------------------- chunk lists, misc
/** Chunks with airfield paint (markings), fence or aircraft: the airfield builder's chunk list. */
let CHUNKS_: string[] | null = null;
export function airfieldChunks(): string[] {
  if (CHUNKS_) return CHUNKS_;
  const s = new Set<string>();
  for (const k of chunksOfBox(bboxOf(RUNWAY.p, RUNWAY_W))) s.add(k);
  for (const t of TAXIWAYS) for (const k of chunksOfBox(bboxOf(t.p, 12))) s.add(k);
  for (const a of APRONS) for (const k of chunksOfBox(bboxOf(a.r))) s.add(k);
  // every chunk the fence line passes through, by stepping along it every 0.5 m (a superset of the chunks with fence
  // pieces, which leave out the stretches along the walls; clipping the fence for every chunk of its box cost ~20 ms
  // at start-up; a unit test checks no chunk with a piece is missed)
  for (let i = 0, j = FENCE_RING.length - 2; i < FENCE_RING.length; j = i, i += 2) {
    const ax = FENCE_RING[j], az = FENCE_RING[j + 1], bx = FENCE_RING[i], bz = FENCE_RING[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
    for (let q = 0; q <= n; q++) s.add(chunkOf(ax + ((bx - ax) * q) / n, az + ((bz - az) * q) / n));
  }
  for (const a of aircraft()) s.add(chunkOf(a.x, a.z));
  return (CHUNKS_ = [...s].sort());
}

/**
 * Blocking boxes for the collision world, all props (the chunk builders ignore them): parked cars in the bays, the fence
 * pieces of this chunk (0.2 m thick, 2.4 m high), and the leaf roofs' columns where they reach the ground.
 */
export function airportObstacles(data: ChunkData): { ring: number[]; h: number }[] {
  if (!airportEnabled()) return [];
  const out: { ring: number[]; h: number }[] = [];
  const rect = (x: number, z: number, tx: number, tz: number, ha: number, hb: number) => {
    const r: number[] = [];
    for (const [a, b] of [[-ha, -hb], [ha, -hb], [ha, hb], [-ha, hb]]) r.push(x + tx * a - tz * b, z + tz * a + tx * b);
    return r;
  };
  for (const b of chunkAirportBays(data)) if (b.taken) { const c = sBayCar(b); out.push({ ring: rect(c.x, c.z, c.tx, c.tz, c.ha - 0.1, c.hb), h: 1.4 }); }
  for (const p of fencePieces(data.cx, data.cz)) {
    const L = Math.hypot(p.bx - p.ax, p.bz - p.az), tx = (p.bx - p.ax) / L, tz = (p.bz - p.az) / L, n = Math.max(1, Math.ceil(L / 8));
    // walls of at most 8 m: the collision world takes a wall's top from the ground at its first corner, so a long wall
    // on a slope would sink below the ground at its far end and let the player step over it
    for (let i = 0; i < n; i++) { const c = (i + 0.5) / n; out.push({ ring: rect(p.ax + (p.bx - p.ax) * c, p.az + (p.bz - p.az) * c, tx, tz, L / n / 2 + 0.1, 0.1), h: FENCE_H }); }
  }
  const key = `${data.cx}_${data.cz}`;
  // the kerb: waiting cars, bollards, palms, the hedge and the planter beds in walls of at most 8 m (each with its own ground)
  const waiting = getFlags().airportfix ? [...kerbCars(), ...WEST_PICKUP_CARS] : kerbCars();
  for (const c of waiting) if (chunkOf(c.x, c.z) === key) out.push({ ring: rect(c.x, c.z, c.tx, c.tz, 2.25, 0.88), h: 1.4 });
  for (const [x, z] of kerbBollards()) if (chunkOf(x, z) === key) out.push({ ring: rect(x, z, FRONT.dx, FRONT.dz, 0.12, 0.12), h: 1 });
  for (const [x, z] of vergePalms()) if (chunkOf(x, z) === key) out.push({ ring: rect(x, z, FRONT.dx, FRONT.dz, 0.22, 0.22), h: 6 });
  const strip = (t0: number, t1: number, s0: number, s1: number, h: number) => {
    const n = Math.max(1, Math.ceil((t1 - t0) / 8));
    for (let i = 0; i < n; i++) { const [x, z] = frontXZ(t0 + ((t1 - t0) * (i + 0.5)) / n, (s0 + s1) / 2); if (chunkOf(x, z) === key) out.push({ ring: rect(x, z, FRONT.dx, FRONT.dz, (t1 - t0) / n / 2, Math.abs(s1 - s0) / 2), h }); }
  };
  for (const [a, b] of vergeRuns()) {
    strip(a, getFlags().airportfix ? Math.min(b, 135.1) : b, VERGE.hedge[0], VERGE.hedge[1], 0.95);
  }
  if (getFlags().airportfix) {
    for (const [a, b] of WEST_BEDS) strip(a, b, -21.14, -19.72, 0.55);
  }
  for (const [a, b] of vergeBeds()) strip(a, b, VERGE.bed[0], VERGE.bed[1], 0.6);
  for (let k = 0; k < LEAF.n; k++) {
    const [x, z] = frontXZ(LEAF.t0 + LEAF.step * k, LEAF.hubS);
    if (chunkOf(x, z) === key) out.push({ ring: rect(x, z, FRONT.dx, FRONT.dz, 0.75, 0.75), h: 30 });
  }
  return out;
}

/** The hall's name over the departure doors (OSM name:en of the aerodrome), facing the kerb. Place APPROXIMATE. */
export function airportSigns(data: ChunkData): { text: string; style: number; x: number; y: number; z: number; ex: number; ez: number; nx: number; nz: number; maxW: number; h: number }[] {
  if (!airportEnabled()) return [];
  const t = 70, [x, z] = frontXZ(t, FACADE_S - 0.35);
  if (chunkOf(x, z) !== `${data.cx}_${data.cz}`) return [];
  // the wall's outward normal faces the kerb (-s); `e` runs along the wall
  const boards = [{ text: 'KUCHING INTERNATIONAL AIRPORT', style: 17, x, y: deckY(t) + 6.85, z, ex: FRONT.dx, ez: FRONT.dz, nx: -FRONT.nx, nz: -FRONT.nz, maxW: 40, h: 1.9 }];
  if (getFlags().airportfix) {
    const [wx, wz] = frontXZ(146, FACADE_S - 0.45);
    boards.push({ ...boards[0], text: 'KETIBAAN  /  ARRIVALS', x: wx, z: wz, y: deckY(70) - 0.46, maxW: 13, h: 1.12 });
  }
  return boards;
}
