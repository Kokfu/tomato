// Street fix round 2, place 14 (temples.ts says what and why): Lim Fah San Temple's gate over the service road's short
// leg off Jalan Tabuan, and the compound wall with its tile ridge and the low fret fence between the street and that road.
// Vertex colours into the chunk's structure mesh: no new material, texture or draw call. The gate is drawn at every
// detail level; the wall and the fence in near chunks only. (The Kaliamman temple is a landmark model: landmarks/kaliamman.ts.)
import * as THREE from 'three';
import { CHUNK_SIZE } from '../config.ts';
import type { GeoBuf } from '../Materials.ts';
import { Fr } from './PadunganStreetMesh.ts';
import { LFS, LFS_LAMPS, lfsBays, lfsGate, lfsLamps, tmEnabled } from './temples.ts';

const C = (hex: number) => new THREE.Color(hex);
const RED = C(0xa8322a), RED_DARK = C(0x7a2a25), CREAM = C(0xe6dcc4), YELLOW = C(0xdcb23a), TILE = C(0xb2603a), TILE_DARK = C(0x8f4a2c);
const POLE = C(0x6d7275), LAMP_HEAD = C(0x3b3f42);
const TEAL = C(0x2f7f86), LANTERN = C(0xb02a24), MAROON = C(0x7a3030), WASH_YELLOW = C(0xd9d48c), WASH_GREEN = C(0xc3d79c), GRILLE = C(0x8f9690);

/** A tiled roof over a..-a, b..-b: two slopes, gable ends, a yellow eave edge, a ridge, upturned corner tips. */
function roof(f: Fr, half: number, depth: number, eave: number, ridge: number): void {
  const r = half - 0.5;
  for (const s of [-1, 1]) {
    f.poly([[-half, s * depth, eave], [half, s * depth, eave], [r, 0, ridge], [-r, 0, ridge]], TILE);
    f.poly([[-half, s * depth, eave - 0.14], [half, s * depth, eave - 0.14], [half, s * depth, eave], [-half, s * depth, eave]], YELLOW);
    f.poly([[s * half, -depth, eave], [s * half, depth, eave], [s * r, 0, ridge]], TILE_DARK);
    for (const e of [-1, 1]) f.poly([[e * (half - 1.3), s * depth, eave], [e * half, s * depth, eave], [e * (half + 0.75), s * (depth + 0.3), eave + 0.6]], TILE);
  }
  f.box(-r - 0.1, r + 0.1, -0.1, 0.1, ridge - 0.08, ridge + 0.16, YELLOW);
}

