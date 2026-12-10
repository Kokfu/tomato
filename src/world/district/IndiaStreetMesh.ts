import * as THREE from 'three';
import { getFlags } from '../../flags.ts';
import { GB_SIGN, gbEnabled } from './gambier.ts';
import { gambierSign } from './GambierRow.ts';
import { CHUNK_SIZE } from '../config.ts';
import type { ChunkData } from '../types.ts';
import type { GeoBuf } from '../Materials.ts';
import type { BuildContext } from '../ChunkManager.ts';
import { edgeOutward, hash3 } from '../arch/frontage.ts';
import { m5Enabled } from './m5.ts';
import { indiaFixEnabled } from './streetfix.ts';
import {
  CANOPY_EAVES, CANOPY_INSET, CANOPY_LIFT, CANOPY_RISE, CANOPY_WEST, GATE_HALF, GATE_PIER_R, GATE_S, INDIA_KEY, INDIA_LENGTH, INDIA_SOUTH, POST_R,
  gambierParked, indiaFronts, indiaGate, indiaPosts, indiaSpine, indiaStalls,
} from './indiaStreet.ts';
import type { Parked, SpineNode, Stall } from './indiaStreet.ts';

// N1-M5 meshes of India Street and Jalan Gambier (see indiaStreet.ts for what is real and what is approximate).
// Everything goes into meshes the chunk already has: the paving road layer, the lane-marking mesh (the canopy
// fabric: unlit, so it reads as cloth with the daylight coming through, and it throws no shadow) and the structure
// mesh (steel, stalls, awnings, flags, parked cars). No new draw call, material or shader program.

const c = new THREE.Color();
const UP: [number, number, number] = [0, 1, 0];
// Paving tints (multiplied by the paving photograph and its joints in the shader).
const CREAM = 0xd9cfb6, GREY = 0xa39e94, DARK = 0x6b675f;
const STEEL = 0xe9e9e4, CLOTH = [0xe2574c, 0x3d7fc9, 0xf2c53d, 0x4fae6d, 0xe98ab0, 0xf4f1e8, 0x7b58b0, 0xef8f3a, 0x2f9f9c, 0x243a6b];
/** Car paint, weighted as Kuching's car parks are: white and silver most, then grey and black, a few colours. */
const CAR_PAINT = [0xe8e8e4, 0xb9bcc0, 0x6d7176, 0x2a2c30, 0xa3262a, 0x2c4f8a, 0xc9b99a, 0xe8e8e4, 0x8d9499, 0x3f5d48, 0xeeeeea, 0xc4c7ca, 0xe4e3de];
const PARK_PAINT = [0xecebe6, 0xc6c8c9, 0x888c90, 0xf1f0ea, 0xb5b9bd, 0x46494c, 0xd9dad6, 0x74797d, 0x292b2e, 0xa8adb0, 0xb03b37, 0x2d4059, 0x622e38, 0xe3e2dc];
const KAPCAI_PAINT = [0xb3262b, 0x1f3f8f, 0x202226, 0xe8e6df, 0x1d6b4a];

export function isIndiaChunk(data: { cx: number; cz: number }): boolean { return m5Enabled() && `${data.cx}_${data.cz}` === INDIA_KEY; }

/** Sets the colour that `box` and `quad` write (for the other N1-M5 mesh builders that reuse them). */
export function paint(hex: number, k = 1): void { c.setHex(hex).multiplyScalar(k); }

/** Box on the ground frame (tx, tz): half length ha along it, half width hb across; sides and a top. Chunk-local. */
export function box(buf: GeoBuf, x: number, z: number, tx: number, tz: number, ha: number, hb: number, y0: number, y1: number, top = true): void {
  const p = (a: number, b: number): [number, number] => [x + tx * ha * a - tz * hb * b, z + tz * ha * a + tx * hb * b];
  const side = (a: [number, number], b: [number, number], nx: number, nz: number) => {
    const i0 = buf.vert(a[0], y0, a[1], nx, 0, nz, c), i1 = buf.vert(b[0], y0, b[1], nx, 0, nz, c), i2 = buf.vert(b[0], y1, b[1], nx, 0, nz, c), i3 = buf.vert(a[0], y1, a[1], nx, 0, nz, c);
    buf.tri(i0, i1, i2); buf.tri(i0, i2, i3);
  };
  const A = p(-1, -1), B = p(1, -1), C = p(1, 1), D = p(-1, 1);
  side(A, B, tz, -tx); side(B, C, tx, tz); side(C, D, -tz, tx); side(D, A, -tx, -tz);
  if (!top) return;
  const i0 = buf.vert(A[0], y1, A[1], ...UP, c), i1 = buf.vert(B[0], y1, B[1], ...UP, c), i2 = buf.vert(C[0], y1, C[1], ...UP, c), i3 = buf.vert(D[0], y1, D[1], ...UP, c);
  buf.tri(i0, i2, i1); buf.tri(i0, i3, i2);
}
/** Free quad a-b-d-e with one normal (the structure mesh is double sided). */
export function quad(buf: GeoBuf, a: number[], b: number[], d: number[], e: number[], n: number[]): void {
  const i0 = buf.vert(a[0], a[1], a[2], n[0], n[1], n[2], c), i1 = buf.vert(b[0], b[1], b[2], n[0], n[1], n[2], c);
  const i2 = buf.vert(d[0], d[1], d[2], n[0], n[1], n[2], c), i3 = buf.vert(e[0], e[1], e[2], n[0], n[1], n[2], c);
  buf.tri(i0, i1, i2); buf.tri(i0, i2, i3);
}

