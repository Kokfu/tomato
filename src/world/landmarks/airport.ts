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
  CROSSINGS, DOORS, FACADE_S, FENCE_H, FRONT, HALL_H, AIRSIDE_H, KERB, WEST_PICKUP_END, LEAF, RUNWAY_W, TOWER_BASE_H, TOWER_H, VERGE,
  aircraft, airportEnabled, chunkAirportBays, fenceGates, deckY, fencePieces, frontS, frontT, frontXZ, inRing, kerbBollards, kerbCars, kerbTravellers,
  nearAirportCar, taxiwayWidth, vergeBeds, vergePalms, vergeRuns, type Aircraft,
} from '../district/airport.ts';
import { GATES, JET_BRIDGES, RUNWAY, TAXIWAYS, TERMINAL_IDS, TOWER } from '../district/airportData.ts';
import { car } from '../district/IndiaStreetMesh.ts';
import { hash3 } from '../arch/frontage.ts';
import type { BuildContext } from '../ChunkManager.ts';
import { getFlags } from '../../flags.ts';

type C = THREE.Color;
const PAINT = col(0xf1f1ec), YELLOW = col(0xe0b12a), POST = col(0x8e9295), WIRE = col(0x7d8285), GATE = col(0x9aa0a3);
const JET = { white: col(0xf3f3f1), wing: col(0xe3e5e6), nacelle: col(0xd9dbdc), dark: col(0x2b3138), gear: col(0x3a3d40), intake: col(0x1d2023) };
const HALL = { glass: col(0x4f6d7a), panel: col(0xb9bdbe), panelLow: col(0xa8acad), band: col(0x8d9293), roof: col(0x9c9fa0), fascia: col(0xd3d5d5), mullion: col(0xc6cacd) };
/** Glass tones (a pane's lower part) and the sky's reflection in its upper part; the arrival doors' lit interior. */
const GLASS = [col(0x4c6a78), col(0x587784), col(0x445f6c), col(0x5f7f8c), col(0x4f6e7b)], SKY = [col(0x8eabba), col(0x7f9eaf), col(0x9bb6c3)];
const REFLECT = [col(0x8aa9ac), col(0x94b5bd), col(0x78999e)];
const INSIDE = [col(0xc9bca7), col(0x98a7a4), col(0xa5b5af)];
const COUNTER = col(0x768b8b), FIGURE = col(0x536366);
const LAMP = col(0xffe2ac), LOUVRE = col(0x829298), FIN = col(0xc4ccca);
const SOFFIT = [col(0x705f54), col(0x796b5e), col(0x827265)];
const FASCIA_SHADOW = col(0x545b60), JOINT = col(0x928d86), LIP = col(0xb1aeaa);
const DOOR = { inside: col(0xa39d90), frame: col(0xd9dcde), canopy: col(0xe4e5e3), canopyUnder: col(0x9fa2a3) };
/** The leaf roofs: a pale timber-look slatted soffit (darker toward the columns), steel cross beams and struts. */
const LEAFC = { under: col(0xe2c49a), underIn: col(0xcfb188), slat: col(0xf2dcb6), groove: col(0xb39069), beam: col(0x9ba0a3), strut: col(0xc9cdcf), collar: col(0x7c8083), top: col(0xc4c7c8), rim: col(0xd8dada), column: col(0xb0b4b5) };
/** The kerb and the verge. */
const KERBC = { layby: col(0x55575a), stone: col(0xd8d5cd), yellow: col(0xe2b42c), white: col(0xf1f1ec), bollard: col(0xbfc3c6), bollardTop: col(0x2f3336), hedge: col(0x2f5a26), hedgeTop: col(0x417030), bed: col(0xcbc7bd), soil: col(0x3a5a2a), bark: col(0x8a7a66), palm: col(0x3f6e2e) };
/** Clipped shrubs in the beds: mostly green (with croton's yellow-green), some ixora and bougainvillea in flower. */
const FLOWERS = [col(0x3d6e2c), col(0x4a7a30), col(0xa34a32), col(0x56782c), col(0x35652a), col(0x8e3e62), col(0x6c8a34)];
const BAGS = [col(0x2d3640), col(0x7b2630), col(0x3a4f6b), col(0x8f8c86), col(0x23272b), col(0x5b4a3a)];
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
/** A point of the kerb frame (t along, s across, height y) in chunk-local coordinates. */
const FP = (t: number, s: number, y: number, ox: number, oz: number): V3 => { const [x, z] = frontXZ(t, s); return [x - ox, y, z - oz]; };

