// Street fix, place 8: the Jalan Gambier row as oldtown-gambier-02 shows it (gambier.ts says what is verified and what
// is carried along by rule). Vertex colours into the shophouse-row mesh the block already has (arch/Shophouse.ts calls
// this in place of its own lot above the five-foot way) and, for the name sign, into the place's dressing mesh: no new
// material, texture or draw call. The five-foot way, its floor, ceiling and shopfronts stay the row generator's.
import * as THREE from 'three';
import type { GeoBuf } from '../Materials.ts';
import { box, quad, wall } from '../arch/Shophouse.ts';
import { hash3 } from '../arch/frontage.ts';
import { GB, GB_GATE, GB_PAINT, GB_SIGN, gbBay, gbLouvre, gbPent } from './gambier.ts';

const col = new THREE.Color();
const C = (hex: number, k = 1) => col.setHex(hex).multiplyScalar(k);
const RED = 0xc8322b, GREEN = 0x3f8a55, YELLOW = 0xe8d36a, DARK = 0x57524b, DOOR = 0x245a3c, TILE_PANEL = 0xa9adab, INK = 0x1d1d1f;

export interface GbUnit {
  /** Block id, wall edge, lot, lots from the gate (NaN on an edge without it). */
  id: number; edge: number; u: number; fromGate: number;
  /** The lot's ends on the street wall and on the shopfront line behind the five-foot way (chunk-local metres). */
  p0x: number; p0z: number; p1x: number; p1z: number; q0x: number; q0z: number; q1x: number; q1z: number;
  /** Outward normal, direction along the wall, lot width. */
  nx: number; nz: number; ex: number; ez: number; w: number;
  /** The row's ground datum, the lot's floor, the wall's foot, first and last lot of the edge. */
  g: number; fy: number; yBase: number; first: boolean; last: boolean;
}

