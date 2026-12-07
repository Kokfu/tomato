// Street fix round 2, place 12 (Jalan Padungan east of the gate; padunganEast.ts says what and why): the median's
// clipped hedges and its planting, the footpath through the strip, the pads of the bus shelters, and the covered
// footbridge (deck beams, railings, planters, roof, piers, stairs). Vertex colours into the chunk's structure mesh and
// its paving layer: no new material, texture or draw call. (The trees are tree sites of VegetationBuilder; the kerb's
// grass is StreetEdges'; the lamps' banners and the shelters' roofs are StreetFurniture's.)
import * as THREE from 'three';
import { CHUNK_SIZE, QUANT } from '../config.ts';
import type { GeoBuf } from '../Materials.ts';
import { Fr } from './PadunganStreetMesh.ts';
import {
  PE_BRIDGE, PE_HEDGE, PE_HW, PE_KEYS, PE_PATH, PE_PATH_D, PE_PATH_W, peAt, peBridge, peEnabled, peHash, peHedges, peLamp, pePlants, pePoint, peShelter, peStation,
} from './padunganEast.ts';

type P3 = [number, number, number];
const C = (hex: number) => new THREE.Color(hex);
const HEDGE = [C(0x33582b), C(0x41692f)], BUSH = [C(0x47662f), C(0x587a36), C(0x7a8a3c)], PALM = [C(0x3d6a2e), C(0x4c7a34)], STEM = C(0x6b6250);
const CORDY = [C(0x4f1f2c), C(0x642838), C(0x74323c)], COLUMN = [C(0x24452a), C(0x2c5230)], BARK = C(0x5a4b3a);
const PATH = C(0x8d8a82), PAD = C(0xa9a59b);
const PIER = C(0xcdb06c), BEAM = C(0xd6ceb0), UNDER = C(0x8f8a78), RAIL = C(0x7d4433), STEEL = C(0x4a4f52), ROOF = C(0xd3dadb), SOFFIT = C(0xe4e6e2), STEP = C(0xb9b4a6), PLANT = C(0x3f6a33);
/** FURN.lamp and FURN.busStop (types.ts), read here without importing the furniture module. */
const LAMP = 0, BUS_STOP = 7;

interface Data { cx: number; cz: number; roads: { id: number; t: number; w: number; rw?: number; p: number[]; f: number; e?: number[] }[]; furn?: number[] }

/** A four-sided column from h0 to h1 whose half sizes go from (a0, b0) to (a1, b1): a pier, or its flared head. */
function taper(f: Fr, a: number, b: number, h0: number, h1: number, a0: number, b0: number, a1: number, b1: number, col: THREE.Color): void {
  const lo: P3[] = [[a - a0, b - b0, h0], [a + a0, b - b0, h0], [a + a0, b + b0, h0], [a - a0, b + b0, h0]], hi: P3[] = [[a - a1, b - b1, h1], [a + a1, b - b1, h1], [a + a1, b + b1, h1], [a - a1, b + b1, h1]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; f.poly([lo[i], hi[i], hi[j], lo[j]], col); }
}