/**
 * One leaf roof between two columns: a ruled bowl rising outward to a pale rim. Its underside is a pale timber-look
 * soffit, darker by the column line where the hall and the deck shade it. At full detail the soffit gets its slats
 * (grooves every 0.8 m from the column line to the rim), two steel cross beams, and a raking strut from each column.
 */
function leafRoof(m: Model, tc: number, ox: number, oz: number, high: boolean): void {
  const fix = getFlags().airportfix;
  const N = 10, hs = LEAF.step / 2, yH = deckY(tc) + LEAF.hubAboveDeck;
  const P = (t: number, s: number, y: number): V3 => FP(t, s, y, ox, oz);
  const rimAt = (a: number) => ({ t: tc - hs * Math.cos(a), s: LEAF.hubS - (LEAF.hubS - LEAF.rimS) * Math.sin(a) ** 0.8, y: yH + LEAF.rise * Math.sin(a) });
  /** A point of the underside: angle a, fraction q from the column line (0) to the rim (1), `d` below it. */
  const U = (a: number, q: number, d = 0): V3 => { const r = rimAt(a); return P(r.t, LEAF.hubS + (r.s - LEAF.hubS) * q, yH + (r.y - yH) * q - d); };
  const above = P(tc, LEAF.hubS - 4, yH + 30), below = P(tc, LEAF.hubS - 4, yH - 20), QIN = 0.1;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI, a1 = ((i + 1) / N) * Math.PI, r0 = rimAt(a0), r1 = rimAt(a1);
    m.poly([U(a0, 0), U(a1, 0), U(a1, QIN), U(a0, QIN)], fix ? SOFFIT[0] : LEAFC.underIn, above);
    m.poly([U(a0, QIN), U(a1, QIN), U(a1, 1), U(a0, 1)], fix ? SOFFIT[1 + i % 2] : LEAFC.under, above);
    m.poly([P(r0.t, LEAF.hubS, yH + 0.35), P(r1.t, LEAF.hubS, yH + 0.35), P(r1.t, r1.s, r1.y + 0.35), P(r0.t, r0.s, r0.y + 0.35)], LEAFC.top, below);
    m.poly([P(r0.t, r0.s, r0.y - 0.1), P(r1.t, r1.s, r1.y - 0.1), P(r1.t, r1.s, r1.y + 0.95), P(r0.t, r0.s, r0.y + 0.95)], LEAFC.rim, P(tc, LEAF.hubS + 10, yH));
    if (fix) {
      // The fascia turns under at the rim. Short joints follow the curve of the metal panels.
      m.poly([U(a0, 1, 0.11), U(a1, 1, 0.11), U(a1, 0.94, 0.13), U(a0, 0.94, 0.13)], LIP, above);
      const joint = rimAt(a0 + 0.018);
      m.poly([P(r0.t, r0.s - 0.035, r0.y - 0.09), P(joint.t, joint.s - 0.035, joint.y - 0.09),
        P(joint.t, joint.s - 0.035, joint.y + 0.95), P(r0.t, r0.s - 0.035, r0.y + 0.95)], JOINT, above);
    }
    if (high && !fix) for (const q of [0.42, 0.78]) {
      // a steel cross beam, a web 0.45 m deep hanging under the soffit
      m.poly([U(a0, q, 0.04), U(a1, q, 0.04), U(a1, q, 0.5), U(a0, q, 0.5)], LEAFC.beam, P(tc, LEAF.hubS + 12, yH));
    }
  }
  if (high) {
    // slats: grooves between them, straight from the column line to the rim (the surface is ruled along them)
    for (let t = tc - hs + 0.4; t < tc + hs - 0.3; t += 0.8) {
      // the rim is drawn as chords between N points: end the groove on the chord it meets
      let i = 0;
      while (i < N - 1 && rimAt(((i + 1) / N) * Math.PI).t < t) i++;
      const r0 = rimAt((i / N) * Math.PI), r1 = rimAt(((i + 1) / N) * Math.PI), f = Math.max(0, Math.min(1, (t - r0.t) / (r1.t - r0.t || 1)));
      const s = r0.s + (r1.s - r0.s) * f, y = r0.y + (r1.y - r0.y) * f;
      m.poly([P(t - 0.05, LEAF.hubS, yH - 0.06), P(t + 0.05, LEAF.hubS, yH - 0.06), P(t + 0.05, s, y - 0.06), P(t - 0.05, s, y - 0.06)], fix ? SOFFIT[0] : LEAFC.groove, above);
    }
    // a raking strut from each column up to the leaf's middle
    if (fix) {
      // Straight braces from the column heads meet below the outer third of the leaf.
      const joint = U(Math.PI / 2, 0.68, 0.22);
      for (const t of [tc - hs, tc + hs]) m.tube(P(t, LEAF.hubS, yH - 0.95), joint, 0.21, 0.19, 5, JOINT);
    } else for (const [tCol, a] of [[tc - hs, 0.3 * Math.PI], [tc + hs, 0.7 * Math.PI]] as const) m.tube(P(tCol, LEAF.hubS, yH - 4.5), U(a, 0.5, 0.1), 0.17, 0.12, 6, LEAFC.strut);
  }
  // the flat roof between the leaf and the hall's facade (in the shade of the leaf: the darker soffit)
  m.poly([P(tc - hs, LEAF.hubS, yH), P(tc + hs, LEAF.hubS, yH), P(tc + hs, FACADE_S, yH), P(tc - hs, FACADE_S, yH)], fix ? SOFFIT[0] : LEAFC.underIn, P(tc, 10, yH + 20));
  m.poly([P(tc - hs, LEAF.hubS, yH + 0.35), P(tc + hs, LEAF.hubS, yH + 0.35), P(tc + hs, FACADE_S, yH + 0.35), P(tc - hs, FACADE_S, yH + 0.35)], LEAFC.top, P(tc, 10, yH - 20));
}

