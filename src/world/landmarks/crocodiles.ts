// Icons Q1 (rounds 3-4): the Kuching Waterfront's riverside stepped terrace between the Darul Hana Bridge's south
// landing and the small jetty past the Square Tower, and the two bronze crocodiles on square plinths at its edge.
// Procedural model; positions and their basis in src/world/icons/places.ts, sources and labels in
// docs/night2/crocs/NOTES.md. Registered only with the `icons` flag (landmarks/index.ts).
//
// VERIFIED FORM (the owner's three photographs; a Mapillary sequence; looked at only): wide grey concrete steps
// straight down into the water with no railing; a square concrete plinth at the terrace edge; on it a cast-bronze
// crocodile with a blue-green verdigris, a straight body rising from the tail on the plinth to the raised head,
// propped on short clawed front legs at the plinth's river edge, the jaws wide open over the water (a long upper jaw
// raised steeply, the lower one near level, teeth), curled spiral knobs on the skull and the snout, fish-scale plates
// with bronze-brown showing at their edges, a low serrated ridge along the back and tail. APPROXIMATE: every
// dimension and angle, the number of steps, the second crocodile, the scale pattern. Nothing was copied or traced.
import type * as THREE from 'three';
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { CHUNK_SIZE, WATER_LEVEL } from '../config.ts';
import { CROC_KEY, PLINTH, TERRACE, crocodiles, terraceTop, terraceTreads, treadHeight } from '../icons/places.ts';
import { Model, col, type V3 } from './kit.ts';

const CONCRETE = col(0xa6a49e), RISER = col(0x8d8c86), WET = col(0x6c6a61), PLINTH_TOP = col(0xaaa8a1), PLINTH_SIDE = col(0x8f8d86);
const VERD = col(0x3e7766), VERD_DARK = col(0x30614f), BRONZE = col(0x6f4a32), BRONZE_DARK = col(0x4e3526), MOUTH = col(0x5a3a2c), TOOTH = col(0xb9a27a);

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

/** Body sections along the straight axis from the tail tip: [distance, half width, half height]. */
const BODY: [number, number, number][] = [
  [0, 0.02, 0.03], [0.3, 0.05, 0.06], [0.65, 0.08, 0.085], [1.0, 0.115, 0.11], [1.35, 0.155, 0.13], [1.7, 0.2, 0.15],
  [2.0, 0.215, 0.155], [2.25, 0.2, 0.145], [2.45, 0.16, 0.12], [2.62, 0.15, 0.115],
];
/** The axis rises at THETA (rad, about 8 degrees) from the tail tip near the plinth's back towards the river. */
const THETA = 0.14, CT = Math.cos(THETA), ST = Math.sin(THETA);

/** Fish-scale plates: verdigris in staggered rows, bronze-brown at some plate edges, a darker bronze underside. */
function scale(i: number, k: number, n: number): THREE.Color {
  if (Math.sin(((k + 0.5) / n) * Math.PI * 2) < -0.45) return BRONZE_DARK;
  if ((i * 7 + k * 3) % 9 === 0) return BRONZE;
  return (k + (i % 2)) % 2 ? VERD : VERD_DARK;
}

interface Ring { a: number; y: number; da: number; dy: number; w: number; h: number }
/** A loft of elliptical rings perpendicular to their axis (da, dy) in the a-y plane: half width w, half height h. */
function loft(m: Model, rings: Ring[], n: number, colour: (i: number, k: number) => THREE.Color): void {
  const pts = rings.map((r) => {
    const out: V3[] = [];
    for (let k = 0; k < n; k++) { const u = (k / n) * Math.PI * 2, c = Math.cos(u), s = Math.sin(u); out.push([r.a - r.dy * s * r.h, r.y + r.da * s * r.h, c * r.w]); }
    return out;
  });
  for (let i = 1; i < pts.length; i++) {
    const ref: V3 = [(rings[i].a + rings[i - 1].a) / 2, (rings[i].y + rings[i - 1].y) / 2, 0];
    for (let k = 0; k < n; k++) m.poly([pts[i - 1][k], pts[i][k], pts[i][(k + 1) % n], pts[i - 1][(k + 1) % n]], colour(i, k), ref);
  }
  const last = pts[pts.length - 1], e = rings[rings.length - 1], tip: V3 = [e.a + e.da * 0.03, e.y + e.dy * 0.03, 0];
  for (let k = 0; k < n; k++) m.poly([last[k], last[(k + 1) % n], tip], colour(pts.length, k), [e.a - e.da, e.y - e.dy, 0]);
}

/** A curled spiral knob winding inwards in the a-y plane, its base at p. */
function knob(m: Model, p: V3, r: number, turns: number): void {
  const steps = Math.round(turns * 8);
  let prev: V3 = [p[0], p[1], p[2]];
  for (let j = 1; j <= steps; j++) {
    const t = j / steps, u = t * turns * Math.PI * 2, rr = r * (1 - 0.7 * t);
    const q: V3 = [p[0] + Math.sin(u) * rr, p[1] + r - Math.cos(u) * rr, p[2]];
    m.tube(prev, q, 0.022 - 0.01 * t, 0.022 - 0.01 * t, 4, VERD, j === steps);
    prev = q;
  }
}