/** The footbridge of chunk 7_2, drawn at every detail level (its walkable deck is the road builder's ribbon). */
function buildBridge(data: Data, solid: GeoBuf, H: (lx: number, lz: number) => number): void {
  const way = data.roads.find((r) => r.id === PE_BRIDGE.way);
  if (!way?.e || way.p.length !== 8) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, B = PE_BRIDGE, P = peBridge(), Y = way.e[1] / QUANT, hw = B.w / 2;
  const L = Math.hypot(P.n[0] - P.s[0], P.n[1] - P.s[1]);
  // the deck's frame: a from the south landing to the north one, b to the right of that (east), h absolute
  const f = new Fr(solid, P.s[0] - ox, 0, P.s[1] - oz, P.u[0], P.u[1]);
  const a0 = -hw - 0.2, a1 = L + hw + 0.2;
  for (const sgn of [-1, 1]) {
    const b = sgn * hw;
    // edge beam, then two rails on posts
    f.box(a0, a1, Math.min(b, b + sgn * 0.22), Math.max(b, b + sgn * 0.22), Y - B.beam, Y + 0.14, BEAM);
    for (const h of [0.58, 1.08]) f.poly([[a0, b, Y + h], [a1, b, Y + h], [a1, b, Y + h + 0.07], [a0, b, Y + h + 0.07]], RAIL);
    const n = Math.round((a1 - a0) / 3.2);
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      f.poly([[a - 0.04, b, Y + 0.14], [a + 0.04, b, Y + 0.14], [a + 0.04, b, Y + 1.15], [a - 0.04, b, Y + 1.15]], RAIL);
      // a thin steel post up to the roof on every bay line, a planter on the beam between two of them
      f.cyl(a, b + sgn * 0.3, Y + 0.14, Y + B.roofH, 0.05, 0.05, 4, STEEL, false);
      if (i < n && i % 2 === 0) {
        const m = a + (a1 - a0) / n / 2;
        f.box(m - 0.75, m + 0.75, Math.min(b + sgn * 0.22, b + sgn * 0.6), Math.max(b + sgn * 0.22, b + sgn * 0.6), Y - 0.2, Y + 0.12, BEAM);
        f.box(m - 0.68, m + 0.68, Math.min(b + sgn * 0.25, b + sgn * 0.62), Math.max(b + sgn * 0.25, b + sgn * 0.62), Y + 0.12, Y + 0.42, PLANT);
        f.poly([[m - 0.5, b + sgn * 0.62, Y + 0.3], [m + 0.45, b + sgn * 0.62, Y + 0.3], [m + 0.3, b + sgn * 0.66, Y - 0.45], [m - 0.3, b + sgn * 0.66, Y - 0.6]], PLANT);
      }
    }
  }
  f.poly([[a0, -hw, Y - 0.28], [a0, hw, Y - 0.28], [a1, hw, Y - 0.28], [a1, -hw, Y - 0.28]], UNDER);
  // the roof: a deep pale fascia all round, a white soffit, a flat top
  const r0 = -2.6, r1 = L + 2.6, rw = B.roofW / 2, top = Y + B.roofH;
  f.box(r0, r1, -rw, rw, top - 0.5, top + 0.1, ROOF);
  f.poly([[r0, -rw, top - 0.42], [r0, rw, top - 0.42], [r1, rw, top - 0.42], [r1, -rw, top - 0.42]], SOFFIT);
  // piers with flared heads, standing on the ground
  for (const [px, pz] of P.piers) {
    const a = (px - P.s[0]) * P.u[0] + (pz - P.s[1]) * P.u[1], g = H(px - ox, pz - oz) - 0.2, cap = Y - B.beam;
    taper(f, a, 0, g, cap - 0.9, 0.38, 0.42, 0.38, 0.42, PIER);
    taper(f, a, 0, cap - 0.9, cap, 0.38, 0.42, 0.5, hw + 0.2, PIER);
  }
  // the two stairs: from each landing down along the road to its foot
  for (const [top2, foot] of [[P.n, P.nf], [P.s, P.sf]] as const) {
    const run = Math.hypot(foot[0] - top2[0], foot[1] - top2[1]), tx = (foot[0] - top2[0]) / run, tz = (foot[1] - top2[1]) / run;
    const g = H(foot[0] - ox, foot[1] - oz), sf = new Fr(solid, top2[0] - ox, 0, top2[1] - oz, tx, tz), from = hw, steps = Math.round((Y - g) / 0.17);
    const going = (run - from) / steps, rise = (Y - g) / steps, lineY = (a: number) => Y - ((a - from) / (run - from)) * (Y - g);
    for (let i = 0; i < steps; i++) {
      const a = from + i * going, h = Y - i * rise;
      sf.poly([[a, -hw, h], [a + going, -hw, h], [a + going, hw, h], [a, hw, h]], STEP);
      sf.poly([[a + going, -hw, h - rise], [a + going, hw, h - rise], [a + going, hw, h], [a + going, -hw, h]], UNDER);
    }
    for (const sgn of [-1, 1]) {
      const b = sgn * hw;
      // the stringer beside the steps, the two rails and their posts
      sf.poly([[from, b, lineY(from) - 0.35], [run, b, g - 0.05], [run, b, g + 0.25], [from, b, lineY(from) + 0.25]], BEAM);
      for (const h of [0.62, 1.1]) sf.poly([[from, b, lineY(from) + h], [run, b, g + h], [run, b, g + h + 0.07], [from, b, lineY(from) + h + 0.07]], RAIL);
      for (let i = 0; i <= 5; i++) { const a = from + ((run - from) * i) / 5; sf.poly([[a - 0.04, b, lineY(a) + 0.2], [a + 0.04, b, lineY(a) + 0.2], [a + 0.04, b, lineY(a) + 1.17], [a - 0.04, b, lineY(a) + 1.17]], RAIL); }
    }
    sf.poly([[from, -hw, lineY(from) - 0.3], [from, hw, lineY(from) - 0.3], [run, hw, g - 0.05], [run, -hw, g - 0.05]], UNDER);
    // the stair's own pier, a third of the way down (-11)
    const pa = from + (run - from) * 0.36;
    taper(sf, pa, 0, H(top2[0] - ox + tx * pa, top2[1] - oz + tz * pa) - 0.2, lineY(pa) - 0.3, 0.3, 0.34, 0.3, hw * 0.8, PIER);
    // a paved pad at the foot
    sf.poly([[run - 0.2, -hw - 0.4, g + 0.06], [run + 2.2, -hw - 0.4, g + 0.06], [run + 2.2, hw + 0.4, g + 0.06], [run - 0.2, hw + 0.4, g + 0.06]], PAD);
  }
}