/** Diamond-pattern tile paving between the two frontages, laid on the terrain into the paving road layer. */
function paving(buf: GeoBuf, ox: number, oz: number, ctx: BuildContext): void {
  const sp = indiaSpine();
  type P = [number, number];
  const B = 0.55, LIFT = 0.07, HEART = 0.4;
  const at = (n: SpineNode, d: number): P => [n.x + n.nx * d, n.z + n.nz * d];
  const mix = (p: P, q: P, t: number): P => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const v = (p: P) => buf.vert(p[0] - ox, ctx.height.sample(p[0], p[1]) + LIFT, p[1] - oz, ...UP, c);
  const tri = (hex: number, p: P, q: P, r: P) => { c.setHex(hex); buf.triUp(v(p), v(q), v(r)); };
  const quad4 = (hex: number, p: P, q: P, r: P, s: P) => { c.setHex(hex); const i0 = v(p), i1 = v(q), i2 = v(r), i3 = v(s); buf.triUp(i0, i1, i2); buf.triUp(i0, i2, i3); };
  for (let i = 1; i < sp.length; i++) {
    const a = sp[i - 1], b = sp[i];
    // dark bands along both frontages
    quad4(DARK, at(a, 0), at(a, B), at(b, B), at(b, 0));
    quad4(DARK, at(a, a.w - B), at(a, a.w), at(b, b.w), at(b, b.w - B));
    // The field: one grey diamond with a cream heart per two cells (6 m), built quarter by quarter so that no
    // triangle spans the street. q is the node on the bay's middle line, p the node on the bay line.
    const [p, q] = i % 2 === 1 ? [a, b] : [b, a];
    for (const half of [0, 1]) {
      const pE = at(p, half ? p.w - B : B), qE = at(q, half ? q.w - B : B), pM = at(p, p.w / 2), qM = at(q, q.w / 2);
      const h1 = mix(qM, pM, HEART), h2 = mix(qM, qE, HEART);
      tri(CREAM, pE, qE, pM);
      quad4(GREY, pM, h1, h2, qE);
      tri(CREAM, h1, qM, h2);
    }
  }
  // the west mouth, beyond the first node (towards Jalan Gambier and Jalan Power): plain cream
  const a = sp[0];
  quad4(CREAM, [a.x, a.z], [-208.2, -163.8], INDIA_SOUTH[0], at(a, a.w));
}

