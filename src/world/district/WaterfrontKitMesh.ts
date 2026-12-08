// Street fix, place 2: the waterfront structures opposite Main Bazaar, drawn into the district's dressing buffer
// (vertex colours, the furniture material: no new material, texture or draw call). Where they stand: waterfrontKit.ts.
import * as THREE from 'three';
import { CHUNK_SIZE, QUANT } from '../config.ts';
import type { ChunkData } from '../types.ts';
import type { GeoBuf } from '../Materials.ts';
import { Fr } from './Dressing.ts';
import { PAVILION_INSET, WF, WF_HEDGE_H, WF_HEDGE_W, WF_MAPPED, pavilionLayout, wfFrame, wfHedge, wfItemsIn } from './waterfrontKit.ts';
import { CR_MEMORIAL, CR_TENT, CR_TENTS, crEnabled } from './courtRiver.ts';

export type Rect = [number, number, number, number]; // a0, a1, b0, b1
const C = (hex: number) => new THREE.Color(hex);
export const shrink = (r: Rect, k: number): Rect => { const am = (r[0] + r[1]) / 2, bm = (r[2] + r[3]) / 2; return [am + (r[0] - am) * k, am + (r[1] - am) * k, bm + (r[2] - bm) * k, bm + (r[3] - bm) * k]; };

/** Four sloping faces from rectangle `r` at h0 up to rectangle `q` at h1. */
export function frus(f: Fr, r: Rect, h0: number, q: Rect, h1: number, col: THREE.Color): void {
  f.poly([[r[0], r[2], h0], [r[1], r[2], h0], [q[1], q[2], h1], [q[0], q[2], h1]], col);
  f.poly([[r[1], r[3], h0], [r[0], r[3], h0], [q[0], q[3], h1], [q[1], q[3], h1]], col);
  f.poly([[r[0], r[3], h0], [r[0], r[2], h0], [q[0], q[2], h1], [q[0], q[3], h1]], col);
  f.poly([[r[1], r[2], h0], [r[1], r[3], h0], [q[1], q[3], h1], [q[1], q[2], h1]], col);
}
/** Hip roof over a rectangle: the ridge runs along its longer side. */
function hip(f: Fr, r: Rect, h0: number, h1: number, col: THREE.Color): void {
  const la = r[1] - r[0], lb = r[3] - r[2], am = (r[0] + r[1]) / 2, bm = (r[2] + r[3]) / 2;
  const q: Rect = la >= lb ? [r[0] + lb / 2, r[1] - lb / 2, bm, bm] : [am, am, r[2] + la / 2, r[3] - la / 2];
  frus(f, r, h0, q, h1, col);
}
/** A swooping roof (tent, Chinese eaves): shallow at the eaves, steep to the peak. */
function swoop(f: Fr, r: Rect, h0: number, rise: number, col: THREE.Color, top = col): void {
  const m = shrink(r, 0.5), p = shrink(r, 0.06);
  frus(f, r, h0, m, h0 + rise * 0.3, col);
  frus(f, m, h0 + rise * 0.3, p, h0 + rise, top);
  f.poly([[p[0], p[2], h0 + rise], [p[1], p[2], h0 + rise], [p[1], p[3], h0 + rise], [p[0], p[3], h0 + rise]], top);
}
/** A dark window or opening on the face b = `b` of a wall (drawn 2 cm proud). */
export function pane(f: Fr, a0: number, a1: number, b: number, h0: number, h1: number, col: THREE.Color, out = 1): void {
  const y = b + 0.02 * out;
  f.poly([[a0, y, h0], [a1, y, h0], [a1, y, h1], [a0, y, h1]], col);
}
function paneA(f: Fr, a: number, b0: number, b1: number, h0: number, h1: number, col: THREE.Color, out = 1): void {
  const x = a + 0.02 * out;
  f.poly([[x, b0, h0], [x, b1, h0], [x, b1, h1], [x, b0, h1]], col);
}

const GLASS = C(0x2a3540), STONE = C(0xb9b6ad), DARK_ROOF = C(0x3d3833), WHITE = C(0xf3f3ee);

