// Street fix round 4 (`signs2`): the geometry of the second-pass signboards (plan and lettering: arch/ShopSigns2.ts).
// Every board is a few textured quads of the chunk's walls mesh: no new mesh, material, texture or draw call.
// Visual only: nothing is added to collision.
import * as THREE from 'three';
import type { GeoBuf } from '../Materials.ts';
import { SIGN2, planSigns2, planTerrace, mallSign } from './ShopSigns2.ts';
import type { Seg, Sign2 } from './ShopSigns2.ts';

/** One street wall: start (ax, az), unit vector along it (dx, dz), outward normal (nx, nz), chunk-local metres. */
export interface SignWall { ax: number; az: number; dx: number; dz: number; nx: number; nz: number; len: number }

const col = new THREE.Color();

/**
 * A board standing off the wall between l0..l1 along it and y0..y1, its face `out` metres from the wall and `deep`
 * metres thick: the pieces of its face side by side, and (`edges`) its foot and two ends, in the face's own paint and
 * light (each edge samples a point of blank board).
 */
function board(walls: GeoBuf, w: SignWall, segs: readonly Seg[], l0: number, l1: number, y0: number, y1: number, out: number, deep: number, lit: number, edges: boolean): void {
  // text reads left to right for someone facing the wall: their right is (nz, -nx)
  const ltr = w.dx * w.nz - w.dz * w.nx > 0;
  const P = (l: number, y: number, o: number): readonly [number, number, number] => [w.ax + w.dx * l + w.nx * o, y, w.az + w.dz * l + w.nz * o];
  const quad = (p: readonly (readonly [number, number, number])[], uv: readonly (readonly [number, number])[], nx: number, ny: number, nz: number): void => {
    const v = p.map((q, k) => walls.vert(q[0], q[1], q[2], nx, ny, nz, col, uv[k][0], uv[k][1]));
    const [a, b, c] = p, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    if ((uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny + (ux * wy - uy * wx) * nz >= 0) { walls.tri(v[0], v[1], v[2]); walls.tri(v[0], v[2], v[3]); }
    else { walls.tri(v[0], v[2], v[1]); walls.tri(v[0], v[3], v[2]); }
  };
  const order = ltr ? segs : [...segs].reverse();
  let l = l0;
  for (const s of order) {
    const m = l + (l1 - l0) * s.w, [ua, ub, vf, vh] = s.cell, u0 = lit + (ltr ? ua : ub), u1 = lit + (ltr ? ub : ua);
    col.setHex(s.hex);
    quad([P(l, y0, out), P(m, y0, out), P(m, y1, out), P(l, y1, out)], [[u0, vf], [u1, vf], [u1, vh], [u0, vh]], w.nx, 0, w.nz);
    l = m;
  }
  if (!edges) return;
  const flat = (s: Seg): readonly (readonly [number, number])[] => { const u = lit + s.cell[0] + 0.012, v = s.cell[3] + (s.cell[2] - s.cell[3]) * 0.12; return [[u, v], [u, v], [u, v], [u, v]]; };
  const i = out - deep, a = order[0], b = order[order.length - 1];
  col.setHex(a.hex);
  quad([P(l0, y0, i), P(l1, y0, i), P(l1, y0, out), P(l0, y0, out)], flat(a), 0, -1, 0);
  quad([P(l0, y0, i), P(l0, y0, out), P(l0, y1, out), P(l0, y1, i)], flat(a), -w.dx, 0, -w.dz);
  col.setHex(b.hex);
  quad([P(l1, y0, i), P(l1, y0, out), P(l1, y1, out), P(l1, y1, i)], flat(b), w.dx, 0, w.dz);
}

/** A sign standing out from the wall at `l` along it: two lettered faces, its outer edge and its foot. */
function blade(walls: GeoBuf, w: SignWall, s: Sign2, l: number, y0: number, y1: number, wide: number, edges: boolean): void {
  const o0 = SIGN2.bladeOut, half = SIGN2.bladeT / 2, seg = s.segs;
  // each face is a board on a wall of its own, that runs out along the normal
  for (const side of [-1, 1]) {
    const bx = w.ax + w.dx * l + w.nx * o0, bz = w.az + w.dz * l + w.nz * o0;
    const face: SignWall = { ax: bx, az: bz, dx: w.nx, dz: w.nz, nx: w.dx * side, nz: w.dz * side, len: wide };
    board(walls, face, seg, 0, wide, y0, y1, half, 2 * half, s.lit, false);
  }
  if (!edges) return;
  const edge: SignWall = { ...w };
  const [ua, , vf, vh] = seg[0].cell, dot: Seg = { hex: seg[0].hex, w: 1, cell: [ua + 0.012, ua + 0.012, vh + (vf - vh) * 0.04, vh + (vf - vh) * 0.04] };
  board(walls, edge, [dot], l - half, l + half, y0, y1, o0 + wide, wide, s.lit, false);
}

/**
 * The signs of a shop row's street wall. `y`: the first-floor level; `upperH`: height of the storeys above; `canopy`:
 * depth of the five-foot way's canopy (0: none drawn, the boards hang on the wall); `edges`: Medium and High.
 */
export function shopSigns2(walls: GeoBuf, w: SignWall, count: number, width: number, hash: (q: number) => number, storeys: number, y: number, upperH: number, top: number, canopy: number, edges: boolean): void {
  for (const s of planSigns2(count, width, hash, storeys)) {
    if (s.kind === 'tall' || s.kind === 'box') {
      const l = s.q0 * width, y0 = y + SIGN2.bladeFoot + (canopy > 0 ? 0.5 : 0), y1 = y0 + s.h;
      if (y1 < top - 0.1) blade(walls, w, s, l, y0, y1, s.kind === 'tall' ? SIGN2.tallW : SIGN2.boxS, edges);
      continue;
    }
    const whole = (s.q1 - s.q0 + 1) * width, inset = s.span === 1 ? 0.05 : (whole * (1 - s.span)) / 2;
    const l0 = s.q0 * width + inset, l1 = (s.q1 + 1) * width - inset;
    let y0: number, h = s.h, out: number = SIGN2.proud;
    if (s.kind === 'upper') {
      if (upperH < 2.4) continue;
      y0 = y + upperH * (s.storey - 1) + SIGN2.upFoot;
    } else if (canopy > 0) { y0 = y + SIGN2.canopyFoot; h = Math.max(SIGN2.canopyMin, h); out = canopy + 0.03; } // on the canopy's front edge
    else y0 = y + SIGN2.foot;
    if (y0 + h > top - 0.1) continue;
    board(walls, w, s.segs, l0, l1, y0, y0 + h, out, SIGN2.proud, s.lit, edges);
  }
}

/** Small boards over a few doors of a terrace row. */
export function terraceSigns(walls: GeoBuf, w: SignWall, count: number, width: number, hash: (q: number) => number, y: number, top: number, edges: boolean): void {
  for (const s of planTerrace(count, width, hash)) {
    const inset = (width * (1 - s.span)) / 2, l0 = s.q0 * width + inset;
    if (y + SIGN2.foot + s.h > top - 0.1) continue;
    board(walls, w, s.segs, l0, l0 + width * s.span, y + SIGN2.foot, y + SIGN2.foot + s.h, SIGN2.proud, SIGN2.proud, s.lit, edges);
  }
}

/** One light box high on a long wall of a generic mall: a quarter as tall as it is long, near the wall's head. */
export function mallBox(walls: GeoBuf, w: SignWall, hash: number, top: number, edges: boolean): void {
  const len = Math.min(12, w.len * 0.42), h = len / 4, c = w.len / 2, s = mallSign(hash);
  board(walls, w, [s], c - len / 2, c + len / 2, top - 0.5 - h, top - 0.5, 0.38, 0.38, s.lit, edges);
}