/** One lot above and in front of the five-foot way, full detail. */
export function gambierUnit(buf: GeoBuf, o: GbUnit): void {
  const { p0x, p0z, nx, nz, ex, ez, w, g, fy } = o;
  const h = hash3(o.id, o.edge * 31 + 9, o.u), h2 = hash3(o.id, o.edge * 31 + 9, o.u >> 1);
  const X = (s: number, out = 0) => p0x + ex * s + nx * out, Z = (s: number, out = 0) => p0z + ez * s + nz * out;
  /** a face on the wall plane moved `out` metres outwards, between stations s0 and s1 and heights y0 and y1 */
  const face = (s0: number, s1: number, y0: number, y1: number, out: number, c: THREE.Color) => wall(buf, X(s0, out), Z(s0, out), X(s1, out), Z(s1, out), y0, y1, nx, nz, c);
  const bay = gbBay(o.fromGate, h), eave = g + GB.eave, beam0 = g + 3.0;
  // piers from the pavement to the eave, with a block at the arches' springing
  const pier = (s: number) => {
    box(buf, X(s), Z(s), ex, ez, nx, nz, GB.pier / 2, -GB.pier, 0.04, fy - 0.5, eave, C(GB_PAINT.pier));
    box(buf, X(s), Z(s), ex, ez, nx, nz, GB.pier / 2 + 0.05, 0, 0.09, g + GB.spring - 0.16, g + GB.spring, C(GB_PAINT.beam));
  };
  pier(o.first ? GB.pier / 2 : 0);
  if (o.last) pier(w - GB.pier / 2);

  if (bay === 'gate') { gate(buf, o, X, Z, face); return; }

  // the band between the five-foot way and the louvres: beam, then a board or the balustrade
  face(0, w, beam0, g + GB.sill0, 0, C(GB_PAINT.beam));
  face(0, w, g + GB.sill0, g + GB.sill1, 0.05, C(GB_PAINT.pier, 0.92));
  const b0 = GB.pier / 2 + 0.12, b1 = w - b0;
  if (bay === 'board-white' || bay === 'board-yellow') {
    const white = bay === 'board-white';
    face(b0, b1, g + 3.12, g + 3.98, 0.06, C(white ? GB_PAINT.white : YELLOW));
    if (white) {
      face(b0 + (b1 - b0) * 0.2, b0 + (b1 - b0) * 0.8, g + 3.5, g + 3.7, 0.075, C(RED));
      face(b0 + (b1 - b0) * 0.2, b0 + (b1 - b0) * 0.8, g + 3.28, g + 3.36, 0.075, C(GREEN));
    } else {
      for (const [s0, s1] of [[b0, b0 + 0.85], [b1 - 0.85, b1]]) face(s0, s1, g + 3.12, g + 3.98, 0.075, C(GREEN));
      for (const y of [3.62, 3.34]) face(b0 + 1.15, b1 - 1.15, g + y, g + y + 0.16, 0.075, C(INK));
    }
  } else if (bay === 'balustrade') {
    // white, two tiers: turned balusters over a row of small arched openings
    face(b0 - 0.06, b1 + 0.06, g + 3.2, g + GB.sill1, 0.07, C(GB_PAINT.white));
    const n1 = Math.max(4, Math.round((b1 - b0) / 0.52)), n0 = Math.max(3, Math.round((b1 - b0) / 0.66));
    for (let k = 0; k < n1; k++) { const s = b0 + ((b1 - b0) * (k + 0.5)) / n1; face(s - 0.07, s + 0.07, g + 3.98, g + 4.3, 0.085, C(GB_PAINT.beam, 0.8)); }
    for (let k = 0; k < n0; k++) { const s = b0 + ((b1 - b0) * (k + 0.5)) / n0; face(s - 0.12, s + 0.12, g + 3.42, g + 3.72, 0.085, C(GB_PAINT.beam, 0.8)); }
  }

  // the upper floor: two louvred openings under flat arches between the piers
  const m = 0.3, ow = (b1 - b0 - m) / 2, lv = gbLouvre(o.fromGate, h2), K = 4;
  face(0, b0, g + GB.sill1, eave, 0, C(GB_PAINT.wall));
  face(b0 + ow, b0 + ow + m, g + GB.sill1, eave, 0, C(GB_PAINT.wall));
  face(b1, w, g + GB.sill1, eave, 0, C(GB_PAINT.wall));
  const arch = (t: number) => g + GB.spring + (GB.crown - GB.spring) * (1 - (2 * t - 1) ** 2);
  for (const a of [b0, b0 + ow + m]) {
    for (let k = 0; k < K; k++) {
      const s0 = a + (ow * k) / K, s1 = a + (ow * (k + 1)) / K;
      quad(buf, [X(s0), arch(k / K), Z(s0)], [X(s1), arch((k + 1) / K), Z(s1)], [X(s1), eave, Z(s1)], [X(s0), eave, Z(s0)], nx, 0, nz, C(GB_PAINT.wall));
    }
    face(a, a + ow, g + GB.sill1, g + GB.crown, -0.1, C(lv));
    for (let j = 0; j < 4; j++) { const y = g + GB.sill1 + ((GB.spring - GB.sill1) * (j + 0.5)) / 4; face(a, a + ow, y - 0.035, y + 0.035, -0.085, C(lv, 0.7)); }
    face(a + ow / 2 - 0.21, a + ow / 2 + 0.21, g + GB.sill1 + 0.22, g + GB.sill1 + 0.68, -0.07, C(DARK));
  }

  // the pent roof over the pavement, and a tarpaulin under it here and there
  const pent = gbPent(o.fromGate, h);
  if (pent) {
    const y1 = g + GB.pent1, y0 = g + GB.pent0, out = GB.pentOut, l = Math.hypot(out, y1 - y0), ux = ((y1 - y0) / l), uy = out / l;
    const A: [number, number, number] = [X(0, out), y0, Z(0, out)], B: [number, number, number] = [X(w, out), y0, Z(w, out)], Cc: [number, number, number] = [X(w), y1, Z(w)], D: [number, number, number] = [X(0), y1, Z(0)];
    quad(buf, A, B, Cc, D, nx * ux, uy, nz * ux, C(pent === 1 ? GB_PAINT.tile : GB_PAINT.sheet, 0.92 + (h % 9) / 100));
    // the underside a little lower: the row's mesh is double sided, and two faces in one plane would fight
    quad(buf, [A[0], A[1] - 0.05, A[2]], [B[0], B[1] - 0.05, B[2]], [Cc[0], Cc[1] - 0.05, Cc[2]], [D[0], D[1] - 0.05, D[2]], -nx * ux, -uy, -nz * ux, C(0x4a3a33));
    face(0, w, y0 - 0.07, y0 + 0.03, out, C(pent === 1 ? GB_PAINT.tile : GB_PAINT.sheet, 0.7));
    const tarp = o.fromGate === 1 ? 0x2f4fa0 : o.fromGate === -3 ? 0xc8643c : (h >>> 15) % 100 < 12 ? [0x2f4fa0, 0x3f6b4f, 0xc8643c][(h >>> 22) % 3] : -1;
    if (tarp >= 0) face(0.5, w - 0.5, fy + 1.25, y0 - 0.05, out - 0.12, C(tarp));
  }
}