/** Round green management office under a two-tier bell-cast roof (waterfront-03, -13). R = half the footprint. */
function office(f: Fr, R: number): void {
  const green = C(0x9ccc3c), cream = C(0xf0e8c4), roof = C(0x4b5661), rw = R * 0.66, N = 8;
  f.cyl(0, 0, -0.5, 0.25, R * 0.98, R * 0.98, N, STONE);                 // paved plinth
  f.cyl(0, 0, 0.25, 1.0, rw, rw, N, cream, false);                       // dado
  f.cyl(0, 0, 1.0, 2.45, rw, rw, N, GLASS, false);                       // window band
  f.cyl(0, 0, 2.45, 3.1, rw, rw, N, green, false);                       // green fascia
  for (let i = 0; i < N; i++) {                                          // green piers at the corners, veranda posts
    const u = (i / N) * Math.PI * 2, c = Math.cos(u), s = Math.sin(u);
    f.cyl(c * rw, s * rw, 0.25, 3.1, 0.34, 0.34, 4, green, false);
    f.cyl(c * R * 0.9, s * R * 0.9, 0.25, 3.0, 0.13, 0.13, 6, cream, false);
  }
  f.cyl(0, 0, 3.0, 3.18, R * 1.02, R * 1.02, N, cream, false);           // eaves board
  f.cyl(0, 0, 3.18, 3.75, R * 1.02, R * 0.7, N, roof, false);            // bell-cast lower roof: shallow, then steeper
  f.cyl(0, 0, 3.75, 4.9, R * 0.7, R * 0.4, N, roof, false);
  f.cyl(0, 0, 4.9, 5.5, R * 0.36, R * 0.36, N, green, false);            // lantern
  f.cyl(0, 0, 5.5, 5.62, R * 0.46, R * 0.46, N, cream, false);
  f.cyl(0, 0, 5.62, 6.9, R * 0.46, 0.12, N, roof, false);
  f.cyl(0, 0, 6.9, 7.5, 0.07, 0.03, 5, cream);
}

/** Low pale blue-green service building: blue hip roof, green veranda columns on the road side (waterfront-04). */
function service(f: Fr, ha: number, hb: number): void {
  const wall = C(0xbfe0d4), roof = C(0x3f6fa8), col = C(0x2f8f58), door = C(0x6e7f86);
  const wb = hb - 1.5; // the veranda takes the road-side 1.5 m
  f.box(-ha, ha, -hb, hb, -0.5, 0.18, STONE);
  f.box(-ha + 0.2, ha - 0.2, -hb + 0.2, wb, 0.18, 3.0, wall);
  for (const a of [-ha * 0.55, ha * 0.55]) pane(f, a - 0.7, a + 0.7, wb, 1.2, 2.2, GLASS);
  pane(f, -0.5, 0.5, wb, 0.18, 2.2, door);
  for (let a = -ha + 0.3; a <= ha - 0.29; a += (2 * ha - 0.6) / 3) f.box(a - 0.11, a + 0.11, hb - 0.32, hb - 0.1, 0.18, 3.0, col);
  f.box(-ha, ha, -hb, hb, 3.0, 3.16, C(0xe9f1ee));
  hip(f, [-ha - 0.35, ha + 0.35, -hb - 0.35, hb + 0.35], 3.16, 4.5, roof);
}

