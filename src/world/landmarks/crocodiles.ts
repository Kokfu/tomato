// Icons Q1, rebuilt (round 3): the Kuching Waterfront's riverside stepped terrace between the Darul Hana Bridge's
// south landing and the small jetty past the Square Tower, and the two metal crocodiles lying head down along its
// sloping cheek blocks. Procedural model; positions and their basis in src/world/icons/places.ts, sources and labels
// in docs/night2/crocs/NOTES.md. Registered only with the `icons` flag (landmarks/index.ts).
//
// VERIFIED FORM (the owner's photographs; a Mapillary sequence, looked at only): wide grey concrete steps straight down
// into the water with no railing; a crocodile in dark grey metal with a slight green patina, long and low, rows of
// raised scutes down the back and tail, splayed front legs gripping the block, head down towards the water, lying
// along the sloping top of a cheek block with the tail trailing up it. APPROXIMATE: every dimension, the number of
// steps, the second crocodile, the scute pattern. No photograph was copied or traced.
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { CHUNK_SIZE, WATER_LEVEL } from '../config.ts';
import { CHEEK, CROC_KEY, STEP, TERRACE, crocodiles, terraceTop, terraceTreads, treadHeight } from '../icons/places.ts';
import { Model, col, type V3 } from './kit.ts';

const CONCRETE = col(0xa6a49e), RISER = col(0x8d8c86), WET = col(0x6c6a61), CHEEK_TOP = col(0xb0aea8), CHEEK_SIDE = col(0x96948e);
const DARK = col(0x33393a), PATINA = col(0x46524d), SCUTE = col(0x5b6762), BELLY = col(0x2a2f2e), EYE = col(0x141716);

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

/** Height of the cheek block's top above the promenade at `a` (metres river-ward of the bank line). */
const cheekTop = (a: number): number => (a <= CHEEK.flat ? CHEEK.top : CHEEK.top - (a - CHEEK.flat) * (STEP.rise / STEP.tread));

/** One cheek block in the croc's frame (a river-ward, b across, y absolute). */
function cheek(m: Model, g: number): void {
  const bed = WATER_LEVEL - 1.2, { a0, a1, hb, flat } = CHEEK, y = (a: number) => g + cheekTop(a);
  for (const s of [-1, 1]) {
    m.poly([[a0, g - 0.3, s * hb], [flat, g - 0.3, s * hb], [flat, y(flat), s * hb], [a0, y(a0), s * hb]], CHEEK_SIDE, [0, g, 0]);
    m.poly([[flat, bed, s * hb], [a1, bed, s * hb], [a1, y(a1), s * hb], [flat, y(flat), s * hb]], CHEEK_SIDE, [0, g, 0]);
  }
  m.poly([[a0, y(a0), -hb], [flat, y(flat), -hb], [flat, y(flat), hb], [a0, y(a0), hb]], CHEEK_TOP, [0, g - 5, 0]);
  m.poly([[flat, y(flat), -hb], [a1, y(a1), -hb], [a1, y(a1), hb], [flat, y(flat), hb]], CHEEK_TOP, [0, g - 5, 0]);
  m.poly([[a1, bed, -hb], [a1, bed, hb], [a1, y(a1), hb], [a1, y(a1), -hb]], CHEEK_SIDE, [0, g, 0]);
  m.poly([[a0, g - 0.3, -hb], [a0, g - 0.3, hb], [a0, y(a0), hb], [a0, y(a0), -hb]], CHEEK_SIDE, [a1, g, 0]);
}

/** Body sections from the tail tip to the snout: [a, half width, half height]. */
const BODY: [number, number, number][] = [
  [-1.5, 0.025, 0.035], [-1.2, 0.05, 0.07], [-0.8, 0.08, 0.1], [-0.4, 0.12, 0.13], [-0.05, 0.17, 0.14], [0.3, 0.24, 0.15],
  [0.75, 0.28, 0.16], [1.2, 0.27, 0.15], [1.55, 0.22, 0.13], [1.8, 0.17, 0.11], [2.0, 0.16, 0.1], [2.3, 0.13, 0.08],
  [2.6, 0.09, 0.06], [2.85, 0.06, 0.045], [2.98, 0.03, 0.03],
];