function buildGate(solid: GeoBuf, ox: number, oz: number, H: (lx: number, lz: number) => number): void {
  const G = LFS.gate, c = lfsGate(), lx = c.x - ox, lz = c.z - oz, f = new Fr(solid, lx, H(lx, lz), lz, c.tx, c.tz), k = G.col / 2;
  // each pier: two red columns on cream plinths, a fret panel between them
  for (const s of [-1, 1]) {
    const lo = G.span, hi = G.span + G.pair;
    for (const a of [s * lo, s * hi]) { f.box(a - 0.34, a + 0.34, -0.34, 0.34, -0.2, 0.55, CREAM); f.box(a - k, a + k, -k, k, 0.55, G.beam, RED); }
    const a0 = s > 0 ? lo + k : -hi + k, a1 = s > 0 ? hi - k : -lo - k;
    f.box(a0, a1, -0.09, 0.09, -0.2, 0.55, CREAM);
    f.box(a0, a1, -0.06, 0.06, 0.55, 1.8, RED_DARK);
    for (const b of [-0.075, 0.075]) {
      f.poly([[a0 + 0.08, b, 0.72], [a1 - 0.08, b, 0.72], [a1 - 0.08, b, 1.64], [a0 + 0.08, b, 1.64]], YELLOW);
      f.poly([[a0 + 0.17, b * 1.2, 0.84], [a1 - 0.17, b * 1.2, 0.84], [a1 - 0.17, b * 1.2, 1.52], [a0 + 0.17, b * 1.2, 1.52]], RED_DARK);
      f.poly([[a0 + 0.26, b * 1.4, 1.0], [a1 - 0.26, b * 1.4, 1.0], [a1 - 0.26, b * 1.4, 1.36], [a0 + 0.26, b * 1.4, 1.36]], YELLOW);
    }
  }
  // the lower beam and roof, two lanterns under the beam
  f.box(-G.half1 + 1.0, G.half1 - 1.0, -0.28, 0.28, G.beam, G.beam + 0.42, RED_DARK);
  roof(f, G.half1, G.depth, G.eave1, G.ridge1);
  for (const a of [-1.5, 1.5]) {
    f.box(a - 0.015, a + 0.015, -0.015, 0.015, G.beam - 0.35, G.beam, RED_DARK);
    f.cyl(a, 0, G.beam - 1.05, G.beam - 0.7, 0.17, 0.3, 6, LANTERN, false);
    f.cyl(a, 0, G.beam - 0.7, G.beam - 0.35, 0.3, 0.17, 6, LANTERN);
  }
  // the upper tier: posts, the name board (three marks stand for its characters), the upper roof
  const up = G.half2 - 1.2;
  for (const a of [-up, up]) f.box(a - 0.16, a + 0.16, -0.16, 0.16, G.ridge1 - 0.6, G.eave2, RED);
  f.box(-up - 0.3, up + 0.3, -0.2, 0.2, G.eave2 - 0.26, G.eave2 + 0.02, RED_DARK);
  const b0 = G.ridge1 + 0.05, b1 = G.eave2 - 0.3;
  f.box(-1.5, 1.5, -0.1, 0.1, b0, b1, YELLOW);
  for (const b of [-0.115, 0.115]) for (const j of [-1, 0, 1]) f.poly([[j * 0.9 - 0.26, b, b0 + 0.12], [j * 0.9 + 0.26, b, b0 + 0.12], [j * 0.9 + 0.26, b, b1 - 0.12], [j * 0.9 - 0.26, b, b1 - 0.12]], RED);
  roof(f, G.half2, G.depth * 0.85, G.eave2, G.ridge2);
  // on the upper ridge: a pearl between two dragons (stepped blocks)
  f.cyl(0, 0, G.ridge2 + 0.16, G.ridge2 + 0.62, 0.2, 0.06, 5, YELLOW);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = s * (0.75 + i * 0.72), up = i % 2 ? 0.12 : 0.34;
    f.box(a - 0.34, a + 0.34, -0.07, 0.07, G.ridge2 + 0.16 + up - 0.12, G.ridge2 + 0.16 + up + 0.16, TEAL);
  }
}

export function buildTemples(data: { cx: number; cz: number }, solid: GeoBuf, H: (lx: number, lz: number) => number, high: boolean): void {
  if (!tmEnabled() || `${data.cx}_${data.cz}` !== LFS.key) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  buildGate(solid, ox, oz, H);
  if (!high) return;
  // the compound wall, bay by bay: a maroon foot, pale yellow, a maroon rail, pale green with a grilled window, a tile ridge
  const g = lfsGate(), W = LFS.wall, h = W.bay / 2 + 0.01, fd = -LFS.fence.front, fh = LFS.fence.h;
  for (const bay of lfsBays()) {
    const lx = bay.x - ox, lz = bay.z - oz, f = new Fr(solid, lx, H(lx, lz), lz, g.tx, g.tz);
    const band = (b: number, h0: number, h1: number, c: THREE.Color, a = h) => f.poly([[-a, b, h0], [a, b, h0], [a, b, h1], [-a, b, h1]], c);
    for (const s of [-1, 1]) {
      band(s * 0.14, -0.2, W.base, MAROON);
      band(s * 0.12, W.base, W.low, WASH_YELLOW);
      band(s * 0.14, W.low, W.rail, MAROON);
      band(s * 0.12, W.rail, W.top, WASH_GREEN);
      band(s * 0.135, W.window[0] - 0.08, W.window[1] + 0.08, MAROON, 0.63);
      band(s * 0.15, W.window[0], W.window[1], GRILLE, 0.55);
      f.poly([[-h, s * 0.5, W.top + 0.04], [h, s * 0.5, W.top + 0.04], [h, 0, W.ridge], [-h, 0, W.ridge]], TILE);
      band(s * 0.5, W.top - 0.07, W.top + 0.04, YELLOW);
    }
    // the fence in front of the wall: red, with a yellow fret on its street face
    if (!bay.fence) continue;
    f.box(-h, h, fd - 0.04, fd + 0.04, -0.1, fh, RED_DARK);
    for (const a of [-h / 2, h / 2]) {
      const q = (w: number, y0: number, y1: number, d: number, c: THREE.Color) => f.poly([[a - w, fd - d, y0], [a + w, fd - d, y0], [a + w, fd - d, y1], [a - w, fd - d, y1]], c);
      q(0.6, 0.14, fh - 0.12, 0.05, YELLOW);
      q(0.48, 0.24, fh - 0.22, 0.06, RED_DARK);
      q(0.3, 0.36, fh - 0.34, 0.07, YELLOW);
    }
  }  lampsAndLanterns(solid, ox, oz, H);
}

