// Street fix, place 4: what grows on the median of Jalan Padungan's shophouse street and hangs over it
// (padunganStreet.ts says where and why): clipped ixora hedges, big terracotta pots with flowering shrubs, strings of
// red lanterns from row to row. Vertex colours into the chunk's structure mesh: no new material, texture or draw call.
// (The rain trees are tree sites of VegetationBuilder; the bays and arrows are road paint, StreetEdges.ts.)
import * as THREE from 'three';
import { CHUNK_SIZE } from '../config.ts';
import type { GeoBuf } from '../Materials.ts';
import { PD_LANTERN_H, PD_LANTERN_N, PD_LANTERN_SAG, pdAt, pdLanterns, pdPlanting } from './padunganStreet.ts';

type P3 = [number, number, number];
/**
 * A frame on the median: a along the street (eastwards), b across it (+ = south), h above the ground at its origin.
 * (Dressing.ts has the same helper as `Fr`; this module is loaded by RoadBuilder, which the node unit tests import with
 * type stripping only, and `Fr` uses parameter properties.)
 */
export class Fr {
  buf: GeoBuf; x: number; y: number; z: number; tx: number; tz: number;
  constructor(buf: GeoBuf, x: number, y: number, z: number, tx: number, tz: number) { this.buf = buf; this.x = x; this.y = y; this.z = z; this.tx = tx; this.tz = tz; }
  /** Convex polygon from points [a, b, h], flat shaded (the structure material is double-sided). */
  poly(pts: P3[], col: THREE.Color): void {
    const P = pts.map((q): P3 => [this.x + this.tx * q[0] - this.tz * q[1], this.y + q[2], this.z + this.tz * q[0] + this.tx * q[1]]);
    const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], uz = P[1][2] - P[0][2], vx = P[2][0] - P[0][0], vy = P[2][1] - P[0][1], vz = P[2][2] - P[0][2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const base = this.buf.count;
    for (const q of P) this.buf.vert(q[0], q[1], q[2], nx, ny, nz, col);
    for (let i = 1; i < P.length - 1; i++) this.buf.tri(base, base + i, base + i + 1);
  }
  /** Box a0..a1, b0..b1, h0..h1 without its bottom. */
  box(a0: number, a1: number, b0: number, b1: number, h0: number, h1: number, col: THREE.Color): void {
    this.poly([[a0, b0, h1], [a0, b1, h1], [a1, b1, h1], [a1, b0, h1]], col);
    this.poly([[a0, b0, h0], [a0, b0, h1], [a1, b0, h1], [a1, b0, h0]], col);
    this.poly([[a1, b1, h0], [a1, b1, h1], [a0, b1, h1], [a0, b1, h0]], col);
    this.poly([[a0, b1, h0], [a0, b1, h1], [a0, b0, h1], [a0, b0, h0]], col);
    this.poly([[a1, b0, h0], [a1, b0, h1], [a1, b1, h1], [a1, b1, h0]], col);
  }
  /** Tapered n-gon column standing at (a, b), with a flat top when `cap`. */
  cyl(a: number, b: number, h0: number, h1: number, r0: number, r1: number, sides: number, col: THREE.Color, cap = true): void {
    const at = (i: number, r: number, h: number): P3 => { const u = (i / sides) * Math.PI * 2; return [a + Math.cos(u) * r, b + Math.sin(u) * r, h]; };
    for (let i = 0; i < sides; i++) this.poly([at(i, r0, h0), at(i, r1, h1), at(i + 1, r1, h1), at(i + 1, r0, h0)], col);
    if (cap) this.poly(Array.from({ length: sides }, (_, i) => at(sides - i, r1, h1)), col);
  }
}

const C = (hex: number) => new THREE.Color(hex);
const WIRE = C(0x1b1c1e), RED = C(0xd2241c), GOLD = C(0xd9a93a);
const HEDGE = [C(0x35682f), C(0x447c39)], IXORA = C(0xd8362c), POT = C(0xb5633f), POT_RIM = C(0xc57448), SOIL = C(0x4a3a2c);
const SHRUB = [C(0x4f8f45), C(0x5a9a4a)], BLOOM = C(0xe46aa6);

