// Icons Q1 (rounds 3-4): the Kuching Waterfront's riverside stepped terrace between the Darul Hana Bridge's south
// landing and the small jetty past the Square Tower, and the two bronze crocodiles on square plinths at its edge.
// Procedural model; positions and their basis in src/world/icons/places.ts, sources and labels in
// docs/night2/crocs/NOTES.md. Registered only with the `icons` flag (landmarks/index.ts).
//
// VERIFIED FORM (the owner's three photographs; a Mapillary sequence; looked at only): wide grey concrete steps
// straight down into the water with no railing; a square concrete plinth at the terrace edge; on it a cast-bronze
// crocodile with a dull blue-green verdigris, a low heavy body with the belly just above the plinth, lifting to the
// head held out over the water, short bent legs with the elbows out and flat clawed feet, long jaws reaching forward
// and open (the upper lifted about 30 degrees, the lower about 15 down, teeth along both), curled spiral knobs on the
// skull and the snout, fish-scale plates with bronze-brown at their edges and on the worn parts (snout, feet, the
// tops of the low serrated ridge along the back and tail). APPROXIMATE: every
// dimension and angle, the number of steps, the second crocodile, the scale pattern. Nothing was copied or traced.
import type * as THREE from 'three';
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { CHUNK_SIZE, WATER_LEVEL } from '../config.ts';
import { CROC_KEY, PLINTH, TERRACE, crocodiles, terraceTop, terraceTreads, treadHeight } from '../icons/places.ts';
import { Model, col, type V3 } from './kit.ts';

const CONCRETE = col(0xa6a49e), RISER = col(0x8d8c86), WET = col(0x6c6a61), PLINTH_TOP = col(0xaaa8a1), PLINTH_SIDE = col(0x8f8d86);
// dull teal verdigris in three shades, warm bronze-brown at plate edges and worn parts, a dark bronze underside
const VERD = col(0x31534c), VERD_2 = col(0x27443e), VERD_3 = col(0x3a5d55), EDGE = col(0x573f2f), BRONZE = col(0x6a4a33), BRONZE_DARK = col(0x33251c);
const MOUTH = col(0x38251c), TOOTH = col(0x9a8865);

/** The steps (chunk-local frame): treads, risers, and the two side ends down to the river bed. */
function steps(m: Model, ox: number, oz: number, top: number): void {
  const treads = terraceTreads(top, WATER_LEVEL), bed = WATER_LEVEL - 1.2;
  const L = (r: number[], i: number): V3 => [r[i * 2] - ox, 0, r[i * 2 + 1] - oz];
  const at = (p: V3, y: number): V3 => [p[0], y, p[2]];
  const nseg = TERRACE.length - 1;
  treads.forEach((t, ti) => {
    const [a, b, c, d] = [0, 1, 2, 3].map((i) => L(t.ring, i)), up = t.k === 0 ? top : treadHeight(top, t.k - 1);
    const below: V3 = [(a[0] + c[0]) / 2, t.h - 5, (a[2] + c[2]) / 2], land: V3 = [(a[0] + b[0]) / 2 - (d[0] - a[0]) * 4, t.h, (a[2] + b[2]) / 2 - (d[2] - a[2]) * 4];
    m.poly([at(a, t.h), at(b, t.h), at(c, t.h), at(d, t.h)], t.dry ? CONCRETE : WET, below);
    m.poly([at(a, t.h), at(b, t.h), at(b, up), at(a, up)], t.dry ? RISER : WET, land);
    // ends of the flight: the first segment's start and the last segment's end
    const seg = ti % nseg;
    if (seg === 0) m.poly([at(a, bed), at(d, bed), at(d, t.h), at(a, t.h)], RISER, at(b, t.h));
    if (seg === nseg - 1) m.poly([at(b, bed), at(c, bed), at(c, t.h), at(b, t.h)], RISER, at(a, t.h));
  });
  // the front of the last tread, down to the bed
  for (const t of treads.slice(-nseg)) {
    const a = L(t.ring, 0), c = L(t.ring, 2), d = L(t.ring, 3);
    m.poly([at(d, bed), at(c, bed), at(c, t.h), at(d, t.h)], WET, [(c[0] + d[0]) / 2 - (d[0] - a[0]) * 4, t.h, (c[2] + d[2]) / 2 - (d[2] - a[2]) * 4]);
  }
}

