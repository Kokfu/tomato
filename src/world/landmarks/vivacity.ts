// S3a: Vivacity Megamall on Jalan Wan Alwi (OSM way 249608123) as a model fitted to its mapped outline: the podium with
// its frontage on Jalan Wan Alwi as the licensed photograph shows it (a wall of coloured cubes at the west end with the
// name across it, pink-brown stone cladding with stacked tenant boards, a glazed atrium, palms), car-park decks on the
// back and the west end, the mapped car-park entrances, and the condominium towers on the podium.
// What is mapped and what is approximate: district/malls.ts and docs/south/s3a/NOTES.md. Registered with `?malls=1`.
import * as THREE from 'three';
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { CHUNK_SIZE, QUANT } from '../config.ts';
import { Model, col, findBuilding, fitFootprint, pointInRing, type V3 } from './kit.ts';
import { VIVACITY, VIVACITY_ID, VIVACITY_PORTALS, VIVACITY_PORTE, VIVACITY_TOWERS, vivacityColumns, vivacityPart } from '../district/malls.ts';
import { hash3 } from '../arch/frontage.ts';
import { kapcai } from '../district/IndiaStreetMesh.ts';

const STONE = [col(0x9a776c), col(0xab887b), col(0x8a6a61), col(0xb69a8c), col(0x7e625a)];
const hexes = (a: number[]) => a.map((h) => new THREE.Color(h));
/** The photograph's cubes: light tops, yellow / orange / tan left faces, black / brown right faces. */
const CUBE_TOP = hexes([0xd8d7d1, 0xc6c5bf, 0xeeeae0, 0xb8b2a4]), CUBE_LEFT = hexes([0xe9b52a, 0xde8b2c, 0xc9a35a, 0xf0c94a]), CUBE_RIGHT = hexes([0x1d1c1b, 0x3a2c22, 0x5a4535, 0x262422]);
const CUBES = [CUBE_LEFT[0], CUBE_RIGHT[0]];
const DARK = col(0x22262a), GLASS = col(0x41606a), GLASS_2 = col(0x2f474f), MULLION = col(0xb9bfc2), WHITE = col(0xeeeeea), GREY = col(0x6d7074);
const CONCRETE = col(0xb3afa7), ROOF = col(0x9c9c98), DECK = col(0x6f8d55), CANOPY = col(0xe3e1da), CROWN = col(0x34383c), BAL = col(0xbfd2d6);
const ACCENT = [col(0xe5c021), col(0x7cb342), col(0x8e5aa8)], BANNER = [col(0x2d6db5), col(0x2f9e6e), col(0xe9e2cf), col(0xc2416e), col(0x3a3f8f)];
const BARK = col(0x8a7a66), PALM = col(0x3f6e2e);
/** Tower paint: white, cream, pale grey (the photograph's towers differ a little). */
const TOWER = [col(0xeeeeea), col(0xeae5d8), col(0xd9dcdc), col(0xf0ece4)];