/** The canopy: white steel columns with branching arms down the middle of the street, fabric vault above. */
function canopy(solid: GeoBuf, fabric: GeoBuf, ox: number, oz: number, ctx: BuildContext, low: boolean): void {
  // Street fix 7: a flat deck of hexagon panes, a little higher, that runs on west past the gateway and ends in a raised lip.
  const fix = indiaFixEnabled(), rise = fix ? 0 : CANOPY_RISE;
  let sp = indiaSpine().filter((n) => n.s >= (fix ? -0.01 : CANOPY_INSET - 0.01) && n.s <= INDIA_LENGTH - CANOPY_INSET + 0.01);
  if (fix) {
    const a = sp[0], ext: SpineNode[] = [];
    for (let s = CANOPY_WEST; s < -0.5; s += 3) ext.push({ ...a, s, x: a.x + a.tx * s, z: a.z + a.tz * s });
    sp = [...ext, ...sp];
  }
  const eaves = (n: { s: number }) => CANOPY_EAVES + (fix ? CANOPY_LIFT + Math.max(0, GATE_S - 2 - n.s) * 0.4 : 0);
  const half = (n: SpineNode) => Math.min(n.w / 2 - 0.8, 6.4);
  const gy = (n: SpineNode) => ctx.height.sample(n.x + n.nx * n.w / 2, n.z + n.nz * n.w / 2);
  const SEG = low ? 3 : 4;
  // cross-section point k of SEG at node n: a shallow vault
  const P = (n: SpineNode, k: number): [number, number, number] => {
    const u = (k / SEG) * 2 - 1, d = n.w / 2 + u * half(n);
    return [n.x + n.nx * d - ox, gy(n) + eaves(n) + rise * (1 - u * u), n.z + n.nz * d - oz];
  };
  for (let i = 1; i < sp.length; i++) {
    const a = sp[i - 1], b = sp[i];
    if (fix) {
      // the white frame, seen between the panes from below: one pale sheet just above them (higher over the raised
      // lip, where a pane that spans the fold would otherwise cut through it)
      c.setHex(0xf0f4ec);
      const up = (n: SpineNode) => (n.s < GATE_S + 4 ? 0.34 : 0.07);
      const q = [[P(a, 0), up(a)], [P(a, SEG), up(a)], [P(b, SEG), up(b)], [P(b, 0), up(b)]].map(([p, d]) => fabric.vert((p as number[])[0], (p as number[])[1] + (d as number), (p as number[])[2], ...UP, c));
      fabric.tri(q[0], q[1], q[2]); fabric.tri(q[0], q[2], q[3]); fabric.tri(q[0], q[2], q[1]); fabric.tri(q[0], q[3], q[2]);
    } else for (let k = 0; k < SEG; k++) {
      // panels of white and pale yellow cloth, a little darker towards the eaves
      const tone = 0.9 + 0.1 * (1 - Math.abs((k + 0.5) / SEG * 2 - 1));
      c.setHex(i % 4 === 0 ? 0xf5ebba : 0xfbfaf4).multiplyScalar(tone);
      const p0 = P(a, k), p1 = P(a, k + 1), p2 = P(b, k + 1), p3 = P(b, k);
      const i0 = fabric.vert(...p0, ...UP, c), i1 = fabric.vert(...p1, ...UP, c), i2 = fabric.vert(...p2, ...UP, c), i3 = fabric.vert(...p3, ...UP, c);
      fabric.tri(i0, i1, i2); fabric.tri(i0, i2, i3); fabric.tri(i0, i2, i1); fabric.tri(i0, i3, i2);
    }
    // steel: an eaves tube each side and a ridge tube
    c.setHex(STEEL).multiplyScalar(0.92);
    for (const k of [0, Math.floor(SEG / 2), SEG]) {
      const p = P(a, k), q = P(b, k), y = -0.16;
      quad(solid, [p[0], p[1] + y, p[2]], [q[0], q[1] + y, q[2]], [q[0], q[1] - 0.02, q[2]], [p[0], p[1] - 0.02, p[2]], [a.nx, 0, a.nz]);
    }
    // an arched rib across the street every 6 m bay
    if (i % 2 === 0) for (let k = 0; k < SEG; k++) {
      const p = P(b, k), q = P(b, k + 1);
      quad(solid, [p[0], p[1] - 0.2, p[2]], [q[0], q[1] - 0.2, q[2]], [q[0], q[1] - 0.02, q[2]], [p[0], p[1] - 0.02, p[2]], [b.tx, 0, b.tz]);
    }
  }
  if (fix) {
    // Hexagon panes of pale green sheet, a few yellow, green and dark ones among them (oldtown-india-04): columns of
    // hexagons along the street, points across it, the two edge columns cut in half. (s, u): station, -1..1 across.
    const s0 = sp[0].s, s1 = sp[sp.length - 1].s, cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    const M = (s: number, u: number): [number, number, number] => {
      let i = 1;
      while (i < sp.length - 1 && sp[i].s < s) i++;
      const a = sp[i - 1], b = sp[i], f = cl((s - a.s) / (b.s - a.s), 0, 1), da = a.w / 2 + u * half(a), db = b.w / 2 + u * half(b);
      const L = (p: number, q: number) => p + (q - p) * f;
      return [L(a.x + a.nx * da, b.x + b.nx * db) - ox, L(gy(a) + eaves(a), gy(b) + eaves(b)), L(a.z + a.nz * da, b.z + b.nz * db) - oz];
    };
    const NC = low ? 4 : 6, hA = low ? 2.3 : 1.15, R = 2 / NC / 1.5, G = 0.93;
    for (let j = 0; j <= NC; j++) {
      const uc = -1 + (2 * j) / NC;
      for (let sc = s0 + (j % 2 ? hA : 0); sc < s1 + hA; sc += 2 * hA) {
        const hk = hash3(j, Math.round((sc - s0) / hA), 77), pick = j > 0 && j < NC ? hk % 100 : 99;
        c.setHex(pick < 6 ? 0xd8c54c : pick < 12 ? 0x4d9a58 : pick < 18 ? 0x2e4034 : 0xd0e6c8).multiplyScalar(0.93 + ((hk >>> 8) % 8) * 0.01);
        const v = [[-hA, -R / 2], [-hA, R / 2], [0, R], [hA, R / 2], [hA, -R / 2], [0, -R]].map(([ds, du]) => fabric.vert(...M(cl(sc + ds * G, s0, s1), cl(uc + du * G, -0.985, 0.985)), ...UP, c));
        for (let k = 1; k < 5; k++) { fabric.tri(v[0], v[k], v[k + 1]); fabric.tri(v[0], v[k + 1], v[k]); }
      }
    }
  }
  // columns: hexagonal shaft, branching arms up to the vault, a collar
  const all = indiaSpine();
  for (const p of indiaPosts()) {
    const n = all.reduce((m, q) => (Math.abs(q.s - p.s) < Math.abs(m.s - p.s) ? q : m));
    const y0 = ctx.height.sample(p.x, p.z), top = eaves(p), yTop = y0 + top + rise - 0.1, yArm = y0 + 6.4, lx = p.x - ox, lz = p.z - oz;
    const N = 6;
    for (let k = 0; k < N; k++) {
      const u0 = (k / N) * Math.PI * 2, u1 = ((k + 1) / N) * Math.PI * 2, um = (u0 + u1) / 2;
      c.setHex(STEEL).multiplyScalar(0.9 + 0.1 * Math.cos(um - 0.8));
      quad(solid, [lx + Math.cos(u0) * POST_R, y0, lz + Math.sin(u0) * POST_R], [lx + Math.cos(u1) * POST_R, y0, lz + Math.sin(u1) * POST_R],
        [lx + Math.cos(u1) * POST_R * 0.8, yTop, lz + Math.sin(u1) * POST_R * 0.8], [lx + Math.cos(u0) * POST_R * 0.8, yTop, lz + Math.sin(u0) * POST_R * 0.8], [Math.cos(um), 0, Math.sin(um)]);
    }
    c.setHex(STEEL).multiplyScalar(0.82);
    box(solid, lx, lz, n.tx, n.tz, POST_R + 0.1, POST_R + 0.1, y0, y0 + 0.5);
    c.setHex(STEEL).multiplyScalar(0.95);
    const h = half(n) * 0.72;
    // street fix 7: four lower boughs, so the column reads as the tree the photographs show
    for (const [da, db, low2] of [[0, 1], [0, -1], [1, 0.45], [-1, 0.45], [1, -0.45], [-1, -0.45], ...(fix ? [[1.5, 0.9, 1], [-1.5, 0.9, 1], [1.5, -0.9, 1], [-1.5, -0.9, 1]] : [])]) {
      // arm from the shaft up to the vault: across the street, and diagonally along it
      const ex = lx + n.tx * da * 3.2 + n.nx * db * h, ez = lz + n.tz * da * 3.2 + n.nz * db * h, u = (db * h) / half(n);
      const ey = y0 + top + rise * (1 - u * u) - 0.2, yArm = y0 + (low2 ? 3.6 : 6.4);
      const sx = -(ez - lz), sz = ex - lx, sl = Math.hypot(sx, sz) || 1, t = 0.08;
      quad(solid, [lx, yArm - t, lz], [lx, yArm + t, lz], [ex, ey + t, ez], [ex, ey - t, ez], [sx / sl, 0, sz / sl]);
    }
  }
}

/**
 * Street fix 7: the gateway "Gerbang Perpaduan" at the west mouth (oldtown-india-04, oldtown-market-gartak-power-08):
 * two round orange piers, a yellow beam with a blue arch under it, a honeycomb grille each side of a brown name board,
 * a small tiled roof with a white soffit. The coloured script "India Street Pedestrian Mall" in the arch is not drawn.
 */