/** Street fix round 3, priority 3: the lamp columns with their lanterns and the strings between them (temples.ts lfsLamps). */
function lampsAndLanterns(solid: GeoBuf, ox: number, oz: number, H: (lx: number, lz: number) => number): void {
  const lamps = lfsLamps(), g = lfsGate(), L = LFS_LAMPS;
  const frame = (x: number, z: number): Fr => new Fr(solid, x - ox, H(x - ox, z - oz), z - oz, g.tx, g.tz);
  for (const p of lamps) {
    const f = frame(p.x, p.z);
    f.cyl(0, 0, -0.1, L.h, 0.13, 0.09, 6, POLE);
    f.box(-L.arm, L.arm, -0.05, 0.05, L.h - 0.35, L.h - 0.25, POLE);
    for (const s of [-1, 1]) {
      f.box(s * L.arm - 0.3, s * L.arm + 0.3, -0.16, 0.16, L.h - 0.45, L.h - 0.22, LAMP_HEAD);
      const a = s * (L.arm - 0.15);
      f.box(a - 0.015, a + 0.015, -0.015, 0.015, L.h - 0.75, L.h - 0.45, POLE);
      // three lanterns under the arm's end: a barrel each, wider at its middle
      for (let k = 0; k < 3; k++) {
        const top = L.h - 0.75 - k * 0.62;
        f.cyl(a, 0, top - 0.25, top, 0.3, 0.22, 8, LANTERN);
        f.cyl(a, 0, top - 0.5, top - 0.25, 0.22, 0.3, 8, LANTERN, false);
      }
    }
  }
  // the strings: between neighbouring columns south-east of the gate, a thin cord and a small lantern every `step` metres
  for (let i = 0; i + 1 < lamps.length; i++) {
    const p = lamps[i], q = lamps[i + 1];
    if (p.s < 0) continue;
    const f = frame(p.x, p.z), D = q.s - p.s, dh = H(q.x - ox, q.z - oz) - f.y, n = Math.round(D / L.step);
    for (const [k, sag] of L.sags.entries()) {
      const b = k ? 0.12 : -0.12, top = L.h - 0.3 - k * 0.5;
      const h = (t: number): number => top + dh * t - sag * 4 * t * (1 - t);
      for (let j = 0; j < n; j++) {
        const t0 = j / n, t1 = (j + 1) / n, a0 = D * t0, a1 = D * t1;
        f.poly([[a0, b, h(t0)], [a1, b, h(t1)], [a1, b, h(t1) - 0.03], [a0, b, h(t0) - 0.03]], LAMP_HEAD);
        if (j > 0) f.cyl(a0, b, h(t0) - 0.24, h(t0) - 0.03, 0.1, 0.1, 4, LANTERN, false);
      }
    }
  }
}