/** One plinth in the croc's frame (a river-ward from the bank line, b across, y absolute): a level block. */
function plinth(m: Model, g: number): void {
  const { a0, a1, hb, top } = PLINTH;
  m.box(a0, a1, -hb, hb, WATER_LEVEL - 1.2, g + top, PLINTH_SIDE, PLINTH_TOP);
}

/** Body profile keys along the axis from the tail tip: [distance, half width, half height]; sampled finer below. */
const KEYS: [number, number, number][] = [
  [0, 0.02, 0.03], [0.3, 0.05, 0.06], [0.65, 0.08, 0.085], [1.0, 0.115, 0.11], [1.35, 0.155, 0.13], [1.7, 0.2, 0.15],
  [2.0, 0.215, 0.155], [2.25, 0.2, 0.145], [2.45, 0.16, 0.12], [2.62, 0.15, 0.115],
];
const LEN = KEYS[KEYS.length - 1][0];
function profile(s: number): [number, number] {
  let i = 1;
  while (i < KEYS.length - 1 && KEYS[i][0] < s) i++;
  const [s0, w0, h0] = KEYS[i - 1], [s1, w1, h1] = KEYS[i], t = Math.min(1, Math.max(0, (s - s0) / (s1 - s0)));
  return [w0 + (w1 - w0) * t, h0 + (h1 - h0) * t];
}
/**
 * The axis: low and nearly level over the plinth (belly just above it, 3 degrees), lifting to about 20 degrees from the
 * front legs forward so that the head is held up over the water.
 */
const angle = (s: number): number => 0.05 + 0.3 * Math.min(1, Math.max(0, (s - 1.45) / 0.7)) ** 2;
/** Axis point and unit direction at s (a river-ward from the bank line, y above the plinth top). */
function axis(s: number): { a: number; y: number; da: number; dy: number } {
  let a = PLINTH.a0 + 0.13, y = 0;
  const n = Math.max(1, Math.ceil(s / 0.05)), ds = s / n;
  for (let j = 0; j < n; j++) { const u = angle((j + 0.5) * ds); a += Math.cos(u) * ds; y += Math.sin(u) * ds; }
  return { a, y, da: Math.cos(angle(s)), dy: Math.sin(angle(s)) };
}

const hash = (i: number, k: number): number => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
/**
 * Fish-scale plates: each quad of the loft is two triangles, a verdigris face and a darker (or bronze-brown) edge, in
 * staggered rows, so the plates read as overlapping scales; the underside is dark bronze.
 */
function scale(i: number, k: number, n: number): [THREE.Color, THREE.Color] {
  if (Math.sin(((k + 0.5) / n) * Math.PI * 2) < -0.5) return [BRONZE_DARK, BRONZE_DARK];
  const r = hash(i, k), face = r < 0.4 ? VERD : r < 0.75 ? VERD_2 : VERD_3;
  return [face, (i + k) % 2 === 0 && hash(k, i) < 0.55 ? EDGE : VERD_2];
}