function gateway(buf: GeoBuf, ox: number, oz: number, ctx: BuildContext): void {
  const g = indiaGate(), y0 = ctx.height.sample(g.x, g.z) + 0.05, H = GATE_HALF + 0.15, TH = 0.3, TOP = 6.05;
  type V3 = [number, number, number];
  /** u metres across (towards the south row), y above the ground, v metres along the street (east). */
  const P = (u: number, y: number, v = 0): V3 => [g.x + g.nx * u + g.tx * v - ox, y0 + y, g.z + g.nz * u + g.tz * v - oz];
  /** A convex face with one normal, wound to face along it. */
  const face = (hex: number, k: number, pts: V3[], n: V3) => {
    c.setHex(hex).multiplyScalar(k);
    const [p, q, r] = pts, gx = (q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), gy = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), gz = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const flip = gx * n[0] + gy * n[1] + gz * n[2] < 0, i = pts.map((a) => buf.vert(a[0], a[1], a[2], n[0], n[1], n[2], c));
    for (let m = 1; m < i.length - 1; m++) flip ? buf.tri(i[0], i[m + 1], i[m]) : buf.tri(i[0], i[m], i[m + 1]);
  };
  const T = (s: number): V3 => [g.tx * s, 0, g.tz * s];
  // the piers: round, orange, a domed head
  for (const side of [-1, 1]) for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2, am = (a0 + a1) / 2, r = GATE_PIER_R, u = side * GATE_HALF;
    const Q = (a: number, rr: number, y: number): V3 => P(u + Math.cos(a) * rr, y, Math.sin(a) * rr);
    const n: V3 = [g.nx * Math.cos(am) + g.tx * Math.sin(am), 0, g.nz * Math.cos(am) + g.tz * Math.sin(am)], sh = 0.86 + 0.14 * Math.cos(am - 0.9);
    face(0xe8782e, sh, [Q(a0, r, 0), Q(a1, r, 0), Q(a1, r, 4.75), Q(a0, r, 4.75)], n);
    face(0xe8782e, sh * 1.04, [Q(a0, r, 4.75), Q(a1, r, 4.75), Q(a1, r * 0.55, 5.2), Q(a0, r * 0.55, 5.2)], [n[0] * 0.7, 0.7, n[2] * 0.7]);
    face(0xe8782e, 1.06, [Q(a0, r * 0.55, 5.2), Q(a1, r * 0.55, 5.2), P(u, 5.3)], [0, 1, 0]);
    face(0x8a8a86, sh, [Q(a0, r + 0.06, 0), Q(a1, r + 0.06, 0), Q(a1, r + 0.06, 0.35), Q(a0, r + 0.06, 0.35)], n);
  }
  // the beam: yellow above a blue arch, both faces and the underside
  const arc = (u: number) => 3.7 + 1.25 * (1 - (u / H) * (u / H)), N = 14;
  for (let k = 0; k < N; k++) {
    const u0 = -H + (2 * H * k) / N, u1 = -H + (2 * H * (k + 1)) / N, b0 = arc(u0), b1 = arc(u1);
    for (const s of [-1, 1]) {
      face(0xf2c230, s < 0 ? 1 : 0.9, [P(u0, b0 + 0.32, s * TH), P(u1, b1 + 0.32, s * TH), P(u1, TOP, s * TH), P(u0, TOP, s * TH)], T(s));
      face(0x2a5cb8, s < 0 ? 1 : 0.9, [P(u0, b0, s * TH), P(u1, b1, s * TH), P(u1, b1 + 0.32, s * TH), P(u0, b0 + 0.32, s * TH)], T(s));
    }
    face(0x2a5cb8, 0.72, [P(u0, b0, -TH), P(u1, b1, -TH), P(u1, b1, TH), P(u0, b0, TH)], [0, -1, 0]);
  }
  for (const s of [-1, 1]) {
    const v = s * (TH + 0.03), w = s * (TH + 0.06), n = T(s);
    for (const side of [-1, 1]) {
      // the honeycomb grille: a brown band with chamfered ends, six dark cells
      const uA = side * 2.15, uB = side * 6.0, yc = 5.36, hh = 0.44;
      face(0x5b4334, 1, [P(uA, yc, v), P(uA + side * 0.3, yc - hh, v), P(uB - side * 0.3, yc - hh, v), P(uB, yc, v), P(uB - side * 0.3, yc + hh, v), P(uA + side * 0.3, yc + hh, v)], n);
      for (let k = 0; k < 6; k++) {
        const uc = uA + side * (0.47 + k * 0.582), r = 0.27;
        face(0x211812, 1, [0, 1, 2, 3, 4, 5].map((m) => P(uc + Math.cos((m / 6) * Math.PI * 2) * r, yc + Math.sin((m / 6) * Math.PI * 2) * r * 1.25, w)), n);
      }
      // two small arched openings beside the board
      for (const uo of [1.25, 1.62]) face(0x2a1d16, 1, [P(side * uo - 0.11, 5.52, v), P(side * uo + 0.11, 5.52, v), P(side * uo + 0.11, 5.76, v), P(side * uo, 5.84, v), P(side * uo - 0.11, 5.76, v)], n);
    }
    // the name board, three lines of gold lettering as bars
    face(0x5c3a22, 1, [P(-0.95, 4.98, w), P(0.95, 4.98, w), P(0.95, 6.2, w), P(-0.95, 6.2, w)], n);
    const x = s * (TH + 0.09);
    for (const [hw, y, hh] of [[0.5, 5.95, 0.07], [0.68, 5.68, 0.08], [0.5, 5.28, 0.14]]) face(0xe6cf8e, 1, [P(-hw, y - hh, x), P(hw, y - hh, x), P(hw, y + hh, x), P(-hw, y + hh, x)], n);
  }
  // the roof over the beam: brown tiles in two pitches, a white soffit, plain gable ends
  const E = H + 0.55, RV = 1.15, RY = 6.78, EY = 6.2;
  for (const s of [-1, 1]) {
    face(0x8a5a40, s < 0 ? 1 : 0.88, [P(-E, EY, s * RV), P(E, EY, s * RV), P(E, RY, 0), P(-E, RY, 0)], [g.tx * s * 0.45, 0.89, g.tz * s * 0.45]);
    face(0xf1f0ea, 0.9, [P(-E, EY - 0.06, s * RV), P(E, EY - 0.06, s * RV), P(E, TOP, s * TH), P(-E, TOP, s * TH)], [0, -1, 0]);
    face(0x6f4632, 1, [P(-E, EY - 0.06, s * RV), P(E, EY - 0.06, s * RV), P(E, EY, s * RV), P(-E, EY, s * RV)], T(s));
  }
  for (const side of [-1, 1]) face(0xf1f0ea, 0.94, [P(side * E, EY - 0.06, -RV), P(side * E, EY - 0.06, RV), P(side * E, RY, 0)], [g.nx * side, 0, g.nz * side]);
  face(0x6f4632, 1.05, [P(-E, RY, -0.09), P(E, RY, -0.09), P(E, RY + 0.12, 0), P(-E, RY + 0.12, 0)], [-g.tx * 0.6, 0.8, -g.tz * 0.6]);
  face(0x6f4632, 0.95, [P(-E, RY, 0.09), P(E, RY, 0.09), P(E, RY + 0.12, 0), P(-E, RY + 0.12, 0)], [g.tx * 0.6, 0.8, g.tz * 0.6]);
}

