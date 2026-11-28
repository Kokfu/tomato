// N3-M2: Medan Niaga Satok's market halls and its weekend-market stalls (see district/satok.ts for what is mapped,
// verified from the photograph and approximate). One mesh per chunk on the shared landmark material: no new shader
// program, one draw call. Registered only with `?places=1` (landmarks/index.ts); `?places=0` keeps the generic blocks.
import * as THREE from 'three';
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { CHUNK_SIZE } from '../config.ts';
import { Model, col, fitFootprint, insetRing, ringLocal, type V3 } from './kit.ts';
import { HALL, SATOK_HALLS, STALL, satokStalls } from '../district/satok.ts';

const WHITE = col(0xeeeeea), TEAL = col(0x3f8f8a), FLOOR = col(0x6d6a64), SOFFIT = col(0xb7b9b6), DECK = col(0x8e9497), FASCIA = col(0xe8e9e6);
const POST = col(0xd9dad6), PIER = col(0xe2762c), SHELL = col(0x8b9397), SHELL_RED = col(0xa65a43), RIM = col(0xd2d6d6);
const CANVAS = col(0xf1f1ec), CANVAS_BLUE = col(0x3c67a6), LEG = col(0x8d9296), TABLE = col(0x9b8a74), SKIRT = col(0x5d7fa8), SKIRT_2 = col(0xb04a3c);
/** Produce and goods seen at Kuching wet and weekend markets (category colours, no product is named). */
const GOODS = [0xe0802a, 0x5f9a3a, 0xc23b2b, 0xe6c54a, 0x6b3a6b, 0xb8c0c4, 0x3f7fc0, 0x8a5a2b].map(col);

/** A pointed shell roof standing on y0: its open front arch at a = aFront, falling back over depth d; width w, height h. */
function shell(m: Model, aFront: number, d: number, w: number, h: number, y0: number, c: THREE.Color, U: number, T: number): void {
  const P = (i: number, j: number): V3 => {
    const u = -1 + (2 * i) / U, t = j / T;
    return [aFront - t * d, y0 + h * Math.pow(1 - Math.abs(u), 0.7) * (1 - Math.pow(t, 1.6)), u * (w / 2) * (1 - 0.18 * t)];
  };
  for (let j = 0; j < T; j++) for (let i = 0; i < U; i++) {
    const ref: V3 = [aFront - ((j + 0.5) / T) * d, y0 - 2, 0];
    m.poly([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], c, ref);
  }
  // a pale rim along the open front edge (the photograph's white edge beam)
  for (let i = 0; i < U; i++) {
    const a = P(i, 0), b = P(i + 1, 0);
    m.poly([a, b, [b[0] - 0.35, b[1], b[2]], [a[0] - 0.35, a[1], a[2]]], RIM, [aFront - 1, y0 - 2, 0]);
  }
}