/** White tensile pavilion: square columns, a deep white beam, peaked tents, white panels on the road side (waterfront-05). */
function pavilion(f: Fr, ha: number, hb: number): void {
  const grey = C(0xc9c8c2), shade = C(0xdedfd9), door = C(0xe6e6e0);
  f.box(-ha, ha, -hb, hb, -0.5, 0.16, grey);                                   // sett floor
  const { na, nb, da, db, closed } = pavilionLayout(ha, hb);
  for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) {
    if (i > 0 && i < na && j > 0 && j < nb) continue;                          // columns on the perimeter only
    const a = -ha + i * da, b = -hb + j * db;
    f.box(a - 0.3, a + 0.3, b - 0.3, b + 0.3, 0.16, 3.7, WHITE);
  }
  f.box(-ha - 0.3, ha + 0.3, hb - 0.3, hb + 0.3, 3.7, 4.4, WHITE);            // beam, four sides
  f.box(-ha - 0.3, ha + 0.3, -hb - 0.3, -hb + 0.3, 3.7, 4.4, WHITE);
  f.box(-ha - 0.3, -ha + 0.3, -hb + 0.3, hb - 0.3, 3.7, 4.4, WHITE);
  f.box(ha - 0.3, ha + 0.3, -hb + 0.3, hb - 0.3, 3.7, 4.4, WHITE);
  // road side: white panels between the columns, a pair of doors in the middle bay
  const mid = Math.floor(na / 2);
  for (let i = 0; i < na; i++) {
    const a0 = -ha + i * da + 0.3, a1 = a0 + da - 0.6;
    if (!closed(i)) continue;                                 // the other bays are open
    f.box(a0, a1, hb - 0.12, hb + 0.02, 0.16, 3.7, i === mid ? WHITE : shade);
    if (i === mid) { pane(f, (a0 + a1) / 2 - 1.1, (a0 + a1) / 2 + 1.1, hb + 0.02, 0.16, 2.6, door); pane(f, (a0 + a1) / 2 - 0.02, (a0 + a1) / 2 + 0.02, hb + 0.03, 0.16, 2.6, grey); }
  }
  // the tents: a few large peaks (two over a 28 m hall), each spanning two bays
  const ta = Math.max(1, Math.round((2 * ha) / 14)), tb = Math.max(1, Math.round((2 * hb) / 16)), wa = (2 * ha + 0.6) / ta, wb = (2 * hb + 0.6) / tb;
  for (let i = 0; i < ta; i++) for (let j = 0; j < tb; j++) {
    const r: Rect = [-ha - 0.3 + i * wa, -ha - 0.3 + (i + 1) * wa, -hb - 0.3 + j * wb, -hb - 0.3 + (j + 1) * wb];
    swoop(f, r, 4.4, 6.4, WHITE, shade);
    const am = (r[0] + r[1]) / 2, bm = (r[2] + r[3]) / 2;
    f.cyl(am, bm, 10.8, 11.9, 0.2, 0.04, 6, WHITE);
  }
}

/** Green-and-yellow pagoda-roofed kiosk, six-sided (waterfront-07, -08). */
function milo(f: Fr, R: number): void {
  const green = C(0x1f8a3c), yellow = C(0xf2d21f), dk = C(0x16602b);
  f.cyl(0, 0, -0.5, 0.15, R * 1.05, R * 1.05, 6, STONE);
  f.cyl(0, 0, 0.15, 1.05, R * 0.6, R * 0.6, 6, green, false);                  // counter
  f.cyl(0, 0, 1.05, 1.12, R * 0.68, R * 0.68, 6, yellow);
  f.cyl(0, 0, 1.12, 2.5, R * 0.42, R * 0.42, 6, GLASS, false);                 // the booth behind the counter
  for (let i = 0; i < 6; i++) { const u = (i / 6) * Math.PI * 2; f.cyl(Math.cos(u) * R * 0.86, Math.sin(u) * R * 0.86, 0.15, 2.6, 0.11, 0.11, 6, yellow, false); }
  f.cyl(0, 0, 2.5, 3.0, R * 1.0, R * 1.0, 6, green, false);                    // deep green fascia (the board)
  f.cyl(0, 0, 2.62, 2.88, R * 1.01, R * 1.01, 6, yellow, false);
  f.cyl(0, 0, 3.0, 3.35, R * 1.15, R * 0.75, 6, dk, false);                    // lower roof
  f.cyl(0, 0, 3.35, 4.0, R * 0.75, R * 0.42, 6, green, false);
  f.cyl(0, 0, 4.0, 4.35, R * 0.38, R * 0.38, 6, yellow, false);
  f.cyl(0, 0, 4.35, 4.55, R * 0.58, R * 0.4, 6, dk, false);                    // upper roof
  f.cyl(0, 0, 4.55, 5.5, R * 0.4, 0.06, 6, green, false);
  f.cyl(0, 0, 5.5, 5.95, 0.07, 0.03, 5, yellow);
}