function stall(buf: GeoBuf, s: Stall, ox: number, oz: number, ctx: BuildContext, low: boolean): void {
  const y = ctx.height.sample(s.x, s.z) + 0.07, x = s.x - ox, z = s.z - oz, { tx, tz } = s;
  const at = (a: number, b: number): [number, number] => [x + tx * a - tz * b, z + tz * a + tx * b];
  if (s.rack) {
    // a garment rail: two end frames, the rail, and the clothes as blocks of colour
    c.setHex(0xb8bcc0);
    for (const a of [-0.95, 0.95]) { const [px, pz] = at(a, 0); quad(buf, [px, y, pz - 0.025], [px, y, pz + 0.025], [px, y + 1.72, pz + 0.025], [px, y + 1.72, pz - 0.025], [tx, 0, tz]); }
    box(buf, x, z, tx, tz, 0.95, 0.025, y + 1.66, y + 1.72, false);
    const n = low ? 2 : 4;
    for (let k = 0; k < n; k++) {
      const [px, pz] = at(-0.78 + (1.56 * (k + 0.5)) / n, 0), hk = hash3(s.h, k, 5);
      c.setHex(CLOTH[hk % CLOTH.length]).multiplyScalar(0.85 + (hk >>> 8) % 16 / 100);
      box(buf, px, pz, tx, tz, 0.78 / n - 0.012, 0.24, y + 0.62 + ((hk >>> 12) % 4) * 0.08, y + 1.62);
    }
  } else {
    // a trestle table under a cloth, with folded textiles stacked on it
    c.setHex(CLOTH[(s.h >>> 10) % CLOTH.length]).multiplyScalar(0.8);
    box(buf, x, z, tx, tz, 0.95, 0.42, y, y + 0.74);
    const n = low ? 2 : 3;
    for (let k = 0; k < n; k++) for (const b of low ? [0] : [-0.2, 0.2]) {
      const [px, pz] = at(-0.76 + (1.52 * (k + 0.5)) / n, b), hk = hash3(s.h, k, b > 0 ? 9 : 4);
      c.setHex(CLOTH[hk % CLOTH.length]).multiplyScalar(0.88 + (hk >>> 8) % 12 / 100);
      box(buf, px, pz, tx, tz, 0.76 / n - 0.02, low ? 0.36 : 0.17, y + 0.74, y + 0.86 + ((hk >>> 12) % 5) * 0.07);
    }
  }
  if (s.parasol) {
    const [px, pz] = at(0.2, 0.75);
    c.setHex(0xd8d8d2); quad(buf, [px - 0.022, y, pz], [px + 0.022, y, pz], [px + 0.022, y + 2.45, pz], [px - 0.022, y + 2.45, pz], [0, 0, 1]);
    const N = 6, R = 1.35, a0 = CLOTH[(s.h >>> 14) % 6], a1 = (s.h >>> 17) % 2 ? 0xf4f1e8 : a0;
    for (let k = 0; k < N; k++) {
      const u0 = (k / N) * Math.PI * 2, u1 = ((k + 1) / N) * Math.PI * 2, um = (u0 + u1) / 2;
      c.setHex(k % 2 ? a1 : a0);
      const i0 = buf.vert(px, y + 2.5, pz, Math.cos(um) * 0.3, 0.95, Math.sin(um) * 0.3, c);
      const i1 = buf.vert(px + Math.cos(u0) * R, y + 2.1, pz + Math.sin(u0) * R, Math.cos(um) * 0.3, 0.95, Math.sin(um) * 0.3, c);
      const i2 = buf.vert(px + Math.cos(u1) * R, y + 2.1, pz + Math.sin(u1) * R, Math.cos(um) * 0.3, 0.95, Math.sin(um) * 0.3, c);
      buf.tri(i0, i2, i1);
    }
  }
}

/** Awnings over the shopfronts and Malaysian flags on poles (both seen in the photographs; which lot has one is by rule). */
function frontDressing(buf: GeoBuf, data: ChunkData, ox: number, oz: number, ctx: BuildContext, low: boolean): void {
  for (const f of indiaFronts(data)) {
    const n = f.ring.length / 2, j = (f.edge + 1) % n;
    let ground = 0;
    for (let i = 0; i < n; i++) ground += ctx.height.sample(f.ring[i * 2], f.ring[i * 2 + 1]);
    ground /= n;
    const ax = f.ring[f.edge * 2] - ox, az = f.ring[f.edge * 2 + 1] - oz, bx = f.ring[j * 2] - ox, bz = f.ring[j * 2 + 1] - oz;
    const len = Math.hypot(bx - ax, bz - az), ex = (bx - ax) / len, ez = (bz - az) / len, w = len / f.lots;
    const [nx, nz] = edgeOutward(f.ring, f.edge);
    for (let u = 0; u < f.lots; u++) {
      const h = hash3(f.b.id, f.edge * 7 + 2, u), mx = ax + ex * (u + 0.5) * w, mz = az + ez * (u + 0.5) * w;
      if (h % 10 < 6) {
        // a sloping cloth awning from the beam out over the street, in two colours, with a valance
        const y0 = ground + 2.98, out = 1.5, drop = 0.5, hw = w / 2 - 0.28, a0 = CLOTH[(h >>> 4) % 6], a1 = (h >>> 9) % 3 ? 0xf4f1e8 : a0;
        const S = low ? 1 : 2;
        for (let k = 0; k < S; k++) {
          const u0 = -hw + (2 * hw * k) / S, u1 = -hw + (2 * hw * (k + 1)) / S;
          c.setHex(k % 2 ? a1 : a0).multiplyScalar(0.92);
          const p = (a: number, o: number, y: number) => [mx + ex * a + nx * o, y, mz + ez * a + nz * o];
          quad(buf, p(u0, 0.02, y0), p(u1, 0.02, y0), p(u1, out, y0 - drop), p(u0, out, y0 - drop), [nx * 0.3, 0.95, nz * 0.3]);
          if (!low) quad(buf, p(u0, out, y0 - drop), p(u1, out, y0 - drop), p(u1, out, y0 - drop - 0.2), p(u0, out, y0 - drop - 0.2), [nx, 0, nz]);
        }
      }
      if (!low && h % 4 === 1) {
        // Jalur Gemilang on a pole raked out from the fascia; the flag hangs square to the frontage
        const px = ax + ex * (u + 0.12) * w, pz = az + ez * (u + 0.12) * w, y0 = ground + 3.95, L = 1.5, rise = 0.8;
        c.setHex(0xd9d9d4);
        quad(buf, [px, y0 - 0.02, pz], [px, y0 + 0.02, pz], [px + nx * L, y0 + rise + 0.02, pz + nz * L], [px + nx * L, y0 + rise - 0.02, pz + nz * L], [ex, 0, ez]);
        // flag: 0.9 m out along the pole's outer part, 0.46 m deep, hanging below the pole line
        const f0 = 0.5, f1 = 1.4, H = 0.46, N = 7;
        const P = (o: number, d: number) => [px + nx * o, y0 + (rise * o) / L - 0.03 - d, pz + nz * o];
        for (let k = 0; k < N; k++) {
          const top = k < 4, o0 = top ? f0 + (f1 - f0) * 0.5 : f0;
          c.setHex(k % 2 ? 0xf4f2ec : 0xc2262e);
          quad(buf, P(o0, (H * k) / N), P(f1, (H * k) / N), P(f1, (H * (k + 1)) / N), P(o0, (H * (k + 1)) / N), [ex, 0, ez]);
        }
        c.setHex(0x1f2f73);
        quad(buf, P(f0, 0), P(f0 + (f1 - f0) * 0.5, 0), P(f0 + (f1 - f0) * 0.5, (H * 4) / N), P(f0, (H * 4) / N), [ex, 0, ez]);
      }
    }
  }
}

