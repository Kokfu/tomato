// Street fix, place 8: Jalan Gambier, the shophouse row that faces the river west of the Courthouse.
// Pure data (no three.js): the row builder (GambierRow.ts), the roof (arch/Shophouse.ts), the chunk-data patch
// (indiaStreet.ts) and the unit tests read it.
//
// WHAT IS REAL: the block's outline and the road (OpenStreetMap, unchanged); the old mosque behind the row (OSM way
// 256949638, "Masjid Bandar Kuching" on the gate's board) and the crossing in front of its gate (mapped footway
// 1141786969 meets the carriageway there).
// VERIFIED FORM (docs/research/street-photos/02-old-town-core.md section 8):
//  - oldtown-gambier-02 (Mapillary, raito, 2019-12-26, CC BY-SA 4.0), about 24 m of the row seen square on from the
//    river side: ONE two-storey building under one low roof of pale green sheet with a deep eave; red-brown piers; an
//    upper floor of louvred openings under flat arches, two to a bay; a band of signboards over a pent roof of clay
//    tile or blue sheet that shades the five-foot way; the mosque's gate in the middle (a white portal with a pointed
//    doorway, a grey tiled panel with a black medallion, a curved name board between two small finials); west of the
//    gate two bays with a white balustrade in place of the boards; a crossing with a tactile strip in front of the gate.
//  - oldtown-gambier-03 (same author and day): the name sign of the floating mosque on the riverside paving: a long
//    cream plinth, steel panels with the name in Jawi, steel letters over them, shrubs and palms behind.
// APPROXIMATE: everything outside those 24 m (the same form is carried along the whole Gambier frontage by rule); the
// bay width (the photograph's bays are about 3.7 m, the game keeps its 5 m lots so that boards, lights and collision
// stay where they are); which lot is the gate (the lot nearest the mapped crossing); every height (read off one
// photograph); the colours of unphotographed bays; where the name sign stands (the photograph's position is metres
// off: it is placed on the riverside lawn by the mosque's deck).
// NOT DRAWN: lettering (the boards near the gate are blank panels in the photographed colours), nose-in parking (the
// mapped carriageway has no apron for it), the loudspeakers, the tarpaulins' ropes.
import { streetFixEnabled } from './streetfix.ts';

export const GB_CHUNK = { cx: -1, cz: -1 } as const;
/** The mapped block (OSM way) and its wall edges on Jalan Gambier, east to west (the same as indiaStreet.ts). */
export const GB_BLOCK = 233689135;
export const GB_EDGES: readonly number[] = [14, 15, 16, 17, 18, 19, 20, 21, 22];
/** Where the mapped crossing meets the carriageway (world metres): the gate is the lot nearest to it. */
export const GB_CROSSING: readonly [number, number] = [-123.5, -209.8];
/** Heights above the row's ground datum (metres), read off oldtown-gambier-02. */
export const GB = {
  /** eave line on the wall, the roof's overhang, how far the eave's edge hangs below the eave line */
  eave: 6.1, over: 0.95, drop: 0.3,
  /** the ridge above the eave line */
  ridge: 1.9,
  /** sill beam under the louvres (bottom, top), the springing and the crown of the flat arches */
  sill0: 4.05, sill1: 4.38, spring: 5.32, crown: 5.78,
  /** the pent roof over the five-foot way: height at the wall, at its edge, how far it stands out */
  pent1: 3.0, pent0: 2.35, pentOut: 1.4,
  /** pier width */
  pier: 0.42,
} as const;
/** The gate: half width of the portal, of its doorway, heights of the doorway's apex, the tiled panel's top, the name board's top and the finials' top. */
export const GB_GATE = { half: 1.65, door: 1.0, apex: 2.85, panel: 4.4, board: 5.15, finial: 5.35 } as const;
/** Lots west of the gate that carry the white balustrade instead of a board (gambier-02: the second and third). */
export const GB_BALUSTRADE: readonly number[] = [2, 3];
/** Paint: piers and beams, spandrels, the roof sheet, clay tile and blue sheet of the pent roof. */
export const GB_PAINT = { pier: 0x7d5f58, wall: 0x8a6a60, beam: 0x6a4f48, roof: 0x7f9a88, tile: 0xc0714a, sheet: 0x3f6fa8, white: 0xeeeeea, louvre: [0x91867a, 0xcfc8b6, 0xa89c8a] } as const;
/** The floating mosque's name sign (gambier-03): centre (world metres), compass bearing it faces, half length, plinth and panel heights. Approximate position. */
export const GB_SIGN = { x: -141.0, z: -240.0, faces: 111, half: 4.6, plinth: 0.55, panel: 1.45 } as const;

