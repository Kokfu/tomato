// S3c: Kuching International Airport's models (district/airport.ts holds the data and the rules; docs/south/s3c/NOTES.md
// the references and the element tables). Everything is built in the chunk worker with the shared landmark material
// (vertex colours, one mesh per builder per chunk): no new material, no Low-tier swap (the landmark material is Lambert),
// no state kept between chunks (no adopter).
//   buildAirfield     the runway's ICAO paint, taxiway lines and holding points (full detail), the perimeter fence and its
//                     gates (full detail), the parked airliners (both details, fewer sides far away)
//   buildTerminal     the landside hall behind the kerb, the leaf roofs over the departure deck and the arrival lanes,
//                     the airside pier with its glazed apron face
//   buildTower        the tower building and the control tower on the mapped "ATC Tower" node
//   buildJetBridges   glazed tunnels round the mapped jet bridges' decks (the road builder keeps their walkable decks)
//   buildAirportPark  bays, cars, kapcai and lamp posts in the car park (the S3b drawer, full detail)
import * as THREE from 'three';
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { CHUNK_SIZE, QUANT } from '../config.ts';
import { Model, col, type V3 } from './kit.ts';
import { drawBays } from './saradiseParking.ts';
import {
  FACADE_S, FENCE_H, FRONT, HALL_H, AIRSIDE_H, LEAF, RUNWAY_W, TOWER_BASE_H, TOWER_H,
  aircraft, airportEnabled, chunkAirportBays, fenceGates, deckY, fencePieces, frontS, frontXZ, inRing, nearAirportCar, taxiwayWidth, type Aircraft,
} from '../district/airport.ts';
import { CAR_PARK, GATES, JET_BRIDGES, PARK_ROADS, RUNWAY, TAXIWAYS, TERMINAL_IDS, TOWER } from '../district/airportData.ts';
import { hash3 } from '../arch/frontage.ts';
import { polyDist } from '../district/saradise.ts';
import type { BuildContext } from '../ChunkManager.ts';

type C = THREE.Color;
const PAINT = col(0xf1f1ec), YELLOW = col(0xe0b12a), POST = col(0x8e9295), WIRE = col(0x7d8285), GATE = col(0x9aa0a3);
const JET = { white: col(0xf3f3f1), wing: col(0xe3e5e6), nacelle: col(0xd9dbdc), dark: col(0x2b3138), gear: col(0x3a3d40), intake: col(0x1d2023) };
const HALL = { glass: col(0x34505a), panel: col(0xb9bdbe), panelLow: col(0xa8acad), band: col(0x8d9293), roof: col(0x9c9fa0), fascia: col(0xd3d5d5), mullion: col(0x6f7579) };
const LEAFC = { under: col(0x86705a), rib: col(0xb9a68c), top: col(0xc4c7c8), rim: col(0xd8dada), column: col(0xb0b4b5) };
const SHRUB = [col(0x355f27), col(0x4f7f34), col(0x6f9a36), col(0x3d6a2c), col(0xa99a35), col(0x355f27), col(0x7a3f28)];
const TWR = { shaft: col(0xe2e3e1), slot: col(0x3c4852), flare: col(0x8c9295), gallery: col(0xd9dbdb), cab: col(0x27353e), roof: col(0xc8cbcc), mast: col(0x9a9ea1), base: col(0xdedfdc), band: col(0x3d4a53) };
const BRIDGE = { wall: col(0xd2d5d6), glass: col(0x3b5560), roof: col(0xbfc2c3), leg: col(0x6b7074) };

// ------------------------------------------------------------------------------------------------------ draping strips
/**
 * A flat strip on the terrain between two world points, `w` wide. It is cut wherever it crosses a terrain grid line or
 * a cell diagonal (the height grid is piecewise linear over 16 m triangles split along x - z = 16 k), so each piece lies
 * on one terrain triangle and its corners, sampled exactly, keep it on the ground.
 */
function drape(m: Model, ax: number, az: number, bx: number, bz: number, w: number, c: C, ox: number, oz: number, ctx: BuildContext, lift = 0.06): void {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
  if (L < 0.02) return;
  const ts = [0, 1];
  const cut = (a0: number, a1: number) => {
    if (a0 === a1) return;
    const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
    for (let k = Math.ceil(lo / 16); k * 16 <= hi; k++) { const t = (k * 16 - a0) / (a1 - a0); if (t > 1e-4 && t < 1 - 1e-4) ts.push(t); }
  };
  cut(ax, bx); cut(az, bz); cut(ax - az, bx - bz);
  ts.sort((a, b) => a - b);
  const px = (-dz / L) * w / 2, pz = (dx / L) * w / 2;
  const v = (x: number, z: number): V3 => [x - ox, ctx.height.sample(x, z) + lift, z - oz];
  for (let i = 1; i < ts.length; i++) {
    const x0 = ax + dx * ts[i - 1], z0 = az + dz * ts[i - 1], x1 = ax + dx * ts[i], z1 = az + dz * ts[i];
    m.poly([v(x0 - px, z0 - pz), v(x1 - px, z1 - pz), v(x1 + px, z1 + pz), v(x0 + px, z0 + pz)], c, [0, -1e4, 0]);
  }
}