/** Red-posted stall arcade: a long dark roof on red posts, stalls with boards along the back (waterfront-07..09). */
function stalls(f: Fr, ha: number, hb: number, v: number): void {
  const red = C(0xb3261e), board = C(v ? 0x2a2c2e : 0x33302c), band = C(v ? 0xc9c2b0 : 0xb9302a), counter = C(0x6f5a48);
  f.box(-ha, ha, -hb, hb, -0.5, 0.14, STONE);
  const n = Math.max(2, Math.round((2 * ha) / 3));
  for (let i = 0; i <= n; i++) {
    const a = -ha + 0.15 + (i * (2 * ha - 0.3)) / n;
    for (const b of [-hb + 0.15, hb - 0.15]) f.box(a - 0.09, a + 0.09, b - 0.09, b + 0.09, 0.14, 2.75, red);
  }
  f.box(-ha, ha, hb - 0.2, hb - 0.08, 2.45, 2.75, red);                        // road-side rail under the eaves
  f.box(-ha, ha, -hb + 0.08, -hb + 0.2, 2.45, 2.75, red);
  // stalls in the river-side half: a counter and a tall board with a pale band, bay by bay
  for (let i = 0; i < n; i++) {
    const a0 = -ha + 0.3 + (i * (2 * ha - 0.3)) / n, a1 = a0 + (2 * ha - 0.3) / n - 0.3;
    if (i % 3 === 2) continue;                                                 // an open bay
    f.box(a0, a1, -hb + 0.25, -hb + 0.9, 0.14, 1.05, counter);
    f.box(a0, a1, -hb + 0.2, -hb + 0.3, 1.05, 2.45, board);
    pane(f, a0 + 0.1, a1 - 0.1, -hb + 0.3, 1.9, 2.3, band);
  }
  hip(f, [-ha - 0.5, ha + 0.5, -hb - 0.5, hb + 0.5], 2.75, 2.75 + Math.min(1.6, hb * 0.5), DARK_ROOF);
}

/** Blue-and-green ticket booth with a silver hood (waterfront-06). */
function booth(f: Fr, ha: number, hb: number): void {
  const blue = C(0x2f5fa8), green = C(0x2f9a6a), silver = C(0xb9c0c4);
  f.box(-ha, ha, -hb, hb, -0.4, 1.0, blue);
  f.box(-ha, ha, -hb, hb, 1.0, 2.35, green);
  pane(f, -ha + 0.25, ha - 0.25, hb, 1.1, 2.0, GLASS);
  paneA(f, ha, -hb + 0.3, hb - 0.3, 0.1, 2.0, C(0x244c86));
  f.box(-ha - 0.25, ha + 0.25, -hb - 0.15, hb + 0.2, 2.35, 2.5, silver);
  // the hood: a silver box cantilevered over the window
  f.poly([[-ha - 0.25, hb + 0.2, 2.5], [ha + 0.25, hb + 0.2, 2.5], [ha + 0.25, hb + 1.0, 2.15], [-ha - 0.25, hb + 1.0, 2.15]], silver);
  f.box(-ha - 0.25, ha + 0.25, hb + 0.95, hb + 1.0, 1.95, 2.15, silver);
  f.box(-ha - 0.1, ha + 0.1, -hb, hb, 2.5, 2.9, silver);
}

/** Small hip-roofed gazebo on four posts (waterfront-09). */
function gazebo(f: Fr, ha: number, hb: number): void {
  const timber = C(0x6b4a34), rail = C(0x7a5a40);
  f.box(-ha, ha, -hb, hb, -0.4, 0.2, STONE);
  for (const a of [-ha + 0.15, ha - 0.15]) for (const b of [-hb + 0.15, hb - 0.15]) f.box(a - 0.08, a + 0.08, b - 0.08, b + 0.08, 0.2, 2.5, timber);
  for (const b of [-hb + 0.15, hb - 0.15]) f.box(-ha + 0.15, ha - 0.15, b - 0.04, b + 0.04, 0.85, 0.95, rail);
  f.box(-ha + 0.11, -ha + 0.19, -hb + 0.15, hb - 0.15, 0.85, 0.95, rail);
  f.box(-ha - 0.1, ha + 0.1, -hb - 0.1, hb + 0.1, 2.5, 2.62, timber);
  hip(f, [-ha - 0.5, ha + 0.5, -hb - 0.5, hb + 0.5], 2.62, 3.6, DARK_ROOF);
}