/**
 * The hall's glazed kerb face between y0 and y1 along one wall edge (full detail): a pane every 3 m in one of a few glass
 * tones with the sky's reflection in its upper part, bold aluminium mullions, transoms at the heights in `rails`, and
 * doors (the lit hall seen through a framed opening up to `doorTop`, a canopy over the arrival doors) at DOORS.
 */
function glazing(m: Model, ax: number, az: number, bx: number, bz: number, nx: number, nz: number, y0: number, y1: number, rails: number[], doorTop: number, canopy: boolean, ox: number, oz: number): void {
  const L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L;
  const W = (d: number, y: number, out = 0): V3 => [ax + tx * d + nx * out - ox, y, az + tz * d + nz * out - oz];
  const ref = (d: number, y: number): V3 => [ax + tx * d - nx - ox, y, az + tz * d - nz - oz];
  const n = Math.max(1, Math.round(L / 3));
  const doors = new Map<number, [number, number]>();
  for (let i = 0; i < n; i++) {
    const d0 = (L * i) / n, d1 = (L * (i + 1)) / n, dm = (d0 + d1) / 2, px = ax + tx * dm, pz = az + tz * dm;
    const h = hash(Math.round(px * 10), Math.round(pz * 10) + Math.round(y0));
    const door = DOORS.find((t) => Math.abs(t - frontT(px, pz)) < 3.05);
    let yb = y0;
    if (door !== undefined) {
      m.poly([W(d0, y0, 0.01), W(d1, y0, 0.01), W(d1, doorTop, 0.01), W(d0, doorTop, 0.01)], DOOR.inside, ref(dm, y0 + 1));
      const r = doors.get(door);
      doors.set(door, r ? [Math.min(r[0], d0), Math.max(r[1], d1)] : [d0, d1]);
      yb = doorTop;
    }
    const split = yb + (y1 - yb) * 0.6;
    m.poly([W(d0, yb, 0.02), W(d1, yb, 0.02), W(d1, split, 0.02), W(d0, split, 0.02)], GLASS[h % GLASS.length], ref(dm, yb + 1));
    m.poly([W(d0, split, 0.02), W(d1, split, 0.02), W(d1, y1, 0.02), W(d0, y1, 0.02)], SKY[(h >>> 5) % SKY.length], ref(dm, split + 1));
    if (i > 0) m.poly([W(d0 - 0.16, y0, 0.12), W(d0 + 0.16, y0, 0.12), W(d0 + 0.16, y1, 0.12), W(d0 - 0.16, y1, 0.12)], HALL.mullion, ref(d0, (y0 + y1) / 2));
  }
  for (const y of rails) m.poly([W(0, y - 0.14, 0.13), W(L, y - 0.14, 0.13), W(L, y + 0.14, 0.13), W(0, y + 0.14, 0.13)], HALL.mullion, ref(L / 2, y));
  for (const [d0, d1] of doors.values()) {
    // the door frame: posts at the sides and the middle, a lintel
    for (const [d, hw] of [[d0, 0.22], [d1, 0.22], [(d0 + d1) / 2, 0.1]] as const) m.poly([W(d - hw, y0, 0.15), W(d + hw, y0, 0.15), W(d + hw, doorTop, 0.15), W(d - hw, doorTop, 0.15)], DOOR.frame, ref(d, y0 + 1));
    m.poly([W(d0, doorTop - 0.05, 0.15), W(d1, doorTop - 0.05, 0.15), W(d1, doorTop + 0.35, 0.15), W(d0, doorTop + 0.35, 0.15)], DOOR.frame, ref((d0 + d1) / 2, doorTop));
    if (!canopy) continue;
    const yc = doorTop + 0.6, e0 = d0 - 0.6, e1 = d1 + 0.6;
    m.poly([W(e0, yc + 0.3, 0), W(e1, yc + 0.3, 0), W(e1, yc + 0.3, 2.2), W(e0, yc + 0.3, 2.2)], DOOR.canopy);
    m.poly([W(e0, yc, 0), W(e1, yc, 0), W(e1, yc, 2.2), W(e0, yc, 2.2)], DOOR.canopyUnder, W((e0 + e1) / 2, yc + 5, 1));
    m.poly([W(e0, yc, 2.2), W(e1, yc, 2.2), W(e1, yc + 0.3, 2.2), W(e0, yc + 0.3, 2.2)], DOOR.canopy, W((e0 + e1) / 2, yc, 0));
  }
}

