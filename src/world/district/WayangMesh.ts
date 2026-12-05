// Street fix, place 6: the opera stage of Lebuh Wayang (wayang.ts says where and why). Vertex colours into the
// district's dressing mesh: no new material, texture or draw call. The mapped block keeps its collision (a solid block
// with a walkable strip along the street wall, which is the stage's open front here).
import * as THREE from 'three';
import { CHUNK_SIZE, QUANT } from '../config.ts';
import type { GeoBuf } from '../Materials.ts';
import { Fr } from './Dressing.ts';
import { frus } from './WaterfrontKitMesh.ts';
import type { Rect } from './WaterfrontKitMesh.ts';
import { WY_CHUNK, WY_HALL, WY_LANTERN_N, WY_STAGE, WY_TENT, wyStageFrame } from './wayang.ts';

const C = (hex: number) => new THREE.Color(hex);
const TILE = C(0x2f7d5e), TILE_D = C(0x25644b), EAVE = C(0xc7362b), GOLD = C(0xd9a93a), RED = C(0xd2241c), WIRE = C(0x1b1c1e);
const TIMBER = C(0x4a3a2e), FENCE = C(0x5a4a3c), CREAM = C(0xe9dfc2), YELLOW = C(0xd9c56a), TEAL = C(0x3f9c8c), TEAL_D = C(0x2f7d70), BLACK = C(0x26272a);
const STONE = C(0xb9b6ad), FLOOR = C(0xa9886a), POT = C(0xa5623f), SHRUB = C(0x3f7a3a), ZINC = C(0x7d7f80), SHED = C(0xcfc8b8), DRAGON = C(0x3aa07a);

/**
 * The stage (wayang-01; ewe-hai-04 and -08 for 2024). a runs into the block from the street wall, b to the right.
 * Open front under a teal awning, timber posts, a cream back wall with two red scrolls; a green tiled roof with red
 * eave edges, upturned corners and a ridge carrying two dragons and a pearl. Behind it the rest of the mapped block is
 * a plain shed (no photograph shows it). North of it a black tent, potted shrubs and a string of lanterns.
 */
