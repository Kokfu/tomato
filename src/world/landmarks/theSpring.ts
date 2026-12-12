// N3-M2: The Spring Shopping Mall (OSM way 166091377) as a model fitted to its mapped outline: the panel-clad box with
// ribbon windows, the canopy over a glazed ground floor on its long faces, and an entrance with a forecourt on face 5,
// the face the tour camera looks at. What is verified and what is approximate: district/theSpring.ts.
// Registered only with `?places=1` (landmarks/index.ts); `?places=0` keeps the generic mall of N1-M3.
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { CHUNK_SIZE } from '../config.ts';
import { Model, col, findBuilding, fitFootprint, type V3 } from './kit.ts';
import { SPRING_FACE, SPRING_FLOORS, SPRING_ID, SPRING_PORTAL, springFace } from '../district/theSpring.ts';
import { SPRING_S3A, springAllRound } from '../district/malls.ts';
import { SPRING_ENTRANCE, springFixEnabled } from '../district/springFront.ts';
import { springAround } from './springAround.ts';
import { springEntrance } from './springFront.ts';

const PANEL = col(0xe7e9ea), PANEL_2 = col(0xd5d8da), RIBBON = col(0x2d343a), GLASS = col(0x58707c), ROOF = col(0xa8aaa8);
const CANOPY = col(0xf4f4f1), CANOPY_UNDER = col(0xdadcda), FRAME = col(0xf2f2ef), DOOR = col(0x6d8a96), PAVE = col(0xc8c0b0), PAVE_2 = col(0xa69f92);
const PLANTER = col(0x8f8a80), SHRUB = col(0x4f7f3c);