// ----------------------------------------------------------------------------------------------------- airfield paint
interface Strip { ax: number; az: number; bx: number; bz: number; w: number; c: C }
let MARKS: Map<string, Strip[]> | null = null;
/** Polyline helpers: point and unit tangent at arc length d. */
function along(p: number[]) {
  const cum = [0];
  for (let i = 2; i < p.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
  const L = cum[cum.length - 1];
  const at = (d: number): [number, number, number, number] => {
    d = Math.max(0, Math.min(L, d));
    let k = 1;
    while (k < cum.length - 1 && cum[k] < d) k++;
    const t = (d - cum[k - 1]) / (cum[k] - cum[k - 1] || 1), ax = p[k * 2 - 2], az = p[k * 2 - 1], bx = p[k * 2], bz = p[k * 2 + 1], l = Math.hypot(bx - ax, bz - az) || 1;
    return [ax + (bx - ax) * t, az + (bz - az) * t, (bx - ax) / l, (bz - az) / l];
  };
  return { L, at };
}
const SEG: Record<string, string> = { 0: 'abcdef', 2: 'abged', 5: 'afgcd', 7: 'abc' };
/**
 * Every painted line of the airfield (world metres), by chunk of its middle: the runway (side stripes, dashed centre
 * line, threshold keys, designators 07 and 25, touchdown-zone bars and aiming points, the ICAO pattern for a 45 m runway:
 * APPROXIMATE), taxiway centre lines (yellow, ending at the runway's edge) and the runway holding points on every taxiway
 * 90 m from the runway's centre line.
 */
function marks(): Map<string, Strip[]> {
  if (MARKS) return MARKS;
  const out = new Map<string, Strip[]>();
  const add = (s: Strip) => { const k = `${Math.floor((s.ax + s.bx) / 2 / CHUNK_SIZE)}_${Math.floor((s.az + s.bz) / 2 / CHUNK_SIZE)}`; const l = out.get(k); if (l) l.push(s); else out.set(k, [s]); };
  const rw = along(RUNWAY.p);
  /** A strip along the runway from d0 to d1 (arc length from its first end), at a lateral offset, cut every 24 m. */
  const runStrip = (d0: number, d1: number, lat: number, w: number) => {
    const n = Math.max(1, Math.ceil(Math.abs(d1 - d0) / 24));
    for (let i = 0; i < n; i++) {
      const [ax, az, adx, adz] = rw.at(d0 + ((d1 - d0) * i) / n), [bx, bz, bdx, bdz] = rw.at(d0 + ((d1 - d0) * (i + 1)) / n);
      add({ ax: ax - adz * lat, az: az + adx * lat, bx: bx - bdz * lat, bz: bz + bdx * lat, w, c: PAINT });
    }
  };
  const half = RUNWAY_W / 2;
  for (const s of [-1, 1]) runStrip(0, rw.L, s * (half - 0.9), 0.9);
  for (let d = 72; d + 30 < rw.L - 72; d += 50) runStrip(d, d + 30, 0, 0.9);
  // the two ends: east (first point) is threshold 25, west (last point) is threshold 07
  for (const [end, text] of [[0, '25'], [1, '07']] as const) {
    const D = (d: number) => (end === 0 ? d : rw.L - d), dir = end === 0 ? 1 : -1;
    const piece = (d0: number, d1: number, lat: number, w: number) => runStrip(D(d0), D(d1), lat * dir, w);
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) piece(6, 36, s * (2.7 + 3.6 * k), 1.8);
    // designator: digits 9 m tall, 3.6 m wide, strokes 1 m, read by a pilot landing (up = into the runway)
    const glyph = (ch: string, u0: number) => {
      const W = 3.6, H = 9, v0 = 48, t = 1;
      const segs: Record<string, [number, number, number, number]> = { a: [0, H, W, H], b: [W, H, W, H / 2], c: [W, H / 2, W, 0], d: [0, 0, W, 0], e: [0, 0, 0, H / 2], f: [0, H / 2, 0, H], g: [0, H / 2, W, H / 2] };
      for (const sname of SEG[ch]) {
        const [x0, y0, x1, y1] = segs[sname];
        // (lateral offsets are to the landing pilot's right; glyph x runs left to right, y away from the threshold)
        if (x0 === x1) piece(v0 + Math.min(y0, y1) - t / 2, v0 + Math.max(y0, y1) + t / 2, u0 + x0, t);
        else { const [xa, xb] = [Math.min(x0, x1) - t / 2, Math.max(x0, x1) + t / 2]; piece(v0 + y0 - t / 2, v0 + y0 + t / 2, u0 + (xa + xb) / 2, xb - xa); }
      }
    };
    glyph(text[0], -4.5); glyph(text[1], 0.9);
    for (const [d, n] of [[150, 3], [300, 3], [550, 2], [700, 2], [850, 1], [1000, 1]] as const) for (let k = 0; k < n; k++) for (const s of [-1, 1]) piece(d, d + 22.5, s * (10 + 0.9 + 3 * k), 1.8);
    for (const s of [-1, 1]) piece(400, 445, s * 14, 8);
  }
  // taxiway centre lines, not on the runway; holding points where a taxiway is 90 m from the runway's centre line
  const rwDist = (x: number, z: number) => { let b = Infinity; for (let i = 2; i < RUNWAY.p.length; i += 2) { const ax = RUNWAY.p[i - 2], az = RUNWAY.p[i - 1], dx = RUNWAY.p[i] - ax, dz = RUNWAY.p[i + 1] - az, l2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
  for (const t of TAXIWAYS) {
    const tw = along(t.p), n = Math.max(1, Math.ceil(tw.L / 4));
    let prev = rwDist(t.p[0], t.p[1]);
    for (let i = 0; i < n; i++) {
      const [ax, az, dx, dz] = tw.at((tw.L * i) / n), [bx, bz] = tw.at((tw.L * (i + 1)) / n), dB = rwDist(bx, bz);
      if (rwDist((ax + bx) / 2, (az + bz) / 2) > half + 1) add({ ax, az, bx, bz, w: 0.45, c: YELLOW });
      if ((prev - 90) * (dB - 90) < 0 && t.ref) {
        // two solid lines on the taxiway side, two dashed on the runway side, across the taxiway
        const away = dB > prev ? 1 : -1, hw = taxiwayWidth(t.ref) / 2;
        for (const [o, dashed] of [[0.9, false], [0.45, false], [-0.45, true], [-0.9, true]] as const) {
          const cx = (ax + bx) / 2 + dx * o * away, cz = (az + bz) / 2 + dz * o * away;
          for (let u = -hw; u < hw - 0.01; u += dashed ? 2 : 2 * hw) {
            const u1 = Math.min(hw, u + (dashed ? 1 : 2 * hw));
            add({ ax: cx - dz * u, az: cz + dx * u, bx: cx - dz * u1, bz: cz + dx * u1, w: 0.3, c: YELLOW });
          }
        }
      }
      prev = dB;
    }
  }
  MARKS = out;
  return out;
}

// ------------------------------------------------------------------------------------------------------------ the fence
/** Posts every 3 m, a top and a bottom rail and four wires between, following the ground; closed gates where ways cross. */
function fence(m: Model, cx: number, cz: number, ox: number, oz: number, ctx: BuildContext): void {
  const g = (x: number, z: number) => ctx.height.sample(x, z);
  for (const p of fencePieces(cx, cz)) {
    const L = Math.hypot(p.bx - p.ax, p.bz - p.az), tx = (p.bx - p.ax) / L, tz = (p.bz - p.az) / L;
    const n = Math.max(1, Math.ceil(L / 6));
    for (let i = 0; i < n; i++) {
      const x0 = p.ax + tx * (L * i) / n, z0 = p.az + tz * (L * i) / n, x1 = p.ax + tx * (L * (i + 1)) / n, z1 = p.az + tz * (L * (i + 1)) / n, g0 = g(x0, z0), g1 = g(x1, z1);
      for (const [h, th] of [[0.12, 0.06], [0.7, 0.025], [1.2, 0.025], [1.7, 0.025], [2.1, 0.025], [FENCE_H - 0.05, 0.06]] as const)
        m.poly([[x0 - ox, g0 + h - th, z0 - oz], [x1 - ox, g1 + h - th, z1 - oz], [x1 - ox, g1 + h + th, z1 - oz], [x0 - ox, g0 + h + th, z0 - oz]], h > 2 || h < 0.2 ? POST : WIRE);
    }
    // posts every 3 m from the piece's start (pieces end at chunk borders)
    for (let d = 0; d <= L; d += 3) {
      const x = p.ax + tx * d - ox, z = p.az + tz * d - oz, y = g(p.ax + tx * d, p.az + tz * d);
      m.box(x - 0.04, x + 0.04, z - 0.04, z + 0.04, y - 0.1, y + FENCE_H + 0.05, POST, null);
    }
  }
  for (const gt of fenceGates()) {
    if (Math.floor(gt.x / CHUNK_SIZE) !== cx || Math.floor(gt.z / CHUNK_SIZE) !== cz) continue;
    // the gate lies across the way: its leaves run at right angles to the way's direction
    const ux = -gt.dz, uz = gt.dx, y = g(gt.x, gt.z), hw = 3.6;
    for (const s of [-1, 1]) {
      const px = gt.x + ux * hw * s - ox, pz = gt.z + uz * hw * s - oz;
      m.box(px - 0.1, px + 0.1, pz - 0.1, pz + 0.1, y - 0.1, y + 2.7, GATE, GATE);
    }
    const bar = (u0: number, u1: number, y0: number, y1: number, t: number) => {
      const a: V3 = [gt.x + ux * u0 - ox, y + y0, gt.z + uz * u0 - oz], b: V3 = [gt.x + ux * u1 - ox, y + y1, gt.z + uz * u1 - oz];
      m.tube(a, b, t, t, 4, GATE);
    };
    bar(-hw, hw, 0.15, 0.15, 0.04); bar(-hw, hw, 2.2, 2.2, 0.04); bar(-hw, hw, 1.15, 1.15, 0.03);
    for (let u = -hw + 0.3; u < hw; u += 0.3) bar(u, u, 0.15, 2.2, 0.018);
  }
}

// ---------------------------------------------------------------------------------------------------------- airliners
/** A generic white twin-jet: low wing, two engines, swept tail; no airline markings. ~170 triangles (~90 far away). */
function airliner(m: Model, a: Aircraft, ox: number, oz: number, ctx: BuildContext, high: boolean): void {
  const L = a.wide ? 63.7 : 37.6, R = a.wide ? 2.82 : 1.98, span = a.wide ? 60.3 : 35.8, k = L / 37.6, n = high ? 10 : 6;
  const gy = ctx.height.sample(a.x, a.z), y0 = gy + (a.wide ? 5.0 : 3.4);
  m.frame({ cx: a.x - ox, cz: a.z - oz, ux: a.hx, uz: a.hz });
  const nose = L / 2, tail = -L / 2;
  m.tube([nose, y0 - R * 0.35, 0], [nose - 5.5 * k, y0, 0], 0.18, R, n, JET.white);
  m.tube([nose - 5.5 * k, y0, 0], [tail + 11 * k, y0, 0], R, R, n, JET.white);
  m.tube([tail + 11 * k, y0, 0], [tail, y0 + R * 0.55, 0], R, R * 0.18, n, JET.white);
  // wings (low, swept 25 degrees, dihedral), tailplane and fin
  const sw = Math.tan((25 * Math.PI) / 180), rootLE = 3 * k, rootTE = -3.6 * k, tipC = 1.7 * k, yw = y0 - R * 0.55;
  for (const s of [-1, 1]) {
    const tipLE = rootLE - (span / 2) * sw;
    m.poly([[rootLE, yw, s * R * 0.7], [tipLE, yw + span * 0.045, s * span / 2], [tipLE - tipC, yw + span * 0.045, s * span / 2], [rootTE, yw, s * R * 0.7]], JET.wing);
    const hs = 6.2 * k, hLE = tail + 6 * k;
    m.poly([[hLE, y0 + R * 0.3, s * R * 0.4], [hLE - hs * sw * 1.1, y0 + R * 0.45, s * hs], [hLE - hs * sw * 1.1 - 1.2 * k, y0 + R * 0.45, s * hs], [tail + 1.8 * k, y0 + R * 0.3, s * R * 0.3]], JET.wing);
    // engine under the wing, a third of the way out
    const eb = s * span * 0.165, ey = yw - 1.25 * k, er = 0.98 * k, eF = rootLE - Math.abs(eb) * sw + 2.6 * k;
    m.tube([eF, ey, eb], [eF - 4.2 * k, ey + 0.1, eb], er, er * 0.8, n, JET.nacelle, !high);
    m.poly(Array.from({ length: 8 }, (_, i): V3 => [eF + 0.02, ey + Math.sin((i / 8) * Math.PI * 2) * er * 0.82, eb + Math.cos((i / 8) * Math.PI * 2) * er * 0.82]), JET.intake, [eF - 1, ey, eb]);
    if (high) m.box(eF - 3.2 * k, eF - 0.6 * k, eb - 0.12, eb + 0.12, ey + er * 0.7, yw, JET.wing);
  }
  m.poly([[tail + 9 * k, y0 + R * 0.75, 0], [tail + 4.6 * k, y0 + R + 6.2 * k, 0], [tail + 2.2 * k, y0 + R + 6.2 * k, 0], [tail + 0.6 * k, y0 + R * 0.5, 0]], JET.white);
  if (high) {
    // cabin windows and the flight-deck windows, painted bands on the sides; gear
    for (const s of [-1, 1]) {
      const b = s * (R + 0.03);
      m.poly([[nose - 7 * k, y0 + 0.38, b], [tail + 12 * k, y0 + 0.38, b], [tail + 12 * k, y0 + 0.62, b], [nose - 7 * k, y0 + 0.62, b]], JET.dark, [0, y0, 0]);
      m.poly([[nose - 1.6 * k, y0 + 0.35, s * R * 0.62], [nose - 3.0 * k, y0 + 0.55, s * R * 0.93], [nose - 3.0 * k, y0 + 1.0, s * R * 0.85], [nose - 1.8 * k, y0 + 0.75, s * R * 0.55]], JET.dark, [nose - 3, y0, 0]);
    }
    for (const [ga, gb] of [[nose - 5 * k, 0], [-1.2 * k, 3.6 * k], [-1.2 * k, -3.6 * k]]) {
      m.box(ga - 0.15, ga + 0.15, gb - 0.12, gb + 0.12, gy + 0.5, y0 - R * 0.6, JET.gear);
      m.box(ga - 0.55, ga + 0.55, gb - 0.3, gb + 0.3, gy, gy + 1.1, JET.intake);
    }
  }
  m.world();
}

export const buildAirfield: LandmarkBuilder = ({ data, ctx }) => {
  if (!airportEnabled()) return null;
  const high = ctx.detail === 'high', key = `${data.cx}_${data.cz}`, ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  const m = new Model().world();
  if (high) {
    for (const s of marks().get(key) ?? []) drape(m, s.ax, s.az, s.bx, s.bz, s.w, s.c, ox, oz, ctx);
    fence(m, data.cx, data.cz, ox, oz, ctx);
  }
  for (const a of aircraft()) if (Math.floor(a.x / CHUNK_SIZE) === data.cx && Math.floor(a.z / CHUNK_SIZE) === data.cz) airliner(m, a, ox, oz, ctx, high);
  return m.triangles ? m.mesh(ctx, 'airport-airfield') : null;
};

// --------------------------------------------------------------------------------------------------------- the terminal
const ringOf = (r: number[], ox: number, oz: number) => r.map((v, i) => v / QUANT + (i % 2 ? oz : ox));
/** Walls round a world ring, each edge in bands [y0, y1, colour] chosen by `bands(edge)`; local coordinates out. */
function bandedWalls(m: Model, w: number[], ox: number, oz: number, bands: (ax: number, az: number, bx: number, bz: number, nx: number, nz: number) => [number, number, C][]): void {
  const n = w.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = w[i * 2], az = w[i * 2 + 1], bx = w[j * 2], bz = w[j * 2 + 1], l = Math.hypot(bx - ax, bz - az);
    if (l < 0.05) continue;
    // the outward normal: the side of the edge's middle that is not inside the ring
    const sg = inRing((ax + bx) / 2 + ((bz - az) / l) * 0.3, (az + bz) / 2 - ((bx - ax) / l) * 0.3, w) ? -1 : 1;
    const nx = ((bz - az) / l) * sg, nz = (-(bx - ax) / l) * sg;
    for (const [y0, y1, c] of bands(ax, az, bx, bz, nx, nz)) {
      if (y1 <= y0) continue;
      m.poly([[ax - ox, y0, az - oz], [bx - ox, y0, bz - oz], [bx - ox, y1, bz - oz], [ax - ox, y1, az - oz]], c, [(ax + bx) / 2 - ox - nx, (y0 + y1) / 2, (az + bz) / 2 - oz - nz]);
    }
  }
}
/** Vertical mullions (thin proud strips) along a wall edge every `pitch` m between y0 and y1. */
function mullions(m: Model, ax: number, az: number, bx: number, bz: number, nx: number, nz: number, y0: number, y1: number, pitch: number, ox: number, oz: number): void {
  const L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L;
  for (let d = pitch; d < L - 0.3; d += pitch) {
    const x = ax + tx * d + nx * 0.06 - ox, z = az + tz * d + nz * 0.06 - oz;
    m.poly([[x - tx * 0.09, y0, z - tz * 0.09], [x + tx * 0.09, y0, z + tz * 0.09], [x + tx * 0.09, y1, z + tz * 0.09], [x - tx * 0.09, y1, z - tz * 0.09]], HALL.mullion, [x - nx, (y0 + y1) / 2, z - nz]);
  }
}
const minGround = (w: number[], ctx: BuildContext) => { let g = Infinity; for (let i = 0; i < w.length; i += 2) g = Math.min(g, ctx.height.sample(w[i], w[i + 1])); return g; };
/** The kerb's ground level (the arrival lanes below the deck, in the middle of the frontage). */
const kerbGround = (ctx: BuildContext) => { const [x, z] = frontXZ(70, -6.5); return ctx.height.sample(x, z); };

const hash = (a: number, b: number) => hash3(a, b, 7);
/** Distance from a point to the nearest road edge or the car park (planting keeps clear). */
const parkClear = (x: number, z: number) => {
  if (inRing(x, z, CAR_PARK.r)) return 0;
  let d = polyDist(x, z, CAR_PARK.r, true);
  for (const r of PARK_ROADS) d = Math.min(d, polyDist(x, z, r.p) - r.w / 2);
  return d;
};
/** One leaf roof between two columns: a ruled bowl rising outward to a pale rim, dark slatted underside. */
function leafRoof(m: Model, tc: number, ox: number, oz: number): void {
  const N = 10, hs = LEAF.step / 2, yH = deckY(tc) + LEAF.hubAboveDeck;
  const P = (t: number, s: number, y: number): V3 => { const [x, z] = frontXZ(t, s); return [x - ox, y, z - oz]; };
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI, a1 = ((i + 1) / N) * Math.PI;
    const t0 = tc - hs * Math.cos(a0), t1 = tc - hs * Math.cos(a1);
    const s0 = LEAF.hubS - (LEAF.hubS - LEAF.rimS) * Math.sin(a0) ** 0.8, s1 = LEAF.hubS - (LEAF.hubS - LEAF.rimS) * Math.sin(a1) ** 0.8;
    const y0 = yH + LEAF.rise * Math.sin(a0), y1 = yH + LEAF.rise * Math.sin(a1);
    const below: V3 = P(tc, LEAF.hubS - 4, yH - 20), above: V3 = P(tc, LEAF.hubS - 4, yH + 30);
    m.poly([P(t0, LEAF.hubS, yH), P(t1, LEAF.hubS, yH), P(t1, s1, y1), P(t0, s0, y0)], LEAFC.under, above);
    m.poly([P(t0, LEAF.hubS, yH + 0.35), P(t1, LEAF.hubS, yH + 0.35), P(t1, s1, y1 + 0.35), P(t0, s0, y0 + 0.35)], LEAFC.top, below);
    m.poly([P(t0, s0, y0 - 0.1), P(t1, s1, y1 - 0.1), P(t1, s1, y1 + 0.95), P(t0, s0, y0 + 0.95)], LEAFC.rim, P(tc, LEAF.hubS + 10, yH));
  }
  // the slats' ribs under the leaf, from the column line to the rim
  for (const f of [0.2, 0.4, 0.6, 0.8]) {
    const a = f * Math.PI, t = tc - hs * Math.cos(a), sr = LEAF.hubS - (LEAF.hubS - LEAF.rimS) * Math.sin(a) ** 0.8, yr = yH + LEAF.rise * Math.sin(a);
    m.poly([P(t - 0.2, LEAF.hubS, yH - 0.08), P(t + 0.2, LEAF.hubS, yH - 0.08), P(t + 0.2, sr, yr - 0.08), P(t - 0.2, sr, yr - 0.08)], LEAFC.rib, P(tc, LEAF.hubS, yH + 30));
  }
  // the flat roof between the leaf and the hall's facade
  m.poly([P(tc - hs, LEAF.hubS, yH), P(tc + hs, LEAF.hubS, yH), P(tc + hs, FACADE_S, yH), P(tc - hs, FACADE_S, yH)], LEAFC.under, P(tc, 10, yH + 20));
  m.poly([P(tc - hs, LEAF.hubS, yH + 0.35), P(tc + hs, LEAF.hubS, yH + 0.35), P(tc + hs, FACADE_S, yH + 0.35), P(tc - hs, FACADE_S, yH + 0.35)], LEAFC.top, P(tc, 10, yH - 20));
}

