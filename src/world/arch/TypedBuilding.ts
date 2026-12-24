import * as THREE from 'three';
import type { GeoBuf } from '../Materials.ts';
import type { BuildContext } from '../ChunkManager.ts';
import { insetRing, pointInRing } from '../landmarks/kit.ts';
import { toVec2 } from '../RoadBuilder.ts';
import { ROW, rowV, PLAIN_UV, ROW_TONE, signV } from './CityAtlas.ts';
import { SIGN, planSigns } from './ShopSigns.ts';
import { KAMPUNG_PAINT } from '../roadside.ts';
import type { BuildingType, TypedBuilding } from './buildingType.ts';
import { ringArea } from './buildingType.ts';
import { pickRoof } from './roofPalette.ts';
import { FRONTAGE, lotsAlong, canopyDepth } from './frontageRow.ts';
import { hash3 } from './frontage.ts';
import { realMapEnabled } from '../landcover.ts';
import { genEnabled, shopRowsEnabled, signs2Enabled, signs2Part } from '../district/streetfix.ts';
import { mallBox, shopSigns2, terraceSigns } from './ShopSigns2Mesh.ts';

/** ?realmap: brightness of a palette roof colour (plus 0..0.15 by hash); the palette is already as seen from above. */
const ROOF_TONE = 0.82;

/** Far chunks draw windows on buildings of this many storeys and more (R1-a); lower ones stay plain colour. */
export const FAR_WINDOWS = 4;

// Typed building generator, part 2: the geometry (N1-M3). Everything goes into the chunk's two merged meshes (walls,
// roofs), which share one atlas and one material each across the whole city: a typed building costs triangles, never
// a draw call. Colours, roof forms and dimensions follow docs/night/refs/STYLE_GUIDE.md, section 1.

/** Roof surface, carried in the roof mesh's uv.x (uv.y = how rusty): see the `roof` detail shader in Materials.ts. */
export const ROOF_TILE = 0, ROOF_ZINC = 1;

interface Style {
  walls: number[];
  roofs: number[];
  roof: 'gable' | 'hip' | 'mixed' | 'flat';
  zinc?: boolean;
  /** Eaves overhang (m) and rise per metre of half span; `maxRise` caps wide roofs. */
  overhang: number;
  pitch: number;
  maxRise: number;
  /** Metres per bay; the atlas rows of the ground storey and of the storeys above (one picked per building). */
  bay: number;
  ground: number;
  upper: number[];
  parapet: number;
}

const TILE_ROOFS = [0xa0522d, 0x8d4a35, 0x96563c, 0x7d4a3a, 0xa3604a, 0x8a5a48, 0x6e5a50, 0x5f6973];
const ZINC_ROOFS = [0x8a8f8c, 0x9aa0a0, 0x7f8684, 0xa3a8a6, 0x8f958f, 0x7a8f9c, 0xa64b3e];
const FLAT_ROOFS = [0x8e8f91, 0x9b968f, 0x7f8387, 0x8a8a85, 0xa09c94];
const STYLE: Record<Exclude<BuildingType, 'open_roof'>, Style> = {
  kampung: {
    walls: [0x8b6a4a, 0x7d7469, 0x9bb5b8, 0xb9c9a8, 0xd8cdb2, 0xc8b89a, 0xa9bfc9, 0x96806a, 0xc9c2a6, 0xb5a48c],
    roofs: ZINC_ROOFS, roof: 'gable', zinc: true, overhang: 0.65, pitch: 0.55, maxRise: 2.6, bay: 3, ground: ROW.kampung, upper: [ROW.kampung], parapet: 0,
  },
  house: {
    walls: [0xd8d0bf, 0xc9bfa8, 0xb9c7b5, 0xe2d9c6, 0xd9c7ae, 0xcfd6d2, 0xe6d2b8, 0xc7d0c0, 0xdfc9b9, 0xd6cdb4, 0xbfcbd0],
    roofs: TILE_ROOFS, roof: 'mixed', overhang: 0.6, pitch: 0.5, maxRise: 3, bay: 3.4, ground: ROW.houseGround, upper: [ROW.houseUp], parapet: 0,
  },
  terrace: {
    walls: [0xd8d0bf, 0xc9bfa8, 0xb9c7b5, 0xe2d9c6, 0xd9c7ae, 0xe6d2b8, 0xd3cbb8, 0xc4ccc0],
    roofs: TILE_ROOFS, roof: 'gable', overhang: 0.55, pitch: 0.45, maxRise: 3.2, bay: 3.2, ground: ROW.houseGround, upper: [ROW.houseUp], parapet: 0,
  },
  shophouse: {
    walls: [0xd8cdb2, 0xd9b84a, 0x4e9a93, 0xcfc4a6, 0xc9d2cf, 0xe0c9a0, 0xb9c4b0, 0xd6b8a0, 0xa8b8c4, 0xe3dccb, 0xb5574c, 0xc8bfa6, 0xd2c2a0, 0xbfc9c2],
    roofs: FLAT_ROOFS, roof: 'flat', overhang: 0, pitch: 0, maxRise: 0, bay: 3.2, ground: ROW.shopGround, upper: [ROW.shopUpA, ROW.shopUpB], parapet: 0.9,
  },
  midrise: {
    walls: [0xc9c4b8, 0xd8d4c8, 0xbcc4c8, 0xc4b8a8, 0xb4c0cb, 0xd9d0c0, 0xcfc8ba, 0xc2cbc6],
    roofs: FLAT_ROOFS, roof: 'flat', overhang: 0, pitch: 0, maxRise: 0, bay: 3.4, ground: ROW.podium, upper: [ROW.ribbon, ROW.balcony, ROW.curtain, ROW.balcony, ROW.ribbon], parapet: 1.1,
  },
  mall: {
    walls: [0xd2a99b, 0xd9c8b0, 0xc8ccc8, 0xcdb8a0, 0xb8c4cc, 0xd8cfc0],
    roofs: FLAT_ROOFS, roof: 'flat', overhang: 0, pitch: 0, maxRise: 0, bay: 7, ground: ROW.mallGround, upper: [ROW.mallClad], parapet: 1.5,
  },
  warehouse: {
    walls: [0x9aa3a0, 0xa8adb0, 0x8f9aa0, 0xb0a898, 0x7a8f9c, 0xa9a59a, 0x9c8f86],
    roofs: [0x7a8f9c, 0xa64b3e, 0x8a8f8c, 0x9aa3a0, 0x8f958f, 0x6f8288], roof: 'gable', zinc: true, overhang: 0.3, pitch: 0.2, maxRise: 2.4, bay: 5, ground: ROW.wareGround, upper: [ROW.wareUp], parapet: 0,
  },
  school: {
    walls: [0xe6dfc8, 0xece6d6, 0xdcd8c4, 0xe3dcc2],
    roofs: [0x8a4a35, 0x7d4a3a, 0x96563c, 0x7a8f9c, 0x5d7a68], roof: 'hip', overhang: 0.9, pitch: 0.4, maxRise: 3, bay: 3.4, ground: ROW.school, upper: [ROW.school], parapet: 0,
  },
  colonial: {
    walls: [0xe8e6df, 0xcfd0c8, 0xe3dccb, 0xdfe0d6, 0xe6dfd0],
    roofs: [0x4a3a2e, 0x5a4638, 0x6a4a3a, 0x8a4a35], roof: 'hip', overhang: 0.7, pitch: 0.5, maxRise: 3.4, bay: 3.6, ground: ROW.colonialGround, upper: [ROW.colonialUp], parapet: 0,
  },
  worship: {
    walls: [0xf0ece2, 0xe9e1cf, 0xf2e6d0, 0xe6e4da],
    roofs: [0x8c4a36, 0x5d7a68, 0x7d4a3a, 0x9a8a5a], roof: 'mixed', overhang: 0.5, pitch: 0.5, maxRise: 3.4, bay: 3.6, ground: ROW.worship, upper: [ROW.worship], parapet: 0,
  },
  shed: {
    walls: [0x9a958c, 0x8b6a4a, 0xa8a49a, 0x8f958f, 0xb0a590],
    roofs: ZINC_ROOFS, roof: 'gable', zinc: true, overhang: 0.25, pitch: 0.22, maxRise: 0.9, bay: 3, ground: ROW.shed, upper: [ROW.shed], parapet: 0,
  },
};