/** Two-tier red Chinese pavilion with green tiled roofs on a stone platform (waterfront-10). */
function pagoda(f: Fr, ha: number): void {
  const red = C(0x96271f), green = C(0x3f6a52), tile = C(0x33523f), gold = C(0xc99a2a), rail = C(0xa8322a);
  f.box(-ha, ha, -ha, ha, -0.5, 0.45, STONE);
  f.box(-ha - 0.5, ha + 0.5, -0.8, 0.8, -0.5, 0.2, STONE);                     // steps on two sides
  const r = ha - 0.45;
  for (const a of [-r, 0, r]) for (const b of [-r, 0, r]) { if (a === 0 && b === 0) continue; f.cyl(a, b, 0.45, 3.2, 0.13, 0.13, 6, red, false); }
  for (const s of [-1, 1]) {                                                   // balustrade, open in the middle of two sides
    f.box(-r, r, s * r - 0.04, s * r + 0.04, 1.0, 1.1, rail); f.box(-r, r, s * r - 0.04, s * r + 0.04, 0.55, 0.62, rail);
    for (const q of [-1, 1]) { f.box(s * r - 0.04, s * r + 0.04, q * 0.9, q * r, 1.0, 1.1, rail); f.box(s * r - 0.04, s * r + 0.04, q * 0.9, q * r, 0.55, 0.62, rail); }
  }
  f.box(-r - 0.1, r + 0.1, -r - 0.1, r + 0.1, 3.05, 3.3, red);                 // beam
  const e = ha + 0.9;
  swoop(f, [-e, e, -e, e], 3.3, 1.5, tile, green);                             // lower roof
  const u = ha * 0.5;
  f.box(-u, u, -u, u, 4.1, 5.0, red);                                          // upper storey: red lattice drum
  for (const s of [-1, 1]) { pane(f, -u + 0.2, u - 0.2, s * u, 4.3, 4.85, gold, s); paneA(f, s * u, -u + 0.2, u - 0.2, 4.3, 4.85, gold, s); }
  const e2 = u + 0.95;
  swoop(f, [-e2, e2, -e2, e2], 5.0, 1.6, tile, green);                         // upper roof
  f.cyl(0, 0, 6.6, 7.2, 0.14, 0.03, 6, gold);
}

/** Painted kiosk with a dark hip roof and a tarpaulin over its counter (waterfront-10, -11). v: 0 blue, 1 orange, 2 dark green. */
function kiosk(f: Fr, ha: number, hb: number, v: number): void {
  const wall = C([0x2f6fb5, 0xe8762a, 0x2f6a4a][v % 3]), tarp = C([0x2a5fa0, 0x3f6fb0, 0xd9d2c0][v % 3]);
  f.box(-ha, ha, -hb, hb, -0.4, 2.3, wall);
  pane(f, -ha + 0.2, ha - 0.2, hb, 1.0, 2.0, C(0x1f2428));
  f.box(-ha - 0.05, ha + 0.05, hb, hb + 0.35, 0.95, 1.02, C(0xd9d6cc));        // counter shelf
  f.poly([[-ha - 0.2, hb, 2.3], [ha + 0.2, hb, 2.3], [ha + 0.2, hb + 1.3, 1.95], [-ha - 0.2, hb + 1.3, 1.95]], tarp);
  hip(f, [-ha - 0.35, ha + 0.35, -hb - 0.35, hb + 0.35], 2.3, 3.05, DARK_ROOF);
}