// Glazed bays of the west hall. A warm backing sits behind each opening, with a
// reflected landscape band on the outer plane. The offset reveals jambs when
// looking along the facade from the garden. The service-end return is approximate.
function westGlazing(m: Model, a: V3, b: V3, nx: number, nz: number, bottom: number, top: number, service: boolean): void {
  const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz);
  const W = (d: number, y: number, depth: number): V3 => [a[0] + dx * d / len + nx * depth, y, a[2] + dz * d / len + nz * depth];
  const face = (l: number, r: number, lo: number, hi: number, depth: number, colour: C) =>
    m.poly([W(l, lo, depth), W(r, lo, depth), W(r, hi, depth), W(l, hi, depth)], colour, W((l + r) / 2, lo, depth - 1));
  const bays = Math.max(1, Math.round(len / 5.4)), width = len / bays;
  const sill = bottom + 0.45, shoulder = bottom + (top - bottom) * 0.64;
  // What runs along the whole wall in one colour is one strip, not a piece per bay.
  face(0, len, bottom, sill, 0.01, FIN);
  face(0, len, shoulder - 0.065, shoulder + 0.065, 0.14, FIN);
  for (let i = 0; i < bays; i += 3) face(i * width, Math.min(bays, i + 3) * width, shoulder, top, 0.01, REFLECT[(i / 3) % REFLECT.length]);
  for (let i = 0; i < bays; i++) {
    const l = i * width, r = (i + 1) * width;
    face(l, r, bottom, top, -0.66, INSIDE[i % INSIDE.length]);
    // A continuous reflected horizon spans several panes. Door bays open onto the lit hall.
    if (i % 4 !== 1 || service) {
      const horizon = (j: number) => shoulder - 0.6 - 0.45 * Math.sin(j * 0.9);
      m.poly([W(l, horizon(i), 0.02), W(r, horizon(i + 1), 0.02),
        W(r, shoulder, 0.02), W(l, shoulder, 0.02)], GLASS[1], W(l, sill, -1));
    }
    if (!service && i % 4 === 1 && width > 3) {
      // Figures are seen through the glass in the recessed waiting area. The
      // silhouettes and the counter share the wall batch, including on Low.
      const floor = sill + 0.15;
      for (const d of [l + width * 0.31, l + width * 0.66]) {
        const head = W(d, floor + 1.59, -0.39);
        m.lathe(head[0], head[2], [[0.11, head[1] - 0.13], [0.15, head[1]], [0.1, head[1] + 0.13]], 6, FIGURE);
        m.poly([W(d - 0.14, floor + 0.65, -0.36), W(d + 0.18, floor + 0.65, -0.36),
          W(d + 0.23, floor + 1.32, -0.36), W(d, floor + 1.47, -0.36),
          W(d - 0.21, floor + 1.32, -0.36)], FIGURE, W(d, floor + 1, -1));
      }
      face(l + 0.4, r - 0.5, floor, floor + 0.84, -0.22, COUNTER);
      m.poly([W(l, shoulder, 0.14), W(r, shoulder, 0.14), W(r, shoulder - 0.27, -0.65),
        W(l, shoulder - 0.27, -0.65)], DOOR.canopyUnder, W(l, shoulder + 1, 0));
    }
    face(l + width * 0.10, r - width * 0.12, shoulder - 0.59, shoulder - 0.29, -0.48, LAMP);
    face(l, l + 0.15, sill, top, 0.13, FIN);
    m.poly([W(l, sill, -0.66), W(l, sill, 0.13), W(l, top, 0.13), W(l, top, -0.66)], LOUVRE, W(l - 1, sill, 0));
    face((l + r) / 2 - 0.045, (l + r) / 2 + 0.045, sill, shoulder, 0.06, HALL.mullion);
  }
}

