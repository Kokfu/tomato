// Street fix round 4 (`sarafix`): what is painted on Saradise's one-way loop roads (saradiseFix.ts says where and why):
// a white edge line either side, straight arrows, a yellow-barred hump and a zebra at every crossing site. It goes into
// the chunk's road-marking mesh (RoadBuilder), whose material wins the depth test over the asphalt like every other
// road marking; paint in any other mesh is hidden by the road's polygon offset at a low viewing angle.
import * as THREE from 'three';
import { CHUNK_SIZE } from '../config.ts';
import type { GeoBuf } from '../Materials.ts';
import { PAINT_WHITE, PAINT_YELLOW, type Blocked, type Offsets, type Sample } from '../StreetEdges.ts';
import { SPAINT, chunkRoadMarks, crossBars, isSaradiseLoopRoad, saraFixEnabled } from './saradiseFix.ts';

/** Paint lies this far above the road ribbon; the hump's tarmac between its yellow bars is this colour. */
const LIFT = 0.025, HUMP_TAR = new THREE.Color(0x2b2c2e);

/**
 * `pts` is the road's resampled centre line in this chunk (chunk-local), `edgeY[i]` the ribbon's [left, right] surface
 * height at sample i, `off(d)` the line `d` to the left and right of it, `blocked` true on another road's carriageway
 * (chunk-local too).
 */
export function paintSaradiseRoad(data: { cx: number; cz: number }, road: { id: number; f: number }, pts: Sample[], hw: number, marks: GeoBuf, off: (d: number) => Offsets, edgeY: [number, number][], blocked: Blocked): void {
  if (!saraFixEnabled() || !isSaradiseLoopRoad(road.id) || pts.length < 2) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, P = SPAINT;
  /**
   * Height of the ribbon at a chunk-local point: the ribbon is two flat triangles between consecutive cross-sections
   * (RoadBuilder ribbon: prevL, prevR, R and prevL, R, L), draped on the terrain at its edges only.
   */
  const surf = (x: number, z: number): number => {
    let best = Infinity, bi = 1, u = 0, lat = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
      if (l2 < 1e-9) continue;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)), px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < best) { best = d; bi = i; u = t; lat = ((x - px) * -dz + (z - pz) * dx) / Math.sqrt(l2); }
    }
    const [l0, r0] = edgeY[bi - 1], [l1, r1] = edgeY[bi], v = Math.max(0, Math.min(1, (hw - lat) / (2 * hw)));
    return (v >= u ? l0 + u * (r1 - r0) + v * (r0 - l0) : l0 + u * (l1 - l0) + v * (r1 - l1)) + LIFT;
  };
  const poly = (q: [number, number][], c: THREE.Color): void => {
    const v = q.map(([x, z]) => marks.vert(x, surf(x, z), z, 0, 1, 0, c));
    for (let i = 1; i < v.length - 1; i++) marks.triUp(v[0], v[i], v[i + 1]);
  };

  // ---- the edge lines: along both edges, broken at the mouths of side roads and aisles
  const line = off(hw - P.edgeIn), half = P.edgeW / 2;
  for (const side of [0, 1]) {
    for (let i = 1; i < pts.length; i++) {
      const ax = side ? line[i - 1].rx : line[i - 1].lx, az = side ? line[i - 1].rz : line[i - 1].lz;
      const bx = side ? line[i].rx : line[i].lx, bz = side ? line[i].rz : line[i].lz, len = Math.hypot(bx - ax, bz - az);
      if (len < 0.05) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len, n = Math.max(1, Math.ceil(len / 2)), step = len / n;
      // pieces of at most 2 m; a run of clear pieces is one quad
      let from = -1;
      for (let k = 0; k <= n; k++) {
        const s0 = k * step, ok = k < n && !blocked(ax + dx * (s0 + step / 2), az + dz * (s0 + step / 2));
        if (ok && from < 0) from = k;
        if (!ok && from >= 0) {
          const x0 = ax + dx * from * step, z0 = az + dz * from * step, x1 = ax + dx * s0, z1 = az + dz * s0;
          poly([[x0 - dz * half, z0 + dx * half], [x0 + dz * half, z0 - dx * half], [x1 + dz * half, z1 - dx * half], [x1 - dz * half, z1 + dx * half]], PAINT_WHITE);
          from = -1;
        }
      }
    }
  }

  // ---- arrows (only on a way the data says is one-way), humps and zebras
  for (const m of chunkRoadMarks(data, road.id)) {
    const cx = m.x - ox, cz = m.z - oz;
    /** A point `al` metres ahead of the mark's middle and `lat` metres to the left of the centre line. */
    const at = (al: number, lat: number): [number, number] => [cx + m.tx * al - m.tz * lat, cz + m.tz * al + m.tx * lat];
    const rect = (a0: number, a1: number, l0: number, l1: number, c: THREE.Color): void => poly([at(a0, l0), at(a1, l0), at(a1, l1), at(a0, l1)], c);
    if (m.kind === 'arrow') {
      if (!(road.f & 8)) continue;
      const tail = -P.arrowLen / 2, neck = P.arrowLen / 2 - P.headLen, mid = (tail + neck) / 2;
      rect(tail, mid, -P.shaftW / 2, P.shaftW / 2, PAINT_WHITE);
      rect(mid, neck, -P.shaftW / 2, P.shaftW / 2, PAINT_WHITE);
      poly([at(neck, P.headW / 2), at(P.arrowLen / 2, 0), at(neck, -P.headW / 2)], PAINT_WHITE);
    } else if (m.kind === 'zebra') {
      for (const [a, b] of crossBars(m.hw, P.bar)) rect(-P.zebraLen / 2, P.zebraLen / 2, a, b, PAINT_WHITE);
    } else {
      // the hump: yellow bars, the darker tarmac of the hump between them (side by side, so nothing overlaps)
      const bars = crossBars(m.hw, P.humpBar);
      bars.forEach(([a, b], i) => {
        rect(-P.humpLen / 2, P.humpLen / 2, a, b, PAINT_YELLOW);
        if (i > 0) rect(-P.humpLen / 2, P.humpLen / 2, bars[i - 1][1], a, HUMP_TAR);
      });
    }
  }
}
