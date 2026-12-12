// Street fix round 4 (`springfix`): The Spring's main entrance on face 5, the frame of tour view 10, in place of N3-M2's
// flat portal: framed glass bays with mullions and transoms that have depth, a pair of sliding doors with a mat, the lit
// hall seen through the glass (floor, ceiling downlights, shopfronts as blocks of colour, standing figures), a soffit
// with panel joints and downlights under a fascia with thickness, jointed cladding, a forecourt paved out to the
// drop-off lane (tiles, courses, a border, a drainage grating) with bollards, benches, a bin, potted shrubs and round
// planters (their trees are the tree pass's, VegetationBuilder). Layout, flag and honesty labels: district/springFront.ts. All of it goes into the mall's
// own mesh (one draw call, the shared landmark material, vertex colours, a normal on every vertex).
import type * as THREE from 'three';
import type { BuildContext } from '../ChunkManager.ts';
import { Model, col, type V3 } from './kit.ts';
import { SPRING_PORTAL, type Face } from '../district/theSpring.ts';
import { SPRING_ENTRANCE, springFrontItems } from '../district/springFront.ts';

type C = THREE.Color;
const FRAME = col(0xf2f2ef), JOINT = col(0xc9ccce), MULL = col(0xc3c8cb), MULL_DARK = col(0x8c9194), STEEL = col(0xb4b9bc), DARK = col(0x2c2f32);
const CANOPY = col(0xf4f4f1), EDGE = col(0x9a9d9e), COPING = col(0xdcdfe0);
/** Reflective glass: a pane's foot and its head (the sky's reflection); the ones above the canopy stand in the sun. */
const PANE_LO = [col(0x5b737d), col(0x627b86), col(0x566e78)], PANE_HI = [col(0xa3bec9), col(0xacc6d0), col(0x9ab6c2)];
const UPPER_LO = [col(0x4a626c), col(0x526b76), col(0x455c66)], UPPER_HI = [col(0xa6c1cc), col(0xb1cad4), col(0x9cb8c4)];
/** The soffit: white panels lit off the paving below (the ground's share of the sky light), their joints, the downlights' trims and lenses. */
const SOFFIT = [col(0xeeeeea), col(0xe2e2de)], SOFFIT_JOINT = col(0x9a9a96), TRIM = col(0x77777a), LAMP = col(0xffffff);
/** The hall behind the glass, as the glass tints it. */
const TINT: [number, number, number] = [0.9, 0.95, 0.97];
const seen = (hex: number): C => { const c = col(hex); c.r *= TINT[0]; c.g *= TINT[1]; c.b *= TINT[2]; return c; };
const HALL = { floor: seen(0xe4dfd3), band: seen(0xcbc4b5), ceiling: seen(0xe6e4de), wall: seen(0xe9e5dc), pier: seen(0xf4f2ec), window: seen(0xf5ecd2), door: seen(0x8d8576), kiosk: seen(0xf0eee8) };
const SHOPS = [seen(0xc8553d), seen(0x2f7f86), seen(0xd9a441), seen(0x39486b), seen(0x8a4f7a)];
const CLOTHES = [seen(0x2f3a48), seen(0x8a3b3b), seen(0x49604f), seen(0x9c8a66), seen(0x3f3f46), seen(0xd8d2c4)], SKIN = [seen(0xc49a7a), seen(0x8f6a4e), seen(0xdcb898)];
const TROUSERS = [seen(0x2a2e36), seen(0x3b3f4a), seen(0x55524c)];
/** The forecourt: granite pavers in three near tones, a darker course, the joints, the grating, the mat. */
const TILE = [col(0xc6bfb1), col(0xbfb8aa), col(0xcbc4b7)], COURSE = col(0xa59e91), BORDER = col(0x8d867a), GROUT = col(0x77726a);
const GRATE = col(0x858a8d), SLOT = col(0x2b2e30), MAT = col(0x34373a), MAT_EDGE = col(0x25272a), SILL = col(0xa8acae);
const STONE = col(0xa8a399), STONE_LIP = col(0x8f8a80), SOIL = col(0x4a3b2c), TIMBER = col(0x9a6f47), TIMBER_2 = col(0x8a6140), POT = col(0x3c3e40);
const GREENS = [col(0x3d6e2c), col(0x4a7a30), col(0x35652a), col(0x56782c), col(0x6c8a34), col(0xa34a32)];
const hash = (i: number, j: number): number => { let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

export function springEntrance(m: Model, ctx: BuildContext, f: Face, o: { g: number; g0: number; ox: number; oz: number }): void {
  const P = SPRING_PORTAL, E = SPRING_ENTRANCE, { g, g0, ox, oz } = o, low = ctx.quality.name === 'low';
  /** A point of the entrance: `a` metres along the face from the portal's middle, `out` metres from the wall, height y. */
  const W = (a: number, out: number, y: number): V3 => [f.x - ox + f.ex * a + f.nx * out, y, f.z - oz + f.ez * a + f.nz * out];
  const gy = (a: number, out: number): number => ctx.height.sample(f.x + f.ex * a + f.nx * out, f.z + f.ez * a + f.nz * out);
  /** A polygon wound to face `toward`, every vertex with the normal `n` and its own colour. */
  const emit = (pts: V3[], cols: C | C[], n: V3, toward: V3): void => {
    let nx = 0, ny = 0, nz = 0, mx = 0, my = 0, mz = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]);
      mx += a[0]; my += a[1]; mz += a[2];
    }
    const k = pts.length, flip = nx * (toward[0] - mx / k) + ny * (toward[1] - my / k) + nz * (toward[2] - mz / k) < 0;
    const base = m.buf.count;
    pts.forEach((p, i) => m.buf.vert(p[0], p[1], p[2], n[0], n[1], n[2], Array.isArray(cols) ? cols[i] : cols));
    for (let i = 1; i < k - 1; i++) { if (flip) m.buf.tri(base, base + i + 1, base + i); else m.buf.tri(base, base + i, base + i + 1); }
  };
  const mid = (pts: V3[]): V3 => { const c: V3 = [0, 0, 0]; for (const p of pts) { c[0] += p[0] / pts.length; c[1] += p[1] / pts.length; c[2] += p[2] / pts.length; } return c; };
  /**
   * A surface of the hall that looks out through the glass (walls, shopfronts, figures): wound to face `toward`, its
   * normal the one that looks out at the street and a little up, so the whole hall is lit evenly. Ceilings look down
   * and half out: an upward normal (as the covered walk's sails have, springAround.ts) turns black at High, where the
   * ambient-occlusion pass reads a normal that points away from the surface's real face as a surface buried in its
   * neighbours, and a true downward one takes only the ground's brown share of the sky light. Half out, a white
   * ceiling is a light warm grey, which is what paving lit by the sun does to a soffit. Low has no such pass and less
   * light from below, so there the normal leans further out.
   */
  const NH: V3 = [f.nx * 0.944, 0.33, f.nz * 0.944];
  const lit = (pts: V3[], c: C, toward: V3): void => emit(pts, c, NH, toward);
  /** A floor of the hall: lit from above. */
  const litUp = (pts: V3[], c: C): void => emit(pts, c, [0, 1, 0], [pts[0][0], pts[0][1] + 1, pts[0][2]]);
  /** A ceiling or soffit, seen from below. */
  const ND: V3 = low ? [f.nx * 0.94, -0.34, f.nz * 0.94] : [f.nx * 0.707, -0.707, f.nz * 0.707];
  const litDown = (pts: V3[], c: C): void => emit(pts, c, ND, [pts[0][0], pts[0][1] - 1, pts[0][2]]);
  /** A square downlight under a ceiling at height y: a dark trim round a white lens. */
  const downlight = (a: number, out: number, y: number, r: number): void => {
    litDown([W(a - r, out - r, y - 0.008), W(a + r, out - r, y - 0.008), W(a + r, out + r, y - 0.008), W(a - r, out + r, y - 0.008)], TRIM);
    litDown([W(a - r * 0.68, out - r * 0.68, y - 0.014), W(a + r * 0.68, out - r * 0.68, y - 0.014), W(a + r * 0.68, out + r * 0.68, y - 0.014), W(a - r * 0.68, out + r * 0.68, y - 0.014)], LAMP);
  };
  const out3 = (p: V3, d = 1): V3 => [p[0] + f.nx * d, p[1], p[2] + f.nz * d];
  /** A vertical quad on the plane `out` metres from the wall, facing the street. */
  const wall = (a0: number, a1: number, out: number, y0: number, y1: number, c: C): void =>
    m.poly([W(a0, out, y0), W(a1, out, y0), W(a1, out, y1), W(a0, out, y1)], c, W((a0 + a1) / 2, out - 1, (y0 + y1) / 2));
  const litWall = (a0: number, a1: number, out: number, y0: number, y1: number, c: C): void => {
    const pts = [W(a0, out, y0), W(a1, out, y0), W(a1, out, y1), W(a0, out, y1)];
    lit(pts, c, out3(mid(pts)));
  };
  /** A glass pane with the sky's reflection growing toward its head (under the canopy it reflects the lit forecourt). */
  const pane = (a0: number, a1: number, out: number, y0: number, y1: number, lo: C, hi: C, n: V3 = [f.nx, 0, f.nz]): void => {
    const pts = [W(a0, out, y0), W(a1, out, y0), W(a1, out, y1), W(a0, out, y1)];
    emit(pts, [lo, lo, hi, hi], n, out3(mid(pts)));
  };
  /** A box in the entrance frame (no bottom; the back only when asked). */
  const bx = (a0: number, a1: number, o0: number, o1: number, y0: number, y1: number, c: C, top: C | null = c, back = false): void => {
    const ref = W((a0 + a1) / 2, (o0 + o1) / 2, (y0 + y1) / 2);
    m.poly([W(a0, o1, y0), W(a1, o1, y0), W(a1, o1, y1), W(a0, o1, y1)], c, ref);
    if (back) m.poly([W(a0, o0, y0), W(a1, o0, y0), W(a1, o0, y1), W(a0, o0, y1)], c, ref);
    m.poly([W(a0, o0, y0), W(a0, o1, y0), W(a0, o1, y1), W(a0, o0, y1)], c, ref);
    m.poly([W(a1, o0, y0), W(a1, o1, y0), W(a1, o1, y1), W(a1, o0, y1)], c, ref);
    if (top) m.poly([W(a0, o0, y1), W(a1, o0, y1), W(a1, o1, y1), W(a0, o1, y1)], top, ref);
  };
  /** A box of the hall behind the glass: its front, sides and top, all taking the sky's light. */
  const litBox = (a0: number, a1: number, o0: number, o1: number, y0: number, y1: number, c: C, top: C = c): void => {
    litWall(a0, a1, o1, y0, y1, c);
    for (const a of [a0, a1]) { const pts = [W(a, o0, y0), W(a, o1, y0), W(a, o1, y1), W(a, o0, y1)], q = mid(pts), s = a === a0 ? -1 : 1; emit(pts, c, [f.ex * s, 0, f.ez * s], [q[0] + f.ex * s, q[1], q[2] + f.ez * s]); }
    litUp([W(a0, o0, y1), W(a1, o0, y1), W(a1, o1, y1), W(a0, o1, y1)], top);
  };

  const H = P.half, top = g0 + P.top, cy = g0 + P.canopyY, cTop = cy + P.fascia, band = top - 2.4;
  const gd = gy(0, P.out + 0.4), yf = gd + 0.09, yb = Math.min(g, gd) - 0.4; // the threshold's ground, the hall's floor, the buried foot
  const A0 = -H + 0.75, bw = (2 * (H - 0.75)) / E.bays; // the glazed width between the white piers, one bay

  // --- the projecting portal: side returns, white piers, the head band with its panel joints ---
  for (const s of [-1, 1]) m.poly([W(s * H, 0, yb), W(s * H, P.out, yb), W(s * H, P.out, top), W(s * H, 0, top)], FRAME, W(0, 0.6, g0 + 4));
  wall(-H, H, P.out + 0.02, band, top, FRAME);
  for (const s of [-1, 1]) wall(s > 0 ? H - 0.75 : -H, s > 0 ? H : -H + 0.75, P.out + 0.03, yb, band, FRAME);
  for (let k = 1; k < E.bays; k++) wall(A0 + k * bw - 0.02, A0 + k * bw + 0.02, P.out + 0.035, band + 0.06, top - 0.06, JOINT);
  wall(-H + 0.06, H - 0.06, P.out + 0.035, band + 1.18, band + 1.22, JOINT);

  // --- the glazing over the canopy: panes with the sky in them, mullions and a transom standing proud ---
  const um = (cTop + band) / 2;
  for (let i = 0; i < E.bays; i++) {
    const h = hash(i, 5);
    pane(A0 + i * bw, A0 + (i + 1) * bw, P.out, cTop, um, UPPER_LO[h % 3], UPPER_HI[(h >>> 3) % 3]);
    pane(A0 + i * bw, A0 + (i + 1) * bw, P.out, um, band, UPPER_LO[(h >>> 5) % 3], UPPER_HI[(h >>> 7) % 3]);
    if (i > 0) bx(A0 + i * bw - 0.045, A0 + i * bw + 0.045, P.out, P.out + 0.13, cTop, band, MULL, null);
  }
  bx(A0, -A0, P.out, P.out + 0.11, um - 0.04, um + 0.04, MULL);

  // --- the hall behind the glass (the mall's wall is left open behind the portal, landmarks/theSpring.ts) ---
  const hw = E.hole, ob = P.out - E.depth, yc = cy - 0.06, up = (p: V3, d: number): V3 => [p[0], p[1] + d, p[2]];
  const floor = [W(-hw, ob, yf), W(hw, ob, yf), W(hw, P.out, yf), W(-hw, P.out, yf)];
  litUp(floor, HALL.floor);
  for (const d of [1.7, 4.1, 6.5]) litUp([W(-hw, P.out - d, yf + 0.005), W(hw, P.out - d, yf + 0.005), W(hw, P.out - d - 0.24, yf + 0.005), W(-hw, P.out - d - 0.24, yf + 0.005)], HALL.band);
  const ceil = [W(-hw, ob, yc), W(hw, ob, yc), W(hw, P.out, yc), W(-hw, P.out, yc)];
  litDown(ceil, HALL.ceiling);
  for (const d of low ? [1.3, 4.6] : [1.3, 3.8, 6.3]) for (let k = 0; k < 6; k++) downlight(-5 + k * 2, P.out - d, yc, 0.2);
  for (const s of [-1, 1]) {
    const q = [W(s * hw, ob, yf), W(s * hw, P.out, yf), W(s * hw, P.out, yc), W(s * hw, ob, yc)], c = mid(q), inward: V3 = [c[0] - f.ex * s, c[1], c[2] - f.ez * s], n: V3 = [-f.ex * s, 0, -f.ez * s];
    emit(q, HALL.wall, n, inward);
    // a poster on each side wall
    const p = [W(s * (hw - 0.02), ob + 2.2, yf + 0.9), W(s * (hw - 0.02), ob + 4.6, yf + 0.9), W(s * (hw - 0.02), ob + 4.6, yf + 2.5), W(s * (hw - 0.02), ob + 2.2, yf + 2.5)];
    emit(p, SHOPS[s > 0 ? 1 : 3], n, inward);
  }
  // the back of the hall: four shopfronts, each a lit window with goods, a doorway and a name band in its own colour
  const shops = 4, sw = (2 * hw) / shops;
  litWall(-hw, hw, ob, yf, yc, HALL.pier);
  for (let k = 0; k < shops; k++) {
    const a0 = -hw + k * sw + 0.14, a1 = a0 + sw - 0.28, h = hash(k, 11), door = (h & 1 ? a0 + 0.1 : a1 - 1.05);
    litWall(a0, a1, ob + 0.02, yf + 2.52, yf + 3.2, SHOPS[(k + (h >>> 4)) % SHOPS.length]);
    litWall(a0, a1, ob + 0.02, yf + 0.12, yf + 2.46, HALL.window);
    litWall(door, door + 0.95, ob + 0.03, yf, yf + 2.3, HALL.door);
    if (!low) for (let j = 0; j < 3; j++) {
      const ga = (h & 1 ? a0 + 1.3 : a0 + 0.2) + j * 0.5, gh = 0.9 + ((h >>> (6 + j * 3)) % 5) * 0.14;
      if (ga + 0.3 < a1) litWall(ga, ga + 0.3, ob + 0.035, yf + 0.3, yf + 0.3 + gh, CLOTHES[(h >>> (9 + j * 2)) % CLOTHES.length]);
    }
  }
  // a kiosk and people standing about (flat figures facing the doors)
  litBox(1.9, 3.3, P.out - 3.7, P.out - 2.9, yf, yf + 1.05, HALL.kiosk, SHOPS[0]);
  const people: [number, number][] = low ? [[-3.4, 1.9], [0.7, 2.6], [4.3, 1.5]] : [[-4.4, 5.2], [-3.4, 1.9], [-1.3, 4.4], [0.7, 2.6], [2.7, 4.6], [4.3, 1.5]];
  people.forEach(([a, d], i) => {
    const h = hash(i, 23), out = P.out - d, s = 0.94 + ((h >>> 3) % 9) * 0.012, y = (v: number) => yf + v * s, lean = ((h >>> 8) % 5 - 2) * 0.012;
    litWall(a - 0.12, a + 0.13, out, yf, y(0.84), TROUSERS[h % TROUSERS.length]);
    const body = [W(a - 0.17, out + 0.01, y(0.8)), W(a + 0.18, out + 0.01, y(0.8)), W(a + 0.23 + lean, out + 0.01, y(1.36)), W(a + lean, out + 0.01, y(1.47)), W(a - 0.22 + lean, out + 0.01, y(1.36))];
    lit(body, CLOTHES[(h >>> 5) % CLOTHES.length], out3(mid(body)));
    const head: V3[] = [];
    for (let k = 0; k < 6; k++) { const t = (k / 6) * Math.PI * 2; head.push(W(a + lean + Math.cos(t) * 0.1, out + 0.012, y(1.59) + Math.sin(t) * 0.125)); }
    lit(head, SKIN[(h >>> 11) % SKIN.length], out3(mid(head)));
  });

  // --- the ground-floor glazing: bays between mullions, a transom, reflective top lights, the sliding doors ---
  const yt = gd + E.transom, yd = gd + E.doorTop, doorBay = (i: number) => i === E.bays / 2 - 1 || i === E.bays / 2;
  for (let i = 0; i < E.bays; i++) {
    const a0 = A0 + i * bw, a1 = a0 + bw, h = hash(i, 3);
    pane(a0, a1, P.out, yt, cy, PANE_LO[h % 3], PANE_HI[(h >>> 3) % 3], NH);
    if (!doorBay(i)) bx(a0, a1, P.out - 0.02, P.out + 0.1, yb, yf + 0.14, MULL);
  }
  for (let i = 0; i <= E.bays; i++) {
    const a = A0 + i * bw, jamb = Math.abs(a) > 0.01 && Math.abs(Math.abs(a) - bw) < 0.01, hwm = jamb ? 0.08 : 0.045;
    if (Math.abs(a) < 0.01) continue; // the doors meet here
    bx(a - hwm, a + hwm, P.out - 0.02, P.out + (jamb ? 0.2 : 0.13), yb, cy, MULL, null);
  }
  bx(A0, -A0, P.out - 0.02, P.out + 0.12, yt - 0.045, yt + 0.045, MULL);
  bx(-0.045, 0.045, P.out - 0.02, P.out + 0.13, yt, cy, MULL, null);
  // the doors: a header with its sensor, two leaves with stiles and rails meeting in the middle, fixed side lights
  bx(-bw, bw, P.out - 0.04, P.out + 0.22, yd, yt - 0.04, MULL, MULL_DARK);
  bx(-0.2, 0.2, P.out + 0.22, P.out + 0.3, yd + 0.03, yd + 0.15, DARK);
  for (const s of [-1, 1]) {
    const e0 = s * 0.012, e1 = s * (bw - 0.34), lo = Math.min(e0, e1), hi = Math.max(e0, e1);
    for (const a of [lo + 0.03, hi - 0.03]) bx(a - 0.03, a + 0.03, P.out - 0.03, P.out + 0.03, yf, yd, MULL_DARK, null);
    bx(lo, hi, P.out - 0.03, P.out + 0.03, yf, yf + 0.13, MULL_DARK);
    bx(lo, hi, P.out - 0.03, P.out + 0.03, yd - 0.07, yd, MULL_DARK, null);
    // the safety marks across the glass at waist height
    if (!low) for (let k = 0; k < 5; k++) { const a = lo + 0.14 + (k * (hi - lo - 0.28)) / 4; wall(a - 0.05, a + 0.05, P.out + 0.004, gd + 1.02, gd + 1.12, COPING); }
  }
  // the threshold and the mat (on the paving outside)
  m.poly([W(-bw, P.out - 0.1, yf + 0.002), W(bw, P.out - 0.1, yf + 0.002), W(bw, P.out + 0.12, yf + 0.002), W(-bw, P.out + 0.12, yf + 0.002)], SILL);
  const ground = (a: number, out: number, lift: number): V3 => { const p = W(a, out, 0); p[1] = gy(a, out) + lift; return p; };
  m.poly([ground(-1.45, P.out + 0.12, 0.088), ground(1.45, P.out + 0.12, 0.088), ground(1.45, P.out + 1.62, 0.088), ground(-1.45, P.out + 1.62, 0.088)], MAT_EDGE);
  m.poly([ground(-1.37, P.out + 0.2, 0.094), ground(1.37, P.out + 0.2, 0.094), ground(1.37, P.out + 1.54, 0.094), ground(-1.37, P.out + 1.54, 0.094)], MAT);

  // --- the canopy: top, a soffit of panels with joints and downlights, a fascia with a coping and a drip edge, columns ---
  const C0 = -H - 0.6, C1 = H + 0.6, co = P.canopyOut, np = 8, pw = (C1 - C0) / np, rd = (co - P.out) / 2;
  m.poly([W(C0, P.out, cTop), W(C1, P.out, cTop), W(C1, co, cTop), W(C0, co, cTop)], CANOPY);
  for (let i = 0; i < np; i++) for (let j = 0; j < 2; j++) {
    const q = [W(C0 + i * pw, P.out + j * rd, cy), W(C0 + (i + 1) * pw, P.out + j * rd, cy), W(C0 + (i + 1) * pw, P.out + (j + 1) * rd, cy), W(C0 + i * pw, P.out + (j + 1) * rd, cy)];
    litDown(q, SOFFIT[(i + j) % 2]);
    if (low && j === 0 && i % 2) continue;
    downlight(C0 + (i + 0.5) * pw, P.out + (j + 0.5) * rd, cy, 0.19);
  }
  for (let i = 1; i < np; i++) litDown([W(C0 + i * pw - 0.018, P.out, cy - 0.005), W(C0 + i * pw + 0.018, P.out, cy - 0.005), W(C0 + i * pw + 0.018, co, cy - 0.005), W(C0 + i * pw - 0.018, co, cy - 0.005)], SOFFIT_JOINT);
  litDown([W(C0, P.out + rd - 0.018, cy - 0.005), W(C1, P.out + rd - 0.018, cy - 0.005), W(C1, P.out + rd + 0.018, cy - 0.005), W(C0, P.out + rd + 0.018, cy - 0.005)], SOFFIT_JOINT);
  wall(C0, C1, co, cy, cTop, CANOPY);
  wall(C0, C1, co + 0.012, cy, cy + 0.07, EDGE);
  wall(C0, C1, co + 0.012, cTop - 0.06, cTop, COPING);
  for (let i = 1; i < np; i++) wall(C0 + i * pw - 0.012, C0 + i * pw + 0.012, co + 0.01, cy + 0.07, cTop - 0.06, JOINT);
  for (const s of [-1, 1]) {
    const a = s > 0 ? C1 : C0;
    m.poly([W(a, P.out, cy), W(a, co, cy), W(a, co, cTop), W(a, P.out, cTop)], CANOPY, W(0, (P.out + co) / 2, cy + 0.5));
    const ca = s * (H - 0.8), cxz = W(ca, co - 0.5, 0), base = gy(ca, co - 0.5);
    m.lathe(cxz[0], cxz[2], [[0.16, base - 0.2], [0.16, cy - 0.24], [0.23, cy - 0.2], [0.23, cy]], 8, FRAME);
    bx(ca - 0.27, ca + 0.27, co - 0.77, co - 0.23, base - 0.1, base + 0.36, STONE, STONE_LIP, true);
  }

  // --- the forecourt, out to the drop-off lane: pavers over their joints, a darker course every fifth row and round
  // the edge, a grating at the canopy's drip line ---
  const fa = E.forecourtHalf, fo = E.forecourt, na = Math.round((2 * fa) / E.tile), no = Math.round((fo - P.out) / E.tile), wa = (2 * fa) / na, wo = (fo - P.out) / no, gap = 0.012;
  for (let i = 0; i < na; i += 5) for (let j = 0; j < no; j += 5) {
    const a0 = -fa + i * wa, a1 = Math.min(fa, a0 + 5 * wa), o0 = P.out + j * wo, o1 = Math.min(fo, o0 + 5 * wo);
    m.poly([ground(a0, o0, 0.045), ground(a1, o0, 0.045), ground(a1, o1, 0.045), ground(a0, o1, 0.045)], GROUT, [0, -1e4, 0]);
  }
  const g0x = co + 0.15, g1x = co + 0.45; // the grating's strip
  for (let i = 0; i < na; i++) for (let j = 0; j < no; j++) {
    const a0 = -fa + i * wa + gap, a1 = a0 + wa - 2 * gap, o0 = P.out + j * wo + gap, o1 = o0 + wo - 2 * gap, h = hash(i, j + 40);
    const c = i === 0 || i === na - 1 || j === no - 1 ? BORDER : j % 5 === 4 ? COURSE : TILE[h % 3];
    m.poly([ground(a0, o0, 0.07), ground(a1, o0, 0.07), ground(a1, o1, 0.07), ground(a0, o1, 0.07)], c, [0, -1e4, 0]);
  }
  for (let a = -fa; a < fa - 0.01; a += 3) m.poly([ground(a, g0x, 0.078), ground(Math.min(fa, a + 3), g0x, 0.078), ground(Math.min(fa, a + 3), g1x, 0.078), ground(a, g1x, 0.078)], GRATE, [0, -1e4, 0]);
  for (let a = -fa + 0.15, st = low ? 0.6 : 0.3; a < fa - 0.2; a += st) m.poly([ground(a, g0x + 0.04, 0.084), ground(a + st * 0.4, g0x + 0.04, 0.084), ground(a + st * 0.4, g1x - 0.04, 0.084), ground(a, g1x - 0.04, 0.084)], SLOT, [0, -1e4, 0]);

  // --- the furniture (district/springFront.ts places it; the collision world blocks it) ---
  springFrontItems().forEach((it, n) => {
    const y = gy(it.a, it.o) + 0.07, [cx, , cz] = W(it.a, it.o, 0);
    if (it.kind === 'bollard') {
      m.lathe(cx, cz, [[0.085, y - 0.1], [0.085, y + 0.7], [0.085, y + 0.8], [0.085, y + 0.88], [0.06, y + 0.9]], 6, (r) => (r === 1 ? DARK : STEEL), 0, false, true);
    } else if (it.kind === 'planter') {
      m.lathe(cx, cz, [[0.9, y - 0.1], [0.95, y + 0.42], [0.95, y + 0.5], [0.84, y + 0.5], [0.84, y + 0.43]], 12, (r) => (r === 1 || r === 2 ? STONE_LIP : STONE));
      const soil: V3[] = [];
      for (let k = 0; k < 12; k++) { const t = (k / 12) * Math.PI * 2; soil.push([cx + Math.cos(t) * 0.84, y + 0.43, cz + Math.sin(t) * 0.84]); }
      m.poly(soil, SOIL);
      const ns = low ? 4 : 6;
      for (let k = 0; k < ns; k++) {
        const t = (k / ns) * Math.PI * 2 + n, h = hash(n, k + 60), r = 0.27 + (h % 5) * 0.02, sx = cx + Math.cos(t) * 0.5, sz = cz + Math.sin(t) * 0.5, tone = GREENS[(h >>> 4) % GREENS.length], dark = tone.clone().multiplyScalar(0.72);
        m.lathe(sx, sz, [[r * 0.9, y + 0.42], [r, y + 0.6], [r * 0.72, y + 0.76], [0, y + 0.84]], 6, (ring) => (ring === 0 ? dark : tone), t);
      }
    } else if (it.kind === 'bench') {
      // u along the bench, v from the seat's front (-) to its back (+): along and across the face, or turned across it
      const L = Math.max(it.ha, it.ho), bb = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, c: C, top: C | null): void => {
        if (!it.faces) return bx(it.a + u0, it.a + u1, it.o + v0, it.o + v1, y0, y1, c, top, true);
        const p = it.a - it.faces * v0, q = it.a - it.faces * v1;
        bx(Math.min(p, q), Math.max(p, q), it.o + u0, it.o + u1, y0, y1, c, top, true);
      };
      for (const u of [-0.68, 0.68]) bb(u - 0.04, u + 0.04, -0.2, 0.22, y, y + 0.4, DARK, null);
      for (let k = 0; k < 3; k++) bb(-L, L, -0.24 + k * 0.155, -0.24 + k * 0.155 + 0.135, y + 0.4, y + 0.45, k % 2 ? TIMBER_2 : TIMBER, k % 2 ? TIMBER_2 : TIMBER);
      for (let k = 0; k < 2; k++) bb(-L, L, 0.2, 0.24, y + 0.56 + k * 0.17, y + 0.69 + k * 0.17, k ? TIMBER : TIMBER_2, TIMBER);
      for (const u of [-0.68, 0.68]) bb(u - 0.03, u + 0.03, 0.19, 0.25, y + 0.4, y + 0.86, DARK, DARK);
    } else if (it.kind === 'bin') {
      m.lathe(cx, cz, [[0.24, y], [0.27, y + 0.66], [0.27, y + 0.76], [0.2, y + 0.86]], 8, (r) => (r === 1 ? DARK : STEEL), 0, false, true);
    } else {
      bx(it.a - 0.3, it.a + 0.3, it.o - 0.3, it.o + 0.3, y, y + 0.5, POT, SOIL, true);
      const tone = GREENS[n % 4], dark = tone.clone().multiplyScalar(0.7);
      m.lathe(cx, cz, [[0.2, y + 0.5], [0.34, y + 0.68], [0.37, y + 0.88], [0.28, y + 1.08], [0, y + 1.2]], 7, (r) => (r < 1 ? dark : tone), n);
    }
  });
}