/**
 * Body shapes of the parked car (side profile, u along the car from -1 rear to 1 front, heights above the ground):
 * the lower body's top line, and the cabin as front-bottom, front-top, rear-top and rear-bottom points. A small hatchback
 * (the most common car in Kuching), a saloon with a boot, and a taller MPV. Generic shapes, no make or badge.
 */
const CAR_SHAPES = [
  { belt: 0.84, nose: 0.62, tail: 0.66, cab: [[0.55, 0.85], [0.15, 1.42], [-0.6, 1.46], [-0.97, 0.86]], hw: 0.8, top: 0.68 }, // hatchback
  { belt: 0.82, nose: 0.6, tail: 0.68, cab: [[0.5, 0.83], [0.18, 1.38], [-0.33, 1.4], [-0.62, 0.84]], hw: 0.8, top: 0.68 }, // saloon
  { belt: 0.96, nose: 0.66, tail: 0.72, cab: [[0.62, 0.97], [0.3, 1.62], [-0.88, 1.66], [-0.99, 0.97]], hw: 0.82, top: 0.74 }, // MPV
];
const CAR_SHAPE_PICK = [0, 0, 0, 1, 1, 2]; // hatchbacks most, then saloons, then MPVs
const GLASS = 0x34444c, TYRE = 0x151617, HUB = 0x8e9296, HEAD = 0xf2efe0, TAIL = 0xb0201f, GRILLE = 0x2a2b2d, PLATE = 0xf1f1ec;
const car3 = new THREE.Vector3(), carN = new THREE.Vector3();

/**
 * A parked car (Jalan Gambier, India Street, the mall car parks, Saradise): a chamfered lower body, a raked cabin with
 * tinted glass all round, four wheels with hubs, head and tail lights, a grille and number plates. About 100 triangles
 * (about 110 with the pillars) in the structure mesh's vertex colours; the footprint (about 4 x 1.7 m) is what the collision boxes of its users assume.
 */