const WHITE = new THREE.Color(1, 1, 1);
const wallC = new THREE.Color(), footC = new THREE.Color(), roofC = new THREE.Color(), darkC = new THREE.Color(), propC = new THREE.Color();

/** Flat-shaded polygon (fan), wound to face up (`up`) or down, or away from (ix, iz) when `up` is null. */
function face(buf: GeoBuf, pts: number[][], c: THREE.Color, up: boolean | null, u: number, v: number, ix = 0, iz = 0): void {
  const a = pts[0], b = pts[1], d = pts[2];
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz);
  if (l < 1e-9) return;
  nx /= l; ny /= l; nz /= l;
  const out = up === null ? nx * (a[0] - ix) + nz * (a[2] - iz) : up ? ny : -ny;
  const flip = out < 0;
  if (flip) { nx = -nx; ny = -ny; nz = -nz; }
  const base = buf.count;
  for (const p of pts) buf.vert(p[0], p[1], p[2], nx, ny, nz, c, u, v);
  for (let i = 1; i < pts.length - 1; i++) {
    if (flip) buf.tri(base, base + i + 1, base + i);
    else buf.tri(base, base + i, base + i + 1);
  }
}

/** Upright box on axes (ax, az) / (-az, ax): four sides and a lid, in the wall mesh, in one colour. */
function box(walls: GeoBuf, cx: number, cz: number, hl: number, hs: number, ax: number, az: number, y0: number, y1: number, c: THREE.Color, lid = true): void {
  const P = [[-hl, -hs], [hl, -hs], [hl, hs], [-hl, hs]].map(([l, s]) => [cx + ax * l - az * s, cz + az * l + ax * s]);
  const [u, v] = PLAIN_UV;
  for (let i = 0; i < 4; i++) {
    const p = P[i], q = P[(i + 1) % 4];
    face(walls, [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], c, null, u, v, cx, cz);
  }
  if (lid) face(walls, P.map((p) => [p[0], y1, p[1]]), c, true, u, v);
}

/** Drop vertices on (nearly) straight runs. Flat [x, z, ...] in, same out. */
function simplify(r: number[]): number[] {
  const n = r.length / 2, out: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n, q = (i + 1) % n;
    const ax = r[i * 2] - r[p * 2], az = r[i * 2 + 1] - r[p * 2 + 1], bx = r[q * 2] - r[i * 2], bz = r[q * 2 + 1] - r[i * 2 + 1];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la < 0.05) continue;
    if (lb > 0.05 && Math.abs(ax * bz - az * bx) / (la * lb) < 0.14 && ax * bx + az * bz > 0) continue;
    out.push(r[i * 2], r[i * 2 + 1]);
  }
  return out;
}

function flatCap(roofs: GeoBuf, outer: number[], holes: number[][], y: number, c: THREE.Color, kind: number, rust: number): void {
  let tris: number[][];
  try {
    tris = THREE.ShapeUtils.triangulateShape(toVec2(outer), holes.map(toVec2));
  } catch {
    return;
  }
  const base = roofs.count;
  for (const r of [outer, ...holes]) for (let i = 0; i < r.length; i += 2) roofs.vert(r[i], y, r[i + 1], 0, 1, 0, c, kind, rust);
  for (const t of tris) roofs.triUp(base + t[0], base + t[1], base + t[2]);
}

/**
 * Draw one typed building into the chunk's wall and roof buffers. `rings` are chunk-local metres ([outer, holes...]),
 * (ox, oz) the chunk origin. Far chunks (`ctx.detail` low) get the same silhouette and colours with one quad per
 * wall, no atlas and no small parts.
 */