/** A block along the kerb frame (t0..t1, s0..s1) from under the ground to `h` above its middle: four sides and a top. */
function prism(m: Model, t0: number, t1: number, s0: number, s1: number, h: number, side: C, top: C, ox: number, oz: number, ctx: BuildContext): void {
  const c = [frontXZ(t0, s0), frontXZ(t1, s0), frontXZ(t1, s1), frontXZ(t0, s1)];
  const ys = c.map(([x, z]) => ctx.height.sample(x, z)), lo = Math.min(...ys) - 0.15, hi = (ys[0] + ys[1] + ys[2] + ys[3]) / 4 + h;
  const [mx, mz] = frontXZ((t0 + t1) / 2, (s0 + s1) / 2), mid: V3 = [mx - ox, (lo + hi) / 2, mz - oz];
  m.poly(c.map(([x, z]): V3 => [x - ox, hi, z - oz]), top);
  for (let i = 0; i < 4; i++) {
    const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4];
    m.poly([[ax - ox, lo, az - oz], [bx - ox, lo, bz - oz], [bx - ox, hi, bz - oz], [ax - ox, hi, az - oz]], side, mid);
  }
}

/** A palm: ringed trunk and a crown of arching fronds (the waterfront palm's form, as at Vivacity). Local x, z. */
function palm(m: Model, x: number, z: number, y: number, v: number): void {
  const H = 6.5 + (v % 5) * 0.6, lean = ((v >>> 4) % 5 - 2) * 0.08, tx = x + lean * 3, tz = z;
  m.tube([x, y - 0.2, z], [tx, y + H, tz], 0.2, 0.15, 6, KERBC.bark);
  for (let i = 0; i < 8; i++) {
    const u = (i / 8) * Math.PI * 2 + (v % 7) * 0.4, cu = Math.cos(u), su = Math.sin(u), droop = 0.3 + ((v >>> (i + 3)) & 3) * 0.12;
    const g = KERBC.palm.clone().multiplyScalar(0.85 + ((v >>> i) & 3) * 0.08);
    const F = (r: number, l: number, h: number): V3 => [tx + cu * r - su * l, y + H + h, tz + su * r + cu * l];
    m.poly([F(0.1, -0.2, 0), F(0.1, 0.2, 0), F(1.6, 0.45, 0.6), F(1.6, -0.45, 0.6)], g);
    m.poly([F(1.6, -0.45, 0.6), F(1.6, 0.45, 0.6), F(2.9, 0.3, 0.2 - droop), F(2.9, -0.3, 0.2 - droop)], g.clone().multiplyScalar(0.9));
    m.poly([F(2.9, -0.3, 0.2 - droop), F(2.9, 0.3, 0.2 - droop), F(3.7, 0, -0.6 - droop * 2)], g.clone().multiplyScalar(0.8));
  }
}

