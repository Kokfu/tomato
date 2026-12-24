// N1-M4: what lines a Kuching street. Beside every larger carriageway: a raised kerb, a paved footpath and the open
// monsoon drain behind it, bridged by concrete slab covers; beside a residential street: the drain right at the
// road edge with a cover at every driveway-like interval. On the carriageway: lane lines by road class and width,
// and stop lines where a street ends at a junction.
//
// All of it is INFERRED from the road class and width (docs/LIMITATIONS.md): OpenStreetMap maps no kerb, drain or
// lane marking here. Nothing is added to collision: the tallest part is 0.13 m, which a walker and a car pass over.
// Geometry goes into the chunk's existing road, paving and structure meshes: no draw call is added.
import { PD_BAY, PD_BAYS, PD_BAY_LEN, pdArrows, pdBayWay, pdPaintAt } from './district/padunganStreet.ts';
import * as THREE from 'three';
import { v5Exclusion } from '../v5/geo.ts';
import { inDistrict } from './district/mainBazaar.ts';
import { bwKerbEnabled, genEnabled } from './district/streetfix.ts';
import { Fr } from './district/PadunganStreetMesh.ts';
import { coveredDrain } from './district/malls.ts';
import { padangVerge, padangVergeWidth } from './district/padang.ts';
import { peVergeWidth } from './district/padunganEast.ts';
import { taPaver, taYellowEdge } from './district/tunkuAbdulRahman.ts';
import { saradiseCoveredDrain } from './district/saradise.ts';
import { airportCoveredDrain, airportNoKerb } from './district/airport.ts';
import { roadsEnabled, ROAD_LINK, ROAD_ROUNDABOUT } from './roadsFlag.ts';
import { ROAD_TYPES } from './types.ts';
import type { RoadData, RoadType } from './types.ts';
import type { GeoBuf } from './Materials.ts';
import type { BuildContext } from './ChunkManager.ts';

export interface Sample { x: number; z: number; y: number }
export type Offsets = { lx: number; lz: number; rx: number; rz: number }[];

const KERB = new THREE.Color(0xb9b5a9);
const KERB_BLACK = new THREE.Color(0x2c2d2e);
const KERB_WHITE = new THREE.Color(0xdedbd0);
const PAVE = new THREE.Color(0xb4aea2);
const LIP = new THREE.Color(0xa29f96);
const COVER = new THREE.Color(0xaeaaa0);
const COVER_DARK = new THREE.Color(0x8f8c84);
const GRATE = new THREE.Color(0x5d5e5c); // S3a: the steel grate of a covered drain
const DRAIN_WALL = new THREE.Color(0x4f4f49);
const DRAIN_FLOOR = new THREE.Color(0x34372f);
export const PAINT_WHITE = new THREE.Color(0xf2f1ea);
export const PAINT_YELLOW = new THREE.Color(0xe9bf2f);

/** Height of the kerb and footpath above the ground, metres. */
export const KERB_H = 0.13;
/** How far the street edge reaches beyond the carriageway, metres (the ground beside a road is painted concrete this far). */
export const EDGE_REACH: Partial<Record<RoadType, number>> = { trunk: 2.55, primary: 2.55, secondary: 2.55, tertiary: 2.4, residential: 0.86, service: 0.16 };

/** Profile across one side of a street: lateral offsets beyond the carriageway edge, metres. */
interface Layout { kerb: number; path: number; drain: number; lip: number }
const LAYOUT_BIG: Layout = { kerb: 0.16, path: 1.75, drain: 2.43, lip: 2.55 };
const LAYOUT_TERTIARY: Layout = { kerb: 0.16, path: 1.6, drain: 2.28, lip: 2.4 };
/** Service roads (car parks, back lanes): a low kerb stone only, and none on the Low preset. */
const LAYOUT_KERB: Layout = { kerb: 0.16, path: 0.16, drain: 0.16, lip: 0.16 };
/**
 * Street fix round 2, place 10: the Padang Merdeka side of the roads round it. A kerb painted in black and white blocks
 * and grass behind it: no paved footpath along the kerb, no open drain (district/padang.ts).
 */
const LAYOUT_VERGE: Layout = { kerb: 0.16, path: 0.16, drain: 0.16, lip: 0.16 };
const VERGE_GRASS = new THREE.Color(0x558636);
/** Street fix 12: the verge of Jalan Padungan east lies beside open textured grass, which the Padang's green outshines. */
const PE_VERGE_GRASS = new THREE.Color(0x4f6f38);
/**
 * Street fix 13: the hotel side of Jalan Tunku Abdul Rahman: a painted kerb and 3 m of red-brown pavers, no open drain
 * (district/tunkuAbdulRahman.ts).
 */
const LAYOUT_PAVER: Layout = { kerb: 0.16, path: 3.16, drain: 3.16, lip: 3.16 };
const PAVER = new THREE.Color(0x8a5546);
/** Residential and old-town streets: no raised footpath, the drain runs along the road edge. */
const LAYOUT_SMALL: Layout = { kerb: 0.14, path: 0.14, drain: 0.74, lip: 0.86 };
/**
 * Street fix rounds 3 and 4 (`verges`): beside a main road outside town (roadside.ts vergeAt) the ground's own grass comes
 * up to the kerb (painted by TerrainBuilder.ts), no paved footpath and no open drain; a clipped hedge along some roads
 * (west-satok-west-01, west-haji-taha-03, south-stutong-01, -03). Town streets keep the footpath, and the two streets
 * photographed with one get its railing.
 */
const LAYOUT_GRASS: Layout = { kerb: 0.16, path: 0.16, drain: 0.16, lip: 2.55 };
const LAYOUT_GRASS_T: Layout = { kerb: 0.16, path: 0.16, drain: 0.16, lip: 2.4 };
/** Grass of a planted median (`medians`): a mid green (a flat bright green reads as a neon band). */
const GRASS = new THREE.Color(0x5a7140);
const RAIL = new THREE.Color(0x8b9092), RAIL_DARK = new THREE.Color(0x747a7d);
const HEDGE = [new THREE.Color(0x4b6f35), new THREE.Color(0x5c8040)], HEDGE_SUN = new THREE.Color(0x7c9a4c);
const hedgeC = new THREE.Color(), hedgeB = new THREE.Color(), hedgeT = new THREE.Color();
const SHRUB = [new THREE.Color(0x47662f), new THREE.Color(0x587a36), new THREE.Color(0x6f8a3a)];
const PALM = [new THREE.Color(0x3d6a2e), new THREE.Color(0x4c7a34)], STEM = new THREE.Color(0x6b6250);
const CORDY = [new THREE.Color(0x4f1f2c), new THREE.Color(0x642838)];

