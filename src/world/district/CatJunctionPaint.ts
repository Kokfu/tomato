// Street fix round 3, 2c: the paint west of the Cat Column junction (catJunction.ts says where and why): the zebra of
// white bars past the mouth of Jalan Song Thian Cheok and the single yellow line along the south kerb. It goes into the
// chunk's road-marking mesh (RoadBuilder), whose material wins the depth test over the asphalt like every other road
// marking; paint in any other mesh is hidden by the road's polygon offset at a low viewing angle.
import * as THREE from 'three';
import { CHUNK_SIZE } from '../config.ts';
import type { GeoBuf } from '../Materials.ts';
import { CJ_KEY, cjEnabled, cjYellowLine, cjZebraBars } from './catJunction.ts';

/** Paint lies this far above the terrain (the road ribbon lies 0.07 m above it). */
const PAINT_Y = 0.1;
const WHITE = new THREE.Color(1, 1, 1), YELLOW = new THREE.Color(1, 0.74, 0.12);

export function paintCatJunction(data: { cx: number; cz: number }, marks: GeoBuf, H: (lx: number, lz: number) => number): void {
  if (!cjEnabled() || `${data.cx}_${data.cz}` !== CJ_KEY) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  const quad = (q: [number, number][], col: THREE.Color): void => {
    const v = q.map(([x, z]) => marks.vert(x - ox, H(x - ox, z - oz) + PAINT_Y, z - oz, 0, 1, 0, col));
    marks.triUp(v[0], v[1], v[2]);
    marks.triUp(v[0], v[2], v[3]);
  };
  for (const q of cjZebraBars()) quad(q, WHITE);
  for (const q of cjYellowLine()) quad(q, YELLOW);
}
