// Street fix round 2, place 13 (Jalan Tunku Abdul Rahman's hotel side; tunkuAbdulRahman.ts says what and why): the
// steel guard rail at the kerb, the clipped hedge behind the footpath, the posts with a solar panel, and the red brick
// paving in front of the Tua Pek Kong temple's wall. Vertex colours into the chunk's structure mesh and its paving
// layer: no new material, texture or draw call. (The paver footpath is StreetEdges'; the palms are tree sites of
// VegetationBuilder; the wall itself is part of the temple's landmark model.)
import * as THREE from 'three';
import { CHUNK_SIZE } from '../config.ts';
import type { GeoBuf } from '../Materials.ts';
import { Fr } from './PadunganStreetMesh.ts';
import {
  TA_HEDGE_SPEC, TA_RAIL_SPEC, TA_SOLAR_D, TA_TEMPLE, TA_TOWER, chunkInTunku, taAt, taBrickReach, taEnabled, taHash, taHedges, taPoint, taRails, taSolarPosts, taTowerTop, taWall, taWallAt,
} from './tunkuAbdulRahman.ts';

const C = (hex: number) => new THREE.Color(hex);
const STEEL = C(0x9aa29d), STEEL_DARK = C(0x7f8783), HEDGE = [C(0x426a31), C(0x55803b)], POST = C(0xb9bcb8), PANEL = C(0x23303f), LAMP = C(0xe9e6d8);
/** The brick paving in front of the wall (the paving layer's texture gives it its joints). */
export const TA_BRICK = C(0x8f4f3d);
const WHITE = C(0xdcddd6), WHITE_2 = C(0xcfd0c8), GLASS = C(0x3c4a55), SHADE = C(0x9a9c96), ROOF = C(0xb9b8ae);

interface Data { cx: number; cz: number; buildings?: { id: number; h: number; oh?: number }[] }

/**
 * The hotel's tower (tunkuAbdulRahman.ts TA_TOWER): for each block a white slab behind its street edge, a dark recess
 * the height of the balcony storeys, a floor slab and a parapet to every storey, fins between the bays, a plain stair
 * core at one end, a roof with its plant room. `fine` adds the parapets and fins (the near chunk).
 */
function buildTower(data: Data, solid: GeoBuf, H: (lx: number, lz: number) => number, fine: boolean): void {
  const b = data.buildings?.find((q) => q.id === TA_TOWER.way);
  if (!b) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, T = TA_TOWER, top = taTowerTop(), slab = (b.oh ?? b.h) / 100;
  for (const blk of T.blocks) {
    const len = Math.hypot(blk.b[0] - blk.a[0], blk.b[1] - blk.a[1]), tx = (blk.b[0] - blk.a[0]) / len, tz = (blk.b[1] - blk.a[1]) / len;
    // b across the block: positive into the footprint
    const inw = -tz * (T.inside[0] - blk.a[0]) + tx * (T.inside[1] - blk.a[1]) > 0 ? 1 : -1;
    const lx = blk.a[0] - ox, lz = blk.a[1] - oz, f = new Fr(solid, lx, H(lx, lz), lz, tx, tz);
    const B = (v: number) => v * inw, box = (a0: number, a1: number, b0: number, b1: number, h0: number, h1: number, c: THREE.Color) => f.box(a0, a1, Math.min(B(b0), B(b1)), Math.max(B(b0), B(b1)), h0, h1, c);
    const face = (a0: number, a1: number, bb: number, h0: number, h1: number, c: THREE.Color) => f.poly(inw > 0 ? [[a0, B(bb), h0], [a0, B(bb), h1], [a1, B(bb), h1], [a1, B(bb), h0]] : [[a1, B(bb), h0], [a1, B(bb), h1], [a0, B(bb), h1], [a0, B(bb), h0]], c);
    // the body above the generator's slab, the white band over the podium's glazing on the street side
    box(0, len, 0, T.depth, slab - 0.3, top, WHITE);
    box(0, len, -0.25, 0, T.podium - 1.6, slab + 0.2, WHITE_2);
    box(-0.3, len + 0.3, -0.3, T.depth + 0.3, top, top + 0.9, WHITE_2);
    box(len * 0.3, len * 0.62, T.depth * 0.25, T.depth * 0.75, top + 0.9, top + 3.6, ROOF);
    // the stair core: a plain end with a column of windows
    const a0 = blk.core;
    if (a0 > 0) { box(0, a0, -T.balcony, 0, 0, top, WHITE); for (let k = 0; k < T.floors; k++) face(a0 * 0.3, a0 * 0.7, -T.balcony - 0.03, T.podium + k * T.storey + 0.9, T.podium + k * T.storey + 2.5, GLASS); }
    // the balcony storeys: a dark recess, then a floor slab and a parapet to every storey
    face(a0, len, -0.04, T.podium, top, GLASS);
    face(0, len, T.depth + 0.04, T.podium, top, SHADE);
    for (let k = 0; k <= T.floors; k++) {
      const y = T.podium + k * T.storey;
      box(a0, len, -T.balcony, 0, y - 0.25, y, WHITE);
      if (k === T.floors) break;
      if (fine) box(a0, len, -T.balcony, -T.balcony + 0.12, y, y + 1.05, WHITE_2);
      else face(a0, len, -T.balcony, y, y + 1.05, WHITE_2);
      face(0, len, T.depth + 0.06, y + 0.2, y + 1.1, WHITE);
    }
    if (!fine) continue;
    const bays = Math.max(2, Math.round((len - a0) / 4.2));
    for (let i = 0; i <= bays; i++) { const a = a0 + ((len - a0) * i) / bays; box(a - 0.1, a + 0.1, -T.balcony, 0, T.podium, top, WHITE); }
  }
}