/**
 * True on any other carriageway. With `oneWayWithin` (and the direction of travel): true within that many metres of
 * another one-way main road running the opposite way beside this point.
 */
export type Blocked = (x: number, z: number, oneWayWithin?: number, dirX?: number, dirZ?: number) => boolean;

/** Two triangles a-b-c-d wound so that their face normal agrees with (nx, ny, nz): a double-sided material lights by it. */
function quadFacing(buf: GeoBuf, a: number, b: number, c: number, d: number, nx: number, ny: number, nz: number): void {
  const p = buf.pos, ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2];
  const vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
  if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz >= 0) { buf.tri(a, b, c); buf.tri(a, c, d); } else { buf.tri(a, c, b); buf.tri(a, d, c); }
}

export interface EdgeBuffers {
  /** Drain floors (the chunk's lowest road layer). */
  floor: GeoBuf;
  /** Footpath tops (the paving layer). */
  paving: GeoBuf;
  /** Kerbs, drain walls, lips and slab covers (the concrete structure mesh). */
  solid: GeoBuf;
}

const hash = (a: number, b: number): number => {
  let h = Math.imul(a | 0, 2654435761) ^ Math.imul((b | 0) + 0x9e3779b9, 2246822519);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

/**
 * Kerb, footpath and drain along both sides of one road. `pts` is the sampled centre line (chunk-local metres),
 * `offsets(d)` its mitred offset lines at distance d, `blocked(x, z)` true on any other carriageway (with a third
 * argument: within that many metres of another one-way main road).
 */
export function streetEdges(
  r: RoadData, type: RoadType, pts: Sample[], hw: number, ox: number, oz: number, ctx: BuildContext, out: EdgeBuffers,
  offsets: (d: number) => Offsets, blocked: Blocked, inIsland?: (x: number, z: number) => boolean,
  vergeHere?: (x: number, z: number) => boolean, railed = false,
): void {
  const reach = EDGE_REACH[type];
  if (!reach || pts.length < 2) return;
  const low = ctx.quality.name === 'low';
  // street fix round 3: `bwkerb` paints the main roads' kerbs and medians on the Low preset too: white everywhere, the
  // black blocks (4 triangles each) in near chunks only
  const paintLow = !low || bwKerbEnabled(), blocksOn = !low || ctx.detail === 'high';
  const trueRoads = roadsEnabled();
  const isLink = trueRoads && (r.f & ROAD_LINK) !== 0;
  if ((type === 'service' || isLink) && low) return;
  const small = type === 'residential';
  const ground = (x: number, z: number) => ctx.height.sample(ox + x, oz + z);
  // A one-way main road with another one-way main road close on its right (traffic keeps left) is one half of a dual
  // carriageway: that side is the median, which gets the black-and-white kerb of Kuching's medians and no footpath.
  const oneWay = ((r.f & 8) !== 0 || (trueRoads && (r.f & (ROAD_ROUNDABOUT | ROAD_LINK)) !== 0)) && type !== 'residential';
  const vergesOn = genEnabled('verges'), mediansOn = genEnabled('medians');
  for (const sgn of [0, 1] as const) {
    // Per sample: which layout applies (old-town streets keep the narrow one), or none.
    const lay: (Layout | null)[] = [];
    const lines = new Map<number, Offsets>();
    const line = (d: number): Offsets => { let l = lines.get(d); if (!l) lines.set(d, (l = offsets(hw + d))); return l; };
    const at = (d: number, i: number): [number, number] => { const o = line(d)[i]; return sgn ? [o.rx, o.rz] : [o.lx, o.lz]; };
    for (let i = 0; i < pts.length; i++) {
      const wx = ox + pts[i].x, wz = oz + pts[i].z;
      const inside = (x: number, z: number) => ctx.collision.insideStructure(ox + x, oz + z, ground(x, z) + 1);
      // Where a building stands too close to the road for the footpath, the street keeps the narrow layout.
      let pick: Layout | null = null;
      const [kx, kz] = at(0.08, i), [ix, iz] = at(0.55, i);
      // N2-M2: skip roadside footpath/drain where a kerbed roundabout island, splitter or median already stands.
      if (!blocked(kx, kz) && !(inIsland && (inIsland(kx, kz) || inIsland(ix, iz))) && !(v5Exclusion.active && v5Exclusion.inCorridor(ox + kx, oz + kz)) && !airportNoKerb(r.id, ox + kx, oz + kz)) {
        // The widest layout that fits: clear of the next carriageway (a narrow median, a service road alongside), of
        // buildings and of water. A kerb stone alone is the last resort.
        // street fix round 4 (`verges`): grass to the kerb outside town (roadside.ts vergeAt)
        const verge = vergesOn && !small && type !== 'service' && !isLink && !!vergeHere?.(kx, kz);
        const wide = type === 'tertiary' ? LAYOUT_TERTIARY : LAYOUT_BIG;
        for (const L of type !== 'service' && !isLink && (padangVerge(ox + kx, oz + kz) || peVergeWidth(ox + kx, oz + kz) > 0) ? [LAYOUT_VERGE] : type !== 'service' && !isLink && taPaver(ox + kx, oz + kz) ? [LAYOUT_PAVER, LAYOUT_BIG, LAYOUT_SMALL, LAYOUT_KERB] : type === 'service' || isLink ? [LAYOUT_KERB] : small || inDistrict(wx, wz) ? [LAYOUT_SMALL, LAYOUT_KERB] : verge ? [type === 'tertiary' ? LAYOUT_GRASS_T : LAYOUT_GRASS, wide, LAYOUT_SMALL, LAYOUT_KERB] : [wide, LAYOUT_SMALL, LAYOUT_KERB]) {
          const [fx, fz] = at(L.lip, i), [mx, mz] = at((L.kerb + L.lip) / 2, i);
          if (blocked(fx, fz) || blocked(mx, mz) || (inIsland && (inIsland(fx, fz) || inIsland(mx, mz))) || inside(mx, mz) || inside(fx, fz) || ctx.collision.inWater(ox + fx, oz + fz)) continue;
          pick = L;
          break;
        }
      }
      lay.push(pick);
    }
    // Runs of consecutive samples that share a layout.
    for (let i0 = 0; i0 < pts.length; ) {
      const L = lay[i0];
      let i1 = i0;
      while (i1 + 1 < pts.length && lay[i1 + 1] === L) i1++;
      if (L && i1 > i0) {
        // the other half of a dual road: a one-way main road going the other way within about 14 m on this side
        const mid = (i0 + i1) >> 1, [qx, qz] = at(6, mid), a = pts[Math.max(0, mid - 1)], b = pts[Math.min(pts.length - 1, mid + 1)];
        const dl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        run(L, i0, i1, oneWay && sgn === 0 && blocked(qx, qz, 8, (b.x - a.x) / dl, (b.z - a.z) / dl));
      }
      i0 = i1 + 1;
    }

    function run(L: Layout, i0: number, i1: number, median: boolean): void {
      const n = i1 - i0 + 1;
      // One strip of quads between two profile points, sharing vertices along the run.
      const strip = (buf: GeoBuf, d0: number, h0: number, d1: number, h1: number, c: THREE.Color, up: boolean, face = 0): void => {
        let pa = -1, pb = -1;
        for (let k = 0; k < n; k++) {
          const i = i0 + k, [ax, az] = at(d0, i), [bx, bz] = at(d1, i);
          let nx = 0, ny = 1, nz = 0;
          if (!up) {
            // vertical face: its normal is the lateral direction, toward the road (face = -1) or away from it (+1)
            const [qx, qz] = at(d0 + 0.5, i), l = Math.hypot(qx - ax, qz - az) || 1;
            nx = ((qx - ax) / l) * face; ny = 0; nz = ((qz - az) / l) * face;
          }
          const a = buf.vert(ax, ground(ax, az) + h0, az, nx, ny, nz, c), b = buf.vert(bx, ground(bx, bz) + h1, bz, nx, ny, nz, c);
          if (k > 0) {
            if (up) { buf.triUp(pa, pb, b); buf.triUp(pa, b, a); } else quadFacing(buf, pa, pb, b, a, nx, ny, nz);
          }
          pa = a; pb = b;
        }
      };
      const grassy = L === LAYOUT_GRASS || L === LAYOUT_GRASS_T;
      const top = L === LAYOUT_BIG || L === LAYOUT_TERTIARY || L === LAYOUT_VERGE || L === LAYOUT_PAVER || grassy ? KERB_H : 0.07;
      if (median && mediansOn && plantedMedian(strip, i0, i1)) return;
      if (median) {
        // Median: a kerb and a strip of raised concrete, painted in alternating blocks (on the Low preset with `bwkerb` only).
        const mw = Math.min(0.55, L.lip);
        strip(out.solid, 0, 0, 0, KERB_H, KERB, false, -1);
        strip(out.solid, 0, KERB_H, mw, KERB_H, paintLow ? KERB_WHITE : KERB, true);
        strip(out.solid, mw, KERB_H, mw, 0, KERB, false, 1);
        if (paintLow && blocksOn) blocks(i0, i1, mw);
        return;
      }
      // street fix 5 (`bwkerb`): the kerb of a main road is painted white with black blocks, as its median's is
      const painted = ((L === LAYOUT_BIG || L === LAYOUT_GRASS) && type !== 'tertiary' && bwKerbEnabled()) || (!low && (L === LAYOUT_VERGE || L === LAYOUT_PAVER));
      strip(out.solid, 0, 0, 0, top, painted ? KERB_WHITE : KERB, false, -1);
      strip(out.solid, 0, top, L.kerb, top, painted ? KERB_WHITE : KERB, true);
      if (painted && blocksOn) blocks(i0, i1, L.kerb);
      if (L === LAYOUT_VERGE) {
        // grass from the kerb back to the lawn's mapped edge (the ground between is drawn as a road's apron)
        strip(out.solid, L.kerb, top, L.kerb, 0, KERB, false, 1);
        let pa = -1, pb = -1;
        for (let k = 0; k < n; k++) {
          const i = i0 + k, [ax, az] = at(L.kerb, i), pe = peVergeWidth(ox + ax, oz + az), [bx, bz] = at(L.kerb + (pe || padangVergeWidth(ox + ax, oz + az)), i), grass = pe ? PE_VERGE_GRASS : VERGE_GRASS;
          const a = out.floor.vert(ax, ground(ax, az) + 0.04, az, 0, 1, 0, grass), b = out.floor.vert(bx, ground(bx, bz) + 0.04, bz, 0, 1, 0, grass);
          if (k > 0) { out.floor.triUp(pa, pb, b); out.floor.triUp(pa, b, a); }
          pa = a; pb = b;
        }
        return;
      }
      if (L === LAYOUT_KERB) { strip(out.solid, L.kerb, top, L.kerb, 0, KERB, false, 1); return; }
      if (grassy) {
        // (`verges`: the grass is the ground's own; on some roads a clipped hedge stands at its back)
        strip(out.solid, L.kerb, top, L.kerb, 0, KERB, false, 1);
        if (hash(r.id, 31 + sgn) < 0.3) softHedge(i0, i1, L.lip - 0.45);
        return;
      }
      if (L === LAYOUT_PAVER) {
        // pavers from the kerb to the lawn, a plain edge at the back
        strip(out.paving, L.kerb, top - 0.012, L.path, top - 0.012, PAVER, true);
        strip(out.solid, L.path, top - 0.012, L.path, 0, KERB, false, 1);
        return;
      }
      if (L.path > L.kerb) strip(out.paving, L.kerb, top - 0.012, L.path, top - 0.012, PAVE, true);
      strip(out.solid, L.path, top - 0.012, L.path, 0.03, DRAIN_WALL, false, 1);
      // the channel: dark water line in the middle, the foot of each wall a little lighter, so it reads as a trough
      const w = (L.drain - L.path) * 0.22;
      strip(out.floor, L.path, 0.035, L.path + w, 0.035, DRAIN_WALL, true);
      strip(out.floor, L.path + w, 0.035, L.drain - w, 0.035, DRAIN_FLOOR, true);
      strip(out.floor, L.drain - w, 0.035, L.drain, 0.035, DRAIN_WALL, true);
      strip(out.solid, L.drain, 0.03, L.drain, top - 0.012, DRAIN_WALL, false, -1);
      strip(out.solid, L.drain, top - 0.012, L.lip, top - 0.012, LIP, true);
      if (!low) strip(out.solid, L.lip, top - 0.012, L.lip, 0, LIP, false, 1);
      covers(L, i0, i1, top);
      if (railed) railing(i0, i1, 0.42, top - 0.012);
    }

    /** Street fix round 4 (`railings`): a slatted steel railing on the footpath behind the kerb, in 24 m lengths with gaps to cross at. */
    function railing(i0: number, i1: number, d: number, foot: number): void {
      const A = along(i0, i1), pitch = low ? 0.8 : 0.4, Y = (x: number, z: number) => ground(x, z) + foot;
      for (let s = 2.5; s < A.len - 4; s += 26) {
        const e = Math.min(A.len - 2.5, s + 24);
        for (let a = s; a < e - 0.1; a += 3) {
          const [x0, z0, tx, tz] = A.at(a, d), [x1, z1] = A.at(Math.min(e, a + 3), d), y0 = Y(x0, z0), y1 = Y(x1, z1);
          for (const [h0, h1] of [[0.12, 0.17], [0.95, 1.02]]) {
            const v = [[x0, y0 + h0, z0], [x1, y1 + h0, z1], [x1, y1 + h1, z1], [x0, y0 + h1, z0]].map((p) => out.solid.vert(p[0], p[1], p[2], tz, 0, -tx, RAIL));
            quadFacing(out.solid, v[0], v[1], v[2], v[3], tz, 0, -tx);
          }
        }
        for (let a = s, k = 0; a <= e + 0.01; a += pitch, k++) {
          // a stouter post every 2.4 m
          const post = k % Math.round(2.4 / pitch) === 0, [x, z, tx, tz] = A.at(a, d), y = Y(x, z), hw2 = post ? 0.05 : low ? 0.04 : 0.025, hi = post ? 1.1 : 1;
          const v = [[-hw2, 0], [hw2, 0], [hw2, hi], [-hw2, hi]].map(([u, h]) => out.solid.vert(x + tx * u, y + h, z + tz * u, tz, 0, -tx, RAIL_DARK));
          quadFacing(out.solid, v[0], v[1], v[2], v[3], tz, 0, -tx);
        }
      }
    }

    /**
     * Street fix round 4 (`verges`): a clipped hedge that is not a box. A rounded section swept along the verge in lengths of
     * 9 to 20 m, its outline and its green varying from station to station, dark at the foot, normals turned up and out
     * so the light runs round it. The first try's bevelled boxes read as blocks.
     */
    function softHedge(i0: number, i1: number, d: number): void {
      const A = along(i0, i1), sec = low ? [[-0.42, 0], [-0.3, 0.72], [0.3, 0.72], [0.42, 0]] : [[-0.42, 0], [-0.45, 0.45], [-0.24, 0.78], [0.24, 0.78], [0.45, 0.45], [0.42, 0]], step = low ? 2.4 : 0.9;
      for (let s = 1 + hash(r.id, 41 + sgn) * 5, k = 0; s < A.len - 5; k++) {
        const e = Math.min(A.len - 1, s + 9 + hash(r.id, 50 + k) * 11), n = Math.max(2, Math.round((e - s) / step));
        let prev: number[] | null = null;
        for (let j = 0; j <= n; j++) {
          const [x, z, tx, tz] = A.at(s + ((e - s) * j) / n, d), y = ground(x, z), end = j === 0 || j === n, w = end ? 0.72 : 0.9 + 0.2 * hash(j + k * 40, r.id), hh = (end ? 0.8 : 0.93) + 0.14 * hash(j + 7 + k * 40, r.id);
          const cur = sec.map(([b, h], q) => {
            const up = h / 0.78, g = hash(q + j * 9, r.id + k), l = Math.hypot(b, 0.25 + up * 0.5);
            hedgeC.copy(HEDGE[0]).lerp(HEDGE[1], g).lerp(HEDGE_SUN, up > 0.8 ? 0.3 * g : 0).multiplyScalar(0.55 + 0.45 * up);
            return out.solid.vert(x - tz * b * w, y + h * hh, z + tx * b * w, (-tz * b) / l, (0.25 + up * 0.5) / l, (tx * b) / l, hedgeC);
          });
          const p = prev;
          if (p) for (let q = 0; q < sec.length - 1; q++) { const b = (sec[q][0] + sec[q + 1][0]) / 2; quadFacing(out.solid, p[q], cur[q], cur[q + 1], p[q + 1], -tz * b, 0.3, tx * b); }
          if (end) { const f = j === 0 ? -1 : 1, q = sec.length; for (let t = 0; t < (q >> 1) - 1 + (q % 2); t++) quadFacing(out.solid, cur[t], cur[t + 1], cur[q - 2 - t], cur[q - 1 - t], tx * f, 0, tz * f); }
          prev = cur;
        }
        s = e + 3 + hash(r.id, 60 + k) * 9;
      }
    }

    /** Points along the run at arc length s (from sample i0) and lateral offset d: [x, z, tangent x, tangent z]. */
    function along(i0: number, i1: number): { len: number; at: (s: number, d: number) => [number, number, number, number] } {
      const cum = [0];
      for (let i = i0 + 1; i <= i1; i++) cum.push(cum[cum.length - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
      const len = cum[cum.length - 1];
      return {
        len,
        at: (s, d) => {
          let k = 1;
          while (k < cum.length - 1 && cum[k] < s) k++;
          const t = Math.max(0, Math.min(1, (s - cum[k - 1]) / (cum[k] - cum[k - 1] || 1))), [ax, az] = at(d, i0 + k - 1), [bx, bz] = at(d, i0 + k);
          const l = Math.hypot(bx - ax, bz - az) || 1;
          return [ax + (bx - ax) * t, az + (bz - az) * t, (bx - ax) / l, (bz - az) / l];
        },
      };
    }

    /**
     * Street fix round 3: clipped hedge pieces between lateral offsets d0 and d1, `h` tall, `seg0`..`seg1` metres long with
     * gaps of `gap0`..`gap1`, laid as boxes of about 4 m that follow the run.
     */
    function hedges(i0: number, i1: number, d0: number, d1: number, h: number, seg0: number, seg1: number, gap0: number, gap1: number): void {
      const A = along(i0, i1);
      let s = hash(r.id, 41 + sgn) * gap1, k = 0;
      while (s < A.len - 2) {
        const e = Math.min(A.len - 0.5, s + seg0 + hash(r.id, 50 + k) * (seg1 - seg0));
        for (let a = s; a < e - 0.2; a += 4) {
          const b = Math.min(e, a + 4), [x, z, tx, tz] = A.at((a + b) / 2, (d0 + d1) / 2);
          const f = new Fr(out.solid, x, ground(x, z), z, tx, tz), hl = (b - a) / 2 + 0.02, hw2 = (d1 - d0) / 2, top2 = h + (hash(k, Math.round(a)) - 0.5) * 0.1;
          const v = hash(k * 13 + Math.round(a), r.id), body = hedgeC.copy(HEDGE[0]).lerp(HEDGE[1], v * 0.5);
          if (low) { f.box(-hl, hl, -hw2, hw2, 0, top2, body); continue; }
          // a clipped hedge's top is rounded: the body, then a bevel all round to a lighter, sunlit top
          const sh = Math.min(0.16, hw2 * 0.45), cut = top2 - sh, il = hl - sh * 0.8, iw = hw2 - sh;
          f.box(-hl, hl, -hw2, hw2, 0, cut, body);
          const bev = hedgeB.copy(body).lerp(HEDGE[1], 0.5), tp = hedgeT.copy(HEDGE[1]).lerp(HEDGE_SUN, v * 0.4);
          f.poly([[-hl, -hw2, cut], [hl, -hw2, cut], [il, -iw, top2], [-il, -iw, top2]], bev);
          f.poly([[hl, hw2, cut], [-hl, hw2, cut], [-il, iw, top2], [il, iw, top2]], bev);
          f.poly([[hl, -hw2, cut], [hl, hw2, cut], [il, iw, top2], [il, -iw, top2]], bev);
          f.poly([[-hl, hw2, cut], [-hl, -hw2, cut], [-il, -iw, top2], [-il, iw, top2]], bev);
          f.poly([[-il, -iw, top2], [-il, iw, top2], [il, iw, top2], [il, -iw, top2]], tp);
        }
        s = e + gap0 + hash(r.id, 60 + k) * (gap1 - gap0);
        k++;
      }
    }

    /** Street fix round 3: round shrubs (and on medians palms and cordylines) at lateral offset d, every gap0..gap1 m. */
    function shrubs(i0: number, i1: number, d: number, r0: number, gap0: number, gap1: number, mixed: boolean): void {
      const A = along(i0, i1);
      for (let s = 2 + hash(r.id, 71 + sgn) * gap0, k = 0; s < A.len - 1; s += gap0 + hash(r.id, 80 + k) * (gap1 - gap0), k++) {
        const [x, z, tx, tz] = A.at(s, d), f = new Fr(out.solid, x, ground(x, z), z, tx, tz), v = hash(k, r.id + sgn), kind = mixed ? (v < 0.55 ? 0 : v < 0.82 ? 1 : 2) : 0;
        const rr = r0 * (0.8 + 0.4 * hash(k, 7)), hh = rr * 2.1;
        if (kind === 0) {
          f.cyl(0, 0, 0, hh * 0.5, rr * 0.72, rr, 7, SHRUB[k % 3], false);
          f.cyl(0, 0, hh * 0.5, hh * 0.86, rr, rr * 0.78, 7, SHRUB[(k + 1) % 3], false);
          f.cyl(0, 0, hh * 0.86, hh, rr * 0.78, rr * 0.3, 7, SHRUB[k % 3]);
        } else if (kind === 1) {
          // a bushy palm: two stems, arching fronds (the planting of Jalan Padungan east's median, district/PadunganEastMesh.ts)
          const ph = 2.6 + 1.4 * hash(k, 9), turn = v * 6.28;
          for (let si = 0; si < 2; si++) {
            const sa = si ? 0.35 : -0.25, sb = si ? -0.25 : 0.2, hs = ph * (si ? 0.55 : 0.75);
            f.cyl(sa, sb, 0, hs, 0.09, 0.07, 4, STEM, false);
            for (let j = 0; j < 6; j++) {
              const u = turn + si + (j / 6) * 6.283, cx = Math.cos(u), cz = Math.sin(u), rf = 1.3 + 0.4 * hash(k + si, j), w = 0.2 * rf;
              const m: [number, number, number] = [sa + cx * rf * 0.55, sb + cz * rf * 0.55, hs + rf * 0.42], t: [number, number, number] = [sa + cx * rf, sb + cz * rf, hs + rf * 0.05];
              f.poly([[sa - cz * w * 0.4, sb + cx * w * 0.4, hs], [sa + cz * w * 0.4, sb - cx * w * 0.4, hs], [m[0] + cz * w, m[1] - cx * w, m[2]], [m[0] - cz * w, m[1] + cx * w, m[2]]], PALM[j % 2]);
              f.poly([[m[0] - cz * w, m[1] + cx * w, m[2]], [m[0] + cz * w, m[1] - cx * w, m[2]], t], PALM[(j + 1) % 2]);
            }
          }
        } else {
          // a tuft of stiff dark red blades (cordyline)
          for (let j = 0; j < 8; j++) {
            const inner = j % 2 === 1, u = v * 6.28 + (j / 8) * 6.283, lean = inner ? 0.3 : 0.9, bh = 1.1 * (inner ? 1 : 0.7), cx = Math.cos(u), cz = Math.sin(u), w = 0.12;
            f.poly([[cx * 0.06 - cz * w, cz * 0.06 + cx * w, 0.1], [cx * 0.06 + cz * w, cz * 0.06 - cx * w, 0.1], [cx * 0.5 * lean, cz * 0.5 * lean, bh]], CORDY[j % 2]);
          }
        }
      }
    }

    /**
     * Street fix round 3 (`medians`): the median side of a dual carriageway, where the gap to the other carriageway is wide
     * enough: a painted kerb, grass to the gap's middle, a clipped hedge behind the kerb with breaks, and where wide a row
     * of shrubs, bushy palms and cordylines on this half (south-rock-05, west-satok-east-01, Jalan Padungan east). Returns
     * false (the plain median is drawn) where the gap is narrower than 2.4 m.
     */
    function plantedMedian(strip: (buf: GeoBuf, d0: number, h0: number, d1: number, h1: number, c: THREE.Color, up: boolean, face?: number) => void, i0: number, i1: number): boolean {
      // the gap to the next carriageway at every sample, probed outward (half a metre steps, at most 16 m)
      const half: number[] = [];
      for (let i = i0; i <= i1; i++) {
        let g = 16;
        for (let d = 0.6; d < 16; d += 0.5) { const [qx, qz] = at(d, i); if (blocked(qx, qz)) { g = d; break; } }
        half.push(g / 2);
      }
      const sorted = [...half].sort((a, b) => a - b), mid = sorted[sorted.length >> 1];
      if (mid < 1.2) return false;
      strip(out.solid, 0, 0, 0, KERB_H, KERB, false, -1);
      strip(out.solid, 0, KERB_H, 0.16, KERB_H, paintLow ? KERB_WHITE : KERB, true);
      strip(out.solid, 0.16, KERB_H, 0.16, 0, KERB, false, 1);
      if (paintLow && blocksOn) blocks(i0, i1, 0.16);
      // grass to the middle of the gap (each carriageway lays its own half; they meet in the middle)
      let pa = -1, pb = -1;
      for (let k = 0; k <= i1 - i0; k++) {
        const i = i0 + k, [ax, az] = at(0.16, i), [bx, bz] = at(Math.max(0.3, half[k] + 0.05), i);
        const a = out.floor.vert(ax, ground(ax, az) + 0.04, az, 0, 1, 0, GRASS), b = out.floor.vert(bx, ground(bx, bz) + 0.04, bz, 0, 1, 0, GRASS);
        if (k > 0) { out.floor.triUp(pa, pb, b); out.floor.triUp(pa, b, a); }
        pa = a; pb = b;
      }
      if (mid >= 1.6) hedges(i0, i1, 0.5, 1.05, 0.72, 10, 22, 1.5, 4);
      if (mid >= 2.4) shrubs(i0, i1, mid - 0.55, 0.55, 7, 13, true);
      return true;
    }

    /** Slab covers over the drain: a few slabs in a row, at an interval that differs from road to road. */
    function covers(L: Layout, i0: number, i1: number, top: number): void {
      const town = L === LAYOUT_SMALL && !small; // old-town street fronts: covered more often than not
      const shut = coveredDrain(r.id) || saradiseCoveredDrain(r.id) || airportCoveredDrain(r.id); // S3a/S3b/S3c: a mall, Saradise or airport kerb's drain is covered end to end
      const period = shut ? 0.9 : town ? 7.5 : small ? 11 + Math.floor(hash(r.id, 5) * 6) : 15 + Math.floor(hash(r.id, 5) * 8);
      const slabs = shut ? 1 : town ? 5 : small ? 4 : 3, slab = 0.9;
      let acc = hash(r.id, 11 + sgn) * period;
      for (let i = i0; i < i1; i++) {
        const [ax, az] = at(L.path, i), [bx, bz] = at(L.path, i + 1), [cx, cz] = at(L.drain, i), [dx, dz] = at(L.drain, i + 1);
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 0.5) continue;
        // positions along this segment where a group of slabs starts
        for (let s = Math.ceil((acc - slabs * slab) / period) * period - acc; s < len; s += period) {
          for (let k = 0; k < (low ? 1 : slabs); k++) {
            const s0 = Math.max(0, s + (low ? 0 : k * slab)), s1 = Math.min(len, s + (low ? slabs * slab : (k + 1) * slab - 0.05));
            if (s1 - s0 < 0.03) continue; // the rest of a slab cut by a sample point lies in the next segment
            const t0 = s0 / len, t1 = s1 / len, c = shut ? (Math.round((acc + s) / period) % 3 === 1 ? GRATE : COVER) : (k + Math.floor(s / period)) % 3 === 1 ? COVER_DARK : COVER;
            const q = (x0: number, z0: number, x1: number, z1: number, t: number): [number, number] => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
            const p = [q(ax, az, bx, bz, t0), q(ax, az, bx, bz, t1), q(cx, cz, dx, dz, t1), q(cx, cz, dx, dz, t0)];
            const v = p.map(([x, z]) => out.solid.vert(x, ground(x, z) + top, z, 0, 1, 0, c));
            out.solid.triUp(v[0], v[1], v[2]); out.solid.triUp(v[0], v[2], v[3]);
          }
        }
        acc += len;
      }
    }

    /** Black blocks on the white median kerb, 1.2 m long, every 2.4 m. */
    function blocks(i0: number, i1: number, mw: number): void {
      let acc = 0;
      for (let i = i0; i < i1; i++) {
        const [ax, az] = at(0, i), [bx, bz] = at(0, i + 1), [cx, cz] = at(mw, i), [dx, dz] = at(mw, i + 1);
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 0.5) continue;
        for (let s = Math.ceil((acc - 1.2) / 2.4) * 2.4 - acc; s < len; s += 2.4) {
          const t0 = Math.max(0, s) / len, t1 = Math.min(len, s + 1.2) / len;
          if (t1 - t0 < 0.03 / len) continue;
          const p: [number, number][] = [[ax + (bx - ax) * t0, az + (bz - az) * t0], [ax + (bx - ax) * t1, az + (bz - az) * t1], [cx + (dx - cx) * t1, cz + (dz - cz) * t1], [cx + (dx - cx) * t0, cz + (dz - cz) * t0]];
          const v = p.map(([x, z]) => out.solid.vert(x, ground(x, z) + KERB_H + 0.004, z, 0, 1, 0, KERB_BLACK));
          out.solid.triUp(v[0], v[1], v[2]); out.solid.triUp(v[0], v[2], v[3]);
          // and the face toward the carriageway
          const lx = p[3][0] - p[0][0], lz = p[3][1] - p[0][1], ll = Math.hypot(lx, lz) || 1;
          const f0 = out.solid.vert(p[0][0] - (lx / ll) * 0.004, ground(p[0][0], p[0][1]), p[0][1] - (lz / ll) * 0.004, -lx / ll, 0, -lz / ll, KERB_BLACK);
          const f1 = out.solid.vert(p[1][0] - (lx / ll) * 0.004, ground(p[1][0], p[1][1]), p[1][1] - (lz / ll) * 0.004, -lx / ll, 0, -lz / ll, KERB_BLACK);
          const f2 = out.solid.vert(p[1][0] - (lx / ll) * 0.004, ground(p[1][0], p[1][1]) + KERB_H, p[1][1] - (lz / ll) * 0.004, -lx / ll, 0, -lz / ll, KERB_BLACK);
          const f3 = out.solid.vert(p[0][0] - (lx / ll) * 0.004, ground(p[0][0], p[0][1]) + KERB_H, p[0][1] - (lz / ll) * 0.004, -lx / ll, 0, -lz / ll, KERB_BLACK);
          quadFacing(out.solid, f0, f1, f2, f3, -lx / ll, 0, -lz / ll);
        }
        acc += len;
      }
    }
  }
}

/**
 * Street fix round 3 (`kampung`, second try): groups of yellow bars painted across one half of a kampung lane, the
 * lane's speed warnings (north-kampung-lorong-merdeka-02, -05): five bars 0.35 m wide, 1.2 m apart, a group every 35 to
 * 55 m (by the lane's hash), the half alternating; none on a lane shorter than 30 m. `edgeY` as in laneMarkings.
 */
export function kampungBars(r: RoadData, pts: Sample[], hw: number, marks: GeoBuf, edgeY: [number, number][]): void {
  if (pts.length < 2 || hw < 1.2) return;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const len = cum[cum.length - 1];
  if (len < 30) return;
  let s = 8 + hash(r.id, 71) * 20, g = 0;
  while (s < len - 12) {
    const side = (g + Math.floor(hash(r.id, 72) * 2)) % 2 ? 1 : -1;
    for (let k = 0; k < 5; k++) {
      const d = s + k * 1.2;
      let i = 1;
      while (i < pts.length - 1 && cum[i] < d) i++;
      const l = cum[i] - cum[i - 1] || 1, t = Math.max(0, Math.min(1, (d - cum[i - 1]) / l));
      const tx = (pts[i].x - pts[i - 1].x) / l, tz = (pts[i].z - pts[i - 1].z) / l;
      const cx = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, cz = pts[i - 1].z + (pts[i].z - pts[i - 1].z) * t;
      const [yl, yr] = edgeY[i - 1], y = Math.max(yl, yr, pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t) + 0.025;
      // one half of the lane: from the centre line to 0.35 m short of that edge
      const a = side > 0 ? 0.15 : -(hw - 0.35), b = side > 0 ? hw - 0.35 : -0.15;
      const q = (lat: number, al: number): number => marks.vert(cx - tz * lat + tx * al, y, cz + tx * lat + tz * al, 0, 1, 0, PAINT_YELLOW);
      const w0 = q(a, -0.175), w1 = q(b, -0.175), w2 = q(b, 0.175), w3 = q(a, 0.175);
      marks.triUp(w0, w1, w2); marks.triUp(w0, w2, w3);
    }
    s += 35 + hash(r.id, 80 + g) * 20;
    g++;
  }
}

/** Street fix 4: the shops of Jalan Padungan are on this side of each one-way carriageway (sign of the lateral offset). */
const PD_SHOP_SIDE = -1;
/**
 * Lane lines of one road by class and width (inferred; Malaysian practice, traffic keeps left): a dashed centre line
 * on two-way roads, a double solid centre and lane dividers on wide ones, lane dividers on one-way roads, solid edge
 * lines on the main roads. `edgeY[i]` = [left, right] surface height of the carriageway at sample i.
 */
export function laneMarkings(r: RoadData, type: RoadType, pts: Sample[], hw: number, marks: GeoBuf, offsets: (d: number) => Offsets, edgeY: [number, number][], low: boolean, blocked: Blocked = () => false, ox = 0, oz = 0): void {
  const group3 = type === 'motorway' || type === 'trunk' || type === 'primary' || type === 'secondary' || type === 'tertiary';
  const trueRoads = roadsEnabled();
  const isLink = trueRoads && (r.f & ROAD_LINK) !== 0;
  if (!group3 || (hw < 2.6 && !isLink) || pts.length < 2) return;
  const oneWay = (r.f & 8) !== 0 || (trueRoads && (r.f & (ROAD_ROUNDABOUT | ROAD_LINK)) !== 0), w = hw * 2;
  /** The line at signed lateral offset `lat` (positive = the offsets' left side) as a polyline on the road surface. */
  const lineAt = (lat: number): Sample[] => {
    const o = lat === 0 ? null : offsets(Math.abs(lat)), t = (lat + hw) / w;
    return pts.map((p, i) => ({
      x: o ? (lat > 0 ? o[i].lx : o[i].rx) : p.x, z: o ? (lat > 0 ? o[i].lz : o[i].rz) : p.z,
      y: edgeY[i][1] + (edgeY[i][0] - edgeY[i][1]) * t + 0.02,
    }));
  };
  const paint = (lat: number, half: number, dash: number, period: number, c = PAINT_WHITE): void => {
    const l = lineAt(lat);
    let acc = 0;
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 1e-3) continue;
      const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
      const piece = (s0: number, s1: number) => {
        const x0 = a.x + dx * s0, z0 = a.z + dz * s0, x1 = a.x + dx * s1, z1 = a.z + dz * s1;
        // no paint through a junction or across the mouth of a side street
        if (blocked((x0 + x1) / 2, (z0 + z1) / 2) || (!period && (blocked(x0, z0) || blocked(x1, z1)))) return;
        if (period && skip?.((x0 + x1) / 2, (z0 + z1) / 2)) return;
        const y0 = a.y + ((b.y - a.y) * s0) / len, y1 = a.y + ((b.y - a.y) * s1) / len;
        const v0 = marks.vert(x0 - dz * half, y0, z0 + dx * half, 0, 1, 0, c), v1 = marks.vert(x0 + dz * half, y0, z0 - dx * half, 0, 1, 0, c);
        const v2 = marks.vert(x1 + dz * half, y1, z1 - dx * half, 0, 1, 0, c), v3 = marks.vert(x1 - dz * half, y1, z1 + dx * half, 0, 1, 0, c);
        marks.triUp(v0, v1, v2); marks.triUp(v0, v2, v3);
      };
      if (!period) piece(0, len);
      else for (let s = (period - (acc % period)) % period; s + dash <= len; s += period) piece(s, s + dash);
      acc += len;
    }
  };
  // Street fix 4 (district/padunganStreet.ts): on Jalan Padungan's shophouse street each carriageway is one lane and a
  // row of parking bays along the shops, with arrows in the lane; the lane line is left out there.
  let skip: ((x: number, z: number) => boolean) | null = null;
  if (oneWay && pdBayWay(r.id)) {
    skip = (x, z) => !!pdPaintAt(r.id, ox + x, oz + z)?.bays;
    const bay = lineAt(PD_SHOP_SIDE * (hw - PD_BAY)), kerb = lineAt(PD_SHOP_SIDE * (hw - 0.34)), lane = lineAt(-PD_SHOP_SIDE * (PD_BAY / 2));
    const quad = (p: number[][], c = PAINT_WHITE): void => { const v = p.map((q) => marks.vert(q[0], q[1], q[2], 0, 1, 0, c)); for (let k = 1; k < v.length - 1; k++) marks.triUp(v[0], v[k], v[k + 1]); };
    const arrows = pdArrows(r.id);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 1e-3) continue;
      const qa = pdPaintAt(r.id, ox + a.x, oz + a.z), qb = pdPaintAt(r.id, ox + b.x, oz + b.z);
      if (!qa || !qb || Math.abs(qb.s - qa.s) < 1e-3) continue;
      const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, lo = Math.min(qa.s, qb.s), hi = Math.max(qa.s, qb.s);
      const at = (l: Sample[], s: number, along = 0): number[] => { const t = (s - qa.s) / (qb.s - qa.s), p = l[i - 1], q = l[i]; return [p.x + (q.x - p.x) * t + dx * along, p.y + (q.y - p.y) * t, p.z + (q.z - p.z) * t + dz * along]; };
      for (let s = PD_BAYS[0] + Math.ceil((lo - PD_BAYS[0]) / PD_BAY_LEN) * PD_BAY_LEN; s < hi && s <= PD_BAYS[1]; s += PD_BAY_LEN) {
        if (s < PD_BAYS[0]) continue;
        const m = at(bay, s);
        if (blocked(m[0], m[2])) continue;
        // a divider from the kerb to the lane, a short tick along the lane at its end
        quad([at(kerb, s, -0.05), at(kerb, s, 0.05), at(bay, s, 0.05), at(bay, s, -0.05)]);
        const n = [(-dz) * 0.05, 0, dx * 0.05], p0 = at(bay, s, -0.6), p1 = at(bay, s, 0.6);
        quad([[p0[0] - n[0], p0[1], p0[2] - n[2]], [p0[0] + n[0], p0[1], p0[2] + n[2]], [p1[0] + n[0], p1[1], p1[2] + n[2]], [p1[0] - n[0], p1[1], p1[2] - n[2]]]);
      }
      for (const s of arrows) {
        if (s < lo || s >= hi) continue;
        const m = at(lane, s);
        if (blocked(m[0], m[2])) continue;
        const P = (along: number, side: number): number[] => [m[0] + dx * along - dz * side, m[1], m[2] + dz * along + dx * side];
        quad([P(-1.7, -0.08), P(-1.7, 0.08), P(0.5, 0.08), P(0.5, -0.08)]);
        quad([P(0.5, 0.48), P(1.65, 0), P(0.5, -0.48)]);
      }
    }
  }
  if (oneWay) {
    const laneW = trueRoads ? 3.3 : 3.5;
    const lanes = Math.max(1, Math.round(w / laneW));
    for (let k = 1; k < lanes; k++) paint(-hw + (k * w) / lanes, 0.06, 3, 9);
  } else if (w >= 12.5) {
    paint(0.14, 0.05, 0, 0); paint(-0.14, 0.05, 0, 0);
    paint(hw / 2, 0.06, 3, 9); paint(-hw / 2, 0.06, 3, 9);
  } else if (hw >= 3) paint(0, 0.07, 3, 9);
  // street fix round 3, priority 3: a yellow edge line where the photographs show one (taYellowEdge), on Low too
  const yellow = taYellowEdge(r.id);
  if (!low && (isLink || (type !== 'tertiary' && type !== 'motorway'))) {
    paint(hw - 0.28, 0.05, 0, 0); paint(-(hw - 0.28), 0.05, 0, 0, yellow < 0 ? PAINT_YELLOW : PAINT_WHITE);
  } else if (yellow) paint(yellow * (hw - 0.28), 0.05, 0, 0, PAINT_YELLOW);
}

