// Street fix, place 3: what stands on and hangs over Ewe Hai Street (eweHai.ts says where and why): strings of red
// lanterns from wall to wall, and the red-walled temple on the bend. Vertex colours into the district's dressing mesh:
// no new material, texture or draw call. (The paint on the road is EweHaiPaint.ts, in the chunk's road-marking mesh.)
import * as THREE from 'three';
import { CHUNK_SIZE, QUANT } from '../config.ts';
import type { GeoBuf } from '../Materials.ts';
import { Fr } from './Dressing.ts';
import { EH_CHUNK, EH_LANTERNS, EH_LANTERN_H, EH_LANTERN_N, EH_TEMPLE, EH_WIDTH, ehAt } from './eweHai.ts';
import { ehRoadPoint } from './EweHaiPaint.ts';
import { frus, pane, shrink } from './WaterfrontKitMesh.ts';
import type { Rect } from './WaterfrontKitMesh.ts';
import { wfFrame } from './waterfrontKit.ts';

const C = (hex: number) => new THREE.Color(hex);
const WIRE = C(0x1b1c1e), RED = C(0xd2241c), GOLD = C(0xd9a93a);

/**
 * The temple on the bend (ewe-hai-04, -08): red rendered walls on a stone base, a swept roof with green glazed eaves
 * and an ornate ridge with upturned ends, a dark doorway with a gold board towards Carpenter Street (+b). The footprint
 * is the map's; the massing is one hall (the real temple has a front hall and a court) and is Approximate.
 */
function temple(f: Fr, ha: number, hb: number): void {
  const red = C(0xbd2a2c), deep = C(0x8f1f22), tile = C(0x7c7262), green = C(0x3f7a55), door = C(0x3a1512), cream = C(0xeadfc4), stone = C(0xb9b6ad);
  f.box(-ha, ha, -hb, hb, -0.8, 0.25, stone);
  const a = ha - 0.3, b = hb - 0.3, wall = 4.6, top = wall + 3.3;
  f.box(-a, a, -b, b, 0.25, wall, red);
  f.box(-a - 0.06, a + 0.06, -b - 0.06, b + 0.06, wall - 0.4, wall, deep);
  const r: Rect = [-a - 0.9, a + 0.9, -b - 0.9, b + 0.9], m = shrink(r, 0.9), q: Rect = [-a * 0.5, a * 0.5, -0.14, 0.14];
  frus(f, r, wall, m, wall + 0.3, green);
  frus(f, m, wall + 0.3, q, top, tile);
  f.box(q[0] - 0.4, q[1] + 0.4, -0.18, 0.18, top - 0.12, top + 0.3, GOLD);
  for (const s of [-1, 1]) {
    const e = s * (q[1] + 0.4);
    f.box(e - 0.4, e + 0.4, -0.14, 0.14, top + 0.3, top + 0.7, GOLD);
    f.box(e + s * 0.45 - 0.22, e + s * 0.45 + 0.22, -0.11, 0.11, top + 0.7, top + 1.15, green);
  }
  f.box(-0.28, 0.28, -0.28, 0.28, top + 0.3, top + 0.86, C(0x2f6fb5));
  pane(f, -1.5, 1.5, b, 0.25, 3.2, door); pane(f, -1.2, 1.2, b, 3.35, 3.95, GOLD);
  for (const s of [-1, 1]) { pane(f, s * a * 0.55 - 0.85, s * a * 0.55 + 0.85, b, 1.2, 3.0, cream); pane(f, s * a * 0.55 - 0.55, s * a * 0.55 + 0.55, b + 0.01, 1.5, 2.7, deep); }
}

export function buildEweHai(data: { cx: number; cz: number; buildings?: { id: number; r: number[][] }[] }, solid: GeoBuf, H: (lx: number, lz: number) => number): void {
  if (data.cx !== EH_CHUNK.cx || data.cz !== EH_CHUNK.cz) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, half = EH_WIDTH / 2 + 0.45, M = EH_LANTERN_N + 1;
  for (const s of EH_LANTERNS) {
    const p = ehAt(s), [cx, cy, cz] = ehRoadPoint(s, 0, ox, oz, H), f = new Fr(solid, cx, cy, cz, p.tx, p.tz);
    const hang = (i: number): [number, number] => { const t = i / M; return [-half + 2 * half * t, EH_LANTERN_H - 0.45 * 4 * t * (1 - t)]; };
    for (let i = 0; i < M; i++) {
      const [b0, h0] = hang(i), [b1, h1] = hang(i + 1);
      f.poly([[0, b0, h0], [0, b1, h1], [0, b1, h1 + 0.02], [0, b0, h0 + 0.02]], WIRE);
      if (i > 0) { f.box(-0.15, 0.15, b0 - 0.15, b0 + 0.15, h0 - 0.42, h0 - 0.08, RED); f.box(-0.07, 0.07, b0 - 0.07, b0 + 0.07, h0 - 0.08, h0 - 0.02, GOLD); }
    }
  }
  for (const b of data.buildings ?? []) {
    if (b.id !== EH_TEMPLE) continue;
    const fr = wfFrame(b.r[0].map((v, i) => (i % 2 ? oz : ox) + v / QUANT)), lx = fr.x - ox, lz = fr.z - oz;
    temple(new Fr(solid, lx, H(lx, lz), lz, fr.tx, fr.tz), fr.ha - 0.9, fr.hb - 0.9);
  }
}
