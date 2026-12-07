// Sri Srinivasagar Kaliamman Temple, Jalan Ban Hock - procedural model (street fix round 2, place 14).
// Mapped (OSM way 269783494): the temple's footprint; way 1415533933: the footway from the street to its east side.
// VERIFIED FORM from one photograph (east-ban-hock-07; district/temples.ts says what it shows): the street wall of
// maroon piers and cream panels with the orange name board beside the gate, the lion, the arched grille and the globe
// lamp on it; a stone tower of three diminishing tiers, a domed shrine, a taller many-coloured tower behind, an open
// hall under a curved metal roof. APPROXIMATE: every measure and where each part stands (read off that one frame).
// The towers' sculpture is not reproduced: plain blocks stand for the figures.
import type * as THREE from 'three';
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { CHUNK_SIZE } from '../config.ts';
import { KALI, kaliWallRuns } from '../district/temples.ts';
import { Model, col, findBuilding, fitFootprint, ringLocal, windowRing, type V3 } from './kit.ts';

const MAROON = col(0x5e2a28), CREAM = col(0xe3d3b4), ORANGE = col(0xd4622a), ORANGE_DARK = col(0x94461f);
const BUFF = col(0xd9a46c), BUFF_2 = col(0xc38a55), BUFF_LIGHT = col(0xe6c18e), STEEL = col(0x8d9498), METAL = col(0x8f979c);
const PAVE = col(0xb7b1a4), DARK = col(0x3b3632), GOLD = col(0xd9b23c), LAMP = col(0xece8dc), WHITE = col(0xe9e6dc), ROOF = col(0xc9b48f);
const TIERS = [0x7d9db3, 0xbf7a70, 0x86a886, 0xd2b878, 0xb088a0].map(col);

/** Diminishing square tiers stacked from y0, each on a cornice slab; returns the top. `figures` adds three blocks a face. */
function tiered(m: Model, y0: number, sizes: [number, number][], colour: (i: number) => THREE.Color, cornice: THREE.Color, figures: boolean): number {
  let y = y0;
  sizes.forEach(([s, h], i) => {
    const r = s / 2;
    m.box(-r - 0.28, r + 0.28, -r - 0.28, r + 0.28, y, y + 0.22, cornice);
    m.box(-r, r, -r, r, y + 0.22, y + h, colour(i));
    if (figures) for (const k of [-1, 0, 1]) {
      const p = k * r * 0.6, w = 0.2, d = 0.17, f0 = y + 0.38, f1 = y + h - 0.3;
      m.box(p - w, p + w, r, r + d, f0, f1, BUFF_2);
      m.box(p - w, p + w, -r - d, -r, f0, f1, BUFF_2);
      m.box(r, r + d, p - w, p + w, f0, f1, BUFF_2);
      m.box(-r - d, -r, p - w, p + w, f0, f1, BUFF_2);
    }
    y += h;
  });
  return y;
}

/** A bulb dome of radius r standing on y, with a gold finial; returns its top. */
function dome(m: Model, y: number, r: number, h: number, c: THREE.Color): number {
  m.lathe(0, 0, [[r * 0.9, y], [r, y + h * 0.2], [r * 0.92, y + h * 0.45], [r * 0.62, y + h * 0.7], [r * 0.25, y + h * 0.86], [0.09, y + h * 0.92]], 8, c);
  m.lathe(0, 0, [[0.09, y + h * 0.92], [0.16, y + h * 1.02], [0.05, y + h * 1.12], [0, y + h * 1.22]], 5, GOLD);
  return y + h * 1.22;
}