export function addTypedBuilding(t: TypedBuilding, rings: number[][], ox: number, oz: number, ctx: BuildContext, walls: GeoBuf, roofs: GeoBuf, front?: ReadonlyMap<number, number>, kampung = false, aisle?: ReadonlyMap<number, number>, boards?: ReadonlyMap<number, number>): void {
  if (t.type === 'open_roof') return;
  const st = STYLE[t.type], h = t.hash, near = ctx.detail === 'high', fine = near && ctx.quality?.name !== 'low';
  const outer = rings[0], fp = t.fp;
  let gMin = Infinity, gSum = 0;
  for (let i = 0; i < outer.length; i += 2) {
    const g = ctx.height.sample(ox + outer[i], oz + outer[i + 1]);
    gMin = Math.min(gMin, g);
    gSum += g;
  }
  const ground = gSum / (outer.length / 2);
  const top = ground + t.height, floor = ground + t.stilt;
  const base = t.stilt && near ? floor : gMin - 0.3;

  // (street fix round 3, `kampung`: kampung houses in the brighter paints of the lane photographs, roadside.ts kampungHouse)
  wallC.setHex(kampung ? KAMPUNG_PAINT[h % KAMPUNG_PAINT.length] : st.walls[h % st.walls.length]);
  // Painted plaster reads a little lighter in the equatorial sun than the weathered swatches of the style guide.
  if (!st.zinc) wallC.lerp(WHITE, 0.22);
  wallC.multiplyScalar(0.94 + (((h >>> 16) % 100) / 100) * 0.12);
  if (!near) wallC.multiplyScalar(ROW_TONE);
  footC.copy(wallC).multiplyScalar(t.stilt && !near ? 0.5 : 0.8);
  // MAP-REALISM-03 (?realmap): the roof's material and colour from its district's palette (arch/roofPalette.ts)
  const pick = realMapEnabled() ? pickRoof(t.type, ox + fp.cx, oz + fp.cz, h) : null;
  const zinc = pick ? pick.zinc : !!st.zinc || (t.type === 'school' && (h >>> 9) % 3 === 0);
  if (pick) roofC.setHex(pick.colour).multiplyScalar(ROOF_TONE + ((h >>> 12) % 16) / 100);
  else {
    const roofList = zinc && !st.zinc ? ZINC_ROOFS : st.roofs;
    roofC.setHex(roofList[(h >>> 8) % roofList.length]).multiplyScalar((zinc ? 0.84 : 0.68) + ((h >>> 12) % 16) / 100);
  }
  const kind = zinc ? ROOF_ZINC : ROOF_TILE;
  const rust = pick ? pick.rust : zinc ? (t.type === 'warehouse' ? 0.25 : 1) * (((h >>> 22) % 10) / 10) : 0;

  // ---- walls: one quad per storey (near), each with its own atlas row ----
  const upperRow = st.upper[(h >>> 10) % st.upper.length];
  const upperH = t.storeys > 1 ? (t.height - t.stilt - t.ground) / (t.storeys - 1) : 0;
  const [pu, pv] = PLAIN_UV;
  const quad = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number, nx: number, nz: number, ccw: boolean, c0: THREE.Color, c1: THREE.Color, u0: number, u1: number, v0: number, v1: number) => {
    const A = walls.vert(ax, y0, az, nx, 0, nz, c0, u0, v0), B = walls.vert(bx, y0, bz, nx, 0, nz, c0, u1, v0);
    const A2 = walls.vert(ax, y1, az, nx, 0, nz, c1, u0, v1), B2 = walls.vert(bx, y1, bz, nx, 0, nz, c1, u1, v1);
    if (ccw) { walls.tri(B, A, A2); walls.tri(B, A2, B2); } else { walls.tri(A, B, B2); walls.tri(A, B2, A2); }
  };
  // far window style (Materials.ts wallsPlain): 0 punched windows, 1 a ribbon, 2 a curtain wall; -1 none
  const farStyle = near || t.storeys < FAR_WINDOWS || t.stilt ? -1
    : upperRow === ROW.curtain ? 2 : upperRow === ROW.ribbon || upperRow === ROW.mallClad ? 1 : 0;
  let run = h % 2;
  rings.forEach((r, ri) => {
    const ccw = ringArea(r) > 0 !== ri > 0; // holes face the other way
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const ax = r[j], az = r[j + 1], bx = r[i], bz = r[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.01) continue;
      const s = ccw ? 1 : -1, nx = ((bz - az) / len) * s, nz = (-(bx - ax) / len) * s;
      if (!near) {
        // R1-a: a far building of FAR_WINDOWS storeys or more keeps its windows (Materials.ts wallsPlain): the upper
        // storeys carry (bay, -1 - storey - 100 x style) in uv, the ground storey and the parapet stay plain.
        if (farStyle >= 0 && len >= 1.7) {
          const y1 = floor + t.ground, bays = Math.max(1, Math.round(len / st.bay)), v0 = -1 - 100 * farStyle;
          quad(ax, az, bx, bz, base, y1, nx, nz, ccw, footC, wallC, 0, 0, 0, 0);
          quad(ax, az, bx, bz, y1, top, nx, nz, ccw, wallC, wallC, 0, bays, v0, v0 - (t.storeys - 1));
          if (st.parapet) quad(ax, az, bx, bz, top, top + st.parapet, nx, nz, ccw, wallC, wallC, 0, 0, 0, 0);
        } else quad(ax, az, bx, bz, base, top + st.parapet, nx, nz, ccw, footC, wallC, 0, 0, 0, 0);
        continue;
      }
      // MAP-REALISM-03 phase 2 (?realmap, experiment areas): a street wall of a shophouse block or terrace row is drawn
      // lot by lot (arch/frontageRow.ts); everything else of the building is drawn as before.
      if (front && ri === 0 && front.has(j / 2) && len >= 4) {
        run = frontageWall(t, st, ax, az, bx, bz, nx, nz, ccw, front.get(j / 2)!, base, ground, gMin, floor, top, upperH, fine, run, walls, quad, (x, z) => ctx.height.sample(ox + x, oz + z), aisle?.get(j / 2) ?? 0);
        continue;
      }
      const blank = len < 1.7;
      const bays = Math.max(1, Math.round(len / st.bay));
      const u0 = blank ? pu : run / 2, u1 = blank ? pu : (run + bays) / 2;
      if (!blank) run += bays;
      // On a slope the ground storey keeps its proportions: a blank plinth takes up the fall.
      const plinth = !t.stilt && ground - gMin > 0.25;
      if (plinth) quad(ax, az, bx, bz, base, ground, nx, nz, ccw, footC, footC, pu, pu, pv, pv);
      for (let k = 0; k < t.storeys; k++) {
        const y0 = k === 0 ? (plinth ? ground : base) : floor + t.ground + (k - 1) * upperH, y1 = floor + t.ground + k * upperH;
        const v = blank ? [pv, pv] : rowV(k === 0 ? st.ground : upperRow);
        // N1-M6: a whole number of atlas repeats is added to u, different for every building and storey. The picture
        // does not move, but the bay number the shader reads from u (which windows are lit at night) differs.
        const uo = blank ? 0 : ((h >>> 3) % 53) + k * 7;
        quad(ax, az, bx, bz, y0, y1, nx, nz, ccw, k === 0 && !t.stilt ? footC : wallC, wallC, u0 + uo, u1 + uo, v[0], v[1]);
      }
      if (st.parapet) {
        quad(ax, az, bx, bz, top, top + st.parapet, nx, nz, ccw, wallC, wallC, pu, pu, pv, pv);
        if (fine) quad(ax, az, bx, bz, top, top + st.parapet, -nx, -nz, !ccw, footC, footC, pu, pu, pv, pv); // its inner face
        // Canopy slab over the shopfronts / podium: gives the street wall a shadow line.
        const depth = t.type === 'mall' ? 2.2 : t.type === 'midrise' ? 1.5 : 1.1;
        if (fine && len >= (t.type === 'mall' ? 18 : 6)) {
          const y = floor + t.ground, ex = nx * depth, ez = nz * depth;
          darkC.copy(wallC).multiplyScalar(0.86);
          face(walls, [[ax, y + 0.22, az], [bx, y + 0.22, bz], [bx + ex, y + 0.22, bz + ez], [ax + ex, y + 0.22, az + ez]], darkC, true, pu, pv);
          face(walls, [[ax + ex, y - 0.16, az + ez], [bx + ex, y - 0.16, bz + ez], [bx + ex, y + 0.22, bz + ez], [ax + ex, y + 0.22, az + ez]], darkC, null, pu, pv, ax, az);
          darkC.multiplyScalar(0.6);
          face(walls, [[ax, y - 0.16, az], [bx, y - 0.16, bz], [bx + ex, y - 0.16, bz + ez], [ax + ex, y - 0.16, az + ez]], darkC, false, pu, pv);
        }
      }
    }
  });

  // street fix round 4 (`signs2`): boards over a few doors of a terrace row, a light box on a generic mall's street walls
  if (boards && near) rings[0].forEach((_, k) => {
    if (k % 2 || !boards.has(k / 2)) return;
    const j = (k + 2) % outer.length, ax = outer[k], az = outer[k + 1], len = Math.hypot(outer[j] - ax, outer[j + 1] - az);
    const dx = (outer[j] - ax) / len, dz = (outer[j + 1] - az) / len, s = ringArea(outer) > 0 ? 1 : -1, w = { ax, az, dx, dz, nx: dz * s, nz: -dx * s, len };
    const key = Math.round(ax * 10) * 31 + Math.round(az * 10);
    if (t.type === 'mall') { if (len >= 18) mallBox(walls, w, hash3(h, key, 0), top + st.parapet, fine); return; }
    const { count, width } = lotsAlong(len, FRONTAGE.terraceUnit);
    if (t.storeys >= 2) terraceSigns(walls, w, count, width, (q) => hash3(h, key, q), floor + t.ground, top, fine);
  });

  // ---- kampung house: timber posts, the dark underside of the floor, a stair ----
  if (t.stilt && near) {
    const L = fp.long / 2 - 0.25, S = fp.short / 2 - 0.25;
    propC.setHex(0x9a958c).multiplyScalar(0.75 + ((h >>> 5) % 20) / 100);
    const spots = fine ? [[-L, -S], [L, -S], [L, S], [-L, S], [0, -S], [0, S]] : [[-L, -S], [L, -S], [L, S], [-L, S]];
    for (const [l, s] of spots) {
      const x = fp.cx + fp.ax * l - fp.az * s, z = fp.cz + fp.az * l + fp.ax * s;
      if (!pointInRing(x, z, outer)) continue;
      box(walls, x, z, 0.11, 0.11, fp.ax, fp.az, ctx.height.sample(ox + x, oz + z) - 0.2, floor, propC, false);
    }
    darkC.copy(wallC).multiplyScalar(0.34);
    try {
      const tris = THREE.ShapeUtils.triangulateShape(toVec2(outer), []);
      const b0 = walls.count;
      for (let i = 0; i < outer.length; i += 2) walls.vert(outer[i], floor, outer[i + 1], 0, -1, 0, darkC, pu, pv);
      for (const tr of tris) {
        const p = (k: number) => [outer[tr[k] * 2], outer[tr[k] * 2 + 1]];
        const [a, b, c] = [p(0), p(1), p(2)];
        // viewed from below: clockwise in (x, z)
        if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) walls.tri(b0 + tr[0], b0 + tr[1], b0 + tr[2]);
        else walls.tri(b0 + tr[0], b0 + tr[2], b0 + tr[1]);
      }
    } catch { /* degenerate outline: no floor underside */ }
    if (fine) {
      const side = (h >>> 3) % 2 ? 1 : -1, along = (((h >>> 6) % 5) / 5 - 0.4) * fp.long * 0.5, S2 = fp.short / 2;
      const at = (l: number, s: number, y: number) => [fp.cx + fp.ax * l - fp.az * s * side, y, fp.cz + fp.az * l + fp.ax * s * side];
      const foot = at(along, S2 + t.stilt * 1.25, 0);
      const gy = ctx.height.sample(ox + foot[0], oz + foot[2]);
      propC.setHex(0x7d6a55);
      face(walls, [at(along - 0.55, S2, floor), at(along + 0.55, S2, floor), at(along + 0.55, S2 + t.stilt * 1.25, gy), at(along - 0.55, S2 + t.stilt * 1.25, gy)], propC, true, pu, pv);
    }
  }

  // ---- roof ----
  const holes = rings.slice(1);
  if (st.roof === 'flat') {
    flatCap(roofs, outer, holes, top, roofC, pick ? kind : ROOF_TILE, pick ? rust : 0); // ?realmap: a metal-deck flat roof keeps its ribs
    if (fine) roofPlant(t, outer, holes, top, walls);
    return;
  }
  const rise = Math.max(0.5, Math.min(st.maxRise, (fp.short / 2) * st.pitch));
  if (holes.length === 0 && fp.rect >= 0.78 && fp.short >= 2) {
    const hipped = st.roof === 'hip' || (st.roof === 'mixed' && (h >>> 20) % 3 !== 0);
    const form = hipped && fp.long > fp.short * 1.15 ? 'hip' : hipped ? 'pyramid' : 'gable';
    pitched(t, form, top, rise, st.overhang, kind, rust, near, fine, roofs, walls);
    // MAP-REALISM-03 phase 2: a terrace row's party walls rise through the roof as fire walls, one per unit boundary
    if (front?.size && near && t.type === 'terrace' && form === 'gable') fireWalls(t, top, rise, walls);
    return;
  }
  // Irregular outline: slopes rising from every wall to an inset outline, flat on top.
  const ring = simplify(outer), area = Math.abs(ringArea(ring));
  const d = Math.min(3.4, Math.sqrt(area) * 0.17);
  const inner = holes.length === 0 && ring.length >= 6 && area > 30 ? insetRing(ring, d) : null;
  let ok = !!inner && Math.abs(ringArea(inner!)) > area * 0.25 && ringArea(inner!) > 0 === ringArea(ring) > 0;
  if (ok) for (let i = 0; i < inner!.length; i += 2) if (!pointInRing(inner![i], inner![i + 1], ring)) { ok = false; break; }
  if (!ok) {
    flatCap(roofs, outer, holes, top, roofC, kind, rust);
    return;
  }
  const r2 = Math.min(rise, d * 0.62), m = ring.length / 2;
  for (let i = 0, j = m - 1; i < m; j = i, i++) {
    face(roofs, [[ring[j * 2], top, ring[j * 2 + 1]], [ring[i * 2], top, ring[i * 2 + 1]], [inner![i * 2], top + r2, inner![i * 2 + 1]], [inner![j * 2], top + r2, inner![j * 2 + 1]]], roofC, true, kind, rust);
  }
  flatCap(roofs, inner!, [], top + r2, roofC, kind, rust);
}