export const buildTheSpring: LandmarkBuilder = ({ data, ctx }) => {
  const b = findBuilding(data, [SPRING_ID]);
  if (!b) return null;
  const high = ctx.detail === 'high';
  const fp = fitFootprint(b, data, ctx);
  const m = new Model().world();
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  // S3a: 20.1 m to the parapet with taller storeys (district/malls.ts SPRING_S3A); N3-M2 drew S2's 14.2 m
  const s3a = springAllRound(), FLOORS = s3a ? SPRING_S3A.floors : SPRING_FLOORS;
  const loc = fp.ring, n = loc.length / 2, g = fp.gMin, g0 = Math.max(g, fp.gMean), top = g0 + (s3a ? SPRING_S3A.roof : fp.h);
  let a2 = 0;
  for (let i = 0, j = n - 1; i < n; j = i, i++) a2 += loc[j * 2] * loc[i * 2 + 1] - loc[i * 2] * loc[j * 2 + 1];
  const s = a2 > 0 ? -1 : 1;
  /** Each edge: start, unit direction, outward normal, length. */
  const edges = [...Array(n).keys()].map((i) => {
    const j = (i + 1) % n, ax = loc[i * 2], az = loc[i * 2 + 1], L = Math.hypot(loc[j * 2] - ax, loc[j * 2 + 1] - az);
    const ex = (loc[j * 2] - ax) / L, ez = (loc[j * 2 + 1] - az) / L;
    return { i, ax, az, ex, ez, nx: -ez * s, nz: ex * s, L };
  });
  /** A vertical quad on edge e from t0 to t1 metres along it, `off` metres outward, y0..y1. */
  const face = (e: (typeof edges)[number], t0: number, t1: number, off: number, y0: number, y1: number, c = PANEL) => {
    const p = (t: number, y: number): V3 => [e.ax + e.ex * t + e.nx * off, y, e.az + e.ez * t + e.nz * off];
    m.poly([p(t0, y0), p(t1, y0), p(t1, y1), p(t0, y1)], c, [e.ax + e.ex * (t0 + t1) / 2 - e.nx, (y0 + y1) / 2, e.az + e.ez * (t0 + t1) / 2 - e.nz]);
  };
  const main = (e: (typeof edges)[number]) => e.L >= 40;
  // street fix round 4 (`springfix`): the entrance on face 5 is landmarks/springFront.ts's, with the hall seen through it
  const f = springFace(data), fix = springFixEnabled() && !!f;
  for (const e of edges) {
    if (e.L < 0.05) continue;
    // ground floor: glazing under a canopy on the long faces, panels elsewhere; panels above; the parapet
    if (main(e) && high) {
      if (fix && e.i === SPRING_FACE.edge) {
        // (the wall is left open behind the portal, up to the hall's ceiling)
        const tc = e.L * SPRING_FACE.at, hh = SPRING_ENTRANCE.hole;
        face(e, 0, tc - hh, 0, g - 0.6, g0 + FLOORS[1] - 0.3, GLASS);
        face(e, tc + hh, e.L, 0, g - 0.6, g0 + FLOORS[1] - 0.3, GLASS);
        face(e, tc - hh, tc + hh, 0, g0 + SPRING_PORTAL.canopyY - 0.06, g0 + FLOORS[1] - 0.3, GLASS);
      } else face(e, 0, e.L, 0, g - 0.6, g0 + FLOORS[1] - 0.3, GLASS);
      face(e, 0, e.L, 0, g0 + FLOORS[1] - 0.3, top + 0.9);
      const q = (t: number, o: number, y: number): V3 => [e.ax + e.ex * t + e.nx * o, y, e.az + e.ez * t + e.nz * o];
      const cy = g0 + FLOORS[1] - 0.5;
      if (!(s3a && e.i === 24)) { // (S3a: the west face's canopy is the photograph's deeper one, springAround)
        m.poly([q(0, 0, cy + 0.3), q(e.L, 0, cy + 0.3), q(e.L, 3, cy + 0.3), q(0, 3, cy + 0.3)], CANOPY);
        m.poly([q(0, 0, cy), q(e.L, 0, cy), q(e.L, 3, cy), q(0, 3, cy)], CANOPY_UNDER, [e.ax + e.ex * e.L / 2 + e.nx * 1.5, cy + 1, e.az + e.ez * e.L / 2 + e.nz * 1.5]);
        face(e, 0, e.L, 3, cy, cy + 0.3, CANOPY);
      }
    } else face(e, 0, e.L, 0, g - 0.6, top + 0.9);
    // thin dark ribbon windows below each upper floor line, and the panel joints between them
    // (S3a: the photograph's ribbons sit at the floor lines)
    for (const f of FLOORS.slice(1)) face(e, 0, e.L, 0.04, g0 + f + (s3a ? -0.15 : 1.6), g0 + f + (s3a ? 0.55 : 2.1), RIBBON);
    if (high && e.L >= 12) for (let t = 3.2; t < e.L - 1; t += 3.2) face(e, t - 0.04, t + 0.04, 0.03, g0 + FLOORS[1] + 0.2, top + 0.6, PANEL_2);
  }
  m.cap(loc, [], top, ROOF);
  if (s3a) springAround(m, data, ctx, edges, { g, g0, top, high, ox, oz });
  // the entrance on face 5: a projecting glazed portal in a white frame, a deep canopy on two columns, doors, a forecourt
  if (f && high && fix) springEntrance(m, ctx, f, { g, g0, ox, oz });
  else if (f && high) {
    const P = SPRING_PORTAL, W = (a: number, o: number, y: number): V3 => [f.x - ox + f.ex * a + f.nx * o, y, f.z - oz + f.ez * a + f.nz * o];
    const inner: V3 = [f.x - ox - f.nx * 2, g0 + 3, f.z - oz - f.nz * 2];
    const quad = (a0: number, a1: number, o0: number, o1: number, y0: number, y1: number, c = FRAME) => m.poly([W(a0, o0, y0), W(a1, o1, y0), W(a1, o1, y1), W(a0, o0, y1)], c, inner);
    const slab = (a0: number, a1: number, o0: number, o1: number, y: number, c = FRAME) => m.poly([W(a0, o0, y), W(a1, o0, y), W(a1, o1, y), W(a0, o1, y)], c);
    quad(-P.half, P.half, P.out, P.out, g0, g0 + P.top, GLASS);
    for (const a of [-P.half, P.half]) quad(a, a, 0, P.out, g - 0.4, g0 + P.top, FRAME);
    quad(-P.half, P.half, P.out + 0.02, P.out + 0.02, g0 + P.top - 2.4, g0 + P.top, FRAME);
    for (const a of [-P.half, -P.half + 0.5, P.half - 0.5, P.half]) quad(a - 0.25, a + 0.25, P.out + 0.03, P.out + 0.03, g0, g0 + P.top - 2.4, FRAME);
    for (let k = 1; k < 8; k++) { const a = -P.half + (2 * P.half * k) / 8; quad(a - 0.05, a + 0.05, P.out + 0.04, P.out + 0.04, g0, g0 + P.top - 2.4, PANEL_2); }
    quad(-2.6, 2.6, P.out + 0.05, P.out + 0.05, g0, g0 + 2.6, DOOR);
    slab(-P.half - 0.6, P.half + 0.6, P.out, P.canopyOut, g0 + P.canopyY + P.fascia, CANOPY);
    slab(-P.half - 0.6, P.half + 0.6, P.out, P.canopyOut, g0 + P.canopyY, CANOPY_UNDER);
    quad(-P.half - 0.6, P.half + 0.6, P.canopyOut, P.canopyOut, g0 + P.canopyY, g0 + P.canopyY + P.fascia, CANOPY);
    for (const a of [-P.half - 0.6, P.half + 0.6]) quad(a, a, P.out, P.canopyOut, g0 + P.canopyY, g0 + P.canopyY + P.fascia, CANOPY);
    for (const a of [-P.half + 0.8, P.half - 0.8]) {
      const [cx, , cz] = W(a, P.canopyOut - 0.5, 0);
      m.lathe(cx, cz, [[0.16, ctx.height.sample(cx + ox, cz + oz) - 0.2], [0.16, g0 + P.canopyY]], 8, FRAME);
    }
    // forecourt and a path to the road, laid on the ground
    const pave = (a0: number, a1: number, o0: number, o1: number, c: typeof PAVE) => {
      const v = (a: number, o: number): V3 => { const p = W(a, o, 0); p[1] = ctx.height.sample(p[0] + ox, p[2] + oz) + 0.06; return p; };
      m.poly([v(a0, o0), v(a1, o0), v(a1, o1), v(a0, o1)], c, [0, -1e4, 0]);
    };
    for (let k = 0; k < 6; k++) { const a0 = -P.forecourtHalf + (2 * P.forecourtHalf * k) / 6, a1 = a0 + (2 * P.forecourtHalf) / 6; pave(a0, a1, P.out, P.forecourt, k % 2 ? PAVE : PAVE_2); }
    // planters with shrubs either side of the forecourt (the photograph's forecourt planting, placed by rule)
    for (const a of [-P.forecourtHalf + 1.4, P.forecourtHalf - 1.4]) {
      const [cx, , cz] = W(a, P.forecourt - 1.6, 0), y = ctx.height.sample(cx + ox, cz + oz);
      m.box(cx - 1, cx + 1, cz - 1, cz + 1, y - 0.2, y + 0.55, PLANTER);
      m.box(cx - 0.85, cx + 0.85, cz - 0.85, cz + 0.85, y + 0.55, y + 1.05, SHRUB);
    }
    // the path runs out until it meets a mapped carriageway (at most 24 m)
    const onRoad = (o: number) => {
      const [x, , z] = W(0, o, 0);
      return data.roads.some((r) => {
        if (r.f & 2) return false;
        const hw = r.w / 200 + 0.3;
        for (let i = 2; i < r.p.length; i += 2) {
          const ax = r.p[i - 2] / 100, az = r.p[i - 1] / 100, dx = r.p[i] / 100 - ax, dz = r.p[i + 1] / 100 - az, l2 = dx * dx + dz * dz;
          const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
          if (Math.hypot(x - ax - dx * t, z - az - dz * t) < hw) return true;
        }
        return false;
      });
    };
    for (let o = P.forecourt; o < P.forecourt + 24 && !onRoad(o + 1); o += 2) pave(-2.2, 2.2, o, o + 2, PAVE);
  }
  return m.mesh(ctx, 'the-spring');
};