/** A crocodile lying along the cheek block, head down towards the water (croc frame, block top at g + cheekTop). */
function crocodile(m: Model, g: number, high: boolean): void {
  const n = high ? 8 : 5, body = high ? BODY : BODY.filter((_, i) => i % 2 === 0 || i === BODY.length - 1);
  const ring = ([a, w, h]: [number, number, number]): V3[] => {
    const yc = g + cheekTop(a) + h * 0.85, out: V3[] = [];
    for (let k = 0; k < n; k++) { const u = (k / n) * Math.PI * 2; out.push([a, yc + Math.sin(u) * h, Math.cos(u) * w]); }
    return out;
  };
  const rings = body.map(ring);
  for (let i = 1; i < rings.length; i++) {
    const [a0] = body[i - 1], [a1] = body[i], yc = g + cheekTop((a0 + a1) / 2) + body[i][2] * 0.85;
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n, s = Math.sin(((k + 0.5) / n) * Math.PI * 2);
      m.poly([rings[i - 1][k], rings[i][k], rings[i][k1], rings[i - 1][k1]], s > 0.35 ? PATINA : s < -0.35 ? BELLY : DARK, [(a0 + a1) / 2, yc, 0]);
    }
  }
  const tip = rings[rings.length - 1], tipC: V3 = [body[body.length - 1][0] + 0.02, tip[0][1], 0];
  for (let k = 0; k < n; k++) m.poly([tip[k], tip[(k + 1) % n], tipC], DARK, [body[body.length - 1][0] - 0.2, tipC[1], 0]);
  // legs: splayed front legs gripping the sides of the block, hind legs folded beside the body
  const top = (a: number) => g + cheekTop(a);
  for (const s of [-1, 1]) {
    const sh: V3 = [1.5, top(1.5) + 0.14, s * 0.17], el: V3 = [1.62, top(1.62) + 0.12, s * 0.42], ha: V3 = [1.72, top(1.72) - 0.02, s * 0.6], fi: V3 = [1.78, top(1.78) - 0.22, s * 0.6];
    m.tube(sh, el, 0.09, 0.065, 6, DARK, true);
    m.tube(el, ha, 0.065, 0.05, 6, DARK, true);
    m.tube(ha, fi, 0.045, 0.03, 5, PATINA, true);
    const hp: V3 = [0.3, top(0.3) + 0.14, s * 0.2], kn: V3 = [0.08, top(0.08) + 0.1, s * 0.44], ft: V3 = [0.32, top(0.32) - 0.04, s * 0.58];
    m.tube(hp, kn, 0.095, 0.07, 6, DARK, true);
    m.tube(kn, ft, 0.06, 0.04, 5, PATINA, true);
    if (!high) continue;
    for (const c of [-1, 0, 1]) {
      m.tube(fi, [fi[0] + 0.08 + c * 0.04, fi[1] - 0.1, fi[2] + s * 0.02], 0.018, 0.006, 3, SCUTE, true);
      m.tube(ft, [ft[0] + 0.09, ft[1] - 0.06, ft[2] + s * 0.04 + c * 0.05], 0.018, 0.006, 3, SCUTE, true);
    }
    // eyes on the raised skull, behind the long snout
    m.tube([2.05, top(2.05) + 0.17, s * 0.075], [2.1, top(2.1) + 0.22, s * 0.08], 0.04, 0.03, 5, EYE, true);
  }
  if (!high) return;
  // rows of raised scutes: four rows on the back, a double crest along the tail
  for (let a = -1.35; a <= 1.62; a += 0.15) {
    let i = 1;
    while (i < BODY.length - 1 && BODY[i][0] < a) i++;
    const [a0, w0, h0] = BODY[i - 1], [a1, w1, h1] = BODY[i], f = (a - a0) / (a1 - a0), w = w0 + (w1 - w0) * f, h = h0 + (h1 - h0) * f;
    const y = g + cheekTop(a) + h * 0.85 + h * 0.95, rows = a < 0 ? [-0.3, 0.3] : [-0.55, -0.2, 0.2, 0.55], tall = a < 0 ? 0.07 : 0.045;
    for (const r of rows) {
      const b = r * w, yy = y - Math.abs(r) * h * 0.35, dy = (STEP.rise / STEP.tread) * 0.05;
      const p0: V3 = [a - 0.05, yy + dy, b], p1: V3 = [a + 0.05, yy - dy, b], pk: V3 = [a + 0.01, yy + tall, b];
      m.poly([p0, p1, pk], SCUTE, [a, yy, b - 0.3]);
      m.poly([p0, p1, pk], SCUTE, [a, yy, b + 0.3]);
    }
  }
}

/** The terrace and the two crocodiles on their cheek blocks (chunk 0_-1). */
export const buildCrocodiles: LandmarkBuilder = ({ data, ctx }) => {
  if (`${data.cx}_${data.cz}` !== CROC_KEY) return null;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, high = ctx.detail === 'high';
  const top = terraceTop((x, z) => ctx.height.sample(x, z));
  const m = new Model().world();
  steps(m, ox, oz, top);
  for (const c of crocodiles()) {
    m.frame({ cx: c.x - ox, cz: c.z - oz, ux: c.ux, uz: c.uz });
    cheek(m, top);
    crocodile(m, top, high);
  }
  return m.mesh(ctx, 'bronze-crocodiles');
};