export function buildTunkuAbdulRahman(data: Data, solid: GeoBuf, paving: GeoBuf, H: (lx: number, lz: number) => number, high: boolean): void {
  if (!taEnabled() || !chunkInTunku(data.cx, data.cz)) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  if (`${data.cx}_${data.cz}` === TA_TOWER.key) buildTower(data, solid, H, high);
  if (!high) return;
  const frame = (s: number, d: number): Fr => { const p = taAt(s), [x, z] = taPoint(s, d); return new Fr(solid, x - ox, H(x - ox, z - oz) + 0.118, z - oz, p.tx, p.tz); };
  // the guard rail: posts with a knob, three rails, upright bars between the lower two
  const R = TA_RAIL_SPEC;
  for (const g of taRails(data.cx, data.cz)) {
    for (let k = 0; k < g.n; k++) {
      const f = frame(g.s + (k + 0.5) * R.panel, R.d), l = R.panel / 2;
      for (const a of k === g.n - 1 ? [-l, l] : [-l]) { f.box(a - 0.04, a + 0.04, -0.04, 0.04, 0, R.h, STEEL_DARK); f.cyl(a, 0, R.h, R.h + 0.09, 0.06, 0.03, 4, STEEL_DARK); }
      for (const [h0, h1] of [[R.h - 0.1, R.h - 0.04], [R.h - 0.26, R.h - 0.21], [0.14, 0.19]]) f.box(-l + 0.04, l - 0.04, -0.025, 0.025, h0, h1, STEEL);
      const n = 8;
      for (let i = 1; i < n; i++) { const a = -l + (2 * l * i) / n; f.poly([[a - 0.016, 0, 0.19], [a - 0.016, 0, R.h - 0.26], [a + 0.016, 0, R.h - 0.26], [a + 0.016, 0, 0.19]], STEEL); }
    }
  }
  // the clipped hedge: a block that follows the line, a lighter top
  const HS = TA_HEDGE_SPEC;
  for (const h of taHedges(data.cx, data.cz)) {
    const f = frame(h.s, HS.d), w = HS.half, top = HS.h + (taHash(Math.round(h.s), 3) - 0.5) * 0.1, l = h.len / 2 + 0.03;
    f.box(-l, l, -w, w, -0.1, top, HEDGE[0]);
    f.poly([[-l + 0.06, -w + 0.06, top + 0.012], [-l + 0.06, w - 0.06, top + 0.012], [l - 0.06, w - 0.06, top + 0.012], [l - 0.06, -w + 0.06, top + 0.012]], HEDGE[1]);
  }
  // slim posts with a tilted solar panel and a small lamp head over the footpath
  for (const s of taSolarPosts(data.cx, data.cz)) {
    const f = frame(s, TA_SOLAR_D);
    f.cyl(0, 0, 0, 4.7, 0.055, 0.045, 5, POST, false);
    f.poly([[-0.5, -0.62, 4.62], [-0.5, 0.28, 4.98], [0.5, 0.28, 4.98], [0.5, -0.62, 4.62]], PANEL);
    f.poly([[-0.5, -0.62, 4.6], [0.5, -0.62, 4.6], [0.5, 0.28, 4.96], [-0.5, 0.28, 4.96]], POST);
    f.box(-0.16, 0.16, -0.75, -0.3, 4.36, 4.46, LAMP);
  }
  // the red brick paving in front of the temple's wall: a strip from the wall's foot out towards the footpath
  if (`${data.cx}_${data.cz}` !== TA_TEMPLE.key) return;
  // (beyond the wall's west end the paving carries on for 9.6 m and reaches back 4 m, to the foot of the stair)
  const wall = taWall(), step = 1.1, n = Math.ceil(wall.length / step), end = wall.path[wall.path.length - 1];
  let prev: number[] | null = null;
  for (let i = 0; i <= n + 8; i++) {
    const p = i <= n ? taWallAt(wall, (wall.length * i) / n) : { ...end, x: end.x + wall.e1[0] * (i - n) * 1.2, z: end.z + wall.e1[1] * (i - n) * 1.2 };
    const reach = taBrickReach(p.x, p.z, p.nx, p.nz);
    const row: number[] = [];
    for (const t of [i <= n ? -0.15 : -4, 0.5, 1]) {
      const d = t < 0 ? t : reach * t, lx = p.x + p.nx * d - ox, lz = p.z + p.nz * d - oz;
      row.push(paving.vert(lx, H(lx, lz) + 0.05, lz, 0, 1, 0, TA_BRICK));
    }
    if (prev) for (let k = 0; k < 2; k++) { paving.triUp(prev[k], prev[k + 1], row[k + 1]); paving.triUp(prev[k], row[k + 1], row[k]); }
    prev = row;
  }
}