/** Gable, hip or pyramid roof over the footprint's fitted rectangle, with overhanging eaves. */
function pitched(t: TypedBuilding, form: 'gable' | 'hip' | 'pyramid', top: number, rise: number, over: number, kind: number, rust: number, near: boolean, fine: boolean, roofs: GeoBuf, walls: GeoBuf): void {
  const fp = t.fp, L = fp.long / 2, S = fp.short / 2;
  const slope = rise / S;
  const o = near ? over : 0, og = form === 'gable' ? o * 0.6 : o; // far roofs sit flush: no eaves to see at that distance
  const ye = top - o * slope, yr = top + rise;
  const at = (l: number, s: number, y: number) => [fp.cx + fp.ax * l - fp.az * s, y, fp.cz + fp.az * l + fp.ax * s];
  const hipLen = form === 'gable' ? 0 : form === 'pyramid' ? L : Math.min(S, L * 0.75);
  const R0 = at(-(L - hipLen) - (form === 'gable' ? og : 0), 0, yr), R1 = at(L - hipLen + (form === 'gable' ? og : 0), 0, yr);
  const A = at(-L - og, -S - o, ye), B = at(L + og, -S - o, ye), C = at(L + og, S + o, ye), D = at(-L - og, S + o, ye);
  const slopes = form === 'pyramid' ? [[A, B, R0], [C, D, R0]] : [[A, B, R1, R0], [C, D, R0, R1]];
  for (const s of slopes) face(roofs, s, roofC, true, kind, rust);
  if (form === 'gable') {
    // Gable walls stand on the wall line, under the verge.
    const [pu, pv] = PLAIN_UV;
    for (const e of [-1, 1]) face(walls, [at(e * L, -S, top), at(e * L, S, top), at(e * L, 0, yr)], wallC, null, pu, pv, fp.cx, fp.cz);
  } else {
    face(roofs, [D, A, R0], roofC, true, kind, rust);
    face(roofs, [B, C, R1], roofC, true, kind, rust);
  }
  // The roof covers the fitted rectangle but the walls follow the real outline: a ceiling at the wall head closes the
  // gap over any notch, so no sky shows under the roof.
  if (near && fp.rect < 0.985) {
    darkC.copy(wallC).multiplyScalar(0.5);
    face(walls, [at(-L, -S, top), at(L, -S, top), at(L, S, top), at(-L, S, top)], darkC, false, PLAIN_UV[0], PLAIN_UV[1]);
  }
  if (!fine || o < 0.4) return;
  // Underside of the eaves, seen from the street.
  darkC.copy(wallC).multiplyScalar(0.55);
  const [pu, pv] = PLAIN_UV;
  for (const s of [-1, 1]) {
    face(walls, [at(-L - og, s * (S + o), ye), at(L + og, s * (S + o), ye), at(L + og, s * S, top), at(-L - og, s * S, top)], darkC, false, pu, pv);
  }
  if (form !== 'gable') for (const e of [-1, 1]) {
    face(walls, [at(e * (L + o), -S - o, ye), at(e * (L + o), S + o, ye), at(e * L, S, top), at(e * L, -S, top)], darkC, false, pu, pv);
  }
}