/**
 * The arrival kerb and the verge (full detail; district/airport.ts KERB and VERGE): the lay-by's asphalt with a yellow
 * edge line and hatched ends, kerb stones, steel bollards, the waiting cars (the shared parked car), the travellers'
 * suitcases; on the verge a clipped hedge, kerbed beds of clipped flowering shrubs, and palms.
 */
function kerbAndVerge(m: Model, ox: number, oz: number, ctx: BuildContext): void {
  const gy = (x: number, z: number) => ctx.height.sample(x, z);
  const line = (t0: number, s0: number, t1: number, s1: number, w: number, c: C, lift: number) => { const [ax, az] = frontXZ(t0, s0), [bx, bz] = frontXZ(t1, s1); drape(m, ax, az, bx, bz, w, c, ox, oz, ctx, lift); };
  line(KERB.t0, (KERB.roadS + KERB.kerbS) / 2, KERB.t1, (KERB.roadS + KERB.kerbS) / 2, KERB.kerbS - KERB.roadS, KERBC.layby, 0.05);
  line(KERB.t0, KERB.roadS + 0.25, KERB.t1, KERB.roadS + 0.25, 0.13, KERBC.yellow, 0.08);
  for (const [a, b] of [[KERB.t0, KERB.t0 + 4.5], [KERB.t1 - 4.5, KERB.t1]]) {
    line(a, KERB.roadS + 0.2, a, KERB.kerbS - 0.1, 0.12, KERBC.white, 0.08);
    line(b, KERB.roadS + 0.2, b, KERB.kerbS - 0.1, 0.12, KERBC.white, 0.08);
    for (let t = a + 0.4; t < b - 1.6; t += 0.9) line(t, KERB.roadS + 0.3, t + 1.4, KERB.kerbS - 0.2, 0.12, KERBC.white, 0.08);
  }
  // the kerb stones (dropped at the crossings) and the bollards along them
  let k0 = KERB.t0 - 10;
  const kerbEnd = getFlags().airportfix ? KERB.t1 : KERB.t1 + 10;
  for (const c of [...CROSSINGS, kerbEnd]) { line(k0, KERB.kerbS, c - 1.6, KERB.kerbS, 0.32, KERBC.stone, 0.15); k0 = c + 1.6; }
  if (getFlags().airportfix) {
    line(kerbEnd - 1.6, KERB.kerbS, kerbEnd + 3, 0.1, 0.32, KERBC.stone, 0.15);
    line(kerbEnd + 3, 0.1, WEST_PICKUP_END, 0.1, 0.32, KERBC.stone, 0.15);
  }
  for (const [x, z] of kerbBollards()) {
    const y = gy(x, z);
    m.lathe(x - ox, z - oz, [[0.1, y - 0.05], [0.1, y + 0.74], [0.1, y + 0.84], [0.1, y + 0.94], [0, y + 0.98]], 6, (r) => (r === 1 || r === 3 ? KERBC.bollardTop : KERBC.bollard));
  }
  for (const c of kerbCars()) car(m.buf, { x: c.x, z: c.z, tx: c.tx, tz: c.tz, kind: 'car', h: c.seed, row: true }, ox, oz, ctx);
  if (getFlags().life || getFlags().airportfix) kerbTravellers().forEach((p, i) => {
    if (!getFlags().life && i >= 3) return;
    const y = gy(p.bx, p.bz), x = p.bx - ox, z = p.bz - oz, bag = BAGS[(i * 7 + 3) % BAGS.length], big = i % 3 ? 0 : 0.1;
    m.box(x - 0.2 - big / 2, x + 0.2 + big / 2, z - 0.12, z + 0.12, y + 0.07, y + 0.66 + big, bag);
    m.box(x - 0.02, x + 0.02, z - 0.1, z + 0.1, y + 0.66 + big, y + 0.98 + big, POST);
  });
  for (const [a, b] of vergeRuns()) for (let t = a; t < b - 0.1; t += 6) {
    const end = Math.min(t + 6, b, getFlags().airportfix ? 135.1 : Infinity);
    if (t >= end) break;
    if (getFlags().airportfix) {
      const variation = Math.sin(t * 0.61);
      prism(m, t, end, VERGE.hedge[0], VERGE.hedge[1], 0.77 + variation * 0.09,
        col(0x658047), col(0x8c9d60).multiplyScalar(1 + variation * 0.06), ox, oz, ctx);
    } else {
      prism(m, t, end, VERGE.hedge[0], VERGE.hedge[1], 0.9, KERBC.hedge, KERBC.hedgeTop, ox, oz, ctx);
    }
  }
  for (const [a, b] of vergeBeds()) {
    prism(m, a, b, VERGE.bed[0], VERGE.bed[1], 0.42, KERBC.bed, KERBC.soil, ox, oz, ctx);
    const h0 = hash(Math.round(a * 10), 77);
    for (let t = a + 0.4, k = 0; t < b - 0.8; t += 2.4, k++) prism(m, t, Math.min(t + 2.1, b - 0.4), VERGE.bed[0] - 0.45, VERGE.bed[1] + 0.45, 0.8 + ((h0 >>> k) & 1) * 0.18, KERBC.hedge, FLOWERS[(h0 + k) % FLOWERS.length], ox, oz, ctx);
  }
  for (const [x, z, v] of vergePalms()) palm(m, x - ox, z - oz, gy(x, z), v);
}