export function car(buf: GeoBuf, p: Parked, ox: number, oz: number, ctx: BuildContext): void {
  const g = ctx.height.sample(p.x, p.z) + 0.02, x = p.x - ox, z = p.z - oz, { tx, tz } = p;
  const S = CAR_SHAPES[CAR_SHAPE_PICK[(p.h >>> 4) % CAR_SHAPE_PICK.length]];
  const revised = getFlags().carfix;
  const palette = revised ? PARK_PAINT : CAR_PAINT;
  const paint = palette[p.h % palette.length], hl = 1.95 + ((p.h >>> 8) % 4) * 0.07 + (S === CAR_SHAPES[2] ? 0.1 : 0), hb = 0.84;
  /** A point of the car: u along (-1 rear .. 1 front, times the half length), b across (metres, left positive), height. */
  const P = (u: number, b: number, h: number): number[] => [x + tx * u * hl - tz * b, g + h, z + tz * u * hl + tx * b];
  const mid = [x, g + 0.8, z];
  /** A flat polygon (convex, in order), lit by its own normal turned away from the car's middle. */
  const brightness = revised ? 0.94 + ((p.h >>> 12) % 13) * 0.01 : 1;
  const face = (pts: number[][], hex: number, k = 1, upperGlass = false): void => {
    c.setHex(hex).multiplyScalar(hex === paint ? k * brightness : k);
    carN.set(0, 0, 0);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      carN.x += (a[1] - b[1]) * (a[2] + b[2]); carN.y += (a[2] - b[2]) * (a[0] + b[0]); carN.z += (a[0] - b[0]) * (a[1] + b[1]);
    }
    carN.normalize();
    car3.set(0, 0, 0);
    for (const q of pts) { car3.x += q[0]; car3.y += q[1]; car3.z += q[2]; }
    car3.multiplyScalar(1 / pts.length);
    const inward = (car3.x - mid[0]) * carN.x + (car3.y - mid[1]) * carN.y + (car3.z - mid[2]) * carN.z < 0;
    if (inward) carN.negate();
    const i0 = buf.count;
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i];
      if (upperGlass) c.setHex(i < 2 ? 0x202c33 : 0x78909b).multiplyScalar(k);
      buf.vert(q[0], q[1], q[2], carN.x, carN.y, carN.z, c);
    }
    for (let i = 1; i < pts.length - 1; i++) {
      if (revised && inward) buf.tri(i0, i0 + i + 1, i0 + i);
      else buf.tri(i0, i0 + i, i0 + i + 1);
    }
  };
  if (revised) {
    // Four body stations taper both bumpers. The inset deck edge rolls the shoulder into the bonnet and boot.
    const stations = [[-1, 0.68, S.tail], [-0.88, hb, S.belt + 0.02], [0.80, hb, S.belt], [1, 0.67, S.nose]];
    for (let i = 1; i < stations.length; i++) {
      const [a, w, h] = stations[i - 1], [b, v, j] = stations[i];
      for (const s of [-1, 1]) {
        // The shoulder creases along the doors and converges to one point on each bumper corner.
        const loA = P(a, s * w, 0.29), loB = P(b, s * v, 0.29);
        const topA = P(a, s * (w - 0.055), h), topB = P(b, s * (v - 0.055), j);
        const shoulderA = i === 1 ? topA : P(a, s * w, h - 0.11);
        const shoulderB = i === 3 ? topB : P(b, s * v, j - 0.11);
        face([loA, loB, shoulderB, shoulderA], paint, 0.91);
        const shoulder = [shoulderA, shoulderB];
        if (i !== 3) shoulder.push(topB);
        if (i !== 1) shoulder.push(topA);
        face(shoulder, paint);
      }
      face([P(a, w - 0.055, h), P(b, v - 0.055, j), P(b, 0.055 - v, j), P(a, 0.055 - w, h)], paint, 1.04);
    }
    for (const [u, w, h] of [stations[0], stations[3]]) {
      face([P(u, -w, 0.29), P(u, w, 0.29), P(u, w - 0.055, h), P(u, 0.055 - w, h)], paint, 0.86);
    }
  } else {
    // the lower body: a side profile with chamfered nose and tail, extruded across the car
    const low: [number, number][] = [[-1, 0.32], [1, 0.32], [1, S.nose], [0.93, S.belt], [-0.95, S.belt + 0.02], [-1, S.tail]];
    for (const s of [-1, 1]) face(low.map(([u, h]) => P(u, s * hb, h)), paint, 0.97);
    for (let i = 0; i < low.length; i++) {
      const [u0, h0] = low[i], [u1, h1] = low[(i + 1) % low.length];
      if (i === 0) continue; // the underside is not seen
      face([P(u0, -hb, h0), P(u1, -hb, h1), P(u1, hb, h1), P(u0, hb, h0)], paint, h0 > 0.7 && h1 > 0.7 ? 1.04 : 1);
    }
  }
  // the cabin: raked windscreen and rear glass, side glass, a painted roof, slightly narrower at the top
  const [[uf, hf], [ut, ht], [ur, hr], [ub, hbk]] = S.cab, w0 = S.hw, w1 = revised ? S.top - 0.04 : S.top;
  face([P(uf, -w0, hf), P(uf, w0, hf), P(ut, w1, ht), P(ut, -w1, ht)], GLASS, 1, revised);
  face([P(ub, -w0, hbk), P(ub, w0, hbk), P(ur, w1, hr), P(ur, -w1, hr)], GLASS, 1, revised);
  face([P(ut, -w1, ht), P(ut, w1, ht), P(ur, w1, hr), P(ur, -w1, hr)], paint, 1.04);
  for (const s of [-1, 1]) {
    face([P(uf, s * w0, hf), P(ub, s * w0, hbk), P(ur, s * w1, hr), P(ut, s * w1, ht)], GLASS, revised ? 0.88 : 1.25, revised);
    if (revised) {
      const mirror = P(uf - 0.08, s * 0.88, hf + 0.085);
      face([P(uf - 0.14, s * 0.77, hf + 0.02), mirror, P(uf - 0.04, s * 0.81, hf + 0.14)], paint);
      face([mirror, P(uf - 0.14, s * 0.77, hf + 0.02), P(uf - 0.15, s * 0.81, hf + 0.12)], 0x42484d);
    }
    if (!revised) {
      // A and C pillars along the side glass's front and rear edges, painted
      const o = s * 0.012, d = 0.07;
      face([P(uf, s * w0 + o, hf), P(uf - d, s * w0 + o, hf), P(ut - d, s * w1 + o, ht), P(ut, s * w1 + o, ht)], paint, 0.92);
      face([P(ub, s * w0 + o, hbk), P(ub + d, s * w0 + o, hbk), P(ur + d, s * w1 + o, hr), P(ur, s * w1 + o, hr)], paint, 0.92);
    }
    // the pillar between the doors, painted
    const um = (uf + ub) / 2 + 0.05, ut2 = (ut + ur) / 2 + 0.05;
    face([P(um - 0.025, s * (w0 + 0.01), hf + 0.02), P(um + 0.025, s * (w0 + 0.01), hf + 0.02), P(ut2 + 0.025, s * (w1 + 0.01), ht - 0.02), P(ut2 - 0.025, s * (w1 + 0.01), ht - 0.02)], revised ? 0x292e32 : paint, 0.9);
  }
  // front: head lights, grille, plate; rear: tail lights and plate (a hair proud of the body)
  const lampWidth = revised ? 0.62 : 0.76, tailWidth = revised ? 0.63 : 0.78;
  const f = 1 + 0.006, r = -1 - 0.006;
  for (const s of [-1, 1]) {
    if (revised) {
      // Swept clear and red lenses in the body-coloured bumper line.
      face([P(f, s * 0.35, S.nose - 0.09), P(f, s * lampWidth, S.nose - 0.02), P(f, s * lampWidth, S.nose - 0.14)], HEAD);
      face([P(r, s * 0.39, S.tail - 0.08), P(r, s * tailWidth, S.tail - 0.02), P(r, s * tailWidth, S.tail - 0.16)], TAIL);
      continue;
    }
    face([P(f, s * 0.46, S.nose - 0.12), P(f, s * lampWidth, S.nose - 0.12), P(f, s * lampWidth, S.nose - 0.03), P(f, s * 0.46, S.nose - 0.03)], HEAD);
    face([P(r, s * 0.5, S.tail - 0.1), P(r, s * tailWidth, S.tail - 0.1), P(r, s * tailWidth, S.tail), P(r, s * 0.5, S.tail)], TAIL);
  }
  face([P(f, -0.4, 0.42), P(f, 0.4, 0.42), P(f, 0.4, S.nose - 0.14), P(f, -0.4, S.nose - 0.14)], GRILLE);
  if (!revised) face([P(f + 0.002, -0.24, 0.36), P(f + 0.002, 0.24, 0.36), P(f + 0.002, 0.24, 0.47), P(f + 0.002, -0.24, 0.47)], PLATE);
  face([P(r - 0.002, -0.24, 0.42), P(r - 0.002, 0.24, 0.42), P(r - 0.002, 0.24, 0.53), P(r - 0.002, -0.24, 0.53)], PLATE);
  // wheels: a tyre (octagon) and a hub on each side, proud of the body so they read in the arch
  for (const u of [0.66, -0.64]) for (const s of [-1, 1]) {
    const ring = (rad: number, n: number, off: number) => [...Array(n).keys()].map((k) => {
      const t = (k / n) * Math.PI * 2 + Math.PI / n;
      return P(u + (Math.cos(t) * rad) / hl, s * (hb + off), 0.31 + Math.sin(t) * rad);
    });
    if (!revised) {
      face(ring(0.31, 8, 0.012), TYRE);
      face(ring(0.13, 6, 0.022), HUB);
      continue;
    }
    // The dark upper wheel well sits behind the tyre. Keep its lower edge above the road.
    const arch = [[-0.36, 0.29], [-0.19, 0.62], [0.19, 0.62], [0.36, 0.29]];
    face(arch.map(([d, y]) => P(u + d / hl, s * (hb + 0.001), y)), 0x202022);
    const coarse = ctx.detail === 'low' || ctx.quality.name === 'low';
    face(ring(0.30, coarse ? 10 : 12, 0.004), 0x303135);
    const rim = ring(0.174, 5, 0.012);
    const center = P(u, s * (hb + 0.006), 0.31);
    // Wheel face slopes inward to the darker hub. Sidewall and lip share the existing material.
    const nx = -s * tz, nz = s * tx;
    c.setHex(0x45494f);
    const hub = buf.vert(center[0], center[1], center[2], nx, 0, nz, c);
    for (const pt of rim) {
      c.setHex(0xb2b5b7);
      buf.vert(pt[0], pt[1], pt[2], nx, 0, nz, c);
    }
    for (let i = 0; i < rim.length; i++) {
      const a = hub + 1 + i, b = hub + 1 + (i + 1) % rim.length;
      if (s > 0) buf.tri(hub, a, b); else buf.tri(hub, b, a);
    }
  }
  if (revised) {
    // Follow the parking surface on slopes. The outer vertices approximate the surrounding asphalt.
    const shadowVertex = (u: number, b: number, hex: number) => {
      const [px, , pz] = P(u, b, 0);
      c.setHex(hex);
      return buf.vert(px, ctx.height.sample(px + ox, pz + oz) + 0.065, pz, 0, 1, 0, c);
    };
    const middle = shadowVertex(0, 0, 0x272729);
    const corners = [[-0.93, -0.83], [0.93, -0.83], [0.93, 0.83], [-0.93, 0.83]];
    const edge = corners.map(([u, b]) => shadowVertex(u, b, 0x595958));
    for (let i = 0; i < edge.length; i++) buf.triUp(middle, edge[i], edge[(i + 1) % edge.length]);
  }
}