/** The mosque's gate: a white portal with a pointed doorway in front of the five-foot way, the row's wall behind it. */
function gate(buf: GeoBuf, o: GbUnit, X: (s: number, out?: number) => number, Z: (s: number, out?: number) => number, face: (s0: number, s1: number, y0: number, y1: number, out: number, c: THREE.Color) => void): void {
  const { nx, nz, ex, ez, w, g, fy } = o, G = GB_GATE, sc = w / 2, F = 0.14, R = -0.22;
  face(0, w, g + 3.0, g + GB.eave, 0, C(GB_PAINT.wall));
  // the way through to the lane: a green door on the shopfront line
  { const d = (s: number): [number, number] => [o.q0x + ((o.q1x - o.q0x) * s) / w + nx * 0.03, o.q0z + ((o.q1z - o.q0z) * s) / w + nz * 0.03]; const a = d(sc - 0.9), b = d(sc + 0.9); wall(buf, a[0], a[1], b[0], b[1], fy, fy + 2.4, nx, nz, C(DOOR)); }
  // pylons
  for (const k of [-1, 1]) box(buf, X(sc + k * (G.half - 0.3)), Z(sc + k * (G.half - 0.3)), ex, ez, nx, nz, 0.3, R, F, fy - 0.5, g + G.panel, C(GB_PAINT.white), true);
  // the pointed doorway: the wall above it, and its green reveal
  const K = 6, rise = (t: number) => fy + 1.95 + (G.apex - 1.95) * (1 - Math.abs(t)) ** 0.75;
  for (let k = 0; k < K; k++) {
    const t0 = -1 + (2 * k) / K, t1 = -1 + (2 * (k + 1)) / K, s0 = sc + t0 * G.door, s1 = sc + t1 * G.door;
    quad(buf, [X(s0, F), rise(t0), Z(s0, F)], [X(s1, F), rise(t1), Z(s1, F)], [X(s1, F), g + 3.0, Z(s1, F)], [X(s0, F), g + 3.0, Z(s0, F)], nx, 0, nz, C(GB_PAINT.white));
    quad(buf, [X(s0, R), rise(t0), Z(s0, R)], [X(s1, R), rise(t1), Z(s1, R)], [X(s1, F), rise(t1), Z(s1, F)], [X(s0, F), rise(t0), Z(s0, F)], 0, -1, 0, C(GREEN, 0.85));
  }
  for (const k of [-1, 1]) { const s = sc + k * G.door; wall(buf, X(s, R), Z(s, R), X(s, F), Z(s, F), fy, fy + 1.95, -k * ex, -k * ez, C(GREEN, 0.85)); }
  // the tiled panel with its medallion (two squares turned against each other), the slab over it
  face(sc - G.door, sc + G.door, g + 3.0, g + G.panel, F, C(TILE_PANEL));
  const my = g + 3.72, r = 0.36;
  face(sc - r, sc + r, my - r, my + r, F + 0.02, C(INK));
  { const d = r * Math.SQRT2; quad(buf, [X(sc, F + 0.025), my - d, Z(sc, F + 0.025)], [X(sc + d, F + 0.025), my, Z(sc + d, F + 0.025)], [X(sc, F + 0.025), my + d, Z(sc, F + 0.025)], [X(sc - d, F + 0.025), my, Z(sc - d, F + 0.025)], nx, 0, nz, C(INK)); }
  box(buf, X(sc), Z(sc), ex, ez, nx, nz, G.half + 0.1, R - 0.03, F + 0.06, g + G.panel, g + G.panel + 0.12, C(GB_PAINT.white), true);
  // the name board with its curved top, a line of script, the two finials
  const y0 = g + G.panel + 0.12;
  for (let k = 0; k < K; k++) {
    const t0 = -1 + (2 * k) / K, t1 = -1 + (2 * (k + 1)) / K, s0 = sc + t0 * G.door, s1 = sc + t1 * G.door, top = (t: number) => y0 + (g + G.board - y0) * Math.sqrt(Math.max(0, 1 - t * t * 0.92));
    quad(buf, [X(s0, 0.1), y0, Z(s0, 0.1)], [X(s1, 0.1), y0, Z(s1, 0.1)], [X(s1, 0.1), top(t1), Z(s1, 0.1)], [X(s0, 0.1), top(t0), Z(s0, 0.1)], nx, 0, nz, C(GB_PAINT.white));
  }
  face(sc - 0.6, sc + 0.6, y0 + 0.2, y0 + 0.34, 0.115, C(0x30343a));
  for (const k of [-1, 1]) {
    const s = sc + k * (G.half - 0.3);
    box(buf, X(s), Z(s), ex, ez, nx, nz, 0.13, -0.14, 0.12, y0, y0 + 0.42, C(GB_PAINT.white));
    box(buf, X(s), Z(s), ex, ez, nx, nz, 0.19, -0.2, 0.18, y0 + 0.42, y0 + 0.6, C(GB_PAINT.white), true);
    box(buf, X(s), Z(s), ex, ez, nx, nz, 0.09, -0.1, 0.08, y0 + 0.6, g + G.finial, C(GB_PAINT.white), true);
  }
}