interface Ring { a: number; y: number; da: number; dy: number; w: number; h: number }
/** A loft of elliptical rings perpendicular to their axis (da, dy) in the a-y plane: half width w, half height h. */
function loft(m: Model, rings: Ring[], n: number, colour: (i: number, k: number) => [THREE.Color, THREE.Color], tip?: THREE.Color): void {
  const pts = rings.map((r) => {
    const out: V3[] = [];
    for (let k = 0; k < n; k++) { const u = (k / n) * Math.PI * 2, c = Math.cos(u), s = Math.sin(u); out.push([r.a - r.dy * s * r.h, r.y + r.da * s * r.h, c * r.w]); }
    return out;
  });
  for (let i = 1; i < pts.length; i++) {
    const ref: V3 = [(rings[i].a + rings[i - 1].a) / 2, (rings[i].y + rings[i - 1].y) / 2, 0];
    for (let k = 0; k < n; k++) {
      const [c0, c1] = colour(i, k), p00 = pts[i - 1][k], p10 = pts[i][k], p11 = pts[i][(k + 1) % n], p01 = pts[i - 1][(k + 1) % n];
      m.poly([p00, p10, p11], c0, ref);
      m.poly([p00, p11, p01], c1, ref);
    }
  }
  const last = pts[pts.length - 1], e = rings[rings.length - 1], end: V3 = [e.a + e.da * 0.03, e.y + e.dy * 0.03, 0];
  for (let k = 0; k < n; k++) m.poly([last[k], last[(k + 1) % n], end], tip ?? colour(pts.length, k)[0], [e.a - e.da, e.y - e.dy, 0]);
}

/** A curled spiral knob winding inwards in the a-y plane, its base at p (verdigris, the worn outer turn bronze). */
function knob(m: Model, p: V3, r: number, turns: number): void {
  const steps = Math.round(turns * 8);
  let prev: V3 = [p[0], p[1], p[2]];
  for (let j = 1; j <= steps; j++) {
    const t = j / steps, u = t * turns * Math.PI * 2, rr = r * (1 - 0.7 * t);
    const q: V3 = [p[0] + Math.sin(u) * rr, p[1] + r - Math.cos(u) * rr, p[2]];
    m.tube(prev, q, 0.02 - 0.009 * t, 0.02 - 0.009 * t, 4, t > 0.2 && t < 0.55 ? BRONZE : VERD_3, j === steps);
    prev = q;
  }
}

/** A short bent leg: from the body's side out to an elbow and down to a flat clawed foot on the plinth. */
function leg(m: Model, sh: V3, el: V3, ft: V3, r: number, sb: number, claws: boolean): void {
  m.tube(sh, el, r, r * 0.85, 6, VERD_2, true);
  m.tube(el, ft, r * 0.85, r * 0.7, 6, VERD, true);
  m.box(ft[0] - 0.05, ft[0] + 0.07, ft[2] - 0.045, ft[2] + 0.045, ft[1] - 0.025, ft[1] + 0.01, BRONZE);
  if (claws) for (const c of [-1, 0, 1]) m.tube([ft[0] + 0.06, ft[1] - 0.005, ft[2] + c * 0.03], [ft[0] + 0.12, ft[1] - 0.02, ft[2] + c * 0.042 + sb * 0.01], 0.014, 0.005, 3, BRONZE, true);
}