/** Chinese History Museum: pink single-storey block with lower wings, pale pilasters, cornice, parapet and urns, pedimented dark doors (waterfront-21..23). */
function museum(f: Fr, ha: number, hb: number): void {
  const pink = C(0xf2bcc4), trim = C(0xf0f6ec), door = C(0x4a2f26), roof = C(0xb9b6ad);
  f.box(-ha, ha, -hb, hb, -0.6, 0.5, STONE);
  const ma = ha * 0.7, mb = hb * 0.72, top = 5.7, wt = 4.3;
  const block = (a0: number, a1: number, b0: number, b1: number, h: number): void => {
    f.box(a0, a1, b0, b1, 0.5, h, pink);
    f.box(a0 - 0.22, a1 + 0.22, b0 - 0.22, b1 + 0.22, h, h + 0.34, trim);             // cornice
    f.box(a0 + 0.05, a1 - 0.05, b0 + 0.05, b1 - 0.05, h + 0.34, h + 0.8, trim);       // parapet
    f.poly([[a0 + 0.05, b0 + 0.05, h + 0.6], [a1 - 0.05, b0 + 0.05, h + 0.6], [a1 - 0.05, b1 - 0.05, h + 0.6], [a0 + 0.05, b1 - 0.05, h + 0.6]], roof);
    for (const a of [a0, a1]) for (const b of [b0, b1]) {                              // corner pilasters, urn above
      f.box(a - 0.22, a + 0.22, b - 0.22, b + 0.22, 0.5, h, trim);
      f.cyl(a, b, h + 0.8, h + 1.25, 0.16, 0.07, 6, trim);
    }
  };
  // a pedimented doorway or window on a face: b-facing (side = +-1 at b) or a-facing
  const doorB = (a: number, b: number, s: number, w: number, h: number): void => {
    pane(f, a - w / 2, a + w / 2, b, 0.5, 0.5 + h, door, s);
    f.box(a - w / 2 - 0.25, a + w / 2 + 0.25, b + (s > 0 ? 0 : -0.3), b + (s > 0 ? 0.3 : 0), 0.5 + h + 0.1, 0.5 + h + 0.45, trim);
    for (const q of [-1, 1]) f.box(a + q * (w / 2 + 0.12) - 0.1, a + q * (w / 2 + 0.12) + 0.1, b + (s > 0 ? 0 : -0.1), b + (s > 0 ? 0.1 : 0), 0.5, 0.5 + h + 0.1, trim);
  };
  const doorA = (a: number, b: number, s: number, w: number, h: number): void => {
    paneA(f, a, b - w / 2, b + w / 2, 0.5, 0.5 + h, door, s);
    f.box(a + (s > 0 ? 0 : -0.3), a + (s > 0 ? 0.3 : 0), b - w / 2 - 0.25, b + w / 2 + 0.25, 0.5 + h + 0.1, 0.5 + h + 0.45, trim);
    for (const q of [-1, 1]) f.box(a + (s > 0 ? 0 : -0.1), a + (s > 0 ? 0.1 : 0), b + q * (w / 2 + 0.12) - 0.1, b + q * (w / 2 + 0.12) + 0.1, 0.5, 0.5 + h + 0.1, trim);
  };
  block(-ma, ma, -mb, mb, top);                                                        // the tall hall
  for (const s of [-1, 1]) {
    block(s > 0 ? ma : -ha + 0.3, s > 0 ? ha - 0.3 : -ma, -mb * 0.62, mb * 0.62, wt);  // a lower wing at each end
    block(-ma * 0.45, ma * 0.45, s > 0 ? mb : -hb + 0.3, s > 0 ? hb - 0.3 : -mb, wt);  // a lower porch on each long face
    doorB(0, s * (hb - 0.3), s, 1.7, 2.9);                                             // porch doors
    for (const a of [-ma * 0.72, ma * 0.72]) doorB(a, s * mb, s, 1.2, 2.5);            // hall windows beside the porch
    doorA(s * (ha - 0.3), 0, s, 1.4, 2.6);                                             // wing ends
    for (const q of [-1, 1]) {
      doorB(s * (ma + ha - 0.3) / 2, q * mb * 0.62, q, 1.0, 2.2);                      // a window on each long face of a wing
      doorA(s * ma, q * mb * 0.81, s, 1.0, 2.4);                                       // hall windows over the wing's shoulder
    }
  }
  // steps to both porches
  for (const s of [-1, 1]) f.box(-1.6, 1.6, s > 0 ? hb - 0.3 : -hb - 0.5, s > 0 ? hb + 0.5 : -hb + 0.3, -0.6, 0.25, STONE);
}

/**
 * Street fix round 3 (courtRiver.ts): a market tent over footprint half sizes (ha, hb): a row of white peaked canopies
 * of about CR_TENT.module metres, a blue valance under the eave all round, thin posts at the module corners on the
 * perimeter (gambier-05, -06, -07).
 */
