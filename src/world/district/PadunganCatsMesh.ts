// Street fix round 2, place 11 (the Cat Column junction, padunganCats.ts says what and why): the red lantern strings
// from the column to where place 4's begin, and the Kapit Hotel's pink panels and brown ledges. Vertex colours into the
// chunk's structure mesh: no new material, texture or draw call.
import * as THREE from 'three';
import { CHUNK_SIZE, QUANT } from '../config.ts';
import type { ChunkData } from '../types.ts';
import type { GeoBuf } from '../Materials.ts';
import { edgeOutward, unitsAlong } from '../arch/frontage.ts';
import { PD_LANTERN_H, PD_LANTERN_N, PD_LANTERN_SAG } from './padunganStreet.ts';
import { Fr } from './PadunganStreetMesh.ts';
import { CT_KAPIT, CT_LEDGE, CT_PINK, ctKapitFront, ctStringsIn } from './padunganCats.ts';

const C = (hex: number) => new THREE.Color(hex);
const WIRE = C(0x1b1c1e), RED = C(0xd2241c), GOLD = C(0xd9a93a), PINK = C(CT_PINK), LEDGE = C(CT_LEDGE);
/** The shophouse row's beam top (arch/Shophouse.ts SHOP.beamTop): the upper storeys start there. */
const BEAM_TOP = 3.75;

export function buildCatsStreet(data: ChunkData, solid: GeoBuf, H: (lx: number, lz: number) => number): void {
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  // lantern strings: a wire from the north row to the south row, red lanterns with gold tassels (as place 4's)
  const M = PD_LANTERN_N + 1;
  for (const s of ctStringsIn(data.cx, data.cz)) {
    const len = Math.hypot(s.bx - s.ax, s.bz - s.az), mx = (s.ax + s.bx) / 2 - ox, mz = (s.az + s.bz) / 2 - oz;
    // the frame's b axis runs along the string (north end at -len / 2)
    const f = new Fr(solid, mx, H(mx, mz), mz, (s.bz - s.az) / len, -(s.bx - s.ax) / len);
    const hang = (i: number): [number, number] => { const t = i / M; return [(t - 0.5) * len, PD_LANTERN_H - PD_LANTERN_SAG * 4 * t * (1 - t)]; };
    for (let i = 0; i < M; i++) {
      const [p, hp] = hang(i), [q, hq] = hang(i + 1);
      f.poly([[0, p, hp], [0, q, hq], [0, q, hq + 0.025], [0, p, hp + 0.025]], WIRE);
      if (i > 0) { f.box(-0.13, 0.13, p - 0.13, p + 0.13, hp - 0.4, hp - 0.06, RED); f.poly([[0, p - 0.03, hp - 0.56], [0, p + 0.03, hp - 0.56], [0, p + 0.03, hp - 0.4], [0, p - 0.03, hp - 0.4]], GOLD); }
    }
  }
  // the Kapit Hotel: on each upper storey of each lot a pink panel over the wall beside one window, and a brown ledge
  // along each floor line
  for (const b of data.buildings) {
    if (b.id !== CT_KAPIT || !b.a) continue;
    const ring = b.r[0].map((v) => v / QUANT), n = ring.length / 2;
    let ground = 0;
    for (let i = 0; i < n; i++) ground += H(ring[i * 2], ring[i * 2 + 1]);
    ground /= n;
    const top = ground + b.h / QUANT, levels = Math.max(1, (b.a.lv || 2) - 1), y0 = ground + BEAM_TOP, sh = (top - y0) / levels;
    for (const edge of b.a.f) {
      if (!ctKapitFront(b.id, edge)) continue;
      const j = (edge + 1) % n, ax = ring[edge * 2], az = ring[edge * 2 + 1], len = Math.hypot(ring[j * 2] - ax, ring[j * 2 + 1] - az);
      const ex = (ring[j * 2] - ax) / len, ez = (ring[j * 2 + 1] - az) / len, [nx, nz] = edgeOutward(ring, edge), { n: units, w } = unitsAlong(len);
      // a frame on the wall line: a along the edge, b outwards
      const f = new Fr(solid, ax, 0, az, ex, ez);
      const out = (b2: number) => b2 * (nx * -ez + nz * ex); // Fr's +b is (-tz, tx): signed so that positive is outwards
      for (let l = 0; l < levels; l++) {
        const yb = y0 + sh * l;
        f.box(0.05, len - 0.05, Math.min(out(0), out(0.2)), Math.max(out(0), out(0.2)), yb - 0.06, yb + 0.24, LEDGE);
        for (let u = 0; u < units; u++) {
          // the casement tile has two windows; the panel covers the one on the right and the wall round it
          const a0 = (u + 0.52) * w, a1 = (u + 0.93) * w, o = out(0.045);
          f.poly([[a0, o, yb + sh * 0.2], [a1, o, yb + sh * 0.2], [a1, o, yb + sh * 0.78], [a0, o, yb + sh * 0.78]], PINK);
        }
      }
    }
  }
}