export const buildTerminal: LandmarkBuilder = ({ data, ctx }) => {
  if (!airportEnabled()) return null;
  const high = ctx.detail === 'high', ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  const m = new Model().world();
  const gK = kerbGround(ctx);
  for (const b of data.buildings) {
    if (b.id === TERMINAL_IDS.landside) {
      const w = ringOf(b.r[0], ox, oz), base = minGround(w, ctx) - 0.5, top = gK + HALL_H, dk = deckY(70);
      bandedWalls(m, w, ox, oz, (ax, az, bx, bz, nx, nz) => {
        const facade = Math.abs(frontS(ax, az) - FACADE_S) < 0.5 && Math.abs(frontS(bx, bz) - FACADE_S) < 0.5;
        const westEnd = Math.min(frontT(ax, az), frontT(bx, bz)) > FRONT.len + 8;
        if (getFlags().airportfix && (facade || westEnd)) {
          const a: V3 = [ax - ox, 0, az - oz], b: V3 = [bx - ox, 0, bz - oz];
          westGlazing(m, a, b, nx, nz, base, dk - 1.2, westEnd);
          if (facade) westGlazing(m, a, b, nx, nz, dk + 0.3, dk + 6.5, false);
          const bands: [number, number, C][] = [[dk - 1.2, dk + 0.3, HALL.band], [dk + 6.5, top, HALL.panel], [top, top + 1.2, HALL.fascia]];
          if (westEnd) {
            // Horizontal sun blades shade the upper service windows.
            bands.push([dk + 0.3, dk + 6.5, SKY[1]]);
            for (let y = dk + 0.8; y < dk + 6.5; y += 0.85) {
              m.poly([[a[0], y + 0.28, a[2]], [b[0], y + 0.28, b[2]], [b[0] + nx * 0.44, y, b[2] + nz * 0.44],
                [a[0] + nx * 0.44, y, a[2] + nz * 0.44]], FIN);
            }
          }
          return bands;
        }
        if (!facade) return [[base, dk - 1.2, HALL.panelLow], [dk - 1.2, dk + 0.3, HALL.band], [dk + 0.3, top, HALL.panel], [top, top + 1.2, HALL.fascia]];
        if (high) {
          // panes, mullions, transoms and doors: the arrival hall at the kerb, the departure hall on the deck
          glazing(m, ax, az, bx, bz, nx, nz, base, dk - 1.2, [gK + 3.4, gK + 6.3], gK + 3, true, ox, oz);
          glazing(m, ax, az, bx, bz, nx, nz, dk + 0.3, dk + 6.5, [dk + 3.6], dk + 3.3, false, ox, oz);
          return [[dk - 1.2, dk + 0.3, HALL.band], [dk + 6.5, top, HALL.panel], [top, top + 1.2, HALL.fascia]];
        }
        return [[base, dk - 1.2, HALL.glass], [dk - 1.2, dk + 0.3, HALL.band], [dk + 0.3, dk + 6.5, HALL.glass], [dk + 6.5, top, HALL.panel], [top, top + 1.2, HALL.fascia]];
      });
      m.cap(w.map((v, i) => v - (i % 2 ? oz : ox)), [], top, HALL.roof);
      // the departure deck's grey panel parapet on its outer edge (the photographs), over the covered stretch
      const panelStep = getFlags().airportfix ? 2.4 : 6;
      for (let t = 0; t < FRONT.len - 0.5; t += panelStep) {
        const t1 = Math.min(FRONT.len, t + panelStep), joint = getFlags().airportfix ? 0.055 : 0;
        const [ax, az] = frontXZ(t + joint, -3.15), [bx, bz] = frontXZ(t1, -3.15), y0 = deckY(t), y1 = deckY(t1);
        m.poly([[ax - ox, y0 - 1.7, az - oz], [bx - ox, y1 - 1.7, bz - oz], [bx - ox, y1 + 1.15, bz - oz], [ax - ox, y0 + 1.15, az - oz]], getFlags().airportfix ? HALL.fascia : (t / 6) % 2 ? HALL.panel : HALL.fascia, [(ax + bx) / 2 - ox + FRONT.nx, y0, (az + bz) / 2 - oz + FRONT.nz]);
      }
      if (getFlags().airportfix) {
        const ramp = data.roads.find(r => r.id === 842851035);
        if (ramp?.e) {
          for (let j = 0; j < ramp.e.length - 1; j++) {
            const ax = ramp.p[2 * j] / QUANT, az = ramp.p[2 * j + 1] / QUANT;
            const dx = ramp.p[2 * j + 2] / QUANT - ax, dz = ramp.p[2 * j + 3] / QUANT - az;
            if (frontT(ax + ox, az + oz) > 193) break;
            const len = Math.hypot(dx, dz);
            const x = ax - dz / len * 3.08, z = az + dx / len * 3.08;
            const y = ramp.e[j] / QUANT, rise = (ramp.e[j + 1] - ramp.e[j]) / QUANT;
            const point = (u: number, h: number): V3 => [x + dx * u, y + rise * u + h, z + dz * u];
            const ref: V3 = [ax + dx / 2, y, az + dz / 2];
            m.poly([point(0, -1.42), point(1, -1.42), point(1, -0.25), point(0, -0.25)], FASCIA_SHADOW, ref);
            const n = Math.ceil(len / 2.4);
            for (let k = 0; k < n; k++) {
              const a = k / n + 0.035 / len, b = (k + 1) / n;
              const face = [point(a, -1.28), point(b, -1.28), point(b, 0.02), point(a, 0.02)];
              for (const v of face) { v[0] -= dz / len * 0.04; v[2] += dx / len * 0.04; }
              m.poly(face, k % 3 === 1 ? HALL.panel : HALL.fascia, ref);
            }
          }
        }
      }
      // the kerb (lay-by, bollards, waiting cars, suitcases) and the verge's hedge, beds and palms
      if (high) kerbAndVerge(m, ox, oz, ctx);
      // the leaf roofs and their columns along the kerb
      for (const tc of Array.from({ length: LEAF.n - 1 }, (_, k) => LEAF.t0 + LEAF.step * (k + 0.5))) leafRoof(m, tc, ox, oz, high);
      for (let k = 0; k < LEAF.n; k++) {
        const t = LEAF.t0 + LEAF.step * k, [x, z] = frontXZ(t, LEAF.hubS), y = ctx.height.sample(x, z), yH = deckY(t) + LEAF.hubAboveDeck;
        m.tube([x - ox, y - 0.3, z - oz], [x - ox, yH, z - oz], 0.7, 0.7, high ? 12 : 6, LEAFC.column);
        m.tube([x - ox, yH - 0.8, z - oz], [x - ox, yH + 1.6, z - oz], 1.25, 1.25, high ? 12 : 6, LEAFC.rim, true);
        // a darker collar under the cap, where the struts and the soffit meet the column
        if (high) m.tube([x - ox, yH - 2.2, z - oz], [x - ox, yH - 0.8, z - oz], 0.86, 0.86, 12, LEAFC.collar);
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
  drawBays(m, bays, data, ctx, nearAirportCar, true);
  return m.mesh(ctx, 'airport-car-park');
};
