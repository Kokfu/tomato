// Street fix round 2, place 14: the two temples of the east.
//  - Sri Srinivasagar Kaliamman Temple, Jalan Ban Hock (photograph east-ban-hock-07; Mapillary, morgana88, 2016,
//    CC BY-SA 4.0);
//  - Lim Fah San Temple, Jalan Tabuan (photographs east-tabuan-03 and -04; Mapillary, raito, 2019, CC BY-SA 4.0). The
//    research file calls it "the temple on Jalan Tabuan"; the map has its name (node 1426490371) and the gate's board
//    in -04 reads the same three characters.
// docs/research/street-photos/03-padungan-east.md sections 6 and 9.
//
// WHAT IS REAL (OpenStreetMap / Overture): Jalan Ban Hock's south carriageway, the Kaliamman temple's footprint (way
// 269783494, 13 by 20.6 m, about 24 m south of the street), the footway that leaves the street at x 971 and runs to the
// temple's east side (way 1415533933). On Jalan Tabuan: the two carriageways, the service road in front of the temple
// (way 644969445: a short leg off the south-west carriageway, then 97 m parallel to it), the roofs of the compound
// (Overture footprint 4590067493006089), the filling station north-west of the entrance.
// VERIFIED (photographs), form only. Kaliamman: along the street a wall of maroon piers and rails with cream panels, an
// orange name board beside the gate, a small lion and an arched steel grille on the wall, a globe lamp, the gate at
// the board's east end; behind the wall a tall tower of buff-orange stone in three diminishing tiers with figures, a
// lower shrine under a large dome, a taller many-coloured tower behind them, an open hall under a curved grey metal
// roof east of the towers. Lim Fah San: a gate with two tiers of orange-brown tiled roof, a yellow name board between
// them, dragons on the upper ridge, red columns in pairs with a yellow fret panel between each pair, red lanterns;
// along the service road a compound wall washed pale yellow below and pale green above, a maroon rail between, windows
// with grilles, a ridge of glazed tiles on top, and a low red fence with a yellow fret in front of it.
// APPROXIMATE: every measure, and every position. The Kaliamman photograph's recorded position is the temple itself
// and its bearing points away from it, so where the wall, the gate, the towers and the hall stand is read off that one
// frame against the mapped footway and footprint: the wall 7 m south of the carriageway's centre line, the gate where
// the footway leaves the street, the domed shrine and the coloured tower on the mapped footprint, the stone tower and
// the hall east of it. The Tabuan frames were taken from a moving car: read against the cars in them, both
// were taken about 11 m from the gate and the wall, and cars show through the wall's windows: the wall stands between
// the carriageway and the mapped service road, which is the lane inside it. The gate is put across the service road's
// short leg and the wall on the gate's line, 9.25 m behind the carriageway's centre line, for 93 m to the south-east
// and 9 m to the north-west.
// INFERRED: the wall east of the Kaliamman gate; the faces of the towers no photograph shows (built like the one seen).
// NOT REPRODUCED: the sculpture of the towers (blocks stand for the figures), any lettering, the temples' own halls
// (Lim Fah San's buildings stay the generator's).
// No three.js: read by the landmark model (Kaliamman), the place's mesh builder (Lim Fah San) and the unit tests.
import { CHUNK_SIZE } from '../config.ts';
import { streetFixEnabled } from './streetfix.ts';
import { elEnabled } from './eastLeftovers.ts';

let tmOff: boolean | null = null;
/** `?tmfix=0` is a diagnostic (not a flag): it leaves this place out and keeps the rest of the street fix. */
export function tmEnabled(): boolean {
  if (tmOff === null) tmOff = /[?&]tmfix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !tmOff;
}
/** For tests. */
export function setTemplesOff(v: boolean | null): void { tmOff = v; }

type P = [number, number];

/** Sri Srinivasagar Kaliamman Temple (world metres). */
export const KALI = {
  way: 269783494,
  key: '3_2',
  /** Jalan Ban Hock's south carriageway in front of the compound (ways 1194664651, 69065591), mapped points. */
  street: [[942.5, 609.7], [956.2, 609.1], [971.3, 609.5], [995.3, 610.0]] as P[],
  /** The mapped footway into the compound: it leaves the street here. */
  footway: [971.3, 609.5] as P,
  /** The wall's line: west end, the gate's two piers, east end. */
  wall: { west: [938, 616.9] as P, gateWest: [968.6, 616.5] as P, gateEast: [974.2, 616.55] as P, east: [981, 616.7] as P },
  /** Heights of the wall: plinth, the panel's top, the rail's top, a pier, a gate pier. */
  h: { plinth: 0.3, panel: 1.85, rail: 2.0, pier: 2.25, gatePier: 2.6 },
  /** A pier every so many metres; the name board fills the first bay west of the gate. */
  bay: 3.4,
  /**
   * The stone tower east of the footway: centre, side of its base, heights of the base shaft and the three tiers. It
   * stands against the small mapped roof east of it (Overture 4626284635638579), which may be its own shrine.
   */
  tower: { at: [966.6, 638.4] as P, side: 3.8, plinth: 0.2, against: 4626284635638579, shaft: 4.6, tiers: [[3.5, 1.9], [2.9, 1.7], [2.3, 1.5]] as P[], cap: 1.9 },
  /** The open hall under the curved roof: x and z ranges, eave and crown heights. */
  hall: { x: [971, 976.2] as P, z: [621.5, 631.5] as P, eave: 3.3, crown: 4.5 },
  /** On the footprint (metres from its centre, a towards the street, e towards the east): the hall body's height, the domed shrine, the coloured tower. */
  body: 4.4,
  dome: { a: 5.5, e: -2.8, side: 3.4, top: 9.0 },
  coloured: { a: -6, e: 2.5, sides: [4.6, 4.0, 3.4, 2.8, 2.2], tier: 2.0 },
};
/** The top of the Kaliamman temple's coloured tower above its ground. */
export const kaliTop = (): number => KALI.body + KALI.coloured.sides.length * KALI.coloured.tier + 1.3;