export function buildPadunganStreet(data: { cx: number; cz: number }, solid: GeoBuf, H: (lx: number, lz: number) => number): void {
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  const frame = (s: number): Fr => { const p = pdAt(s), lx = p.x - ox, lz = p.z - oz; return new Fr(solid, lx, H(lx, lz), lz, p.tx, p.tz); };
  const { hedges, pots } = pdPlanting(data.cx, data.cz);
  // hedges: a clipped block along the middle of the median in pieces that follow the line, red flower heads on top
  for (const [h0, h1] of hedges) {
    const n = Math.ceil((h1 - h0) / 2.5), l = (h1 - h0) / n;
    for (let i = 0; i < n; i++) {
      const s = h0 + (i + 0.5) * l, f = frame(s), w = Math.min(0.6, pdAt(s).half - 0.7), top = 0.72 + (i % 2) * 0.05;
      f.box(-l / 2, l / 2, -w, w, 0.1, top, HEDGE[0]);
      f.box(-l / 2 + 0.1, l / 2 - 0.1, -w + 0.1, w - 0.1, top, top + 0.06, HEDGE[1]);
      for (let k = 0; k < 5; k++) { const a = -l / 2 + ((k + 0.5) * l) / 5, b = (((i * 2 + k * 3) % 5) / 2 - 1) * w * 0.7; f.poly([[a - 0.11, b - 0.11, top + 0.075], [a - 0.11, b + 0.11, top + 0.075], [a + 0.11, b + 0.11, top + 0.075], [a + 0.11, b - 0.11, top + 0.075]], IXORA); }
    }
  }
  // pots: a waist-high terracotta pot with a rounded flowering shrub
  for (const s of pots) {
    const f = frame(s);
    f.cyl(0, 0, 0.1, 0.8, 0.3, 0.5, 8, POT, false);
    f.cyl(0, 0, 0.8, 0.88, 0.55, 0.55, 8, POT_RIM, false);
    f.cyl(0, 0, 0.82, 0.84, 0.48, 0.48, 8, SOIL);
    f.cyl(0, 0, 0.84, 1.25, 0.34, 0.7, 7, SHRUB[0], false);
    f.cyl(0, 0, 1.25, 1.7, 0.7, 0.62, 7, SHRUB[1], false);
    f.cyl(0, 0, 1.7, 1.95, 0.62, 0.22, 7, SHRUB[0]);
    for (let k = 0; k < 6; k++) { const u = k * 1.05 + s, r = 0.66, h = 1.12 + (k % 3) * 0.2; f.box(Math.cos(u) * r - 0.07, Math.cos(u) * r + 0.07, Math.sin(u) * r - 0.07, Math.sin(u) * r + 0.07, h, h + 0.14, BLOOM); }
  }
  // lantern strings: a wire from the north row to the south row (the frame's -b to +b), red lanterns with gold caps
  const M = PD_LANTERN_N + 1;
  for (const { s, north, south } of pdLanterns(data.cx, data.cz)) {
    const f = frame(s), b0 = -north, b1 = south;
    const hang = (i: number): [number, number] => { const t = i / M; return [b0 + (b1 - b0) * t, PD_LANTERN_H - PD_LANTERN_SAG * 4 * t * (1 - t)]; };
    for (let i = 0; i < M; i++) {
      const [p, hp] = hang(i), [q, hq] = hang(i + 1);
      f.poly([[0, p, hp], [0, q, hq], [0, q, hq + 0.025], [0, p, hp + 0.025]], WIRE);
      if (i > 0) { f.box(-0.13, 0.13, p - 0.13, p + 0.13, hp - 0.4, hp - 0.06, RED); f.poly([[0, p - 0.03, hp - 0.56], [0, p + 0.03, hp - 0.56], [0, p + 0.03, hp - 0.4], [0, p - 0.03, hp - 0.4]], GOLD); }
    }
  }
}
