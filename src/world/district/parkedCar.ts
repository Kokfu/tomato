import * as THREE from 'three';
import type { GeoBuf } from '../Materials.ts';
import type { BuildContext } from '../ChunkManager.ts';
import type { Parked } from './indiaStreet.ts';

// The shared parked car's shapes and paint (used by both the old car in IndiaStreetMesh.ts and the second revision
// here), and the second revision itself (street fix round 4, `carfix`): the old car's colours and proportions with
// the wheels inside cut-out arches, both ends tucked in on plan, a sloped bonnet, a shoulder crease with the flank
// below it darker, framed windows and a dark patch on the ground. Still one mesh in the chunk's structure geometry:
// vertex colours only, no texture, no draw call.

/**
 * Body shapes of the parked car (side profile, u along the car from -1 rear to 1 front, heights above the ground):
 * the lower body's top line, and the cabin as front-bottom, front-top, rear-top and rear-bottom points. A small hatchback
 * (the most common car in Kuching), a saloon with a boot, and a taller MPV. Generic shapes, no make or badge.
 */
export const CAR_SHAPES = [
  { belt: 0.84, nose: 0.62, tail: 0.66, cab: [[0.55, 0.85], [0.15, 1.42], [-0.6, 1.46], [-0.97, 0.86]], hw: 0.8, top: 0.68 }, // hatchback
  { belt: 0.82, nose: 0.6, tail: 0.68, cab: [[0.5, 0.83], [0.18, 1.38], [-0.33, 1.4], [-0.62, 0.84]], hw: 0.8, top: 0.68 }, // saloon
  { belt: 0.96, nose: 0.66, tail: 0.72, cab: [[0.62, 0.97], [0.3, 1.62], [-0.88, 1.66], [-0.99, 0.97]], hw: 0.82, top: 0.74 }, // MPV
];
export const CAR_SHAPE_PICK = [0, 0, 0, 1, 1, 2]; // hatchbacks most, then saloons, then MPVs
/** Car paint, weighted as Kuching's car parks are: white and silver most, then grey and black, a few colours. */
export const CAR_PAINT = [0xe8e8e4, 0xb9bcc0, 0x6d7176, 0x2a2c30, 0xa3262a, 0x2c4f8a, 0xc9b99a, 0xe8e8e4, 0x8d9499, 0x3f5d48, 0xeeeeea, 0xc4c7ca, 0xe4e3de];

const TYRE = 0x151617, RIM = 0x8f9396, HEAD = 0xf2efe0, TAIL = 0xb0201f, TRIM = 0x232426, PLATE = 0xf1f1ec;
const WELL = 0x0e0e10, UNDER = 0x1b1b1d;
// glass: the old car's teal (0x34444c, its side glass a quarter lighter) at the top of each pane, darker at its foot
const GLASS_LOW = 0x1f2b32, GLASS_HIGH = 0x34444c, SIDE_LOW = 0x28373f, SIDE_HIGH = 0x3f525c;
/**
 * Sill height, the shoulder crease's height and where both ends start to tuck in (u). The body's side is upright: a
 * side leaning in 5 cm catches a grazing sun and shows the shadow map's stripes (Medium and High).
 */
const SILL = 0.23, CREASE = 0.645, TUCK = 0.84;
/** Half widths of the nose and of a saloon's and a hatchback's tail, the arch's half width, the tyre's and rim's radius (metres). */
const NOSE_W = 0.7, BOOT_W = 0.72, HATCH_W = 0.77, ARCH = 0.345, TYRE_R = 0.31, RIM_R = 0.175;
/**
 * The arch's outline from its rear foot to its front foot: metres from the wheel's centre, height above the ground.
 * Its top lies on the crease. Close round the tyre: a wide arch shows a black wedge beside the wheel from a low camera.
 */
const ARCH_FINE = [[-ARCH, SILL], [-0.315, 0.46], [-0.165, CREASE], [0.165, CREASE], [0.315, 0.46], [ARCH, SILL]];
const ARCH_COARSE = [[-ARCH, SILL], [-0.215, CREASE], [0.215, CREASE], [ARCH, SILL]];

const c = new THREE.Color(), nrm = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();

/**
 * The tyre's outline in tyre radii (along the car, up from the wheel's centre): an octagon's lower half, closed by two
 * corners that lie behind the body beside the arch. The octagon's own top could not be told from the dark well behind it.
 */
const TYRE_RING = [[-0.924, -0.383], [-0.383, -0.924], [0.383, -0.924], [0.924, -0.383], [0.806, 0.87], [-0.806, 0.87]];

/** Triangles of one parked car of the second revision: 98 on the Low preset and in far chunks, 112 otherwise, 102 of those in a big car park's rows. */
export function parkedCarTriangles(coarse: boolean, row = false): number { return coarse ? 98 : row ? 102 : 112; }

