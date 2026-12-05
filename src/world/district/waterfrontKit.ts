// Street fix, place 2: what stands between Main Bazaar's river-side carriageway and the promenade.
// Pure geometry (no three.js): the mesh builder (WaterfrontKitMesh.ts), the collision world and the unit tests read
// the same lists.
//
// WHAT IS REAL: the six mapped footprints of WF_MAPPED (position, size, orientation: OpenStreetMap and Overture, unchanged).
// VERIFIED FORM (docs/research/street-photos/01-main-bazaar-waterfront.md, waterfront-03..11, Mapillary, raito, 2019,
// and waterfront-13, Commons): what each of them is and looks like: the round green management office under a
// bell-cast roof, the low blue-green service building, the white peaked-tent pavilion on white square columns, the
// green-and-yellow pagoda-roofed kiosk, the red-posted stall arcade; and that a ticket booth, a second stall arcade, a
// gazebo, a two-tier red Chinese pavilion and painted kiosks stand behind a clipped hedge east of the pavilion.
// APPROXIMATE: the position of everything in WF_PLACED (read off the photographs' stations and view angles, good to
// about 8 m), every dimension that is not a mapped footprint, the hedge line and its gaps.
import { CHUNK_SIZE, QUANT } from '../config.ts';
import { MB_NORTH, lineLength, pointAt } from './mainBazaar.ts';
import { streetFixEnabled } from './streetfix.ts';

export const WF = { office: 0, service: 1, pavilion: 2, milo: 3, stalls: 4, booth: 5, gazebo: 6, pagoda: 7, kiosk: 8, museum: 9 } as const;

/** Mapped footprints drawn by the kit instead of the generic building (near chunks). */
export const WF_MAPPED: Record<number, number> = {
  233688666: WF.office,
  4505601149814868: WF.service,
  236940290: WF.pavilion,
  4560651747771568: WF.milo,
  4760545476649875: WF.stalls,
  // the Chinese History Museum at the east end (a registered site without a model of its own): pink, single storey,
  // pale pilasters and cornice, pedimented doorways (waterfront-21..23, Commons)
  233689473: WF.museum,
};

let kitOff: boolean | null = null;
/**
 * The kit is part of the street fix. `?wfkit=0` is a diagnostic (not a flag): it leaves the kit out and keeps the rest
 * of the street fix, for the before | after shots of this place.
 */
export function wfEnabled(): boolean {
  if (kitOff === null) kitOff = /[?&]wfkit=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !kitOff;
}

/** True when the kit draws this building. */
export function wfReplaces(id: number): boolean { return wfEnabled() && WF_MAPPED[id] !== undefined; }

/**
 * Structures the map does not have: [kind, station along MB_NORTH, metres from its centre line towards the river,
 * variant]. Half sizes come from WF_SIZE.
 */
export const WF_PLACED: readonly [number, number, number, number][] = [
  [WF.booth, 234, 7.4, 0],   // blue-and-green ticket booth with a silver hood (waterfront-06)
  [WF.stalls, 250, 16.5, 1], // red-posted stall arcade west of the pagoda kiosk (waterfront-07)
  [WF.gazebo, 307, 20, 0],   // small hip-roofed gazebo (waterfront-09)
  [WF.kiosk, 338, 11.5, 0],  // blue kiosk behind the hedge (waterfront-10)
  [WF.pagoda, 349, 15, 0],   // two-tier red Chinese pavilion, green tiles (waterfront-10)
  [WF.kiosk, 366, 11.5, 0],  // blue kiosk (waterfront-11)
  [WF.kiosk, 377, 14.5, 1],  // orange kiosk (waterfront-11)
  [WF.kiosk, 383, 15.5, 2],  // dark green kiosk (waterfront-11)
];

/** Half length (along the street), half depth and height of a placed structure. */
export const WF_SIZE: Record<number, { ha: number; hb: number; h: number }> = {
  [WF.booth]: { ha: 1.4, hb: 1.2, h: 2.9 },
  [WF.stalls]: { ha: 6, hb: 2.2, h: 3.4 },
  [WF.gazebo]: { ha: 1.9, hb: 1.9, h: 3.6 },
  [WF.pagoda]: { ha: 2.9, hb: 2.9, h: 6.8 },
  [WF.kiosk]: { ha: 1.3, hb: 1.3, h: 3 },
};