/** What stands on a flat roof: water tanks, a lift overrun, plant boxes. Positions are inferred. */
function roofPlant(t: TypedBuilding, outer: number[], holes: number[][], top: number, walls: GeoBuf): void {
  const fp = t.fp, h = t.hash;
  const put = (fl: number, fs: number, hl: number, hs: number, y0: number, y1: number, c: THREE.Color) => {
    const l = fl * fp.long * 0.5, s = fs * fp.short * 0.5;
    const x = fp.cx + fp.ax * l - fp.az * s, z = fp.cz + fp.az * l + fp.ax * s;
    // all four corners must stand on the roof
    for (const [a, b] of [[-hl, -hs], [hl, -hs], [hl, hs], [-hl, hs]]) {
      const px = x + fp.ax * a - fp.az * b, pz = z + fp.az * a + fp.ax * b;
      if (!pointInRing(px, pz, outer) || holes.some((hole) => pointInRing(px, pz, hole))) return;
    }
    box(walls, x, z, hl, hs, fp.ax, fp.az, y0, y1, c);
  };
  const f = (n: number) => (((h >>> n) % 16) / 16 - 0.5) * 1.2; // -0.6 .. 0.6 of the half extent
  const tank = () => propC.setHex((h >>> 7) % 3 ? 0x2b3644 : 0xa9b0b3);
  if (t.type === 'shophouse') {
    put(f(2), f(6), 0.8, 0.8, top, top + 1.7, tank());
    if (fp.area > 260) put(f(11), f(15), 0.8, 0.8, top, top + 1.7, tank());
    if (fp.area > 500) put(f(19), f(23), 1.8, 1.4, top, top + 2.3, propC.copy(wallC).multiplyScalar(0.9)); // stair head
  } else if (t.type === 'midrise') {
    put(f(2) * 0.5, f(6) * 0.5, Math.min(3, fp.long * 0.14), Math.min(2.4, fp.short * 0.18), top, top + 3.2, propC.copy(wallC).multiplyScalar(0.92)); // lift overrun
    put(f(11), f(15), 1.1, 1.1, top, top + 2.0, tank());
  } else if (t.type === 'mall') {
    propC.setHex(0x9a9c9a);
    for (let k = 0; k < 4; k++) put(-0.6 + k * 0.4, f(3 + k * 5) * 0.8, 3.2, 2.2, top, top + 2.6, propC);
  }
}

// ---- MAP-REALISM-03 phase 2: street frontage lot by lot (arch/frontageRow.ts) ----------------------------------------
type QuadFn = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number, nx: number, nz: number, ccw: boolean, c0: THREE.Color, c1: THREE.Color, u0: number, u1: number, v0: number, v1: number) => void;
const lotC = new THREE.Color(), lotFoot = new THREE.Color(), pilC = new THREE.Color(), fasciaC = new THREE.Color();
/** Fascia (signboard band) paints seen on Kuching shop canopies: deep red, green, blue, cream, white, yellow. */
const FASCIA = [0x8a2f2a, 0x2f5d45, 0x2c4f7c, 0xe8dfc8, 0xf2f0ea, 0xd9b84a, 0x6b2f3a, 0x3d6f73];
/**
 * Street fix 5 (`shoprows`): lot paints of Kuching's shop-office rows as the street photographs show them (Jalan Satok,
 * Penrissen, Tabuan): cream and white most often, then pastel yellow, green and blue, a few saturated yellow, pink, red,
 * green, teal and orange lots.
 */