/**
 * Stop line across the approach lane(s) of a road that ends at a junction. `end` = 0 (first sample) or 1 (last);
 * `crossHw` = half width of the widest road it meets there.
 */
export function stopLine(r: RoadData, pts: Sample[], hw: number, end: 0 | 1, crossHw: number, marks: GeoBuf): void {
  const oneWay = (r.f & 8) !== 0;
  if (oneWay && end === 0) return; // traffic leaves the junction on this arm
  const n = pts.length, node = end ? pts[n - 1] : pts[0], prev = end ? pts[n - 2] : pts[1];
  // unit direction of travel toward the node, and total length available
  let tx = node.x - prev.x, tz = node.z - prev.z;
  const l = Math.hypot(tx, tz);
  if (l < 0.5) return;
  tx /= l; tz /= l;
  let total = 0;
  for (let i = 1; i < n; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  const back = crossHw + 1.1;
  if (total < back + 4) return;
  const cx = node.x - tx * back, cz = node.z - tz * back;
  // road height where the line lies: walk back along the samples
  let y = node.y, left = back;
  for (let k = 1; k < n && left > 0; k++) {
    const p = end ? pts[n - k] : pts[k - 1], q = end ? pts[n - 1 - k] : pts[k], l2 = Math.hypot(q.x - p.x, q.z - p.z);
    y = l2 > left ? p.y + ((q.y - p.y) * left) / l2 : q.y;
    left -= l2;
  }
  y += 0.025;
  // left of travel = (tz, -tx); a two-way road's approach lanes are its left half
  const a = oneWay ? -(hw - 0.2) : 0.1, b = hw - 0.2;
  const p = (lat: number, along: number): number => marks.vert(cx + tz * lat + tx * along, y, cz - tx * lat + tz * along, 0, 1, 0, PAINT_WHITE);
  const v0 = p(a, -0.3), v1 = p(b, -0.3), v2 = p(b, 0), v3 = p(a, 0);
  marks.triUp(v0, v1, v2); marks.triUp(v0, v2, v3);
  // street fix round 3 (`medians`): yellow rumble bars across the approach of a main road before the junction
  // (south-penrissen-08, north-kampung-lorong-merdeka-05): seven bars 0.3 m wide, 1.2 m apart, from 12 m before the line
  const type = ROAD_TYPES[r.t];
  if (!genEnabled('medians') || (type !== 'trunk' && type !== 'primary' && type !== 'secondary') || total < back + 34) return;
  /** The centre line `dist` metres back from the node along the samples: position, height and direction of travel. */
  const at = (dist: number): [number, number, number, number, number] => {
    let left = dist;
    for (let k = 1; k < n; k++) {
      const p0 = end ? pts[n - k] : pts[k - 1], q0 = end ? pts[n - 1 - k] : pts[k], l2 = Math.hypot(q0.x - p0.x, q0.z - p0.z);
      if (l2 >= left && l2 > 1e-3) { const t = left / l2, dx = (p0.x - q0.x) / l2, dz = (p0.z - q0.z) / l2; return [p0.x + (q0.x - p0.x) * t, p0.z + (q0.z - p0.z) * t, p0.y + (q0.y - p0.y) * t, dx, dz]; }
      left -= l2;
    }
    const q0 = end ? pts[0] : pts[n - 1];
    return [q0.x, q0.z, q0.y, tx, tz];
  };
  for (let k = 0; k < 7; k++) {
    const [bx, bz, by, dx, dz] = at(back + 12 + k * 1.2), yy = by + 0.025;
    const q = (lat: number, al: number): number => marks.vert(bx + dz * lat + dx * al, yy, bz - dx * lat + dz * al, 0, 1, 0, PAINT_YELLOW);
    const w0 = q(a + 0.15, -0.15), w1 = q(b - 0.1, -0.15), w2 = q(b - 0.1, 0.15), w3 = q(a + 0.15, 0.15);
    marks.triUp(w0, w1, w2); marks.triUp(w0, w2, w3);
  }
}