export interface WfItem {
  kind: number; v: number;
  /** World metres: the centre. */
  x: number; z: number;
  /** Unit vector along the street; the road is on the side (-tz, tx). */
  tx: number; tz: number;
  ha: number; hb: number; h: number;
}

let items: WfItem[] | null = null;
/** The placed structures in world coordinates. */
export function wfItems(): WfItem[] {
  if (items) return items;
  const L = lineLength(MB_NORTH);
  items = WF_PLACED.map(([kind, s, off, v]) => {
    const p = pointAt(MB_NORTH, Math.min(s, L - 1)), z = WF_SIZE[kind];
    return { kind, v, x: p.x + p.tz * off, z: p.z - p.tx * off, tx: p.tx, tz: p.tz, ha: z.ha, hb: z.hb, h: z.h };
  });
  return items;
}

/** Clipped hedge behind the brick footpath: [from, to] stations along MB_NORTH (the gaps are the ways in), and its line. */
export const WF_HEDGE: readonly [number, number][] = [[222, 231], [237, 258], [262, 300], [304, 352], [356, 384]];
export const WF_HEDGE_OFF = 6.1;
export const WF_HEDGE_W = 0.75;
export const WF_HEDGE_H = 0.95;

/** Hedge pieces as world segments of at most `step` metres (so each follows the bend of the street). */
export function wfHedge(step = 3): [number, number, number, number][] {
  const out: [number, number, number, number][] = [], L = lineLength(MB_NORTH);
  for (const [s0, s1] of WF_HEDGE) {
    for (let s = s0; s < Math.min(s1, L - 1) - 0.01; s += step) {
      const e = Math.min(s + step, s1, L - 1), p = pointAt(MB_NORTH, s), q = pointAt(MB_NORTH, e);
      out.push([p.x + p.tz * WF_HEDGE_OFF, p.z - p.tx * WF_HEDGE_OFF, q.x + q.tz * WF_HEDGE_OFF, q.z - q.tx * WF_HEDGE_OFF]);
    }
  }
  return out;
}

const inChunk = (x: number, z: number, d: { cx: number; cz: number }) => Math.floor(x / CHUNK_SIZE) === d.cx && Math.floor(z / CHUNK_SIZE) === d.cz;

/** The placed structures whose centre is in this chunk. */
export function wfItemsIn(data: { cx: number; cz: number }): WfItem[] { return wfItems().filter((i) => inChunk(i.x, i.z, data)); }

/**
 * Collision boxes of a chunk's kit: the placed booth, stalls and kiosks, and the columns and panels of the open pavilion
 * (whose footprint does not block: wfOpen). The hedge has none (it is stepped through); the gazebo and the Chinese pavilion are open.
 */
export function wfObstacles(data: { cx: number; cz: number; buildings?: { id: number; r: number[][] }[] }): { ring: number[]; h: number }[] {
  if (!wfEnabled()) return [];
  const out: { ring: number[]; h: number }[] = [];
  for (const b of data.buildings ?? []) {
    if (WF_MAPPED[b.id] !== WF.pavilion) continue;
    out.push(...pavilionObstacles(b.r[0].map((v, i) => (i % 2 ? data.cz : data.cx) * CHUNK_SIZE + v / QUANT)));
  }
  for (const i of wfItemsIn(data)) {
    if (i.kind === WF.gazebo || i.kind === WF.pagoda) continue;
    const r: number[] = [];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) r.push(i.x + i.tx * i.ha * a - i.tz * i.hb * b, i.z + i.tz * i.ha * a + i.tx * i.hb * b);
    out.push({ ring: r, h: i.h });
  }
  return out;
}

/**
 * The pavilion's bays for half extents (ha, hb): column spacing along and across, and which street-side bays are closed
 * by a panel (the middle bay with the doors and the one before it). The mesh and the collision read this.
 */