export const buildTerminal: LandmarkBuilder = ({ data, ctx }) => {
  if (!airportEnabled()) return null;
  const high = ctx.detail === 'high', ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  const m = new Model().world();
  const gK = kerbGround(ctx);
  for (const b of data.buildings) {
    if (b.id === TERMINAL_IDS.landside) {
      const w = ringOf(b.r[0], ox, oz), base = minGround(w, ctx) - 0.5, top = gK + HALL_H;
      bandedWalls(m, w, ox, oz, (ax, az, bx, bz, nx, nz) => {
        const facade = Math.abs(frontS(ax, az) - FACADE_S) < 0.5 && Math.abs(frontS(bx, bz) - FACADE_S) < 0.5;
        const dk = deckY(70);
        if (!facade) return [[base, dk - 1.2, HALL.panelLow], [dk - 1.2, dk + 0.3, HALL.band], [dk + 0.3, top, HALL.panel], [top, top + 1.2, HALL.fascia]];
        if (high) { mullions(m, ax, az, bx, bz, nx, nz, base, dk - 1.2, 3, ox, oz); mullions(m, ax, az, bx, bz, nx, nz, dk + 0.3, dk + 6.5, 3, ox, oz); }
        return [[base, dk - 1.2, HALL.glass], [dk - 1.2, dk + 0.3, HALL.band], [dk + 0.3, dk + 6.5, HALL.glass], [dk + 6.5, top, HALL.panel], [top, top + 1.2, HALL.fascia]];
      });
      m.cap(w.map((v, i) => v - (i % 2 ? oz : ox)), [], top, HALL.roof);
      // the departure deck's grey panel parapet on its outer edge (the photographs), over the covered stretch
      for (let t = 0; t < FRONT.len - 0.5; t += 6) {
        const t1 = Math.min(FRONT.len, t + 6), [ax, az] = frontXZ(t, -3.15), [bx, bz] = frontXZ(t1, -3.15), y0 = deckY(t), y1 = deckY(t1);
        m.poly([[ax - ox, y0 - 1.7, az - oz], [bx - ox, y1 - 1.7, bz - oz], [bx - ox, y1 + 1.15, bz - oz], [ax - ox, y0 + 1.15, az - oz]], (t / 6) % 2 ? HALL.panel : HALL.fascia, [(ax + bx) / 2 - ox + FRONT.nx, y0, (az + bz) / 2 - oz + FRONT.nz]);
      }
      // planted beds on the verge between the arrival road and the car park (the photographs: shrubs, crotons)
      if (high) for (let t = -20; t < FRONT.len + 20; t += 4.5) for (let sv = -31; sv <= -21; sv += 4) {
        const h = hash(Math.round(t * 10), Math.round(sv * 10));
        if (h % 100 > 55) continue;
        const [x, z] = frontXZ(t + ((h >>> 8) % 20) / 10 - 1, sv + ((h >>> 12) % 20) / 10 - 1);
        if (parkClear(x, z) < 2.2) continue;
        // a clump of two or three rounded bushes
        for (let k = 0; k < 2 + (h & 1); k++) {
          const a = k * 2.3 + (h % 9), bx = x + Math.cos(a) * 0.55 * k, bz = z + Math.sin(a) * 0.55 * k, r = 0.45 + (((h >>> (16 + k * 3)) % 8) / 20), y = ctx.height.sample(bx, bz);
          m.lathe(bx - ox, bz - oz, [[r * 0.85, y - 0.05], [r, y + r * 0.45], [r * 0.7, y + r * 0.95], [0, y + r * 1.15]], 7, SHRUB[(h >>> (20 + k)) % SHRUB.length], (h % 7) / 7);
        }
      }
      // the leaf roofs and their columns along the kerb
      for (const tc of Array.from({ length: LEAF.n - 1 }, (_, k) => LEAF.t0 + LEAF.step * (k + 0.5))) leafRoof(m, tc, ox, oz);
      for (let k = 0; k < LEAF.n; k++) {
        const t = LEAF.t0 + LEAF.step * k, [x, z] = frontXZ(t, LEAF.hubS), y = ctx.height.sample(x, z), yH = deckY(t) + LEAF.hubAboveDeck;
        m.tube([x - ox, y - 0.3, z - oz], [x - ox, yH, z - oz], 0.7, 0.7, high ? 12 : 6, LEAFC.column);
        m.tube([x - ox, yH - 0.8, z - oz], [x - ox, yH + 1.6, z - oz], 1.25, 1.25, high ? 12 : 6, LEAFC.rim, true);
      }
    } else if (b.id === TERMINAL_IDS.airside) {
      const w = ringOf(b.r[0], ox, oz), base = minGround(w, ctx) - 0.5;
      const g5 = GATES.find((g) => g.ref === '5')!, top = ctx.height.sample(g5.x, g5.z) + AIRSIDE_H;
      bandedWalls(m, w, ox, oz, (ax, az, bx, bz, nx, nz) => {
        const apron = nx * FRONT.nx + nz * FRONT.nz > 0.5 && Math.hypot(bx - ax, bz - az) > 12;
        if (!apron) return [[base, top - 5, HALL.panelLow], [top - 5, top, HALL.panel], [top, top + 1, HALL.fascia]];
        if (high) mullions(m, ax, az, bx, bz, nx, nz, top - 10.5, top - 1.5, 3.5, ox, oz);
        return [[base, top - 10.5, HALL.panelLow], [top - 10.5, top - 1.5, HALL.glass], [top - 1.5, top, HALL.panel], [top, top + 1, HALL.fascia]];
      });
      m.cap(w.map((v, i) => v - (i % 2 ? oz : ox)), [], top, HALL.roof);
    }
  }
  return m.triangles ? m.mesh(ctx, 'airport-terminal') : null;
};