let off: boolean | null = null;
/**
 * Part of the street fix. `?gbfix=0` is a diagnostic (not a flag): it leaves this place out and keeps the rest of the
 * street fix, for the before | after shots.
 */
export function gbEnabled(): boolean {
  if (off === null) off = /[?&]gbfix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !off;
}
/** Tests and tools: leave this place out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setGambierOff(v: boolean | null): void { off = v; }

/** True for a wall edge of the Gambier frontage while the place is on. */
export function gbFront(id: number, edge: number): boolean { return id === GB_BLOCK && GB_EDGES.includes(edge) && gbEnabled(); }

/**
 * The lot of a wall edge that is the mosque's gate: the lot whose middle is nearest the mapped crossing, if the
 * crossing lies in front of this edge (within `reach` metres of it); -1 otherwise. Edge from (ax, az) to (bx, bz) in
 * world metres, cut into `units` equal lots.
 */
export function gbGateUnit(ax: number, az: number, bx: number, bz: number, units: number, reach = 14): number {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
  if (l2 < 1e-6) return -1;
  const t = ((GB_CROSSING[0] - ax) * vx + (GB_CROSSING[1] - az) * vz) / l2;
  if (t < 0 || t > 1 || Math.hypot(ax + vx * t - GB_CROSSING[0], az + vz * t - GB_CROSSING[1]) > reach) return -1;
  return Math.min(units - 1, Math.floor(t * units));
}

/** Lots from the gate, positive towards the west (NaN on an edge without the gate). `eastward`: the edge runs towards +x. */
export function gbFromGate(u: number, gate: number, eastward: boolean): number { return gate < 0 ? NaN : eastward ? gate - u : u - gate; }

export type GbBay ='gate' | 'balustrade' | 'board-yellow' | 'board-white' | 'plain';
/**
 * What a lot carries between the pent roof and the louvres. `fromGate` counts lots from the gate (positive: west of
 * it, along the edge; negative: east; NaN on an edge without the gate); `h` is the lot's hash for the unphotographed lots.
 */
export function gbBay(fromGate: number, h: number): GbBay {
  if (fromGate === 0) return 'gate';
  if (GB_BALUSTRADE.includes(fromGate)) return 'balustrade';
  if (fromGate === -1) return 'board-yellow';                       // "Syarikat Pakkir Mohamed": yellow with green ends
  if (fromGate === 1 || fromGate === -2 || fromGate === -3) return 'board-white'; // "Syarikat S. Abdullah" twice, "... Mohamed Yahya"
  return h % 100 < 22 ? 'board-white' : 'plain';
}
/** The louvres' paint of a lot: grey-brown east of the gate, cream west of it (gambier-02); by hash in pairs elsewhere. */
export function gbLouvre(fromGate: number, h2: number): number {
  if (fromGate >= -3 && fromGate <= 0) return GB_PAINT.louvre[0];
  if (fromGate > 0 && fromGate <= 3) return GB_PAINT.louvre[1];
  return GB_PAINT.louvre[h2 % GB_PAINT.louvre.length];
}
/** The pent roof of a lot: 0 none (the gate), 1 clay tile, 2 blue sheet. */
export function gbPent(fromGate: number, h: number): 0 | 1 | 2 {
  if (fromGate === 0) return 0;
  if (fromGate === -1) return 2;
  if (fromGate >= -3 && fromGate <= 3) return 1;
  return (h >>> 7) % 100 < 70 ? 1 : (h >>> 7) % 100 < 92 ? 2 : 0;
}
/** The crossing as a furniture entry: where (world metres, on Jalan Gambier's centre line), its rotation in degrees (along the road), the carriageway's width. */
export const GB_ZEBRA = { x: GB_CROSSING[0], z: GB_CROSSING[1], deg: 95, w: 7.2 } as const;
