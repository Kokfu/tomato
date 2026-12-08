// Street fix round 3, priority 2a: the river road by the Courthouse (docs/realism/street-fix/court-river/NOTES.md).
// Pure data (no three.js): the kit mesh (WaterfrontKitMesh.ts), the ground paint (TerrainBuilder.ts), the collision
// world and the unit tests read it.
//
// WHAT IS REAL: the six footprints of CR_TENTS (machine-detected, Open Buildings / Overture via the chunk data: position,
// size and orientation unchanged); the Brooke Memorial's position (OSM node 2415167359, historic=memorial); the road
// (OSM ways 217916874, 68332963) that bounds the square.
// VERIFIED FORM (docs/research/street-photos/02-old-town-core.md section 8, Mapillary, CC BY-SA 4.0):
//  - oldtown-gambier-05, -06 (ronny_mile, 2018): white peaked tents with a blue valance stand round the Square Tower
//    on a paved square; the Brooke Memorial is a tall square stone pillar on a stepped base, with stone bollards
//    (lions on the corners) and a chain round it, at the mouth of Jalan Court House.
//  - oldtown-gambier-07 (raito, 2019): the square between the road and the river is grey stone paving with large
//    squares outlined in light stone, and market tents stand on it.
// APPROXIMATE: which footprints round the tower are tents (all six small detections there; the photographs show tents,
// not houses, and no building of that size); the tents' module size and heights; the paving's extent (from the road's
// footpath to the promenade, x 40 to 145) and the size and spacing of its squares; every dimension of the memorial
// (read off one photograph against a van) and its orientation (square to the road).
// NOT DRAWN: the memorial's chain and inscriptions, the lions' carving (blocks), what is under the tents (tables, stock),
// the corner bank of Main Bazaar (gambier gap 9: one angled photograph, no footprint pinned to it).
import { CHUNK_SIZE } from '../config.ts';
import { streetFixEnabled } from './streetfix.ts';

/** Machine-detected footprints round the Square Tower drawn as market tents instead of small hipped houses. */
export const CR_TENTS: readonly number[] = [4673936238523371, 4728269881301556, 4544105945304750, 4566216664958725, 4636831445384687, 4707072772865913];
/** Tents: eave height, module size aimed at, the rise of each peak as a share of the module's shorter side, the valance. */
export const CR_TENT = { eave: 2.7, module: 5.2, rise: 0.42, valance: 0.32, post: 0.07 } as const;

/** The Brooke Memorial (OSM node 2415167359): world metres, the road's direction there, and its parts (metres). */
export const CR_MEMORIAL = {
  x: 75.0, z: -162.9, tx: 0.815, tz: 0.58,
  /** two steps (half sizes, tops), the pedestal (half size, top, cornice), the shaft (half sizes at foot and head, top), the cap's apex */
  steps: [[2.0, 0.25], [1.6, 0.5]], pedestal: [1.05, 2.3, 0.12], shaft: [0.72, 0.52, 7.6], apex: 8.3,
  /** the ring of bollards: half size of the square they stand on, post half size and height, lions on the corners */
  ring: 3.3, post: [0.16, 0.75], lion: [0.24, 0.42, 0.55],
} as const;

/** The paved square: the road's river-side edge (world metres, west to east, 5 m in from the carriageway's centre), x limits. */
export const CR_SQUARE = {
  edge: [[30, -210], [42, -207], [59, -194], [71, -187], [85, -176], [108, -160], [125, -148], [150, -131]] as readonly (readonly [number, number])[],
  x0: 40, x1: 145, far: -270,
  /** the stone, the light outlines: square side, outline width, grid spacing (metres), grid direction (the road's) */
  stone: '#6e6c68', line: '#cdc9bf', side: 3.6, width: 0.55, grid: 8.5, dir: [0.815, 0.58],
} as const;

let off: boolean | null = null;
/**
 * Part of the street fix. `?crfix=0` is a diagnostic (not a flag): it leaves this place out and keeps the rest of the
 * street fix, for the before | after shots.
 */
export function crEnabled(): boolean {
  if (off === null) off = /[?&]crfix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !off;
}
/** Tests and tools: leave this place out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setCourtRiverOff(v: boolean | null): void { off = v; }

/** True for a footprint drawn as a tent (the generic building is not drawn and its footprint does not block). */
export function crTent(id: number): boolean { return crEnabled() && CR_TENTS.includes(id); }

/** Collision of the memorial (its lower step), when its chunk is built: world-metre rings. */
export function crObstacles(data: { cx: number; cz: number }): { ring: number[]; h: number }[] {
  const m = CR_MEMORIAL;
  if (!crEnabled() || Math.floor(m.x / CHUNK_SIZE) !== data.cx || Math.floor(m.z / CHUNK_SIZE) !== data.cz) return [];
  const h = m.steps[0][0], r: number[] = [];
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) r.push(m.x + m.tx * h * a - m.tz * h * b, m.z + m.tz * h * a + m.tx * h * b);
  return [{ ring: r, h: m.apex }];
}