// ------------------------------------------------------------------------------------------------------------ the tower
export const buildTower: LandmarkBuilder = ({ data, ctx }) => {
  if (!airportEnabled()) return null;
  const b = data.buildings.find((x) => x.id === TOWER.id);
  if (!b) return null;
  const high = ctx.detail === 'high', ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, m = new Model().world();
  const w = ringOf(b.r[0], ox, oz), base = minGround(w, ctx) - 0.4, g = ctx.height.sample(TOWER.x, TOWER.z), top = g + TOWER_BASE_H;
  bandedWalls(m, w, ox, oz, () => [[base, g + 3, TWR.base], [g + 3, g + 4.6, TWR.band], [g + 4.6, g + 6.6, TWR.base], [g + 6.6, g + 8.1, TWR.band], [g + 8.1, top + 0.8, TWR.base]]);
  m.cap(w.map((v, i) => v - (i % 2 ? oz : ox)), [], top, TWR.roof);
  const cx = TOWER.x - ox, cz = TOWER.z - oz, H = TOWER_H, ph = Math.PI / 8;
  m.lathe(cx, cz, [[3.0, g], [3.0, g + H.shaft]], 8, TWR.shaft, ph);
  m.lathe(cx, cz, [[3.0, g + H.shaft], [5.5, g + H.flare]], 8, TWR.flare, ph);
  m.lathe(cx, cz, [[5.5, g + H.flare], [5.5, g + H.flare + 0.45], [4.7, g + H.flare + 0.45]], 8, TWR.gallery, ph);
  m.lathe(cx, cz, [[4.7, g + H.flare + 0.45], [5.15, g + H.cab]], 8, TWR.cab, ph);
  m.lathe(cx, cz, [[5.7, g + H.cab], [5.7, g + H.cab + 0.5], [3.6, g + H.roof]], 8, TWR.roof, ph, false, true);
  // the slot of windows up the shaft, on the face toward the kerb (north)
  const fn = Math.cos(ph) * 3.0 + 0.03;
  const [sx, sz] = [-FRONT.nx, -FRONT.nz];
  const ex = -sz, ez = sx;
  m.poly([[cx + sx * fn - ex * 0.35, g + 8, cz + sz * fn - ez * 0.35], [cx + sx * fn + ex * 0.35, g + 8, cz + sz * fn + ez * 0.35], [cx + sx * fn + ex * 0.35, g + H.shaft - 1, cz + sz * fn + ez * 0.35], [cx + sx * fn - ex * 0.35, g + H.shaft - 1, cz + sz * fn - ez * 0.35]], TWR.slot, [cx, g + 15, cz]);
  if (high) for (const [dx, dz, h] of [[1.2, 0.6, H.mast], [-1.4, -0.4, H.mast - 1.8], [0.2, -1.6, H.mast - 0.8]]) m.tube([cx + dx, g + H.roof - 0.4, cz + dz], [cx + dx, g + h, cz + dz], 0.06, 0.03, 4, TWR.mast);
  return m.mesh(ctx, 'airport-tower');
};