/** The wall's runs, each from its gate end outwards: start, unit direction, length, and whether it carries the name board. */
export function kaliWallRuns(): { x: number; z: number; ux: number; uz: number; len: number; board: boolean }[] {
  const run = (a: P, b: P, board: boolean) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: a[0], z: a[1], ux: (b[0] - a[0]) / len, uz: (b[1] - a[1]) / len, len, board }; };
  return [run(KALI.wall.gateWest, KALI.wall.west, true), run(KALI.wall.gateEast, KALI.wall.east, false)];
}

/** Lim Fah San Temple, Jalan Tabuan (world metres). */
export const LFS = {
  key: '3_5',
  road: 644969445,
  /** Jalan Tabuan's south-west carriageway in front of the temple (way 1175534598): two mapped points, straight between them. */
  streetWay: 1175534598,
  street: [[947.6, 1378.7], [1022.1, 1455.6]] as [P, P],
  /** The service road's short leg off the carriageway (mapped points): the gate stands across it. */
  entry: [[947.6, 1378.7], [938.6, 1386.5]] as [P, P],
  /** The gate's and the wall's line: metres behind the carriageway's centre line, parallel to it. */
  back: 9.25,
  /** The gate: half its span to the inner columns, the pair's spacing, the column, heights and half lengths of the two roofs. */
  gate: { span: 3.1, pair: 1.1, col: 0.4, beam: 4.0, eave1: 4.3, ridge1: 5.0, half1: 5.6, eave2: 5.9, ridge2: 6.5, half2: 3.4, depth: 1.5 },
  /** The wall: its bays south-east of the gate and north-west of it, the bay, its heights; the fence in front of it. */
  wall: { bays: 31, side: 3, bay: 3, base: 0.25, low: 1.15, rail: 1.25, top: 2.3, ridge: 2.75, window: [1.45, 2.05] as P },
  fence: { front: 1.3, h: 0.9 },
};
/** The gate's top above the ground (the upper ridge and its dragons). */
export const lfsGateTop = (): number => LFS.gate.ridge2 + 0.7;

/**
 * The gate's frame: its centre (where the service road's short leg crosses the line `back` metres behind the
 * carriageway), t along the street towards the south-east, n towards the temple.
 */
export function lfsGate(): { x: number; z: number; tx: number; tz: number; nx: number; nz: number } {
  const [a, b] = LFS.street, len = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len, nx = -tz, nz = tx;
  const [e0, e1] = LFS.entry, ux = e1[0] - e0[0], uz = e1[1] - e0[1], k = LFS.back / (ux * nx + uz * nz);
  return { x: e0[0] + ux * k, z: e0[1] + uz * k, tx, tz, nx, nz };
}

/**
 * The wall's bays: `s` is the middle of the bay in metres from the gate's centre along the street (negative: north-west
 * of the gate), with its world point. The fence stands in front of the bays south-east of the gate.
 */
export function lfsBays(): { s: number; x: number; z: number; fence: boolean }[] {
  const g = lfsGate(), G = LFS.gate, W = LFS.wall, s0 = G.span + G.pair + G.col / 2 + 0.3, out: { s: number; x: number; z: number; fence: boolean }[] = [];
  for (let i = -W.side; i < W.bays; i++) { const s = i < 0 ? -s0 + (i + 0.5) * W.bay : s0 + (i + 0.5) * W.bay; out.push({ s, x: g.x + g.tx * s, z: g.z + g.tz * s, fence: i >= 0 }); }
  return out;
}

/**
 * Street fix round 3, priority 3 (GAPS.md row 11): lamp columns just behind the wall (their feet hidden by it in -03),
 * two arms along the street with a lamp at each end and red lanterns stacked under each arm's end, and draped strings
 * of small red lanterns between them (east-tabuan-03, -04: form only). APPROXIMATE: where the columns stand (stations
 * `at` from the gate's centre, `behind` metres on the temple's side of the wall's line), their height and arms, the
 * strings' sag and how many there are. NOT DRAWN: the overhead wires, the lay-by's bricks (row 10).
 */
export const LFS_LAMPS = { at: [-10, 12, 36, 60, 84], behind: 0.8, h: 8, arm: 1.7, sags: [1.3, 2.3], step: 1.1 } as const;
export function lfsLamps(): { s: number; x: number; z: number }[] {
  if (!tmEnabled() || !elEnabled()) return [];
  const g = lfsGate(), L = LFS_LAMPS;
  return L.at.map((s) => ({ s, x: g.x + g.tx * s + g.nx * L.behind, z: g.z + g.tz * s + g.nz * L.behind }));
}

export const chunkOf = (x: number, z: number): string => `${Math.floor(x / CHUNK_SIZE)}_${Math.floor(z / CHUNK_SIZE)}`;