export const buildVivacity: LandmarkBuilder = ({ data, ctx }) => {
  const b = findBuilding(data, [VIVACITY_ID]);
  if (!b) return null;
  const high = ctx.detail === 'high';
  const fp = fitFootprint(b, data, ctx);
  const m = new Model().world();
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  const loc = fp.ring, n = loc.length / 2, g = fp.gMin, g0 = Math.max(g, fp.gMean), top = g0 + VIVACITY.podium, para = top + VIVACITY.parapet;
  const gy = (x: number, z: number) => ctx.height.sample(x + ox, z + oz);
  let a2 = 0;
  for (let i = 0, j = n - 1; i < n; j = i, i++) a2 += loc[j * 2] * loc[i * 2 + 1] - loc[i * 2] * loc[j * 2 + 1];
  const s = a2 > 0 ? -1 : 1;
  const edges = [...Array(n).keys()].map((i) => {
    const j = (i + 1) % n, ax = loc[i * 2], az = loc[i * 2 + 1], L = Math.hypot(loc[j * 2] - ax, loc[j * 2 + 1] - az);
    return { i, ax, az, ex: (loc[j * 2] - ax) / L, ez: (loc[j * 2 + 1] - az) / L, nx: (-(loc[j * 2 + 1] - az) / L) * s, nz: ((loc[j * 2] - ax) / L) * s, L };
  }).filter((e) => e.L > 0.05);
  type E = (typeof edges)[number];
  const P = (e: E, t: number, o: number, y: number): V3 => [e.ax + e.ex * t + e.nx * o, y, e.az + e.ez * t + e.nz * o];
  const face = (e: E, t0: number, t1: number, o: number, y0: number, y1: number, c: THREE.Color) =>
    m.poly([P(e, t0, o, y0), P(e, t1, o, y0), P(e, t1, o, y1), P(e, t0, o, y1)], c, P(e, (t0 + t1) / 2, o - 1, (y0 + y1) / 2));
  const slab = (e: E, t0: number, t1: number, o0: number, o1: number, y: number, c: THREE.Color, down = false) =>
    m.poly([P(e, t0, o0, y), P(e, t1, o0, y), P(e, t1, o1, y), P(e, t0, o1, y)], c, [P(e, t0, o0, 0)[0], y + (down ? 50 : -50), P(e, t0, o0, 0)[2]]);

  // ---- the podium
  for (const e of edges) {
    const part = vivacityPart(e.ax + ox + e.ex * e.L / 2, e.az + oz + e.ez * e.L / 2, e.nx, e.nz);
    if (!high) { face(e, 0, e.L, 0, g - 0.6, para, part === 'cubes' ? CUBES[0] : STONE[0]); continue; }
    const gb = g0 + VIVACITY.groundBand;
    // ground floor: shopfront glazing and a slim canopy on the frontage, stone or car-park deck elsewhere
    if (part === 'back' || part === 'west') face(e, 0, e.L, 0, g - 0.6, gb, CONCRETE);
    else {
      face(e, 0, e.L, 0, g - 0.6, gb, DARK);
      for (let t = 0; t < e.L - 0.5; t += 3) face(e, t, Math.min(e.L, t + 2.8), 0.04, g0 + 0.1, gb - 0.9, GLASS_2);
      slab(e, 0, e.L, 0, 2.4, gb - 0.6, CANOPY);
      slab(e, 0, e.L, 0, 2.4, gb - 0.85, col(0xbcbab2), true);
      face(e, 0, e.L, 2.4, gb - 0.85, gb - 0.6, CANOPY);
    }
    if (part === 'cubes') cubeWall(e, gb, para - 0.2);
    else if (part === 'atrium') {
      face(e, 0, e.L, 0, gb, para, GLASS);
      if (e.L > 20) {
        // the main entrance on Jalan Wan Alwi: a porte-cochere over the drop-off on four columns (APPROXIMATE)
        const c = e.L / 2, w = VIVACITY_PORTE.half, d = VIVACITY_PORTE.depth, y = g0 + 6.2;
        slab(e, c - w, c + w, 0, d, y, col(0xbcbab2), true);
        slab(e, c - w, c + w, 0, d, y + 0.9, CANOPY);
        face(e, c - w, c + w, d, y, y + 0.9, CANOPY);
        for (const t of [c - w - 0.01, c + w + 0.01]) m.poly([P(e, t, 0, y), P(e, t, d, y), P(e, t, d, y + 0.9), P(e, t, 0, y + 0.9)], CANOPY, P(e, c, d / 2, y));
        for (const [wx, wz] of vivacityColumns(data)) { const px = wx - ox, pz = wz - oz; m.lathe(px, pz, [[0.3, gy(px, pz) - 0.2], [0.3, y]], 8, CONCRETE); }
        face(e, c - 4, c + 4, 0.08, g0, g0 + 3.2, col(0x5d7d88));
      }
      for (let t = 1.5; t < e.L; t += 1.5) face(e, t - 0.05, t + 0.05, 0.05, gb, para, MULLION);
      for (let y = gb + 4; y < para; y += 4) face(e, 0, e.L, 0.05, y - 0.08, y + 0.08, MULLION);
    } else {
      stone(e, gb, para, part === 'back' || part === 'west' ? 9 : 5.5, part === 'back' || part === 'west' ? 3.2 : 1.6);
      if (part === 'back' || part === 'west') {
        // car-park decks: dark open slots between the stone bands
        for (let y = gb + 1.1; y + 1.5 < top - 1; y += 3.6) for (let t = 1.5; t < e.L - 2; t += 8.5) face(e, t, Math.min(e.L - 1.5, t + 7.2), 0.05, y, y + 1.5, DARK);
      } else if ((part === 'stone' || part === 'boards') && e.L > 20) {
        // tall plain banners on the long stone faces (no lettering)
        for (let t = 7, k = 0; t < e.L - 5; t += 17, k++) {
          const c = BANNER[hash3(VIVACITY_ID, e.i, k) % BANNER.length];
          face(e, t - 2.2, t + 2.2, 0.08, gb + 3, top - 3, c);
          face(e, t - 1.8, t + 1.8, 0.1, gb + 4, top - 7, c.clone().lerp(WHITE, 0.35));
        }
      }
    }
    face(e, 0, e.L, 0.02, para - 0.6, para, CONCRETE);
  }
  m.cap(loc, fp.holes, top, ROOF);

  // ---- the towers on the podium (APPROXIMATE: footprints, heights and places; the photograph shows them)
  for (const T of VIVACITY_TOWERS) {
    const cx = T.x - ox, cz = T.z - oz, ux = fp.ux, uz = fp.uz, vx = fp.vx, vz = fp.vz;
    if (!pointInRing(cx, cz, loc)) continue;
    const hl = T.l / 2, hw = T.w / 2, H = top + T.floors * VIVACITY.storey;
    const C = (a: number, b: number): [number, number] => [cx + ux * a + vx * b, cz + uz * a + vz * b];
    const ring = [C(-hl, -hw), C(hl, -hw), C(hl, hw), C(-hl, hw)].flat();
    if (high) {
      // roof garden round the tower's foot
      const deck = [C(-hl - 4, -hw - 4), C(hl + 4, -hw - 4), C(hl + 4, hw + 4), C(-hl - 4, hw + 4)].flat();
      m.cap(deck, [ring], top + 0.15, DECK);
      for (let k = 0; k < 6; k++) { const [x, z] = C(-hl - 2 + (k * (T.l + 4)) / 5, (k % 2 ? 1 : -1) * (hw + 2.2)); m.box(x - 0.9, x + 0.9, z - 0.9, z + 0.9, top + 0.15, top + 1.6, PALM); }
    }
    const paint = TOWER[hash3(T.x, T.z, 7) % TOWER.length];
    m.walls(ring, top, H, paint);
    m.cap(ring, [], H, ROOF);
    // the overhanging crown slab and a plant room
    const crown = [C(-hl - 1.4, -hw - 1.4), C(hl + 1.4, -hw - 1.4), C(hl + 1.4, hw + 1.4), C(-hl - 1.4, hw + 1.4)].flat();
    m.cap(crown, [], H + 2.4, CROWN);
    m.cap(crown, [], H + 1.9, CROWN, true);
    m.walls(crown, H + 1.9, H + 2.4, CROWN);
    for (const [a, b] of [[-hl + 0.6, -hw + 0.6], [hl - 0.6, -hw + 0.6], [hl - 0.6, hw - 0.6], [-hl + 0.6, hw - 0.6]]) { const [x, z] = C(a, b); m.box(x - 0.3, x + 0.3, z - 0.3, z + 0.3, H, H + 1.9, WHITE); }
    // the four faces: window bays per storey, a grey band, balconies and coloured frames on the long faces
    const sides = [{ a0: -hl, b0: -hw, da: 1, db: 0, len: T.l, out: [-vx, -vz] }, { a0: hl, b0: -hw, da: 0, db: 1, len: T.w, out: [ux, uz] }, { a0: hl, b0: hw, da: -1, db: 0, len: T.l, out: [vx, vz] }, { a0: -hl, b0: hw, da: 0, db: -1, len: T.w, out: [-ux, -uz] }];
    sides.forEach((sd, si) => {
      const at = (t: number, o: number, y: number): V3 => { const [x, z] = C(sd.a0 + sd.da * t, sd.b0 + sd.db * t); return [x + sd.out[0] * o, y, z + sd.out[1] * o]; };
      const q = (t0: number, t1: number, o: number, y0: number, y1: number, c: THREE.Color) => m.poly([at(t0, o, y0), at(t1, o, y0), at(t1, o, y1), at(t0, o, y1)], c, [cx, (y0 + y1) / 2, cz]);
      const long = sd.len > T.w + 1;
      if (!high) { for (let f = 0; f < T.floors; f++) q(0.6, sd.len - 0.6, 0.03, top + f * VIVACITY.storey + 1.0, top + f * VIVACITY.storey + 2.6, GLASS_2); return; }
      const bayW = 4.2, nb = Math.max(1, Math.round(sd.len / bayW)), bw = sd.len / nb;
      const grey = long ? Math.floor(nb * (si === 0 ? 0.62 : 0.3)) : -1;
      if (grey >= 0) q(grey * bw, Math.min(nb, grey + 2) * bw, 0.06, top, H, GREY);
      for (let f = 0; f < T.floors; f++) {
        const y = top + f * VIVACITY.storey;
        for (let k = 0; k < nb; k++) {
          if (grey >= 0 && (k === grey || k === grey + 1)) continue;
          q(k * bw + 0.45, (k + 1) * bw - 0.45, 0.03, y + 0.9, y + 2.75, GLASS_2);
          const h = hash3(T.x, f * 31 + si, k);
          if (long && (si === 0 ? h % 3 === 0 : h % 5 === 0)) { // a balcony slab with a glass balustrade
            m.poly([at(k * bw + 0.2, 0, y + 0.05), at((k + 1) * bw - 0.2, 0, y + 0.05), at((k + 1) * bw - 0.2, 1.3, y + 0.05), at(k * bw + 0.2, 1.3, y + 0.05)], WHITE);
            q(k * bw + 0.2, (k + 1) * bw - 0.2, 1.3, y + 0.05, y + 1.05, BAL);
          } else if (long && h % 23 === 3) { // the photograph's coloured window frames
            const c = ACCENT[h % ACCENT.length];
            q(k * bw + 0.25, (k + 1) * bw - 0.25, 0.25, y + 0.7, y + 0.9, c); q(k * bw + 0.25, (k + 1) * bw - 0.25, 0.25, y + 2.75, y + 2.95, c);
            q(k * bw + 0.25, k * bw + 0.45, 0.25, y + 0.7, y + 2.95, c); q((k + 1) * bw - 0.45, (k + 1) * bw - 0.25, 0.25, y + 0.7, y + 2.95, c);
          }
        }
      }
    });
  }
  if (!high) return m.mesh(ctx, 'vivacity');

  // ---- car-park entrances (mapped nodes and ramps): a dark mouth in a concrete frame under a striped beam
  for (const p of VIVACITY_PORTALS) {
    const x = p.x - ox, z = p.z - oz, { tx, tz, nx, nz } = p, y = gy(x, z);
    const Q = (a: number, o: number, yy: number): V3 => [x + tx * a + nx * o, yy, z + tz * a + nz * o];
    const q = (a0: number, a1: number, o: number, y0: number, y1: number, c: THREE.Color) => m.poly([Q(a0, o, y0), Q(a1, o, y0), Q(a1, o, y1), Q(a0, o, y1)], c, Q((a0 + a1) / 2, o + (p.ramp ? 1 : -1), (y0 + y1) / 2));
    const beam = p.ramp ? 2.7 : p.h;
    if (p.ramp) {
      // a ramp down the way a car drives: low side walls, a roof over its mouth, the dark way down
      for (const a of [-p.half - 0.3, p.half]) {
        const r = [Q(a, -1, 0), Q(a + 0.3, -1, 0), Q(a + 0.3, 9, 0), Q(a, 9, 0)].flatMap((v) => [v[0], v[2]]);
        m.walls(r, y - 0.2, y + 1.1, CONCRETE); m.cap(r, [], y + 1.1, CONCRETE);
      }
      const roof = [Q(-p.half - 0.3, -1, 0), Q(p.half + 0.3, -1, 0), Q(p.half + 0.3, 5, 0), Q(-p.half - 0.3, 5, 0)].flatMap((v) => [v[0], v[2]]);
      m.cap(roof, [], y + 3.0, CONCRETE);
      m.cap(roof, [], y + 2.7, DARK, true);
      q(-p.half, p.half, 4.95, y - 1.5, y + 2.7, DARK);
      q(-p.half - 0.3, p.half + 0.3, -1, y + 2.7, y + 3.0, CONCRETE);
    } else {
      q(-p.half, p.half, 0.1, y - 0.3, y + p.h, DARK);
      for (const a of [-p.half - 0.4, p.half]) q(a, a + 0.4, 0.2, y - 0.3, y + p.h + 0.8, CONCRETE);
    }
    for (let a = -p.half, k = 0; a < p.half; a += 0.8, k++) q(a, Math.min(p.half, a + 0.8), p.ramp ? -1.03 : 0.22, y + beam + 0.05, y + beam + 0.3, k % 2 ? col(0xe2b81c) : col(0x1d1d1f));
  }

  // ---- palms along the frontage, between Jalan Wan Alwi and the mall, where no road or building is
  const lines: { p: number[]; m: number }[] = [];
  for (const r of data.roads) { if (r.t > 6) continue; lines.push({ p: r.p.map((v) => v / QUANT), m: r.w / QUANT / 2 + 1.4 }); }
  for (const l of [...(data.ctx?.m ?? []), ...(data.ctx?.d ?? [])]) lines.push({ p: l, m: 5 });
  const clear = (x: number, z: number) => {
    if (pointInRing(x, z, loc)) return false;
    for (const l of lines) for (let i = 2; i < l.p.length; i += 2) {
      const ax = l.p[i - 2], az = l.p[i - 1], dx = l.p[i] - ax, dz = l.p[i + 1] - az, l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
      if (Math.hypot(ax + dx * t - x, az + dz * t - z) < l.m) return false;
    }
    return true;
  };
  for (const e of edges) {
    if (e.nz > -0.7 || e.L < 8) continue; // the north (Jalan Wan Alwi) faces
    for (let t = 4; t < e.L - 3; t += 9) for (let o = 3; o < 16; o += 1.5) {
      const [x, , z] = P(e, t, o, 0);
      // A clear patch of ground can still be under the drop-off roof. Keep the
      // whole palm (3.7 m fronds + up to 0.48 m lean) outside its footprint.
      if (e.i === VIVACITY_PORTE.edge && Math.abs(t - e.L / 2) <= VIVACITY_PORTE.half + 4.25
        && o <= VIVACITY_PORTE.depth + 4.25) continue;
      if (!clear(x, z)) continue;
      palm(x, z, gy(x, z), hash3(VIVACITY_ID, e.i, Math.round(t)));
      break;
    }
    // kapcai parked in threes between the palms, nose to the mall
    for (let t = 8.5; t < e.L - 3; t += 18) for (let o = 2.5; o < 12; o += 1.5) {
      const [x, , z] = P(e, t, o, 0);
      if (!clear(x, z) || !clear(x + e.ex * 1.3, z + e.ez * 1.3) || !clear(x - e.ex * 1.3, z - e.ez * 1.3)) continue;
      kapcai(m.buf, { x: x + ox, z: z + oz, tx: e.ex, tz: e.ez, kind: 'kapcai', h: hash3(VIVACITY_ID, e.i, Math.round(t * 7)) }, ox, oz, ctx);
      break;
    }
  }
  return m.mesh(ctx, 'vivacity');

  /** Pink-brown stone panels in bands, the tone changing panel by panel (the photograph's patchwork). */
  function stone(e: E, y0: number, y1: number, colW: number, rowH: number): void {
    const nc = Math.max(1, Math.round(e.L / colW)), cw = e.L / nc;
    for (let k = 0; k < nc; k++) for (let y = y0, r = 0; y < y1 - 0.01; y += rowH, r++) {
      face(e, k * cw, (k + 1) * cw, 0, y, Math.min(y1, y + rowH), STONE[hash3(VIVACITY_ID + e.i, k, r) % STONE.length]);
    }
  }

  /** The wall of cubes: a tumbling-blocks tiling of rhombi (top light, sides darker), clipped to the face. */
  function cubeWall(e: E, y0: number, y1: number): void {
    face(e, 0, e.L, 0, y0, y1, CUBES[1]);
    const a = 1.7, W = a * Math.sqrt(3), H = 1.5 * a;
    const cl = (t: number, y: number): V3 => P(e, Math.max(0, Math.min(e.L, t)), 0.06, Math.max(y0, Math.min(y1, y)));
    for (let j = 0; y0 + j * H - a < y1; j++) for (let i = -1; i * W < e.L + W; i++) {
      const tc = i * W + (j % 2) * (W / 2), yc = y0 + j * H;
      const h = hash3(Math.round(e.ax * 10), j, i);
      const pts = { c: [tc, yc], t: [tc, yc + a], ur: [tc + W / 2, yc + a / 2], lr: [tc + W / 2, yc - a / 2], b: [tc, yc - a], ll: [tc - W / 2, yc - a / 2], ul: [tc - W / 2, yc + a / 2] };
      const rh = (k: (keyof typeof pts)[], c: THREE.Color) => {
        const v = k.map((n) => cl(pts[n][0], pts[n][1]));
        m.poly(v, c, P(e, tc, -1, yc));
      };
      rh(['c', 'ul', 't', 'ur'], CUBE_TOP[h % 4]);
      rh(['c', 'b', 'll', 'ul'], CUBE_LEFT[(h >>> 3) % 4]);
      rh(['c', 'ur', 'lr', 'b'], CUBE_RIGHT[(h >>> 6) % 4]);
    }
  }

  /** A palm: ringed trunk and a crown of arching fronds (the waterfront palm's form, Dressing.ts). */
  function palm(x: number, z: number, y: number, v: number): void {
    const H = 6.5 + (v % 5) * 0.6, lean = ((v >>> 4) % 5 - 2) * 0.08;
    const tx = x + lean * 3, tz = z;
    m.tube([x, y - 0.2, z], [tx, y + H, tz], 0.2, 0.15, 6, BARK);
    for (let i = 0; i < 8; i++) {
      const u = (i / 8) * Math.PI * 2 + (v % 7) * 0.4, cu = Math.cos(u), su = Math.sin(u), droop = 0.3 + ((v >>> (i + 3)) & 3) * 0.12;
      const g = PALM.clone().multiplyScalar(0.85 + ((v >>> i) & 3) * 0.08);
      const F = (r: number, l: number, h: number): V3 => [tx + cu * r - su * l, y + H + h, tz + su * r + cu * l];
      m.poly([F(0.1, -0.2, 0), F(0.1, 0.2, 0), F(1.6, 0.45, 0.6), F(1.6, -0.45, 0.6)], g);
      m.poly([F(1.6, -0.45, 0.6), F(1.6, 0.45, 0.6), F(2.9, 0.3, 0.2 - droop), F(2.9, -0.3, 0.2 - droop)], g.clone().multiplyScalar(0.9));
      m.poly([F(2.9, -0.3, 0.2 - droop), F(2.9, 0.3, 0.2 - droop), F(3.7, 0, -0.6 - droop * 2)], g.clone().multiplyScalar(0.8));
    }
  }
};