function tent(f: Fr, ha: number, hb: number): void {
  const T = CR_TENT, na = Math.max(1, Math.round((2 * ha) / T.module)), nb = Math.max(1, Math.round((2 * hb) / T.module)), wa = (2 * ha) / na, wb = (2 * hb) / nb;
  const canvas = C(0xf4f4ef), under = C(0xd9dbd8), blue = C(0x2c5aa0), post = C(0xb8bcbf), e = T.eave;
  for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) {
    if (i > 0 && i < na && j > 0 && j < nb) continue;
    const a = -ha + i * wa, b = -hb + j * wb;
    f.box(a - T.post, a + T.post, b - T.post, b + T.post, 0, e, post);
  }
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
    const a0 = -ha + i * wa, a1 = a0 + wa, b0 = -hb + j * wb, b1 = b0 + wb, am = (a0 + a1) / 2, bm = (b0 + b1) / 2, top = e + T.rise * Math.min(wa, wb);
    const c: [number, number][] = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
    for (let k = 0; k < 4; k++) {
      const [p, q] = [c[k], c[(k + 1) % 4]];
      f.poly([[p[0], p[1], e], [q[0], q[1], e], [am, bm, top]], k % 2 ? canvas : under.clone().lerp(canvas, 0.6));
    }
  }
  // the valance: four bands hanging from the eave
  const v = e - T.valance;
  f.poly([[-ha, -hb, v], [ha, -hb, v], [ha, -hb, e], [-ha, -hb, e]], blue);
  f.poly([[ha, hb, v], [-ha, hb, v], [-ha, hb, e], [ha, hb, e]], blue);
  f.poly([[-ha, hb, v], [-ha, -hb, v], [-ha, -hb, e], [-ha, hb, e]], blue);
  f.poly([[ha, -hb, v], [ha, hb, v], [ha, hb, e], [ha, -hb, e]], blue);
}

/** Street fix round 3 (courtRiver.ts): the Brooke Memorial, a stone pillar on a stepped base, bollards and lions round it (gambier-06). */
function memorial(f: Fr): void {
  const M = CR_MEMORIAL, stone = C(0xbdb29c), dark = C(0x9d9482), light = C(0xcdc4af);
  let h0 = -0.4;
  for (const [s, top] of M.steps) { f.box(-s, s, -s, s, h0, top, dark); h0 = top; }
  const [p, pt, cor] = M.pedestal;
  f.box(-p, p, -p, p, h0, pt, stone);
  f.box(-p - cor, p + cor, -p - cor, p + cor, pt, pt + 0.22, light);                       // the pedestal's cornice
  const [s0, s1, st] = M.shaft, b = pt + 0.22;
  for (const [q0, q1] of [[[-s0, -s0], [s0, -s0]], [[s0, -s0], [s0, s0]], [[s0, s0], [-s0, s0]], [[-s0, s0], [-s0, -s0]]] as [number, number][][]) {
    const k = s1 / s0;
    f.poly([[q0[0], q0[1], b], [q1[0], q1[1], b], [q1[0] * k, q1[1] * k, st], [q0[0] * k, q0[1] * k, st]], stone);
  }
  f.box(-s1 - 0.08, s1 + 0.08, -s1 - 0.08, s1 + 0.08, st, st + 0.16, light);                // a band under the cap
  const c: [number, number][] = [[-s1, -s1], [s1, -s1], [s1, s1], [-s1, s1]];
  for (let k = 0; k < 4; k++) { const [q, r] = [c[k], c[(k + 1) % 4]]; f.poly([[q[0], q[1], st + 0.16], [r[0], r[1], st + 0.16], [0, 0, M.apex]], k % 2 ? stone : light); }
  // bollards on the ring, lions (a crouched block on a plinth) on its corners
  const R = M.ring, [ph, phh] = M.post, [lw, ll, lh] = M.lion;
  for (const a of [-1, 0, 1]) for (const bb of [-1, 0, 1]) {
    if (a === 0 && bb === 0) continue;
    const x = a * R, z = bb * R;
    if (a !== 0 && bb !== 0) {
      f.box(x - 0.3, x + 0.3, z - 0.3, z + 0.3, -0.2, 0.45, dark);
      f.box(x - lw, x + lw, z - ll, z + ll, 0.45, 0.45 + lh * 0.6, stone);                // the body
      f.box(x - lw * 0.8, x + lw * 0.8, z + ll * 0.3, z + ll, 0.45 + lh * 0.6, 0.45 + lh, stone); // the head and mane
    } else f.box(x - ph, x + ph, z - ph, z + ph, -0.2, phh, stone);
  }
}