const SHOP_PAINT = [0xeee6d0, 0xf1efe8, 0xecc94f, 0xe9e2cf, 0xf0dc8c, 0xe9a9b0, 0xf1efe8, 0xbfdcae, 0xd9625a, 0xeee6d0, 0xbcd6e6, 0x58b072, 0xe3dccb, 0x63b3a8, 0xeda35a, 0xcfcfca];

/**
 * One street wall of a shophouse block or terrace row, lot by lot: own paint, window row and parapet per lot, pilasters
 * on the lot lines, and (shophouses, where the street leaves room) one continuous canopy with a fascia per lot at the
 * ground-storey head. Returns the running bay count (the atlas u offset), as the plain wall would.
 */
function frontageWall(t: TypedBuilding, st: Style, ax: number, az: number, bx: number, bz: number, nx: number, nz: number, ccw: boolean, room: number,
  base: number, ground: number, gMin: number, floor: number, top: number, upperH: number, fine: boolean, run: number, walls: GeoBuf, quad: QuadFn,
  H: (x: number, z: number) => number, aisle = 0): number {
  const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
  const shop = t.type !== 'terrace' && t.type !== 'house';
  const lean = shop && shopRowsEnabled(); // street fix 5 (`shoprows`): the city-wide rule, with its own paints
  const signs = lean && t.storeys >= 2 && genEnabled('signs'); // street fix round 3: boards above the canopy, none in the atlas's ground row
  const { count, width } = lotsAlong(len, shop ? FRONTAGE.shopLot : FRONTAGE.terraceUnit);
  const [pu, pv] = PLAIN_UV;
  const plinth = !t.stilt && ground - gMin > 0.25;
  const lotTop: number[] = [];
  const edgeKey = Math.round(ax * 10) * 31 + Math.round(az * 10);
  for (let q = 0; q < count; q++) {
    const lh = hash3(t.hash, edgeKey, q);
    const x0 = ax + dx * width * q, z0 = az + dz * width * q, x1 = x0 + dx * width, z1 = z0 + dz * width;
    if (lean) lotC.setHex(SHOP_PAINT[lh % SHOP_PAINT.length]);
    else { lotC.setHex(st.walls[lh % st.walls.length]); if (!st.zinc) lotC.lerp(WHITE, 0.22); }
    lotC.multiplyScalar(0.94 + (((lh >>> 16) % 100) / 100) * 0.12);
    lotFoot.copy(lotC).multiplyScalar(0.8);
    const bays = Math.max(1, Math.round(width / st.bay));
    const u0 = run / 2, u1 = (run + bays) / 2;
    run += bays;
    const upper = st.upper[(lh >>> 10) % st.upper.length];
    if (plinth) quad(x0, z0, x1, z1, base, ground, nx, nz, ccw, lotFoot, lotFoot, pu, pu, pv, pv);
    for (let k = 0; k < t.storeys; k++) {
      const y0 = k === 0 ? (plinth ? ground : base) : floor + t.ground + (k - 1) * upperH, y1 = floor + t.ground + k * upperH;
      const v = rowV(k === 0 ? (signs && st.ground === ROW.shopGround ? ROW.shopGroundBare : st.ground) : upper), uo = ((t.hash >>> 3) % 53) + k * 7;
      quad(x0, z0, x1, z1, y0, y1, nx, nz, ccw, k === 0 && !t.stilt ? lotFoot : lotC, lotC, u0 + uo, u1 + uo, v[0], v[1]);
    }
    // parapet: each lot its own height (flat-roofed rows), so the skyline steps lot by lot
    const par = st.parapet ? st.parapet + [0, 0.35, 0.7, 0.2][(lh >>> 20) % 4] : 0;
    lotTop.push(top + par);
    if (par) {
      quad(x0, z0, x1, z1, top, top + par, nx, nz, ccw, lotC, lotC, pu, pu, pv, pv);
      if (fine) quad(x0, z0, x1, z1, top, top + par, -nx, -nz, !ccw, lotFoot, lotFoot, pu, pu, pv, pv);
    }
  }
  // street fix round 3 (`signs`): a signboard band on the lots, blade signs, a few boards higher up (arch/ShopSigns.ts)
  // (where the five-foot way's canopy is drawn, the boards stand on its front edge, as the rows of the photographs show)
  const canopy = fine && shop && canopyDepth(room) > 0 && floor + t.ground - 0.16 - ground >= FRONTAGE.minClear ? canopyDepth(room) : 0;
  if (signs && signs2Enabled()) shopSigns2(walls, { ax, az, dx, dz, nx, nz, len }, count, width, (q) => hash3(t.hash, edgeKey, q), t.storeys, floor + t.ground, upperH, top, canopy, fine);
  else if (signs) shopSigns(t, ax, az, dx, dz, nx, nz, count, width, edgeKey, floor + t.ground, upperH, top, fine, walls, canopy);
  // street fix round 3 (`aprons`): the paved walk and the car park's bays in front of a row that stands back from the road
  if (lean && aisle && genEnabled('aprons')) shopApron(ax, az, dx, dz, nx, nz, len, room, edgeKey, walls, H, aisle);
  if (!fine) return run;
  // pilasters on the lot lines (party walls), standing a little proud of the wall
  const hw = FRONTAGE.pilaster / 2, hd = (FRONTAGE.proud + 0.05) / 2, off = (FRONTAGE.proud - 0.05) / 2;
  pilC.copy(WHITE).multiplyScalar(0.86);
  for (let q = 0; q <= count; q++) {
    const px = ax + dx * width * q + nx * off, pz = az + dz * width * q + nz * off;
    const y1 = Math.max(lotTop[Math.max(0, q - 1)], lotTop[Math.min(count - 1, q)]) + (st.parapet ? 0.08 : 0);
    // street fix 5: city-wide the pilaster is one painted band just proud of the wall (2 triangles, not a 10-triangle box)
    if (lean) { const fx = ax + dx * width * q + nx * 0.03, fz = az + dz * width * q + nz * 0.03, w0 = q === 0 ? 0 : hw, w1 = q === count ? 0 : hw; quad(fx - dx * w0, fz - dz * w0, fx + dx * w1, fz + dz * w1, base, y1, nx, nz, ccw, pilC, pilC, pu, pu, pv, pv); continue; }
    box(walls, px, pz, hw, hd, dx, dz, base, y1, pilC, true);
  }
  // one canopy along the whole row at the ground-storey head, over the walk outside the footprint
  const depth = shop ? canopyDepth(room) : 0;
  const y = floor + t.ground;
  if (depth > 0 && y - 0.16 - ground >= FRONTAGE.minClear) {
    const ex = nx * depth, ez = nz * depth;
    darkC.setHex(0xd8d4ca).multiplyScalar(0.8);
    face(walls, [[ax, y + 0.22, az], [bx, y + 0.22, bz], [bx + ex, y + 0.22, bz + ez], [ax + ex, y + 0.22, az + ez]], darkC, true, pu, pv);
    darkC.multiplyScalar(0.55);
    face(walls, [[ax, y - 0.16, az], [bx, y - 0.16, bz], [bx + ex, y - 0.16, bz + ez], [ax + ex, y - 0.16, az + ez]], darkC, false, pu, pv);
    for (let q = 0; q < count; q++) {
      const lh = hash3(t.hash, edgeKey, q);
      // (street fix round 3, `signs`: the boards carry the colour now; the canopy's edge is the lot's own paint, shaded)
      if (signs) fasciaC.setHex(SHOP_PAINT[lh % SHOP_PAINT.length]).multiplyScalar(0.78);
      else fasciaC.setHex(FASCIA[(lh >>> 7) % FASCIA.length]);
      const x0 = ax + dx * width * q + ex, z0 = az + dz * width * q + ez, x1 = x0 + dx * width, z1 = z0 + dz * width;
      face(walls, [[x0, y - 0.16, z0], [x1, y - 0.16, z1], [x1, y + 0.3, z1], [x0, y + 0.3, z0]], fasciaC, null, pu, pv, x0 - nx, z0 - nz);
    }
    // the canopy's two open ends
    darkC.setHex(0xb8b4aa);
    for (const [px, pz] of [[ax, az], [bx, bz]]) face(walls, [[px, y - 0.16, pz], [px + ex, y - 0.16, pz + ez], [px + ex, y + 0.3, pz + ez], [px, y + 0.3, pz]], darkC, null, pu, pv, (ax + bx) / 2, (az + bz) / 2);
  }
  return run;
}