export const buildSatokMarket: LandmarkBuilder = ({ data, ctx }) => {
  const high = ctx.detail === 'high';
  const m = new Model();
  for (const b of data.buildings) {
    const spec = SATOK_HALLS[b.id];
    if (!spec) continue;
    const fp = fitFootprint(b, data, ctx);
    m.frame(fp);
    const loc = ringLocal(fp), g = fp.gMin, g0 = Math.max(g, fp.gMean), eave = g0 + HALL.eave, deck = eave + HALL.deck;
    // low white walls with a teal band, open above them under the canopy deck; a dark floor inside
    m.walls(loc, g - 0.6, g0 + HALL.dado, WHITE);
    m.walls(insetRing(loc, -0.04), g0 + HALL.dado - 0.3, g0 + HALL.dado - 0.12, TEAL);
    if (high) m.cap(loc, [], g0 + 0.1, FLOOR);
    m.walls(loc, eave, deck, FASCIA);
    m.cap(loc, [], deck, DECK);
    if (high) m.cap(loc, [], eave, SOFFIT, true);
    // posts round the edge, and a pair of orange piers in the middle of the long sides
    if (high) {
      const n = loc.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, ax = loc[i * 2], az = loc[i * 2 + 1], bx = loc[j * 2], bz = loc[j * 2 + 1], L = Math.hypot(bx - ax, bz - az);
        const k = Math.max(1, Math.round(L / HALL.postStep)), p = HALL.post / 2;
        for (let s = 0; s < k; s++) {
          const x = ax + ((bx - ax) * s) / k, z = az + ((bz - az) * s) / k;
          m.box(x - p, x + p, z - p, z + p, g0 + HALL.dado, eave, POST, null);
        }
        if (L > 30) for (const s of [0.46, 0.54]) { const x = ax + (bx - ax) * s, z = az + (bz - az) * s; m.box(x - 0.45, x + 0.45, z - 0.45, z + 0.45, g - 0.2, eave, PIER, null); }
      }
    }
    // the shells: a round block gets one conical shell, a long one a row of pointed shells opening the same way
    if (spec.block === 'D') {
      const R = Math.min(fp.L, fp.W) / 2;
      m.lathe(0, 0, [[R * 0.98, deck], [R * 0.45, deck + R * 0.42], [0, deck + R * 0.62]], high ? 12 : 8, SHELL);
      continue;
    }
    const slot = fp.L / spec.shells, w = Math.min(fp.W * 0.86, 30), h = Math.min(13, 0.42 * w + 2.5);
    for (let k = 0; k < spec.shells; k++) {
      const aFront = -fp.L / 2 + (k + 1) * slot - 0.6;
      shell(m, aFront, slot * 1.08, w, h, deck - 0.05, k % 3 === 1 ? SHELL_RED : SHELL, high ? 6 : 3, high ? 4 : 2);
    }
  }
  // weekend-market stalls (high detail only): canopy tent on four legs, a table facing the aisle, two crates of goods
  if (high) {
    const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, H = STALL.w / 2;
    for (const s of satokStalls(data)) {
      m.frame({ cx: s.x - ox, cz: s.z - oz, ux: s.ax, uz: s.az });
      const y = ctx.height.sample(s.x, s.z) + 0.02, eave = y + STALL.leg, f = s.face;
      const canvas = s.seed % 7 === 0 ? CANVAS_BLUE : CANVAS;
      for (const [a, b] of [[-H, -H], [H, -H], [H, H], [-H, H]]) m.poly([[a - 0.035, y, b], [a + 0.035, y, b], [a + 0.035, eave, b], [a - 0.035, eave, b]], LEG, [a, y + 1, b - f]);
      const apex: V3 = [0, y + STALL.peak, 0], C: V3[] = [[-H, eave, -H], [H, eave, -H], [H, eave, H], [-H, eave, H]];
      for (let i = 0; i < 4; i++) m.poly([C[i], C[(i + 1) % 4], apex], canvas, [0, eave - 1, 0]);
      for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4]; m.poly([[a[0], eave - 0.28, a[2]], [b[0], eave - 0.28, b[2]], b, a], canvas, [0, eave - 0.1, 0]); }
      // table along the aisle side, and two crates on it
      const t0 = f * 0.15, t1 = f * 1.0, ty = y + 0.8;
      m.poly([[-1.25, ty, t0], [1.25, ty, t0], [1.25, ty, t1], [-1.25, ty, t1]], TABLE);
      m.poly([[-1.25, ty - 0.42, t1], [1.25, ty - 0.42, t1], [1.25, ty, t1], [-1.25, ty, t1]], s.seed % 3 ? SKIRT : SKIRT_2, [0, ty - 0.4, t0]);
      for (const [a0, a1, k] of [[-1.1, -0.15, 0], [0.15, 1.1, 1]] as [number, number, number][]) {
        const c = GOODS[(s.seed >>> (k * 4 + 3)) % GOODS.length], b0 = f * 0.25, b1 = f * 0.85, top = ty + 0.22;
        m.poly([[a0, top, b0], [a1, top, b0], [a1, top, b1], [a0, top, b1]], c);
        m.poly([[a0, ty, b1], [a1, ty, b1], [a1, top, b1], [a0, top, b1]], c, [(a0 + a1) / 2, ty + 0.1, b0]);
      }
    }
  }
  return m.mesh(ctx, 'satok-market');
};