/** Street fix round 3: the river road by the Courthouse (courtRiver.ts), the tents and the memorial in this chunk. */
function courtRiver(data: ChunkData, solid: GeoBuf, H: (x: number, z: number) => number): void {
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  for (const b of data.buildings) {
    if (!CR_TENTS.includes(b.id)) continue;
    const fr = wfFrame(b.r[0].map((v, i) => (i % 2 ? oz : ox) + v / QUANT)), lx = fr.x - ox, lz = fr.z - oz;
    tent(new Fr(solid, lx, H(lx, lz), lz, fr.tx, fr.tz), fr.ha, fr.hb);
  }
  const M = CR_MEMORIAL;
  if (Math.floor(M.x / CHUNK_SIZE) === data.cx && Math.floor(M.z / CHUNK_SIZE) === data.cz) {
    const lx = M.x - ox, lz = M.z - oz;
    memorial(new Fr(solid, lx, H(lx, lz), lz, M.tx, M.tz));
  }
}

/** Everything of the kit that stands in this chunk, into `solid` (the dressing's furniture buffer). */
export function buildWaterfrontKit(data: ChunkData, solid: GeoBuf, H: (x: number, z: number) => number): void {
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  for (const b of data.buildings) {
    const kind = WF_MAPPED[b.id];
    if (kind === undefined) continue;
    const fr = wfFrame(b.r[0].map((v, i) => (i % 2 ? oz : ox) + v / QUANT)), lx = fr.x - ox, lz = fr.z - oz;
    const f = new Fr(solid, lx, H(lx, lz), lz, fr.tx, fr.tz);
    if (kind === WF.office) office(f, Math.min(fr.ha, fr.hb));
    else if (kind === WF.service) service(f, fr.ha, fr.hb);
    else if (kind === WF.pavilion) pavilion(f, fr.ha - PAVILION_INSET, fr.hb - PAVILION_INSET);
    else if (kind === WF.milo) milo(f, Math.min(fr.ha, fr.hb) * 0.9);
    else if (kind === WF.museum) museum(f, fr.ha, fr.hb);
    else stalls(f, fr.ha - 0.5, fr.hb - 0.5, 0);
  }
  if (crEnabled()) courtRiver(data, solid, H);
  for (const i of wfItemsIn(data)) {
    const lx = i.x - ox, lz = i.z - oz, f = new Fr(solid, lx, H(lx, lz), lz, i.tx, i.tz);
    if (i.kind === WF.booth) booth(f, i.ha, i.hb);
    else if (i.kind === WF.stalls) stalls(f, i.ha, i.hb, i.v);
    else if (i.kind === WF.gazebo) gazebo(f, i.ha, i.hb);
    else if (i.kind === WF.pagoda) pagoda(f, i.ha);
    else kiosk(f, i.ha, i.hb, i.v);
  }
  // the clipped hedge: boxes that follow the ground
  const top = C(0x4f8a3a), side = C(0x3f7430), hw = WF_HEDGE_W / 2;
  for (const [x0, z0, x1, z1] of wfHedge()) {
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    if (Math.floor(mx / CHUNK_SIZE) !== data.cx || Math.floor(mz / CHUNK_SIZE) !== data.cz) continue;
    const l = Math.hypot(x1 - x0, z1 - z0), f = new Fr(solid, x0 - ox, H(x0 - ox, z0 - oz), z0 - oz, (x1 - x0) / l, (z1 - z0) / l);
    const dy = H(x1 - ox, z1 - oz) - H(x0 - ox, z0 - oz);
    f.poly([[0, -hw, WF_HEDGE_H], [l, -hw, WF_HEDGE_H + dy], [l, hw, WF_HEDGE_H + dy], [0, hw, WF_HEDGE_H]], top);
    f.poly([[0, hw, -0.2], [l, hw, -0.2 + dy], [l, hw, WF_HEDGE_H + dy], [0, hw, WF_HEDGE_H]], side);
    f.poly([[l, -hw, -0.2 + dy], [0, -hw, -0.2], [0, -hw, WF_HEDGE_H], [l, -hw, WF_HEDGE_H + dy]], side);
    f.poly([[0, -hw, -0.2], [0, hw, -0.2], [0, hw, WF_HEDGE_H], [0, -hw, WF_HEDGE_H]], side);
    f.poly([[l, hw, -0.2 + dy], [l, -hw, -0.2 + dy], [l, -hw, WF_HEDGE_H + dy], [l, hw, WF_HEDGE_H + dy]], side);
  }
}