/** A bronze crocodile: tail on the plinth, low heavy body lifting to the head held out over the water, jaws open. */
function crocodile(m: Model, g: number, high: boolean): void {
  const y0 = g + PLINTH.top, n = high ? 14 : 6;
  const ss = high ? Array.from({ length: Math.round(LEN / 0.12) + 1 }, (_, j) => (j * LEN) / Math.round(LEN / 0.12)) : KEYS.map((k) => k[0]);
  const ring = (s: number): Ring => { const p = axis(s), [w, h] = profile(s); return { a: p.a, y: y0 + p.y + h * 0.97, da: p.da, dy: p.dy, w, h }; };
  loft(m, ss.map(ring), n, (i, k) => scale(i, k, n));
  // the open jaws reaching forward from the skull: the upper one lifted about 30 degrees, the lower one about 15 down
  const hd = ring(LEN), ha = hd.a, hy = hd.y;
  const jaw = (ang: number, len: number, w0: number, h0: number, dy0: number, inner: number): void => {
    const da = Math.cos(ang), dy = Math.sin(ang);
    const rings = [0, 0.3, 0.6, 0.85, 1].map((t) => ({ a: ha + da * len * t, y: hy + dy0 + dy * len * t, da, dy, w: w0 * (1 - 0.62 * t), h: h0 * (1 - 0.5 * t) }));
    loft(m, rings, n, (i, k) => (Math.sin(((k + 0.5) / n) * Math.PI * 2) * inner > 0.3 ? [MOUTH, MOUTH] : i >= 4 ? [BRONZE, BRONZE] : scale(i + 30, k, n)), BRONZE);
    if (!high) return;
    for (let t = 0.15; t < 0.92; t += 0.11) for (const sb of [-1, 1]) {
      const a = ha + da * len * t, y = hy + dy0 + dy * len * t, w = w0 * (1 - 0.62 * t) * 0.8, hh = h0 * (1 - 0.5 * t);
      const ea = -dy * hh * inner, ey = da * hh * inner, ta = -dy * 0.04 * inner, ty = da * 0.04 * inner;
      m.poly([[a + ea - da * 0.018, y + ey - dy * 0.018, sb * w], [a + ea + da * 0.018, y + ey + dy * 0.018, sb * w], [a + ea + ta, y + ey + ty, sb * w * 0.95]], TOOTH, [a, y, 0]);
    }
  };
  jaw(0.52, 0.62, 0.12, 0.07, 0.025, -1);
  jaw(-0.26, 0.6, 0.11, 0.055, -0.06, 1);
  // short bent legs, elbows out, flat clawed feet on the plinth beside the body
  for (const sb of [-1, 1]) {
    const f = ring(1.5), fw = f.w, fy = f.y - f.h * 0.25;
    leg(m, [f.a, fy, sb * fw * 0.8], [f.a - 0.03, y0 + 0.14, sb * (fw + 0.17)], [f.a + 0.07, y0 + 0.025, sb * (fw + 0.11)], 0.06, sb, high);
    const k = ring(0.75), kw = k.w, ky = k.y - k.h * 0.25;
    leg(m, [k.a, ky, sb * kw * 0.8], [k.a - 0.08, y0 + 0.11, sb * (kw + 0.15)], [k.a - 0.02, y0 + 0.025, sb * (kw + 0.1)], 0.05, sb, high);
    if (high) m.tube([ha - 0.03, hy + hd.h * 0.85, sb * 0.07], [ha + 0.05, hy + hd.h * 1.1, sb * 0.08], 0.033, 0.024, 5, BRONZE_DARK, true); // eye ridge
  }
  if (!high) return;
  // curled spiral knobs on top of the skull and at the tip of the upper jaw
  knob(m, [ha - 0.06, hy + hd.h * 0.9, 0.05], 0.055, 1.3);
  knob(m, [ha - 0.06, hy + hd.h * 0.9, -0.05], 0.055, 1.3);
  knob(m, [ha + Math.cos(0.52) * 0.56, hy + 0.06 + Math.sin(0.52) * 0.56, 0], 0.045, 1.3);
  // a low serrated ridge along the back and the tail, the worn tops bronze
  for (let s = 0.12; s < LEN - 0.12; s += 0.09) {
    const r = ring(s), nx = -r.dy, ny = r.da;
    const base = (d: number): V3 => [r.a + d * r.da + nx * r.h, r.y + d * r.dy + ny * r.h, 0];
    const peak: V3 = [r.a + 0.015 * r.da + nx * (r.h + 0.035), r.y + 0.015 * r.dy + ny * (r.h + 0.035), 0];
    m.poly([base(-0.04), base(0.04), peak], BRONZE, [r.a, r.y, 0.3]);
    m.poly([base(-0.04), base(0.04), peak], BRONZE, [r.a, r.y, -0.3]);
  }
}

/** The terrace and the two crocodiles on their plinths (chunk 0_-1). */
export const buildCrocodiles: LandmarkBuilder = ({ data, ctx }) => {
  if (`${data.cx}_${data.cz}` !== CROC_KEY) return null;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, high = ctx.detail === 'high';
  const top = terraceTop((x, z) => ctx.height.sample(x, z));
  const m = new Model().world();
  steps(m, ox, oz, top);
  for (const c of crocodiles()) {
    m.frame({ cx: c.x - ox, cz: c.z - oz, ux: c.ux, uz: c.uz });
    plinth(m, top);
    crocodile(m, top, high);
  }
  return m.mesh(ctx, 'bronze-crocodiles');
};
