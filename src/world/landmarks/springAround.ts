// S3a: The Spring all round, added to N3-M2's model (landmarks/theSpring.ts) with `?malls=1` (the default): the west
// face's deep canopy over the premium car park (the photograph), the north-west entrance where the covered walk from the
// bus stop and footbridge arrives, the car-park portals at the mapped parking entrances, and the covered walk's sails.
// What is mapped and what is approximate: district/malls.ts and docs/south/s3a/NOTES.md.
import type { BuildContext } from '../ChunkManager.ts';
import type { ChunkData } from '../types.ts';
import { Model, col, type V3 } from './kit.ts';
import { SPRING_NW, SPRING_PORTALS, SPRING_WALK, SPRING_WEST_EDGE } from '../district/malls.ts';

const WHITE = col(0xf3f3f0), UNDER = col(0xd9dbd9), GLASS = col(0x58707c), FRAME = col(0xf2f2ef), DOOR = col(0x6d8a96), DARK = col(0x1f2226);
const CONCRETE = col(0xb9b6ae), STRIPE_Y = col(0xe2b81c), STRIPE_K = col(0x1d1d1f), STEEL = col(0xc9ccce), SAIL = col(0xfbfaf5), SAIL_UNDER = col(0xffffff);

export interface Edge { i: number; ax: number; az: number; ex: number; ez: number; nx: number; nz: number; L: number }