const signC = new THREE.Color(), signEdge = new THREE.Color();
const APRON_LINE = new THREE.Color(0xeeede6);
/** Street fix rounds 3 and 4 (`aprons`), m: a parallel bay's length and depth; a right-angled bay's; the aisle that has room for those; the lines' width; the paint's height over a service road's surface. */
export const APRON = { along: 5.6, deep: 2.2, bay: 2.5, bayLen: 5.0, wide: 8.4, aisleMin: 3.4, line: 0.12, overRoad: 0.09 };

/**
 * Street fix rounds 3 and 4 (`aprons`): where the map's service road runs close along a shop row it is the car park's
 * aisle (frontageRow.ts APRON_AISLE; south-penrissen-01, west-satok-east-02), and a row of painted bays runs along its
 * shop side: parallel bays that leave a lane beside them, or right-angled ones where the aisle is wide enough. A line
 * along their open side; the cross lines stand half a bay in from the wall's ends, so neighbouring buildings never
 * draw two side by side. Where two rows face each other across one aisle only the first gets bays. Paint only: the parked cars are the play code's (src/play/), nothing is added to collision.
 * (Round 3 also laid flat paving and tarmac in front of rows without an aisle; untextured slabs, dropped.)
 */
const aprons = new WeakMap<GeoBuf, number[][]>(); // the strips painted so far in each chunk's walls mesh
function shopApron(ax: number, az: number, dx: number, dz: number, nx: number, nz: number, len: number, room: number, edgeKey: number, walls: GeoBuf,
  H: (x: number, z: number) => number, aisle: number): void {
  if (aisle < APRON.aisleMin) return;
  const [pu, pv] = PLAIN_UV, up = APRON.overRoad + 0.05 + (edgeKey & 1) * 0.004; // (two walls meeting at a corner do not fight)
  const square = aisle >= APRON.wide, b0 = room + 0.25, b1 = b0 + (square ? APRON.bayLen : APRON.deep), h = APRON.line / 2;
  const strips = aprons.get(walls) ?? [];
  const taken = (s: number, d: number): boolean => {
    const x = ax + dx * s + nx * d, z = az + dz * s + nz * d;
    return strips.some(([qx, qz, ex, ez, mx, mz, l, d0, d1]) => { const u = (x - qx) * ex + (z - qz) * ez, w = (x - qx) * mx + (z - qz) * mz; return u > -0.5 && u < l + 0.5 && w > d0 - 0.5 && w < d1 + 0.5; });
  };
  const flat = (s0: number, s1: number, d0: number, d1: number): void => {
    if (taken(s0, d0) || taken(s1, d1) || taken((s0 + s1) / 2, (d0 + d1) / 2)) return;
    const P = [[s0, d0], [s1, d0], [s1, d1], [s0, d1]].map(([s, d]) => { const x = ax + dx * s + nx * d, z = az + dz * s + nz * d; return [x, H(x, z) + up, z]; });
    face(walls, P, APRON_LINE, true, pu, pv);
  };
  const n = Math.max(1, Math.round(len / (square ? APRON.bay : APRON.along))), bay = len / n;
  for (let k = 0; k < n; k++) flat((k + 0.5) * bay - h, (k + 0.5) * bay + h, b0, b1);
  const m = Math.max(1, Math.round(len / 6)); // (short pieces follow a slope)
  for (let k = 0; k < m; k++) flat((k * len) / m, ((k + 1) * len) / m, b1 - h, b1 + h);
  aprons.set(walls, [...strips, [ax, az, dx, dz, nx, nz, len, b0, b1]]);
}
/** Four corners as one quad with its own uv per corner, wound to face (nx, ny, nz). */
function panel(buf: GeoBuf, P: number[][], uv: number[][], nx: number, ny: number, nz: number, c: THREE.Color): void {
  const v = P.map((p, k) => buf.vert(p[0], p[1], p[2], nx, ny, nz, c, uv[k][0], uv[k][1]));
  const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], uz = P[1][2] - P[0][2], wx = P[2][0] - P[0][0], wy = P[2][1] - P[0][1], wz = P[2][2] - P[0][2];
  if ((uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny + (ux * wy - uy * wx) * nz >= 0) { buf.tri(v[0], v[1], v[2]); buf.tri(v[0], v[2], v[3]); } else { buf.tri(v[0], v[2], v[1]); buf.tri(v[0], v[3], v[2]); }
}