/** A bronze crocodile: tail on the plinth, straight body rising to the head held out over the water, jaws open. */
function crocodile(m: Model, g: number, high: boolean): void {
  const y0 = g + PLINTH.top, n = high ? 10 : 6;
  const at = (s: number): [number, number] => [PLINTH.a0 + 0.13 + s * CT, y0 + 0.03 + s * ST];
  const body = high ? BODY : BODY.filter((_, i) => i % 2 === 0 || i === BODY.length - 1);
  loft(m, body.map(([s, w, h]) => { const [a, y] = at(s); return { a, y: y + h * 0.9, da: CT, dy: ST, w, h }; }), n, (i, k) => scale(i, k, n));
  // the open jaws from the skull: the upper one raised steeply, the lower one near level
  const [ha, hy0] = at(2.62), hy = hy0 + 0.115 * 0.9;
  const jaw = (ang: number, len: number, w0: number, h0: number, dy0: number, inner: number): void => {
    const da = Math.cos(ang), dy = Math.sin(ang);
    const rings = [0, 0.35, 0.7, 1].map((t) => ({ a: ha + da * len * t, y: hy + dy0 + dy * len * t, da, dy, w: w0 * (1 - 0.6 * t), h: h0 * (1 - 0.5 * t) }));
    loft(m, rings, n, (i, k) => (Math.sin(((k + 0.5) / n) * Math.PI * 2) * inner > 0.3 ? MOUTH : scale(i + 3, k, n)));
    if (!high) return;
    for (let t = 0.2; t < 0.95; t += 0.13) for (const sb of [-1, 1]) {
      const a = ha + da * len * t, y = hy + dy0 + dy * len * t, w = w0 * (1 - 0.6 * t) * 0.8, hh = h0 * (1 - 0.5 * t);
      const ea = -dy * hh * inner, ey = da * hh * inner, ta = -dy * 0.05 * inner, ty = da * 0.05 * inner;
      m.poly([[a + ea - da * 0.02, y + ey - dy * 0.02, sb * w], [a + ea + da * 0.02, y + ey + dy * 0.02, sb * w], [a + ea + ta, y + ey + ty, sb * w * 0.95]], TOOTH, [a, y, 0]);
    }
  };
  jaw(0.85, 0.5, 0.15, 0.095, 0.03, -1); // upper jaw, about 50 degrees up, teeth on its underside
  jaw(-0.08, 0.52, 0.14, 0.07, -0.08, 1); // lower jaw, about level, teeth on top
  // short front legs with clawed feet at the plinth's river edge; hind legs tucked beside the tail
  for (const sb of [-1, 1]) {
    const [fa, fy] = at(1.5), elbow: V3 = [fa + 0.07, y0 + 0.17, sb * 0.31], foot: V3 = [fa + 0.03, y0 + 0.03, sb * 0.3];
    m.tube([fa, fy + 0.07, sb * 0.14], elbow, 0.07, 0.055, 6, VERD_DARK, true);
    m.tube(elbow, foot, 0.055, 0.045, 6, VERD, true);
    const [ka, ky] = at(0.8);
    m.tube([ka, ky + 0.05, sb * 0.1], [ka + 0.05, y0 + 0.03, sb * 0.24], 0.055, 0.04, 5, VERD_DARK, true);
    if (!high) continue;
    for (const c of [-1, 0, 1]) m.tube(foot, [foot[0] + 0.09, foot[1] - 0.01, foot[2] + sb * 0.03 + c * 0.045], 0.02, 0.006, 3, BRONZE, true);
    m.tube([ha - 0.02, hy + 0.1, sb * 0.07], [ha + 0.06, hy + 0.13, sb * 0.08], 0.035, 0.025, 5, BRONZE_DARK, true); // eye ridge
  }
  if (!high) return;
  // curled spiral knobs on the skull and at the tip of the upper jaw
  knob(m, [ha - 0.06, hy + 0.1, 0.05], 0.06, 1.3);
  knob(m, [ha - 0.06, hy + 0.1, -0.05], 0.06, 1.3);
  knob(m, [ha + Math.cos(0.85) * 0.46, hy + 0.07 + Math.sin(0.85) * 0.46, 0], 0.05, 1.3);
  // a low serrated ridge along the back and the tail
  for (let s = 0.12; s < 2.5; s += 0.1) {
    let i = 1;
    while (i < BODY.length - 1 && BODY[i][0] < s) i++;
    const [s0, , h0] = BODY[i - 1], [s1, , h1] = BODY[i], h = h0 + ((h1 - h0) * (s - s0)) / (s1 - s0), [a, y] = at(s), cy = y + h * 0.9;
    const base = (d: number): V3 => [a + d * CT - ST * h, cy + d * ST + CT * h, 0];
    const peak: V3 = [a + 0.02 * CT - ST * (h + 0.04), cy + 0.02 * ST + CT * (h + 0.04), 0];
    m.poly([base(-0.045), base(0.045), peak], BRONZE, [a, cy, 0.3]);
    m.poly([base(-0.045), base(0.045), peak], BRONZE, [a, cy, -0.3]);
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