export function springAround(m: Model, data: ChunkData, ctx: BuildContext, edges: Edge[], o: { g: number; g0: number; top: number; high: boolean; ox: number; oz: number }): void {
  if (!o.high) return;
  const { g, g0, ox, oz } = o;
  const gy = (x: number, z: number) => ctx.height.sample(x + ox, z + oz);
  /** A point on edge e: t metres along, `off` metres out, height y. */
  const P = (e: Edge, t: number, off: number, y: number): V3 => [e.ax + e.ex * t + e.nx * off, y, e.az + e.ez * t + e.nz * off];
  const inside = (e: Edge, t: number, y: number): V3 => P(e, t, -3, y);
  const quad = (e: Edge, t0: number, t1: number, o0: number, o1: number, y0: number, y1: number, c = FRAME) => m.poly([P(e, t0, o0, y0), P(e, t1, o1, y0), P(e, t1, o1, y1), P(e, t0, o0, y1)], c, inside(e, (t0 + t1) / 2, (y0 + y1) / 2));
  const slab = (e: Edge, t0: number, t1: number, o0: number, o1: number, y0: number, y1: number, c: typeof WHITE, down = false) =>
    m.poly([P(e, t0, o0, y0), P(e, t1, o0, y0), P(e, t1, o1, y1), P(e, t0, o1, y1)], c, [P(e, (t0 + t1) / 2, (o0 + o1) / 2, 0)[0], (y0 + y1) / 2 + (down ? 50 : -50), P(e, (t0 + t1) / 2, (o0 + o1) / 2, 0)[2]]);

  // (a) the west face: a deep white canopy over the glazed ground floor, sloping a little to its fascia, on slim columns
  const w = edges.find((e) => e.i === SPRING_WEST_EDGE);
  if (w) {
    const y0 = g0 + 4.9, y1 = g0 + 4.6, D = 4.4;
    slab(w, -0.4, w.L + 0.4, 0, D, y0 + 0.35, y1 + 0.35, WHITE);
    slab(w, -0.4, w.L + 0.4, 0, D, y0, y1, UNDER, true);
    quad(w, -0.4, w.L + 0.4, D, D, y1 - 0.45, y1 + 0.35, WHITE);
    for (const t of [-0.4, w.L + 0.4]) m.poly([P(w, t, 0, y0), P(w, t, D, y1 - 0.45), P(w, t, D, y1 + 0.35), P(w, t, 0, y0 + 0.35)], WHITE, inside(w, w.L / 2, y0));
    for (let t = 4; t < w.L - 2; t += 8.4) {
      const [cx, , cz] = P(w, t, D - 0.4, 0);
      m.lathe(cx, cz, [[0.13, gy(cx, cz) - 0.2], [0.13, y1 - 0.4]], 6, STEEL);
    }
    // door bays in the glazing every 21 m (frames and darker doors)
    for (let t = 10.5; t < w.L - 5; t += 21) {
      quad(w, t - 2.4, t + 2.4, 0.06, 0.06, g0, g0 + 2.7, DOOR);
      for (const a of [t - 2.5, t + 2.5]) quad(w, a - 0.12, a + 0.12, 0.08, 0.08, g - 0.2, g0 + 3.1, FRAME);
      quad(w, t - 2.6, t + 2.6, 0.08, 0.08, g0 + 2.7, g0 + 3.1, FRAME);
    }
  }

  // (b) the north-west entrance: a glazed portal in a white frame with a canopy, where the covered walk arrives
  const nw = edges.find((e) => e.i === SPRING_NW.edge);
  if (nw) {
    const c = nw.L - SPRING_NW.fromEnd, h = SPRING_NW.half, top = g0 + 8.6;
    quad(nw, c - h, c + h, 0.9, 0.9, g0, top, GLASS);
    for (const a of [c - h, c + h]) quad(nw, a, a, 0, 0.9, g - 0.4, top, FRAME);
    quad(nw, c - h, c + h, 0.92, 0.92, top - 1.8, top, FRAME);
    for (let k = 1; k < 6; k++) { const a = c - h + (2 * h * k) / 6; quad(nw, a - 0.05, a + 0.05, 0.94, 0.94, g0, top - 1.8, STEEL); }
    quad(nw, c - 2.2, c + 2.2, 0.95, 0.95, g0, g0 + 2.6, DOOR);
    const cy = g0 + 3.9;
    slab(nw, c - h - 0.5, c + h + 0.5, 0.9, 4.2, cy + 0.6, cy + 0.6, WHITE);
    slab(nw, c - h - 0.5, c + h + 0.5, 0.9, 4.2, cy, cy, UNDER, true);
    quad(nw, c - h - 0.5, c + h + 0.5, 4.2, 4.2, cy, cy + 0.6, WHITE);
    for (const a of [c - h - 0.5, c + h + 0.5]) quad(nw, a, a, 0.9, 4.2, cy, cy + 0.6, WHITE);
    // paving in front, down to the covered walk
    for (let k = 0; k < 4; k++) {
      const o0 = 0.9 + k * 2.5, o1 = o0 + 2.5;
      const v = (t: number, off: number): V3 => { const p = P(nw, t, off, 0); p[1] = gy(p[0], p[2]) + 0.06; return p; };
      m.poly([v(c - h, o0), v(c + h, o0), v(c + h, o1), v(c - h, o1)], k % 2 ? col(0xc8c0b0) : col(0xb0a898), [0, -1e4, 0]);
    }
  }

  // (c) car-park portals at the mapped parking entrances: a dark mouth in a concrete frame under a striped beam
  for (const p of SPRING_PORTALS) {
    const e = edges.find((q) => q.i === p.edge);
    if (!e) continue;
    const t0 = p.t - p.half, t1 = p.t + p.half, mouth = P(e, p.t, 1, 0), y = gy(mouth[0], mouth[2]);
    quad(e, t0, t1, 0.05, 0.05, y - 0.3, y + p.h, DARK);
    for (const a of [t0, t1]) quad(e, a - 0.4, a, 0.25, 0.25, y - 0.3, y + p.h + 0.9, CONCRETE);
    quad(e, t0 - 0.4, t1 + 0.4, 0.25, 0.25, y + p.h, y + p.h + 0.9, CONCRETE);
    for (let a = t0, k = 0; a < t1; a += 0.8, k++) quad(e, a, Math.min(t1, a + 0.8), 0.28, 0.28, y + p.h + 0.05, y + p.h + 0.35, k % 2 ? STRIPE_Y : STRIPE_K);
  }

  // (d) the covered walk: white sails on steel posts along the mapped footway to the north-west door. The underside is
  // wound to face down but keeps an upward normal, so it reads as sunlit fabric from below (the photograph's white sails)
  const under = (p0: V3, p1: V3, p2: V3) => {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    const ny = uz * vx - ux * vz; // y of (p1 - p0) x (p2 - p0)
    const [q1, q2] = ny < 0 ? [p1, p2] : [p2, p1];
    const i = m.buf.vert(p0[0], p0[1], p0[2], 0, 1, 0, SAIL_UNDER);
    m.buf.vert(q1[0], q1[1], q1[2], 0, 1, 0, SAIL_UNDER); m.buf.vert(q2[0], q2[1], q2[2], 0, 1, 0, SAIL_UNDER);
    m.buf.tri(i, i + 1, i + 2);
  };
  const pts: [number, number][] = [];
  for (let i = 0; i < SPRING_WALK.length; i += 2) pts.push([SPRING_WALK[i] - ox, SPRING_WALK[i + 1] - oz]);
  if (nw) { const d = P(nw, nw.L - SPRING_NW.fromEnd, 4.4, 0); pts.push([d[0], d[2]]); }
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az);
    if (L < 1) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L, vx = -uz, vz = ux, n = Math.max(1, Math.round(L / 7.5));
    for (let k = 0; k < n; k++) {
      const s0 = (L * k) / n, s1 = (L * (k + 1)) / n, sm = (s0 + s1) / 2;
      const at = (s: number, v: number) => [ax + ux * s + vx * v, az + uz * s + vz * v] as [number, number];
      const base = gy(...at(sm, 0));
      // a hypar sail: two low corners on the posts, two high corners between them, across the walk
      const c0 = at(s0, -1.9), c1 = at(s1, -1.9), c2 = at(s1, 1.9), c3 = at(s0, 1.9);
      const m1 = at(sm, -2.2), m2 = at(sm, 2.2);
      const pts3: V3[] = [[c0[0], base + 3.2, c0[1]], [m1[0], base + 3.9, m1[1]], [c1[0], base + 3.2, c1[1]], [c2[0], base + 3.9, c2[1]], [m2[0], base + 3.2, m2[1]], [c3[0], base + 3.9, c3[1]]];
      const ctr: V3 = [ax + ux * sm, base + 3.55, az + uz * sm];
      for (let j = 0; j < 6; j++) {
        const a = pts3[j], b = pts3[(j + 1) % 6];
        m.poly([ctr, a, b], SAIL, [ctr[0], ctr[1] - 5, ctr[2]]);
        under(ctr, a, b);
      }
      for (const [px, pz] of [c0, c3]) m.lathe(px, pz, [[0.09, gy(px, pz) - 0.2], [0.09, base + 3.9]], 6, STEEL);
    }
  }
}
