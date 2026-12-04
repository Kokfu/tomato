// Street fix, place 3: what is painted on Ewe Hai Street (eweHai.ts says where and why): parking bays on both kerbs,
// one-way arrows, the yellow box at the west mouth. It goes into the chunk's road-marking mesh (RoadBuilder), whose
// material wins the depth test over the asphalt like every other road marking; paint in any other mesh is hidden by
// the road's polygon offset at a low viewing angle.
import * as THREE from 'three';
import { CHUNK_SIZE } from '../config.ts';
import type { GeoBuf } from '../Materials.ts';
import { EH_ARROWS, EH_BAY, EH_BAYS, EH_BAY_LEN, EH_CHUNK, EH_LINE, EH_WIDTH } from './eweHai.ts';

/** The road ribbon lies this far above the terrain (RoadBuilder: unified asphalt), in cross-sections at most this far apart; paint lies this far above the terrain. */
const ROAD_STEP = 6, PAINT_Y = 0.1, OFF_ROAD = 0.07;
const WHITE = new THREE.Color(1, 1, 1), YELLOW = new THREE.Color(1, 0.74, 0.12);

/**
 * Height of the road ribbon's surface above nothing (terrain included) at station s, offset b (metres to the right of the
 * direction of travel = the south side), and the local position there. The ribbon is draped on the terrain at its two
 * edges, in cross-sections every ROAD_STEP at most, and is flat (two triangles) between them: on this street, which
 * tilts 0.7 m from kerb to kerb, the terrain's own height in mid-road is not the road's.
 */
export function ehRoadPoint(s: number, b: number, ox: number, oz: number, H: (lx: number, lz: number) => number): [number, number, number] {
  const hw = EH_WIDTH / 2;
  let k = 0, d = s, total = 0;
  const seg = (i: number) => { const [ax, az] = EH_LINE[i], [bx, bz] = EH_LINE[i + 1], l = Math.hypot(bx - ax, bz - az); return { ax, az, l, tx: (bx - ax) / l, tz: (bz - az) / l, n: Math.ceil(l / ROAD_STEP) }; };
  for (let i = 0; i < EH_LINE.length - 1; i++) total += seg(i).l;
  while (k < EH_LINE.length - 2 && d > seg(k).l) d -= seg(k++).l;
  const g = seg(k), x = g.ax + g.tx * d - g.tz * b - ox, z = g.az + g.tz * d + g.tx * b - oz;
  if (s < 0 || s > total || Math.abs(b) > hw) return [x, H(x, z) + OFF_ROAD, z]; // a junction: several ribbons and caps overlap there
  // the ribbon's "left" edge (RoadBuilder offsets) is the +b side
  const step = g.l / g.n, j = Math.min(g.n - 1, Math.floor(d / step)), u = d / step - j, v = (hw - b) / (2 * hw);
  const edge = (jj: number, sg: number): number => { const dd = jj * step; return H(g.ax + g.tx * dd - g.tz * sg * hw - ox, g.az + g.tz * dd + g.tx * sg * hw - oz); };
  const l0 = edge(j, 1), r0 = edge(j, -1), l1 = edge(j + 1, 1), r1 = edge(j + 1, -1);
  return [x, v >= u ? l0 + u * (r1 - r0) + v * (r0 - l0) : l0 + u * (l1 - l0) + v * (r1 - l1), z];
}

export function paintEweHai(data: { cx: number; cz: number }, marks: GeoBuf, H: (lx: number, lz: number) => number): void {
  if (data.cx !== EH_CHUNK.cx || data.cz !== EH_CHUNK.cz) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, hw = EH_WIDTH / 2;
  const at = (s: number, b: number): [number, number, number] => { const p = ehRoadPoint(s, b, ox, oz, H); p[1] += PAINT_Y; return p; };
  const poly = (pts: [number, number, number][], col: THREE.Color): void => {
    const v = pts.map((p) => marks.vert(p[0], p[1], p[2], 0, 1, 0, col));
    for (let i = 1; i < v.length - 1; i++) marks.triUp(v[0], v[i], v[i + 1]);
  };
  const quad = (s0: number, s1: number, b0: number, b1: number, col: THREE.Color): void => poly([at(s0, b1), at(s1, b1), at(s1, b0), at(s0, b0)], col);
  /** A painted line along the street, in pieces short enough to follow the road. */
  const along = (s0: number, s1: number, b: number, wd: number, col: THREE.Color): void => {
    const n = Math.max(1, Math.ceil((s1 - s0) / 1.5)), l = (s1 - s0) / n;
    for (let i = 0; i < n; i++) quad(s0 + i * l, s0 + (i + 1) * l, b - wd / 2, b + wd / 2, col);
  };
  /** A painted line across the street at station s. */
  const across = (s: number, b0: number, b1: number, wd: number, col: THREE.Color): void => {
    const n = Math.max(1, Math.ceil((b1 - b0) / 0.9)), l = (b1 - b0) / n;
    for (let i = 0; i < n; i++) quad(s - wd / 2, s + wd / 2, b0 + i * l, b0 + (i + 1) * l, col);
  };

  // parking bays on both kerbs: a divider from the kerb to the lane, a short tick along the lane at its end
  const lane = hw - EH_BAY;
  for (let s = EH_BAYS[0]; s <= EH_BAYS[1] + 1e-6; s += EH_BAY_LEN) {
    across(s, -hw + 0.25, -lane, 0.1, WHITE); across(s, lane, hw - 0.25, 0.1, WHITE);
    along(s - 0.6, s + 0.6, -lane, 0.1, WHITE); along(s - 0.6, s + 0.6, lane, 0.1, WHITE);
  }
  // one way, eastbound: straight arrows in the lane
  for (const s of EH_ARROWS) {
    along(s - 1.7, s + 0.5, 0, 0.16, WHITE);
    poly([at(s + 0.5, 0.48), at(s + 1.65, 0), at(s + 0.5, -0.48)], WHITE);
  }
  // the yellow box at the west mouth: a 6 m square with both diagonals, in short pieces (it lies on three roads' ends)
  const A0 = -5.2, A1 = 0.8, B = 3, LW = 0.13, N = 8, k = (LW * Math.SQRT2) / 2;
  for (const b of [-B, B]) along(A0, A1, b, LW, YELLOW);
  for (const a of [A0, A1]) across(a, -B, B, LW, YELLOW);
  for (const sg of [-1, 1]) for (let i = 0; i < N; i++) {
    const a0 = A0 + ((A1 - A0) * i) / N, a1 = A0 + ((A1 - A0) * (i + 1)) / N, b0 = sg * (-B + (2 * B * i) / N), b1 = sg * (-B + (2 * B * (i + 1)) / N);
    poly([at(a0, b0 + k), at(a1, b1 + k), at(a1, b1 - k), at(a0, b0 - k)], YELLOW);
  }
}