function stage(f: Fr, half: number, depth: number): void {
  const { half: hw, floor, depth: d, wall, ridge, eave } = WY_HALL;
  // plinth (takes up the slope), the cafe floor
  f.box(-0.1, depth, -half, half, -0.9, 0.18, STONE);
  f.box(0, d, -hw, hw, 0.18, 0.24, FLOOR);
  // side walls and the back of the open floor, posts on the street wall, the beam over them
  for (const s of [-1, 1]) {
    f.box(0.2, d, Math.min(s * hw, s * (hw - 0.22)), Math.max(s * hw, s * (hw - 0.22)), 0.24, 3.5, TIMBER);
    f.box(0.2, d, Math.min(s * hw, s * (hw - 0.22)), Math.max(s * hw, s * (hw - 0.22)), 3.5, wall, YELLOW);
  }
  f.box(floor, d, -hw, hw, 0.24, wall, CREAM);
  for (const b of [-hw + 0.16, -hw / 3, hw / 3, hw - 0.16]) f.box(0.05, 0.37, b - 0.16, b + 0.16, 0.24, 3.6, TIMBER);
  f.box(0, 0.42, -hw, hw, 3.6, wall, YELLOW);
  f.box(-0.02, 0.44, -hw, hw, 3.5, 3.64, TIMBER);
  // the back wall: a dark dado, two red scrolls each side of a gold board
  const back = (b0: number, b1: number, h0: number, h1: number, c: THREE.Color) => f.poly([[floor - 0.02, b0, h0], [floor - 0.02, b0, h1], [floor - 0.02, b1, h1], [floor - 0.02, b1, h0]], c);
  back(-hw + 0.3, hw - 0.3, 0.24, 1.1, TIMBER);
  for (const s of [-1, 1]) back(s * 1.9 - 0.22, s * 1.9 + 0.22, 1.5, 2.9, RED);
  back(-1.2, 1.2, 2.2, 2.75, GOLD);
  // tables and stools on the floor
  for (const [a, b] of [[1.6, -3.1], [1.9, 0.2], [1.5, 3.2], [3.6, -1.6], [3.5, 2.0]] as [number, number][]) {
    f.box(a - 0.45, a + 0.45, b - 0.45, b + 0.45, 0.92, 0.98, TIMBER);
    f.box(a - 0.05, a + 0.05, b - 0.05, b + 0.05, 0.24, 0.92, TIMBER);
    for (const [da, db] of [[-0.75, 0], [0.75, 0]]) f.box(a + da - 0.17, a + da + 0.17, b + db - 0.17, b + db + 0.17, 0.24, 0.7, TIMBER);
  }
  // the awning over the pavement, two rails
  const aw: [number, number, number][] = [[0, -hw - 0.3, 3.5], [0, hw + 0.3, 3.5], [-2.3, hw + 0.3, 2.8], [-2.3, -hw - 0.3, 2.8]];
  f.poly(aw, TEAL);
  f.poly([[-2.3, -hw - 0.3, 2.8], [-2.3, hw + 0.3, 2.8], [-2.3, hw + 0.3, 2.42], [-2.3, -hw - 0.3, 2.42]], TEAL_D);
  // roof: a red eave edge, green tiles in two pitches (the lower one flatter, as a swept roof reads from the street),
  // tile ribs down the lower pitch, small upturned corners
  const r0: Rect = [-eave, d + eave, -hw - eave, hw + eave], r1: Rect = [1.3, d - 1.3, -hw + 1.1, hw - 1.1], r2: Rect = [d / 2 - 0.2, d / 2 + 0.2, -hw + 2.2, hw - 2.2];
  const e1 = wall + 0.16, k1 = wall + 1.45;
  f.box(r0[0], r0[1], r0[2], r0[3], wall - 0.04, e1, EAVE);
  frus(f, r0, e1, r1, k1, TILE);
  frus(f, r1, k1, r2, ridge, TILE_D);
  /** ribs from the eave line (p0..p1) up to the knee line (q0..q1) */
  const ribs = (p0: [number, number], p1: [number, number], q0: [number, number], q1: [number, number], n: number) => {
    for (let i = 1; i < n; i++) {
      const t = i / n, w = 0.07, lerp = (u: [number, number], v: [number, number], k: number): [number, number] => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k];
      const dl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), du = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]);
      const a0 = lerp(p0, p1, t - w / dl), a1 = lerp(p0, p1, t + w / dl), b0 = lerp(q0, q1, t - w / du), b1 = lerp(q0, q1, t + w / du);
      f.poly([[a0[0], a0[1], e1 + 0.05], [a1[0], a1[1], e1 + 0.05], [b1[0], b1[1], k1 + 0.05], [b0[0], b0[1], k1 + 0.05]], TILE_D);
    }
  };
  ribs([r0[0], r0[2]], [r0[0], r0[3]], [r1[0], r1[2]], [r1[0], r1[3]], 22);
  ribs([r0[1], r0[2]], [r0[1], r0[3]], [r1[1], r1[2]], [r1[1], r1[3]], 22);
  ribs([r0[0], r0[2]], [r0[1], r0[2]], [r1[0], r1[2]], [r1[1], r1[2]], 16);
  ribs([r0[0], r0[3]], [r0[1], r0[3]], [r1[0], r1[3]], [r1[1], r1[3]], 16);
  for (const sa of [0, 1]) for (const sb of [-1, 1]) {
    const a = sa ? r0[1] : r0[0], b = sb * (hw + eave), da = sa ? 1 : -1;
    f.poly([[a - da * 0.8, b, e1], [a, b - sb * 0.8, e1], [a + da * 0.22, b + sb * 0.22, e1 + 0.5]], EAVE);
  }
  const am = d / 2, rl = hw - 1.9;
  f.box(am - 0.16, am + 0.16, -rl, rl, ridge - 0.1, ridge + 0.32, GOLD);
  f.box(am - 0.18, am + 0.18, -rl, rl, ridge + 0.08, ridge + 0.18, EAVE);
  for (const s of [-1, 1]) {
    // ridge ends swept up, a figure on each
    f.box(am - 0.14, am + 0.14, s * rl - 0.35, s * rl + 0.35, ridge + 0.32, ridge + 0.62, GOLD);
    f.box(am - 0.1, am + 0.1, s * (rl + 0.3) - 0.16, s * (rl + 0.3) + 0.16, ridge + 0.62, ridge + 1.05, C(0x3f6fb5));
    // a dragon: body in two rising pieces, head towards the pearl
    f.box(am - 0.11, am + 0.11, s * 2.9 - 0.75, s * 2.9 + 0.75, ridge + 0.32, ridge + 0.6, DRAGON);
    f.box(am - 0.11, am + 0.11, s * 1.9 - 0.45, s * 1.9 + 0.45, ridge + 0.5, ridge + 0.9, DRAGON);
    f.box(am - 0.13, am + 0.13, s * 1.25 - 0.26, s * 1.25 + 0.26, ridge + 0.8, ridge + 1.18, GOLD);
  }
  f.cyl(am, 0, ridge + 0.32, ridge + 0.62, 0.1, 0.1, 5, GOLD);
  f.box(am - 0.08, am + 0.08, -0.36, 0.36, ridge + 0.62, ridge + 1.3, RED);
  // the rest of the mapped block, behind and beside the hall: a plain shed under a zinc roof, a dark fence wing
  f.box(d + 0.1, depth - 0.2, -half + 0.3, half - 0.3, 0.18, 3.9, SHED);
  const s0: Rect = [d + 0.1 - 0.3, depth + 0.1, -half, half], s1: Rect = [d + 2.0, depth - 2.0, -0.15, 0.15];
  frus(f, s0, 3.9, s1, 5.5, ZINC);
  if (half > hw + 0.6) { f.box(0.3, d, hw, half - 0.2, 0.18, 2.2, FENCE); f.box(0.25, d + 0.05, hw, half - 0.15, 2.2, 2.3, TIMBER); }
  // north side (-b): the black tent on poles, shrubs in pots along the pavement, lanterns on a string to a pole
  const t0 = -hw - 0.1, t1 = -hw - WY_TENT;
  f.poly([[0.2, t0, 3.5], [5.2, t0, 3.5], [5.2, t1, 2.5], [0.2, t1, 2.5]], BLACK);
  f.poly([[0.2, t1, 2.5], [0.2, t0, 3.5], [-1.5, t0, 2.6], [-1.5, t1, 2.2]], BLACK);
  for (const a of [0.2, 5.2]) f.box(a - 0.04, a + 0.04, t1 - 0.04, t1 + 0.04, -0.6, 2.5, WIRE);
  for (let i = 0; i < 5; i++) {
    const b = t0 - 0.7 - i * 1.25;
    f.cyl(-1.9, b, -0.5, 0.55, 0.26, 0.34, 6, POT);
    f.cyl(-1.9, b, 0.72, 1.15, 0.2, 0.42, 6, SHRUB, false);
    f.cyl(-1.9, b, 1.15, 1.7, 0.42, 0.16, 6, SHRUB);
    f.box(-1.96, -1.84, b - 0.05, b + 0.05, 0.55, 0.8, TIMBER);
  }
  const pb = -hw - WY_TENT - 3.2, M = WY_LANTERN_N + 1;
  f.box(-1.06, -0.94, pb - 0.06, pb + 0.06, -0.8, 5.4, WIRE);
  const hang = (i: number): [number, number] => { const t = i / M; return [pb + (-hw - eave - pb) * t, 5.3 - (5.3 - wall - 0.2) * t - 0.5 * 4 * t * (1 - t)]; };
  for (let i = 0; i < M; i++) {
    const [b0, h0] = hang(i), [b1, h1] = hang(i + 1);
    f.poly([[-1, b0, h0], [-1, b1, h1], [-1, b1, h1 + 0.02], [-1, b0, h0 + 0.02]], WIRE);
    if (i > 0) { f.box(-1.15, -0.85, b0 - 0.15, b0 + 0.15, h0 - 0.42, h0 - 0.08, RED); f.box(-1.07, -0.93, b0 - 0.07, b0 + 0.07, h0 - 0.08, h0 - 0.02, GOLD); }
  }
}

export function buildWayang(data: { cx: number; cz: number; buildings?: { id: number; r: number[][] }[] }, solid: GeoBuf, H: (lx: number, lz: number) => number): void {
  if (data.cx !== WY_CHUNK.cx || data.cz !== WY_CHUNK.cz) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  for (const b of data.buildings ?? []) {
    if (b.id !== WY_STAGE) continue;
    const fr = wyStageFrame(b.r[0].map((v, i) => (i % 2 ? oz : ox) + v / QUANT)), lx = fr.x - ox, lz = fr.z - oz;
    stage(new Fr(solid, lx, H(lx, lz), lz, fr.tx, fr.tz), fr.half, fr.depth);
  }
}