/**
 * Street fix round 3 (`signs`): the signboards of one street wall of a shop row (plan: arch/ShopSigns.ts). Boards are
 * textured quads of the walls mesh standing a few centimetres proud of the wall at the first-floor level (`y`), in
 * the board's paint, lettered from the atlas's sign bands; blades stand out from the lot lines; on Medium and High
 * every board shows its edges. Visual only: nothing is added to collision.
 */
function shopSigns(t: TypedBuilding, ax: number, az: number, dx: number, dz: number, nx: number, nz: number, count: number, width: number, edgeKey: number,
  y: number, upperH: number, top: number, fine: boolean, walls: GeoBuf, canopy: number): void {
  const [pu, pv] = PLAIN_UV;
  // text reads left to right for someone facing the wall: their right is (nz, -nx)
  const ltr = dx * nz - dz * nx > 0;
  for (const s of planSigns(count, (q) => hash3(t.hash, edgeKey, q), t.storeys)) {
    signC.setHex(s.hex);
    signEdge.copy(signC).multiplyScalar(0.5);
    const [vf, vh] = signV(s.band);
    if (s.kind === 'blade') {
      // a vertical board out from the lot line, glyphs running down it, on both faces
      const l = s.q0 * width, y0 = y + SIGN.bladeFoot, y1 = Math.min(y + SIGN.bladeFoot + SIGN.bladeH, top - 0.3);
      if (y1 - y0 < 1) continue;
      const bx = ax + dx * l, bz = az + dz * l, o0 = SIGN.bladeOut, o1 = SIGN.bladeOut + SIGN.bladeW, ht = SIGN.bladeT / 2;
      for (const side of [-1, 1]) {
        const px = bx + dx * ht * side, pz = bz + dz * ht * side;
        const P = [[px + nx * o0, y1, pz + nz * o0], [px + nx * o1, y1, pz + nz * o1], [px + nx * o1, y0, pz + nz * o1], [px + nx * o0, y0, pz + nz * o0]];
        panel(walls, P, [[0, vh], [0, vf], [0.5, vf], [0.5, vh]], dx * side, 0, dz * side, signC);
      }
      if (fine) {
        const E = (o: number, yy: number, sd: number) => [bx + dx * ht * sd + nx * o, yy, bz + dz * ht * sd + nz * o];
        panel(walls, [E(o1, y0, -1), E(o1, y0, 1), E(o1, y1, 1), E(o1, y1, -1)], [[pu, pv], [pu, pv], [pu, pv], [pu, pv]], nx, 0, nz, signEdge);
        panel(walls, [E(o0, y0, -1), E(o1, y0, -1), E(o1, y0, 1), E(o0, y0, 1)], [[pu, pv], [pu, pv], [pu, pv], [pu, pv]], 0, -1, 0, signEdge);
      }
      continue;
    }
    let y0: number, y1: number, l0: number, l1: number;
    if (s.kind === 'upper') {
      if (upperH < 2.4) continue;
      const y2 = y + upperH, c = (s.q0 + 0.5) * width, hw = (width * SIGN.upShare) / 2;
      y0 = y2 + SIGN.upFoot; y1 = y2 + SIGN.upHead; l0 = c - hw; l1 = c + hw;
    } else {
      if (canopy > 0) {
        // on the canopy's front edge, from its soffit up past its roof: a band the full width of the lot
        y0 = y + SIGN.canopyFoot; y1 = y + (s.kind === 'wide' ? SIGN.canopyWideHead : SIGN.canopyHead);
        l0 = s.q0 * width + 0.06; l1 = (s.q1 + 1) * width - 0.06;
      } else {
        y0 = y + SIGN.foot; y1 = y + (s.kind === 'wide' ? SIGN.wideHead : SIGN.head);
        l0 = s.q0 * width + SIGN.margin; l1 = (s.q1 + 1) * width - SIGN.margin;
      }
    }
    if (y1 > top - 0.15 || l1 - l0 < 1) continue;
    const p = s.kind !== 'upper' && canopy > 0 ? canopy + 0.03 : SIGN.proud, x0 = ax + dx * l0 + nx * p, z0 = az + dz * l0 + nz * p, x1 = ax + dx * l1 + nx * p, z1 = az + dz * l1 + nz * p;
    const [u0, u1] = ltr ? [0, 1] : [1, 0];
    panel(walls, [[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]], [[u0, vf], [u1, vf], [u1, vh], [u0, vh]], nx, 0, nz, signC);
    if (!fine) continue;
    // its edges: the foot (seen from the walk), the head and the two ends
    const e = SIGN.proud, w0x = x0 - nx * e, w0z = z0 - nz * e, w1x = x1 - nx * e, w1z = z1 - nz * e, U = [[pu, pv], [pu, pv], [pu, pv], [pu, pv]];
    panel(walls, [[w0x, y0, w0z], [w1x, y0, w1z], [x1, y0, z1], [x0, y0, z0]], U, 0, -1, 0, signEdge);
    panel(walls, [[w0x, y1, w0z], [w1x, y1, w1z], [x1, y1, z1], [x0, y1, z0]], U, 0, 1, 0, signEdge);
    panel(walls, [[w0x, y0, w0z], [x0, y0, z0], [x0, y1, z0], [w0x, y1, w0z]], U, -dx, 0, -dz, signEdge);
    panel(walls, [[w1x, y0, w1z], [x1, y0, z1], [x1, y1, z1], [w1x, y1, w1z]], U, dx, 0, dz, signEdge);
  }
}

/** Fire walls of a terrace row: a gable-shaped slab at every unit boundary, standing FRONTAGE.fireWall above the roof. */
function fireWalls(t: TypedBuilding, top: number, rise: number, walls: GeoBuf): void {
  const fp = t.fp, L = fp.long / 2, S = fp.short / 2, f = FRONTAGE.fireWall, [pu, pv] = PLAIN_UV;
  const { count, width } = lotsAlong(fp.long, FRONTAGE.terraceUnit);
  const at = (l: number, s: number, y: number) => [fp.cx + fp.ax * l - fp.az * s, y, fp.cz + fp.az * l + fp.ax * s];
  pilC.copy(wallC).multiplyScalar(0.92);
  for (let q = 1; q < count; q++) {
    const l = -L + width * q;
    for (const side of [-0.1, 0.1]) {
      const c = at(l - side * 4, 0, top);
      face(walls, [at(l + side, -S, top), at(l + side, S, top), at(l + side, S, top + f), at(l + side, 0, top + rise + f), at(l + side, -S, top + f)], pilC, null, pu, pv, c[0], c[2]);
    }
    for (const s of [-1, 1]) face(walls, [at(l - 0.1, s * S, top + f), at(l + 0.1, s * S, top + f), at(l + 0.1, 0, top + rise + f), at(l - 0.1, 0, top + rise + f)], pilC, true, pu, pv);
  }
}