// ------------------------------------------------------------------------------------------------------- jet bridges
export const JET_BRIDGE_IDS = JET_BRIDGES.map((b) => b.id);
/** A glazed tunnel round each raised stretch of a mapped jet bridge, with a leg and wheels under its outer end. */
export const buildJetBridges: LandmarkBuilder = ({ data, ctx }) => {
  if (!airportEnabled()) return null;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, m = new Model().world();
  for (const r of data.roads) {
    if (!r.e || !JET_BRIDGE_IDS.includes(r.id)) continue;
    const n = r.p.length / 2, P = (i: number) => [r.p[i * 2] / QUANT, r.p[i * 2 + 1] / QUANT, r.e![i] / QUANT];
    const raised = (i: number) => { const [x, z, e] = P(i); return e - ctx.height.sample(x + ox, z + oz) > 3; };
    for (let i = 1; i < n; i++) {
      if (!raised(i - 1) || !raised(i)) continue;
      const [ax, az, ae] = P(i - 1), [bx, bz, be] = P(i), L = Math.hypot(bx - ax, bz - az);
      if (L < 0.2) continue;
      const nx = -(bz - az) / L * 1.7, nz = (bx - ax) / L * 1.7, f0 = ae - 0.25, f1 = be - 0.25;
      for (const s of [-1, 1]) for (const [y0, y1, c] of [[-0.3, 0.9, BRIDGE.wall], [0.9, 2.3, BRIDGE.glass], [2.3, 2.95, BRIDGE.wall]] as const)
        m.poly([[ax + nx * s, f0 + y0, az + nz * s], [bx + nx * s, f1 + y0, bz + nz * s], [bx + nx * s, f1 + y1, bz + nz * s], [ax + nx * s, f0 + y1, az + nz * s]], c, [(ax + bx) / 2, (f0 + f1) / 2 + 1, (az + bz) / 2]);
      m.poly([[ax - nx, f0 + 2.95, az - nz], [bx - nx, f1 + 2.95, bz - nz], [bx + nx, f1 + 2.95, bz + nz], [ax + nx, f0 + 2.95, az + nz]], BRIDGE.roof);
      m.poly([[ax - nx, f0 - 0.3, az - nz], [bx - nx, f1 - 0.3, bz - nz], [bx + nx, f1 - 0.3, bz + nz], [ax + nx, f0 - 0.3, az + nz]], BRIDGE.wall, [ax, f0 + 2, az]);
      // a leg under the outer end of the last raised stretch
      const atBorder = (v: number) => v < 0.05 || v > CHUNK_SIZE - 0.05;
      if ((i === n - 1 && !atBorder(bx) && !atBorder(bz)) || (i < n - 1 && !raised(i + 1))) {
        const g = ctx.height.sample(bx + ox, bz + oz);
        for (const s of [-0.9, 0.9]) m.box(bx + (nx / 1.7) * s - 0.15, bx + (nx / 1.7) * s + 0.15, bz + (nz / 1.7) * s - 0.15, bz + (nz / 1.7) * s + 0.15, g + 0.6, f1 - 0.3, BRIDGE.leg);
        m.box(bx - 1.3, bx + 1.3, bz - 0.5, bz + 0.5, g, g + 0.9, JET.intake);
      }
    }
  }
  return m.triangles ? m.mesh(ctx, 'airport-jet-bridges') : null;
};

// ---------------------------------------------------------------------------------------------------------- car park
export const buildAirportPark: LandmarkBuilder = ({ data, ctx }) => {
  if (!airportEnabled() || ctx.detail !== 'high') return null;
  const bays = chunkAirportBays(data);
  if (!bays.length) return null;
  const m = new Model().world();
  drawBays(m, bays, data, ctx, nearAirportCar);
  return m.mesh(ctx, 'airport-car-park');
};