/** Three kapcai (underbone motorbikes) nose to the kerb. */
export function kapcai(buf: GeoBuf, p: Parked, ox: number, oz: number, ctx: BuildContext): void {
  const y = ctx.height.sample(p.x, p.z) + 0.09, x = p.x - ox, z = p.z - oz;
  // bikes stand across the road's direction
  const tx = -p.tz, tz = p.tx;
  for (let k = -1; k <= 1; k++) {
    const bx = x + p.tx * k * 0.85, bz = z + p.tz * k * 0.85, hk = hash3(p.h, k + 2, 3);
    const at = (a: number): [number, number] => [bx + tx * a, bz + tz * a];
    const p0x = p.tx, p0z = p.tz;
    // wheels, fork and handlebar are single panes (the structure mesh is double sided)
    const pane = (a0: number, a1: number, y0: number, y1: number, hb = 0) => { const p = at(a0), q = at(a1); quad(buf, [p[0] - p0x * hb, y0, p[1] - p0z * hb], [q[0] + p0x * hb, y0, q[1] + p0z * hb], [q[0] + p0x * hb, y1, q[1] + p0z * hb], [p[0] - p0x * hb, y1, p[1] - p0z * hb], hb ? [tx, 0, tz] : [p0x, 0, p0z]); };
    c.setHex(0x151517);
    pane(-0.89, -0.35, y, y + 0.54); pane(0.35, 0.89, y, y + 0.54);
    c.setHex(KAPCAI_PAINT[hk % KAPCAI_PAINT.length]);
    box(buf, bx, bz, tx, tz, 0.5, 0.13, y + 0.3, y + 0.62);
    pane(0.5, 0.62, y + 0.5, y + 0.98);
    c.setHex(0x1b1b1d);
    { const [sx, sz] = at(-0.22); box(buf, sx, sz, tx, tz, 0.36, 0.14, y + 0.62, y + 0.74); }
    pane(0.57, 0.57, y + 0.98, y + 1.03, 0.3);
  }
}

/**
 * Everything of hero place 3 in this chunk. `paved` is the paving road layer, `marks` the lane-marking mesh,
 * `solid` the always-shown structure mesh (canopy), and `near` the street-level dressing (stalls, awnings, flags,
 * parked vehicles) culled beyond near-detail range so distant Old Town views stay under the per-place triangle guide.
 */
export function buildIndiaStreet(data: ChunkData, ctx: BuildContext, paved: GeoBuf, marks: GeoBuf, solid: GeoBuf, near: GeoBuf = solid): void {
  if (!isIndiaChunk(data)) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, low = ctx.quality.name === 'low';
  paving(paved, ox, oz, ctx);
  canopy(solid, marks, ox, oz, ctx, low);
  if (indiaFixEnabled()) gateway(solid, ox, oz, ctx);
  for (const s of indiaStalls()) stall(near, s, ox, oz, ctx, low);
  frontDressing(near, data, ox, oz, ctx, low);
  for (const p of gambierParked(data)) (p.kind === 'car' ? car : kapcai)(near, p, ox, oz, ctx);
  // street fix 8: the name sign of the floating mosque on the riverside lawn (oldtown-gambier-03)
  if (gbEnabled()) gambierSign((x, z, tx, tz, ha, hb, y0, y1) => box(near, x, z, tx, tz, ha, hb, y0, y1), paint, GB_SIGN.x - ox, GB_SIGN.z - oz, ctx.height.sample(GB_SIGN.x, GB_SIGN.z));
}