export function pavilionLayout(ha: number, hb: number): { na: number; nb: number; da: number; db: number; closed: (i: number) => boolean } {
  const na = Math.max(2, Math.round((2 * ha) / 7)), nb = Math.max(1, Math.round((2 * hb) / 7.5)), mid = Math.floor(na / 2);
  return { na, nb, da: (2 * ha) / na, db: (2 * hb) / nb, closed: (i) => i === mid || i === mid - 1 };
}
/** The pavilion is drawn inset by this much from its mapped footprint (the beam overhangs the columns). */
export const PAVILION_INSET = 0.3;

/** True for a mapped structure the player walks into: its footprint does not block, its columns and panels do (wfObstacles). */
export function wfOpen(id: number): boolean { return wfEnabled() && WF_MAPPED[id] === WF.pavilion; }

/** Collision of the pavilion on footprint `ring` (world metres): each perimeter column and the closed street-side panels. */
export function pavilionObstacles(ring: ArrayLike<number>): { ring: number[]; h: number }[] {
  const fr = wfFrame(ring), ha = fr.ha - PAVILION_INSET, hb = fr.hb - PAVILION_INSET, L = pavilionLayout(ha, hb), out: { ring: number[]; h: number }[] = [];
  const box = (a0: number, a1: number, b0: number, b1: number): void => {
    const r: number[] = [];
    for (const [a, b] of [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]) r.push(fr.x + fr.tx * a - fr.tz * b, fr.z + fr.tz * a + fr.tx * b);
    out.push({ ring: r, h: 3.7 });
  };
  for (let i = 0; i <= L.na; i++) for (let j = 0; j <= L.nb; j++) {
    if (i > 0 && i < L.na && j > 0 && j < L.nb) continue;
    const a = -ha + i * L.da, b = -hb + j * L.db;
    box(a - 0.3, a + 0.3, b - 0.3, b + 0.3);
  }
  for (let i = 0; i < L.na; i++) if (L.closed(i)) box(-ha + i * L.da + 0.3, -ha + (i + 1) * L.da - 0.3, hb - 0.2, hb + 0.1);
  return out;
}

/**
 * Frame of a mapped footprint: centre, the unit vector along the street, and half extents along / across it.
 * `ring` in world metres (x, z pairs). A four-cornered footprint keeps its own long side; others take the street's direction.
 */
export function wfFrame(ring: ArrayLike<number>): { x: number; z: number; tx: number; tz: number; ha: number; hb: number } {
  const n = ring.length / 2;
  let cx = 0, cz = 0;
  for (let i = 0; i < n; i++) { cx += ring[i * 2] / n; cz += ring[i * 2 + 1] / n; }
  // the street's direction at the footprint
  let best = 0, bd = Infinity;
  const L = lineLength(MB_NORTH);
  for (let s = 0; s <= L; s += 2) { const p = pointAt(MB_NORTH, s), d = Math.hypot(p.x - cx, p.z - cz); if (d < bd) { bd = d; best = s; } }
  const st = pointAt(MB_NORTH, best);
  let tx = st.tx, tz = st.tz;
  if (n === 4) {
    let ll = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ex = ring[j * 2] - ring[i * 2], ez = ring[j * 2 + 1] - ring[i * 2 + 1], l = Math.hypot(ex, ez);
      if (l > ll) { ll = l; tx = ex / l; tz = ez / l; }
    }
    if (tx * st.tx + tz * st.tz < 0) { tx = -tx; tz = -tz; }
    // a near-square footprint whose longest side happens to run across the street: turn it along the street
    if (Math.abs(tx * st.tx + tz * st.tz) < 0.7) { const ox = tx; tx = -tz; tz = ox; if (tx * st.tx + tz * st.tz < 0) { tx = -tx; tz = -tz; } }
  }
  let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = ring[i * 2] - cx, z = ring[i * 2 + 1] - cz, a = x * tx + z * tz, b = -x * tz + z * tx;
    a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b);
  }
  // recentre on the box
  const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2;
  return { x: cx + tx * ca - tz * cb, z: cz + tz * ca + tx * cb, tx, tz, ha: (a1 - a0) / 2, hb: (b1 - b0) / 2 };
}