interface Look {
  /** Brightness of the colour. */ k?: number;
  /** Corners from index 2 on take this colour (a gradient up the glass). */ top?: number;
  /** Paint is this much darker at the sill than at the belt line. */ low?: number;
  /** The normal is turned down by this much (a flat flank is lit as one that curves under), up if negative. */ bend?: number;
}

/**
 * The second revision of the shared parked car (on by default; `?carfix=0` is the old car). The same `Parked` input, body shape pick, paint pick and
 * about 4 x 1.7 m footprint as the old car, so no caller and no collision box changes.
 */
export function parkedCar2(buf: GeoBuf, p: Parked, ox: number, oz: number, ctx: BuildContext): void {
  const g = ctx.height.sample(p.x, p.z) + 0.02, x = p.x - ox, z = p.z - oz, { tx, tz } = p;
  const S = CAR_SHAPES[CAR_SHAPE_PICK[(p.h >>> 4) % CAR_SHAPE_PICK.length]];
  const paint = CAR_PAINT[p.h % CAR_PAINT.length], hl = 1.95 + ((p.h >>> 8) % 4) * 0.07 + (S === CAR_SHAPES[2] ? 0.1 : 0), hb = 0.84;
  const coarse = ctx.detail === 'low' || ctx.quality.name === 'low';
  // every car a little lighter or darker than its paint chip, so a row of white cars is not one white
  const shade = 0.95 + ((p.h >>> 12) % 5) * 0.025;
  /** A point of the car: u along (-1 rear .. 1 front, times the half length), b across (metres, left positive), height. */
  const P = (u: number, b: number, h: number): number[] => [x + tx * u * hl - tz * b, g + h, z + tz * u * hl + tx * b];
  const mx = x, my = g + 0.7, mz = z;
  /**
   * Flat faces sharing their corners: `tris` index into `pts`. One normal for the lot (from the first triangle), turned
   * away from the car's middle, and the winding follows it (the material is double sided and flips a back face's normal).
   */
  const shape = (pts: number[][], tris: number[], hex: number, look: Look = {}): void => {
    const { k = 1, top = -1, low = 1, bend = 0 } = look;
    const a = pts[tris[0]], b = pts[tris[1]], d = pts[tris[2]];
    e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); e2.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    nrm.crossVectors(e1, e2).normalize();
    let sx = 0, sy = 0, sz = 0;
    for (const q of pts) { sx += q[0]; sy += q[1]; sz += q[2]; }
    const n = pts.length, flip = (sx / n - mx) * nrm.x + (sy / n - my) * nrm.y + (sz / n - mz) * nrm.z < 0;
    if (flip) nrm.negate();
    if (bend) { nrm.y -= bend; nrm.normalize(); }
    const kk = hex === paint ? k * shade : k, i0 = buf.count;
    for (let i = 0; i < n; i++) {
      const up = low === 1 ? 1 : Math.min(1, Math.max(0, (pts[i][1] - g - SILL) / (S.belt - SILL)));
      c.setHex(top >= 0 && i >= 2 ? top : hex).multiplyScalar(kk * (low + (1 - low) * up));
      buf.vert(pts[i][0], pts[i][1], pts[i][2], nrm.x, nrm.y, nrm.z, c);
    }
    for (let i = 0; i < tris.length; i += 3) {
      if (flip) buf.tri(i0 + tris[i], i0 + tris[i + 2], i0 + tris[i + 1]);
      else buf.tri(i0 + tris[i], i0 + tris[i + 1], i0 + tris[i + 2]);
    }
  };
  const QUAD = [0, 1, 2, 0, 2, 3];
  const quad = (pts: number[][], hex: number, look?: Look): void => shape(pts, QUAD, hex, look);

  const [[uf, ], [ut, ht], [ur0, hr], [ub, ]] = S.cab;
  // the hatchback's tailgate stands more upright than the old car's (its roof runs 0.25 m further back)
  const ur = S === CAR_SHAPES[0] ? ur0 - 0.12 : ur0;
  // a hatchback's and an MPV's cabin runs to the tail, so their tail stays tall and wide; a saloon's boot slopes down
  const tall = ub < -TUCK, TAIL_W = tall ? HATCH_W : BOOT_W;
  const beltF = S.belt, beltR = S.belt + 0.02, noseH = S.nose, tailH = tall ? beltR - 0.04 : S.tail;
  /** Height of the body's top deck at u (flat between the tucks, falling to each end). */
  const deck = (u: number): number => {
    if (u > TUCK) return beltF + (noseH - beltF) * (u - TUCK) / (1 - TUCK);
    if (u < -TUCK) return beltR + (tailH - beltR) * (-u - TUCK) / (1 - TUCK);
    return beltR + (beltF - beltR) * (u + TUCK) / (2 * TUCK);
  };
  // the flank below the crease: darker towards the sill and lit as if it curved under; the shoulder above it: plain
  const FLANK: Look = { k: 0.9, low: 0.8, bend: 0.5 }, END: Look = { k: 0.88, low: 0.82, bend: 0.3 };

  // the ground under the car, dark: the car sits on it instead of floating (inside the outline from above). A car
  // park's row leaves it to the sun's shadow where there is one.
  if (coarse || !p.row) {
    const i0 = buf.count;
    c.setHex(UNDER);
    for (const [u, b] of [[-0.99, -0.62], [0.99, -0.62], [0.99, 0.62], [-0.99, 0.62]]) {
      const q = P(u, b, 0);
      buf.vert(q[0], ctx.height.sample(q[0] + ox, q[2] + oz) + 0.07, q[2], 0, 1, 0, c);
    }
    buf.triUp(i0, i0 + 1, i0 + 2); buf.triUp(i0, i0 + 2, i0 + 3);
  }
  // a dark wall along the car's middle: what is seen through the arches (it ends short of both bumpers and above
  // the sills' foot, so it does not show under the car from the front; with no dark ground under it, it reaches down there)
  const foot = !coarse && p.row ? 0.02 : 0.2;
  quad([P(-0.86, 0, foot), P(0.86, 0, foot), P(0.86, 0, 0.66), P(-0.86, 0, 0.66)], WELL);

  // the lower body's sides. Below the crease one flat panel with both arches cut out of it: for each arch its corner
  // on the crease behind it, its outline from rear foot to front foot, its corner on the crease in front of it.
  const arch = coarse || p.row ? ARCH_COARSE : ARCH_FINE, na = arch.length, half = na / 2, wu = TUCK - ARCH / hl;
  const flankTris: number[] = [];
  for (const a0 of [0, na + 2]) {
    for (let i = 0; i < half - 1; i++) flankTris.push(a0, a0 + 1 + i, a0 + 2 + i);
    for (let i = half; i < na - 1; i++) flankTris.push(a0 + na + 1, a0 + 1 + i, a0 + 2 + i);
  }
  flankTris.push(na + 1, na, na + 3, na + 1, na + 3, na + 2); // the doors, between the arches
  for (const s of [-1, 1]) {
    const pts: number[][] = [];
    for (const uc of [-wu, wu]) {
      pts.push(P(uc - ARCH / hl, s * hb, CREASE));
      for (const [d, h] of arch) pts.push(P(uc + d / hl, s * hb, h));
      pts.push(P(uc + ARCH / hl, s * hb, CREASE));
    }
    shape(pts, flankTris, paint, FLANK);
    // the shoulder, from the crease to the belt line
    quad([P(-TUCK, s * hb, CREASE), P(TUCK, s * hb, CREASE), P(TUCK, s * hb, beltF), P(-TUCK, s * hb, beltR)], paint, { k: 0.99 });
    // a corner panel tucking in to each end
    quad([P(TUCK, s * hb, SILL), P(1, s * NOSE_W, SILL), P(1, s * (NOSE_W - 0.03), noseH), P(TUCK, s * hb, beltF)], paint, END);
    quad([P(-TUCK, s * hb, SILL), P(-1, s * TAIL_W, SILL), P(-1, s * (TAIL_W - 0.03), tailH), P(-TUCK, s * hb, beltR)], paint, END);
  }
  // the deck (bonnet, and the boot or the sill under the cabin), the sloped nose and tail, the two end faces
  quad([P(-TUCK, -hb, beltR), P(TUCK, -hb, beltF), P(TUCK, hb, beltF), P(-TUCK, hb, beltR)], paint, { k: 1.04 });
  quad([P(TUCK, -hb, beltF), P(1, 0.03 - NOSE_W, noseH), P(1, NOSE_W - 0.03, noseH), P(TUCK, hb, beltF)], paint, { k: 1.02 });
  quad([P(-TUCK, -hb, beltR), P(-1, 0.03 - TAIL_W, tailH), P(-1, TAIL_W - 0.03, tailH), P(-TUCK, hb, beltR)], paint, { k: 1.02 });
  quad([P(1, -NOSE_W, SILL), P(1, NOSE_W, SILL), P(1, NOSE_W - 0.03, noseH), P(1, 0.03 - NOSE_W, noseH)], paint, END);
  quad([P(-1, -TAIL_W, SILL), P(-1, TAIL_W, SILL), P(-1, TAIL_W - 0.03, tailH), P(-1, 0.03 - TAIL_W, tailH)], paint, END);

  // the cabin: it stands on the deck; glass a little lighter towards the roof; a painted roof; each side a flat painted
  // face with two window panes set in it, so the pillars and the frame are the paint between
  const hf = deck(uf), hk = deck(ub), w0 = Math.min(S.hw, hb), w1 = S.top;
  quad([P(uf, -w0, hf), P(uf, w0, hf), P(ut, w1, ht), P(ut, -w1, ht)], GLASS_LOW, { top: GLASS_HIGH });
  quad([P(ub, -w0, hk), P(ub, w0, hk), P(ur, w1, hr), P(ur, -w1, hr)], GLASS_LOW, { top: GLASS_HIGH });
  quad([P(ut, -w1, ht), P(ut, w1, ht), P(ur, w1, hr), P(ur, -w1, hr)], paint, { k: 1.04 });
  for (const s of [-1, 1]) {
    quad([P(uf, s * w0, hf), P(ub, s * w0, hk), P(ur, s * w1, hr), P(ut, s * w1, ht)], paint, { k: 0.93 });
    /** A point of that face: a from the windscreen (0) to the rear glass (1), t from the deck (0) to the roof (1), a hair proud. */
    const on = (a: number, t: number): number[] => {
      const ub0 = uf + (ub - uf) * a, ut0 = ut + (ur - ut) * a, h0 = hf + (hk - hf) * a, h1 = ht + (hr - ht) * a;
      return P(ub0 + (ut0 - ub0) * t, s * (w0 + (w1 - w0) * t + 0.014), h0 + (h1 - h0) * t);
    };
    for (const [a0, a1] of [[0.065, 0.455], [0.545, 0.935]]) quad([on(a0, 0.1), on(a1, 0.1), on(a1, 0.9), on(a0, 0.9)], SIDE_LOW, { top: SIDE_HIGH });
  }

  // front: head lights, a dark grille across the bumper, a plate; rear: tail lights, a dark valance, a plate (all a hair proud)
  const f = 1 + 0.006, r = -1 - 0.006;
  for (const s of [-1, 1]) {
    if (coarse) {
      shape([P(f, s * 0.32, noseH - 0.11), P(f, s * 0.66, noseH - 0.13), P(f, s * 0.66, noseH - 0.02)], [0, 1, 2], HEAD);
      shape([P(r, s * 0.34, tailH - 0.1), P(r, s * 0.66, tailH - 0.13), P(r, s * 0.66, tailH - 0.01)], [0, 1, 2], TAIL);
    } else {
      quad([P(f, s * 0.38, noseH - 0.12), P(f, s * 0.66, noseH - 0.13), P(f, s * 0.66, noseH - 0.02), P(f, s * 0.38, noseH - 0.04)], HEAD);
      quad([P(r, s * 0.4, tailH - 0.11), P(r, s * 0.66, tailH - 0.13), P(r, s * 0.66, tailH - 0.01), P(r, s * 0.4, tailH - 0.02)], TAIL);
    }
  }
  quad([P(f, -0.6, SILL + 0.03), P(f, 0.6, SILL + 0.03), P(f, 0.56, noseH - 0.16), P(f, -0.56, noseH - 0.16)], TRIM);
  quad([P(r, -0.62, SILL + 0.02), P(r, 0.62, SILL + 0.02), P(r, 0.6, SILL + 0.15), P(r, -0.6, SILL + 0.15)], TRIM);
  if (!coarse) quad([P(f + 0.002, -0.24, 0.31), P(f + 0.002, 0.24, 0.31), P(f + 0.002, 0.24, 0.42), P(f + 0.002, -0.24, 0.42)], PLATE);
  quad([P(r - 0.002, -0.24, 0.42), P(r - 0.002, 0.24, 0.42), P(r - 0.002, 0.24, 0.53), P(r - 0.002, -0.24, 0.53)], PLATE);

  // wheels: the tyre stands inside the arch, behind the body's side; a light rim on it
  const fan = (n: number): number[] => { const t: number[] = []; for (let i = 1; i < n - 1; i++) t.push(0, i, i + 1); return t; };
  const TYRE_TRIS = fan(TYRE_RING.length), RIM_TRIS = fan(6);
  for (const uc of [wu, -wu]) for (const s of [-1, 1]) {
    const ring = (rad: number, n: number, inset: number): number[][] => [...Array(n).keys()].map((k) => {
      const t = (k / n) * Math.PI * 2 + Math.PI / n;
      return P(uc + (Math.cos(t) * rad) / hl, s * (hb - inset), TYRE_R + Math.sin(t) * rad);
    });
    shape(TYRE_RING.map(([a, h]) => P(uc + (a * TYRE_R) / hl, s * (hb - 0.03), TYRE_R + h * TYRE_R)), TYRE_TRIS, TYRE);
    shape(ring(RIM_R, 6, 0.022), RIM_TRIS, RIM);
  }
}