/** One lot in a distant chunk: the dark five-foot way, the band and the louvres as three faces (the gate a white one). */
export function gambierFar(buf: GeoBuf, o: GbUnit, top: number): void {
  const { p0x, p0z, p1x, p1z, nx, nz, g } = o, h = hash3(o.id, o.edge * 31 + 9, o.u), bay = gbBay(o.fromGate, h);
  void top;
  if (bay === 'gate') {
    wall(buf, p0x, p0z, p1x, p1z, o.yBase, g + GB_GATE.panel, nx, nz, C(GB_PAINT.white));
    wall(buf, p0x, p0z, p1x, p1z, g + GB_GATE.panel, g + GB.eave, nx, nz, C(GB_PAINT.wall));
    return;
  }
  wall(buf, p0x, p0z, p1x, p1z, o.yBase, g + 3.0, nx, nz, C(GB_PAINT.pier, 0.5));
  wall(buf, p0x, p0z, p1x, p1z, g + 3.0, g + GB.sill1, nx, nz, C(bay === 'plain' ? GB_PAINT.beam : bay === 'board-yellow' ? YELLOW : GB_PAINT.white, bay === 'plain' ? 1 : 0.9));
  wall(buf, p0x, p0z, p1x, p1z, g + GB.sill1, g + GB.eave, nx, nz, C(gbLouvre(o.fromGate, hash3(o.id, o.edge * 31 + 9, o.u >> 1)), 0.86));
}

/**
 * The floating mosque's name sign (gambier-03): a cream plinth, three steel panels with the name in Jawi (dark strokes),
 * steel letters on a rail above, clipped shrubs behind. `boxAt` and `paint` are the dressing mesh's own helpers
 * (IndiaStreetMesh.ts); (lx, lz) is the sign's centre in the chunk, y its ground.
 */
export function gambierSign(boxAt: (x: number, z: number, tx: number, tz: number, ha: number, hb: number, y0: number, y1: number) => void, paint: (hex: number, k?: number) => void, lx: number, lz: number, y: number): void {
  const S = GB_SIGN, a = (S.faces * Math.PI) / 180;
  // the sign faces compass bearing `faces`: its normal is (sin a, -cos a) in (x east, z south); its length runs across that
  const fx = Math.sin(a), fz = -Math.cos(a), tx = -fz, tz = fx;
  const at = (s: number, d: number): [number, number] => [lx + tx * s + fx * d, lz + tz * s + fz * d];
  paint(0xe6dcc0); boxAt(lx, lz, tx, tz, S.half, 0.7, y - 0.4, y + S.plinth);
  // the frame and the three panels
  paint(0xcfd1ce);
  { const [x, z] = at(0, 0.25); boxAt(x, z, tx, tz, S.half * 0.66, 0.035, y + S.plinth + 0.12, y + S.panel); }
  for (let k = -1; k <= 1; k++) {
    const [x, z] = at(k * S.half * 0.43, 0.3);
    paint(0xe6e7e3); boxAt(x, z, tx, tz, S.half * 0.2, 0.02, y + S.plinth + 0.2, y + S.panel - 0.08);
    // the script: a few dark strokes
    paint(0x3a3c3f);
    for (const [ds, w, dy] of [[-0.45, 0.28, 0.42], [0.05, 0.4, 0.5], [0.5, 0.22, 0.38], [-0.1, 0.16, 0.66]] as [number, number, number][]) {
      const [sx, sz] = at(k * S.half * 0.43 + ds * S.half * 0.2, 0.33);
      boxAt(sx, sz, tx, tz, w * S.half * 0.2, 0.012, y + S.plinth + dy, y + S.plinth + dy + 0.07);
    }
  }
  // the rail of letters over the panels
  paint(0xdcdedb);
  for (let k = 0; k < 28; k++) {
    if (k === 6 || k === 12 || k === 19) continue; // word gaps
    const [x, z] = at((-0.95 + (1.9 * (k + 0.5)) / 28) * S.half * 0.72, 0.27);
    boxAt(x, z, tx, tz, S.half * 0.014, 0.015, y + S.panel + 0.05, y + S.panel + 0.3);
  }
  { const [x, z] = at(0, 0.27); boxAt(x, z, tx, tz, S.half * 0.7, 0.015, y + S.panel + 0.02, y + S.panel + 0.05); }
  // shrubs behind
  for (const [s, hh] of [[-S.half - 1.3, 1.25], [-S.half * 0.45, 0.95], [S.half * 0.3, 1.05], [S.half + 1.1, 1.2]] as [number, number][]) {
    const [x, z] = at(s, -1.2);
    paint(0x6fa84a, 0.9 + (Math.abs(s) % 1) * 0.1); boxAt(x, z, tx, tz, 1.3, 0.6, y - 0.3, y + hh);
    paint(0x82b85a); boxAt(x, z, tx, tz, 0.9, 0.4, y + hh, y + hh + 0.25);
  }
}