export function buildPadunganEast(data: Data, solid: GeoBuf, paving: GeoBuf, H: (lx: number, lz: number) => number, high: boolean): void {
  if (!peEnabled() || !PE_KEYS.includes(`${data.cx}_${data.cz}`)) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  if (`${data.cx}_${data.cz}` === PE_BRIDGE.key) buildBridge(data, solid, H);
  if (!high) return;
  const frame = (s: number, d: number): Fr => { const p = peAt(s), [x, z] = pePoint(s, d); return new Fr(solid, x - ox, H(x - ox, z - oz), z - oz, p.tx, p.tz); };
  // the lamp columns that stand in a hedge's line: the hedge breaks round them
  const lamps: [number, number][] = [], shelters: [number, number][] = [];
  for (let i = 0; i < (data.furn?.length ?? 0); i += 5) {
    const x = ox + data.furn![i + 1] / QUANT, z = oz + data.furn![i + 2] / QUANT;
    if (data.furn![i] === LAMP && peLamp(x, z, data.furn![i + 4] === 2) === 'banner') lamps.push([x, z]);
    if (data.furn![i] === BUS_STOP && peShelter(x, z)) shelters.push([x, z]);
  }
  // hedges: clipped blocks behind the median's two kerbs, a lighter top
  for (const h of peHedges(data.cx, data.cz)) {
    const [x, z] = pePoint(h.s, h.d);
    if (lamps.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < h.len / 2 + 0.35)) continue;
    const f = frame(h.s, h.d), w = PE_HEDGE.half, top = PE_HEDGE.h + (peHash(Math.round(h.s), 3) - 0.5) * 0.12, l = h.len / 2 + 0.02;
    f.box(-l, l, -w, w, 0.05, top, HEDGE[0]);
    f.poly([[-l + 0.06, -w + 0.06, top + 0.012], [-l + 0.06, w - 0.06, top + 0.012], [l - 0.06, w - 0.06, top + 0.012], [l - 0.06, -w + 0.06, top + 0.012]], HEDGE[1]);
  }
  // the planting behind them
  for (const p of pePlants(data.cx, data.cz)) {
    const f = frame(p.s, p.d), v = peHash(p.k, 13), turn = v * 6.28;
    if (p.kind === 'bush') {
      const c = BUSH[p.k % 3], c2 = BUSH[(p.k + 1) % 3];
      f.cyl(0, 0, 0.05, p.h * 0.5, p.r * 0.72, p.r, 7, c, false);
      f.cyl(0, 0, p.h * 0.5, p.h * 0.86, p.r, p.r * 0.78, 7, c2, false);
      f.cyl(0, 0, p.h * 0.86, p.h, p.r * 0.78, p.r * 0.3, 7, c);
    } else if (p.kind === 'column') {
      // a slim, slightly lumpy column of drooping foliage on a short bare stem (the tall dark trees of -09 and -16)
      f.cyl(0, 0, 0, 1.5, 0.11, 0.09, 5, BARK, false);
      const lump = [0.5, 0.92, 0.74, 1, 0.7, 0.82, 0.42, 0.08], n = lump.length - 1;
      for (let i = 0; i < n; i++) {
        const h0 = 1.2 + ((p.h - 1.2) * i) / n, h1 = 1.2 + ((p.h - 1.2) * (i + 1)) / n, j = peHash(p.k, 40 + i) * 0.16 - 0.08;
        f.cyl(j, -j, h0, h1, p.r * lump[i], p.r * lump[i + 1], 6, COLUMN[(i + p.k) % 2], i === n - 1);
      }
    } else if (p.kind === 'cordyline') {
      // a tuft of stiff dark red blades: an outer ring leaning out, an inner ring nearly upright
      for (let i = 0; i < 10; i++) {
        const inner = i % 2 === 1, u = turn + (i / 10) * 6.283, lean = inner ? 0.32 : 0.95, h = p.h * (inner ? 1 : 0.62 + 0.2 * peHash(p.k, i));
        const cx = Math.cos(u), cz = Math.sin(u), w = 0.17 * p.r + 0.06;
        f.poly([[cx * 0.08 - cz * w, cz * 0.08 + cx * w, 0.12], [cx * 0.08 + cz * w, cz * 0.08 - cx * w, 0.12], [cx * p.r * lean, cz * p.r * lean, h]], CORDY[i % 3]);
      }
    } else {
      // a bushy palm: two stems, arching feathery fronds from each head
      for (let sIdx = 0; sIdx < 2; sIdx++) {
        const sa = sIdx ? 0.45 : -0.3, sb = sIdx ? -0.3 : 0.25, hs = p.h * (sIdx ? 0.5 : 0.68);
        f.cyl(sa, sb, 0, hs, 0.09, 0.07, 4, STEM, false);
        for (let i = 0; i < 6; i++) {
          const u = turn + sIdx + (i / 6) * 6.283, cx = Math.cos(u), cz = Math.sin(u), r = p.r * (0.8 + 0.3 * peHash(p.k + sIdx, i)), w = 0.2 * r;
          const m: P3 = [sa + cx * r * 0.55, sb + cz * r * 0.55, hs + r * 0.42], t: P3 = [sa + cx * r, sb + cz * r, hs + r * 0.05];
          f.poly([[sa - cz * w * 0.4, sb + cx * w * 0.4, hs], [sa + cz * w * 0.4, sb - cx * w * 0.4, hs], [m[0] + cz * w, m[1] - cx * w, m[2]], [m[0] - cz * w, m[1] + cx * w, m[2]]], PALM[i % 2]);
          f.poly([[m[0] - cz * w, m[1] + cx * w, m[2]], [m[0] + cz * w, m[1] - cx * w, m[2]], t], PALM[(i + 1) % 2]);
        }
      }
    }
  }
  // the footpath through the strip: flat pieces on the ground, left out where another road crosses the strip
  const others = data.roads.filter((r) => r.id !== PE_BRIDGE.way && !(r.f & 3));
  const nearRoad = (lx: number, lz: number): boolean => others.some((r) => {
    const reach = ((r.rw ?? r.w) / 2 + 150) / QUANT;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const ax = r.p[i] / QUANT, az = r.p[i + 1] / QUANT, vx = r.p[i + 2] / QUANT - ax, vz = r.p[i + 3] / QUANT - az;
      const t = Math.max(0, Math.min(1, ((lx - ax) * vx + (lz - az) * vz) / (vx * vx + vz * vz || 1)));
      if (Math.hypot(ax + vx * t - lx, az + vz * t - lz) < reach) return true;
    }
    return false;
  });
  const flat = (pts: [number, number][], col: THREE.Color, lift = 0.07): void => {
    const base = paving.count;
    for (const [x, z] of pts) paving.vert(x - ox, H(x - ox, z - oz) + lift, z - oz, 0, 1, 0, col);
    for (let i = 1; i < pts.length - 1; i++) paving.triUp(base, base + i, base + i + 1);
  };
  const dPath = -PE_HW - PE_PATH_D, step = 5;
  for (let s = PE_PATH[0]; s + step <= PE_PATH[1] + 1e-6; s += step) {
    const [mx, mz] = pePoint(s + step / 2, dPath);
    if (Math.floor(mx / CHUNK_SIZE) !== data.cx || Math.floor(mz / CHUNK_SIZE) !== data.cz || nearRoad(mx - ox, mz - oz)) continue;
    flat([pePoint(s, dPath - PE_PATH_W / 2), pePoint(s + step, dPath - PE_PATH_W / 2), pePoint(s + step, dPath + PE_PATH_W / 2), pePoint(s, dPath + PE_PATH_W / 2)], PATH);
  }
  // each bus shelter stands on a paved pad that reaches the footpath
  for (const [x, z] of shelters) {
    const q = peStation(x, z), far = Math.min(q.d - 1.6, dPath - PE_PATH_W / 2), near = Math.max(q.d + 1.6, -PE_HW - 0.3);
    flat([pePoint(q.s - 3.2, far), pePoint(q.s + 3.2, far), pePoint(q.s + 3.2, near), pePoint(q.s - 3.2, near)], PAD, 0.08);
  }
}
