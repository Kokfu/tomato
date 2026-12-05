// Street fix, place 9: the lanterns over Jalan Bishopsgate (bishopsgate.ts says where and why). Vertex colours into
// the district's dressing mesh, as the lantern strings of Ewe Hai Street are: no new material, texture or draw call.
import * as THREE from 'three';
import { CHUNK_SIZE } from '../config.ts';
import type { GeoBuf } from '../Materials.ts';
import { Fr } from './Dressing.ts';
import { BG, bgAt, bgStringsIn } from './bishopsgate.ts';

const C = (hex: number) => new THREE.Color(hex);
const RED = C(0xd2241c), GOLD = C(0xd9a93a), WIRE = C(0x1b1c1e), LAMP = C(0x3a3b3e);

export function buildBishopsgate(data: { cx: number; cz: number }, solid: GeoBuf, H: (lx: number, lz: number) => number): void {
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  for (const [s, kind] of bgStringsIn(data)) {
    const p = bgAt(s), lx = p.x - ox, lz = p.z - oz, f = new Fr(solid, lx, H(lx, lz), lz, p.tx, p.tz);
    const n = kind === 2 ? 7 : BG.n, M = n + 1, top = kind === 2 ? BG.h + 1.5 : BG.h, sag = kind === 2 ? 0.35 : BG.sag;
    const hang = (i: number): [number, number] => { const t = i / M; return [-BG.half + 2 * BG.half * t, top - sag * 4 * t * (1 - t)]; };
    for (let i = 0; i < M; i++) {
      const [b0, h0] = hang(i), [b1, h1] = hang(i + 1);
      f.poly([[0, b0, h0], [0, b1, h1], [0, b1, h1 + 0.02], [0, b0, h0 + 0.02]], WIRE);
      if (i === 0) continue;
      if (kind === 2) { f.box(-0.06, 0.06, b0 - 0.06, b0 + 0.06, h0 - 0.16, h0 - 0.02, LAMP); continue; }
      f.box(-0.15, 0.15, b0 - 0.15, b0 + 0.15, h0 - 0.42, h0 - 0.08, RED);
      f.box(-0.07, 0.07, b0 - 0.07, b0 + 0.07, h0 - 0.08, h0 - 0.02, GOLD);
    }
    if (kind !== 1) continue;
    // the cluster of larger lanterns on the first line, by the west row, each with a gold tassel
    for (let k = 0; k < BG.big; k++) {
      const b = -BG.half + 0.5 + k * 0.62, h = top - 0.75 - (k % 2) * 0.12;
      f.box(-0.26, 0.26, b - 0.26, b + 0.26, h - 0.5, h, RED);
      f.box(-0.12, 0.12, b - 0.12, b + 0.12, h, h + 0.08, GOLD);
      f.box(-0.03, 0.03, b - 0.03, b + 0.03, h - 0.78, h - 0.5, GOLD);
      f.box(-0.01, 0.01, b - 0.01, b + 0.01, h + 0.08, top - 0.05, WIRE);
    }
  }
}