export const buildKaliamman: LandmarkBuilder = ({ data, ctx }) => {
  const b = findBuilding(data, [KALI.way]);
  if (!b) return null;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  const H = (x: number, z: number) => ctx.height.sample(x, z);
  const m = new Model();
  const hh = KALI.h;

  // The street wall: a gate pier, then bays of a maroon plinth, a cream panel and a maroon rail between piers.
  for (const r of kaliWallRuns()) {
    m.frame({ cx: r.x - ox, cz: r.z - oz, ux: r.ux, uz: r.uz });
    const street = r.ux < 0 ? 1 : -1; // the side of b that faces the street (north)
    const G = (a: number) => H(r.x + r.ux * a, r.z + r.uz * a);
    const n = Math.max(1, Math.round(r.len / KALI.bay)), bay = r.len / n, g0 = G(0);
    m.box(-0.3, 0.3, -0.3, 0.3, g0 - 0.2, g0 + hh.gatePier, MAROON);
    m.box(-0.37, 0.37, -0.37, 0.37, g0 + hh.gatePier, g0 + hh.gatePier + 0.12, MAROON);
    for (let i = 0; i < n; i++) {
      const a0 = i * bay + (i === 0 ? 0.3 : 0.2), a1 = (i + 1) * bay - 0.2, g = G((i + 0.5) * bay), board = r.board && i === 0;
      m.box(a0, a1, -0.1, 0.1, g - 0.2, g + hh.plinth, MAROON);
      m.box(a0, a1, -0.08, 0.08, g + hh.plinth, g + hh.panel, board ? ORANGE : CREAM, null);
      m.box(a0, a1, -0.1, 0.1, g + hh.panel, g + hh.rail, MAROON);
      if (board) {
        // the name board: four lines of writing as darker strips (the wording is not reproduced)
        const mid = (a0 + a1) / 2, half = (a1 - a0) / 2 - 0.3;
        [[0.92, 1.5], [0.86, 1.22], [0.6, 0.96], [0.5, 0.72]].forEach(([w, y]) => {
          m.poly([[mid - half * w, g + y, street * 0.09], [mid + half * w, g + y, street * 0.09], [mid + half * w, g + y + 0.14, street * 0.09], [mid - half * w, g + y + 0.14, street * 0.09]], ORANGE_DARK, [mid, g + y, 0]);
        });
      }
      const e = (i + 1) * bay, ge = G(e);
      m.box(e - 0.2, e + 0.2, -0.2, 0.2, ge - 0.2, ge + hh.pier, MAROON);
    }
    if (!r.board) continue;
    // on the wall beside the gate: a globe lamp on a post, a small lion, two arcs of a steel grille
    const top = g0 + hh.rail;
    m.box(0.52, 0.58, -0.03, 0.03, top, top + 0.8, STEEL);
    m.lathe(0.55, 0, [[0, top + 0.78], [0.2, top + 0.88], [0.27, top + 1.05], [0.2, top + 1.22], [0, top + 1.32]], 6, LAMP);
    m.box(1.25, 1.95, -0.14, 0.14, top, top + 0.3, BUFF_LIGHT);
    m.box(1.15, 1.42, -0.13, 0.13, top + 0.24, top + 0.52, BUFF_LIGHT);
    for (const [s, e] of [[2.2, 5.7], [4.7, 8.2]]) {
      const N = 6;
      for (let k = 0; k < N; k++) {
        const p = (t: number): V3 => [s + (e - s) * t, top + Math.sin(Math.PI * t) * 0.62, 0];
        m.tube(p(k / N), p((k + 1) / N), 0.028, 0.028, 4, STEEL);
      }
    }
  }

  // The forecourt: paving from the wall to the temple, the stone tower and the hall.
  m.world();
  const px = [939, 949, 959, 968, 977], pz = [617.3, 626, 636, 646];
  for (let i = 0; i < px.length - 1; i++) for (let j = 0; j < pz.length - 1; j++) {
    const c = (x: number, z: number): V3 => [x - ox, H(x, z) + 0.06, z - oz];
    m.poly([c(px[i], pz[j]), c(px[i + 1], pz[j]), c(px[i + 1], pz[j + 1])], PAVE);
    m.poly([c(px[i], pz[j]), c(px[i + 1], pz[j + 1]), c(px[i], pz[j + 1])], PAVE);
  }

  // The open hall: six slim posts, a floor slab, a curved metal roof whose curve faces the street.
  {
    const [x0, x1] = KALI.hall.x, [z0, z1] = KALI.hall.z, g = H((x0 + x1) / 2, (z0 + z1) / 2);
    m.box(x0 - 0.3 - ox, x1 + 0.3 - ox, z0 - 0.3 - oz, z1 + 0.3 - oz, g - 0.2, g + 0.14, PAVE);
    for (const x of [x0, x1]) for (const z of [z0, (z0 + z1) / 2, z1]) m.box(x - 0.08 - ox, x + 0.08 - ox, z - 0.08 - oz, z + 0.08 - oz, g, g + KALI.hall.eave, STEEL);
    const N = 6, w0 = x0 - 0.7, w1 = x1 + 0.7;
    for (let k = 0; k < N; k++) {
      const p = (t: number, z: number): V3 => [w0 + (w1 - w0) * t - ox, g + KALI.hall.eave + Math.sin(Math.PI * t) * (KALI.hall.crown - KALI.hall.eave), z - oz];
      m.poly([p(k / N, z0 - 0.6), p((k + 1) / N, z0 - 0.6), p((k + 1) / N, z1 + 0.6), p(k / N, z1 + 0.6)], METAL);
    }
  }

  // The stone tower: a plain shaft with corner pilasters and a doorway, three tiers with figures, a bulb dome.
  {
    const [tx, tz] = KALI.tower.at, g = H(tx, tz), r = KALI.tower.side / 2;
    m.frame({ cx: tx - ox, cz: tz - oz, ux: 1, uz: 0 });
    m.box(-r - KALI.tower.plinth, r + KALI.tower.plinth, -r - KALI.tower.plinth, r + KALI.tower.plinth, g - 0.3, g + 0.5, BUFF_2);
    m.box(-r, r, -r, r, g + 0.5, g + KALI.tower.shaft, BUFF_LIGHT);
    for (const a of [-r, r]) for (const bb of [-r, r]) m.box(a - 0.2, a + 0.2, bb - 0.2, bb + 0.2, g + 0.5, g + KALI.tower.shaft, BUFF);
    m.poly([[-0.7, g + 0.5, -r - 0.03], [0.7, g + 0.5, -r - 0.03], [0.7, g + 2.9, -r - 0.03], [-0.7, g + 2.9, -r - 0.03]], DARK, [0, g + 1, 0]);
    const y = tiered(m, g + KALI.tower.shaft, KALI.tower.tiers, () => BUFF, BUFF_LIGHT, true);
    m.box(-0.9, 0.9, -0.9, 0.9, y, y + 0.25, BUFF_LIGHT);
    dome(m, y + 0.25, 1.0, KALI.tower.cap / 1.22, BUFF);
  }

  // The temple on its mapped footprint, +a towards the street: a plain hall, a porch, the domed shrine, the coloured tower.
  const fp = fitFootprint(b, data, ctx);
  const flip = (KALI.footway[0] - ox - fp.cx) * fp.ux + (KALI.footway[1] - oz - fp.cz) * fp.uz < 0;
  const F = flip ? { ...fp, ux: -fp.ux, uz: -fp.uz, vx: -fp.vx, vz: -fp.vz } : fp;
  const east = -F.uz > 0 ? 1 : -1; // the sign of b that points east
  const loc = ringLocal(F), g = fp.gMin, gTop = Math.max(g, fp.gMean), top = gTop + KALI.body, L = fp.L;
  m.frame(F);
  m.walls(loc, g - 0.3, top, BUFF_LIGHT);
  m.walls(loc, g - 0.3, gTop + 0.7, BUFF);
  m.cap(loc, [], top, ROOF);
  m.crenels(loc, top, 0.35, BUFF, 2.2, 0.3);
  windowRing(m, loc, gTop + 1.2, gTop + 2.9, 3.6, 1.0, DARK);
  m.box(L / 2, L / 2 + 2.2, -2.7, 2.7, top - 1.0, top - 0.7, BUFF);
  for (const bb of [-2.4, 2.4]) m.lathe(L / 2 + 1.9, bb, [[0.2, gTop - 0.2], [0.17, top - 1.0]], 6, BUFF_LIGHT);
  m.poly([[L / 2 + 0.04, gTop, -1.0], [L / 2 + 0.04, gTop, 1.0], [L / 2 + 0.04, gTop + 2.6, 1.0], [L / 2 + 0.04, gTop + 2.6, -1.0]], DARK, [0, gTop + 1, 0]);
  const at = (a: number, e: number) => ({ cx: F.cx + a * F.ux - e * east * F.uz, cz: F.cz + a * F.uz + e * east * F.ux, ux: F.ux, uz: F.uz });
  {
    const D = KALI.dome, r = D.side / 2;
    m.frame(at(D.a, D.e));
    const y = tiered(m, top, [[D.side, 1.7], [D.side - 0.9, 0.8]], () => BUFF, BUFF_LIGHT, true);
    dome(m, y, r * 1.05, (D.top - (y - gTop)) / 1.22, BUFF);
  }
  {
    const T = KALI.coloured;
    m.frame(at(T.a, T.e));
    const y = tiered(m, top, T.sides.map((s): [number, number] => [s, T.tier]), (i) => TIERS[i % TIERS.length], WHITE, false);
    m.box(-0.9, 0.9, -0.55, 0.55, y, y + 0.7, GOLD);
    m.lathe(0, 0, [[0.5, y + 0.7], [0.28, y + 1.0], [0, y + 1.3]], 6, GOLD);
  }
  return m.mesh(ctx, 'kaliamman');
};
