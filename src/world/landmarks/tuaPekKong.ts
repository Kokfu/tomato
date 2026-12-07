// Tua Pek Kong Temple (Siew San Teng) - APPROXIMATE procedural model.
// Mapped (OSM way 269781302): the temple plot (tagged amenity=place_of_worship; no separate
// building outline exists in OSM, so the data pipeline uses the plot as an approximate footprint).
// Approximated: everything else - terrace, main hall behind an open front pavilion, curved tiled
// roofs with upturned ridges, red columns, colours. The front is the end that faces the river.
import * as THREE from 'three';
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { Model, col, findBuilding, fitFootprint, towardWater, windowRow, type V3 } from './kit.ts';
import { CHUNK_SIZE } from '../config.ts';
import { elEnabled } from '../district/eastLeftovers.ts';
import { TA_TEMPLE, taDragonWave, taDragons, taEnabled, taFlags, taHash, taWall, type TaWall } from '../district/tunkuAbdulRahman.ts';

export const TUA_PEK_KONG_BUILDING = 269781302;

// Street fix 13: the wall's colours, greyed (saturated ones read as a toy).
const WALL_RED = col(0xa3352c), WALL_COURSE = col(0x8d8a80), WALL_BLUE = col(0x5c86ab), WALL_WHITE = col(0xdcdfd8), WALL_CLOUD = col(0xb9cbd6);
const WALL_GOLD = col(0xc9a136), WALL_GOLD_2 = col(0xab8229), WALL_GREEN = col(0x3f8650), WALL_GREEN_2 = col(0x2f6c41);
const BALUSTER = col(0xa6a49b), BALUSTER_LIGHT = col(0xc2c0b6), POLE = col(0x6a5a44), FLAG_YELLOW = col(0xd3a62c);

const STONE = col(0xbdb6a8);
const RED = col(0xb5302a);
const RED_DARK = col(0x8e2420);
const CREAM = col(0xefe2c4);
const TILE = col(0xb65a30);
const TILE_2 = col(0xa24e2a);
const RIDGE = col(0x2f7358);
const GOLD = col(0xd9b23c);
const DARK = col(0x33211c);

/**
 * Curved Chinese roof. The ridge runs along local b (parallel to the facade), centred on
 * (ca, cb). halfS = half ridge length, halfT = half span across the ridge (both to the walls).
 */
function curvedRoof(m: Model, ca: number, cb: number, halfS: number, halfT: number, yEave: number, rise: number, over: number, gable: THREE.Color, tiles: [THREE.Color, THREE.Color] = [TILE, TILE_2]): void {
  const N = 8;
  const S = halfS + over, T = halfT + over;
  const line = (u: number, tt: number): V3 => {
    // tt: -1 eave, -0.5 mid, 0 ridge, 0.5 mid, 1 eave
    const curl = Math.abs(u) ** 2.4;
    const at = Math.abs(tt);
    const y = at < 0.01 ? yEave + rise + curl * rise * 0.42 : at < 0.75 ? yEave + rise * 0.36 + curl * rise * 0.3 : yEave - 0.25 + curl * rise * 0.38;
    return [ca + tt * T, y, cb + u * S];
  };
  const ts = [-1, -0.5, 0, 0.5, 1];
  for (let i = 0; i < N; i++) {
    const u0 = -1 + (2 * i) / N, u1 = -1 + (2 * (i + 1)) / N;
    const ref: V3 = [ca, yEave - 2, cb + ((u0 + u1) / 2) * S];
    for (let k = 0; k < 4; k++) {
      const c = (i + k) % 2 ? tiles[0] : tiles[1];
      const p00 = line(u0, ts[k]), p01 = line(u1, ts[k]), p10 = line(u0, ts[k + 1]), p11 = line(u1, ts[k + 1]);
      m.poly([p00, p01, p11], c, ref);
      m.poly([p00, p11, p10], c, ref);
    }
    // ridge beam
    const r0 = line(u0, 0), r1 = line(u1, 0);
    m.poly([[r0[0] - 0.22, r0[1] - 0.05, r0[2]], [r1[0] - 0.22, r1[1] - 0.05, r1[2]], [r1[0], r1[1] + 0.55, r1[2]], [r0[0], r0[1] + 0.55, r0[2]]], RIDGE, ref);
    m.poly([[r0[0] + 0.22, r0[1] - 0.05, r0[2]], [r1[0] + 0.22, r1[1] - 0.05, r1[2]], [r1[0], r1[1] + 0.55, r1[2]], [r0[0], r0[1] + 0.55, r0[2]]], RIDGE, ref);
  }
  for (const u of [-1, 1]) {
    // gable wall under the roof end, and the upswept ridge tip
    const gu = (halfS / S) * u;
    const pts = ts.map((t) => { const p = line(gu, t * (halfT / T)); return [p[0], p[1] - 0.05, p[2]] as V3; });
    m.poly([[ca - halfT, yEave - 0.3, cb + gu * S], pts[1], pts[2], pts[3], [ca + halfT, yEave - 0.3, cb + gu * S]], gable, [ca, yEave, cb]);
    const tip = line(u, 0);
    m.tube([tip[0], tip[1] + 0.3, tip[2] - u * 0.3], [tip[0], tip[1] + 1.5, tip[2] + u * 0.9], 0.2, 0, 4, GOLD);
  }
  // central ridge ornament
  const mid = line(0, 0);
  m.lathe(mid[0], mid[2], [[0.32, mid[1] + 0.5], [0.42, mid[1] + 0.85], [0, mid[1] + 1.5]], 6, GOLD);
}

/**
 * Street fix 13: the temple's wall along its two street sides and round its north corner (district/tunkuAbdulRahman.ts):
 * a red base, the band of relief (dragons in gold and green over white wave crests on blue, by rule), a coping, the grey
 * stone balustrade, pennants on poles, a pillar at the wall's west end. The model is in the chunk's own frame here.
 */
function templeWall(m: Model, wall: TaWall, ox: number, oz: number, g: number, floor: number): void {
  const T = TA_TEMPLE, band = T.floor - T.base, y0 = floor - band, dragons = taDragons(wall.length), flags = taFlags(wall.length);
  const P = wall.path;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i], p1 = P[i + 1], len = p1.u - p0.u, tx = (p1.x - p0.x) / len, tz = (p1.z - p0.z) / len;
    // a along the wall, b across it; `out` is the b side that faces the street
    const out = -tz * (p0.nx + p1.nx) + tx * (p0.nz + p1.nz) > 0 ? 1 : -1;
    m.frame({ cx: p0.x - ox, cz: p0.z - oz, ux: tx, uz: tz });
    const face = (a0: number, a1: number, h0: number, h1: number, off: number, c: THREE.Color) => m.poly([[a0, h0, out * off], [a1, h0, out * off], [a1, h1, out * off], [a0, h1, out * off]], c, [(a0 + a1) / 2, (h0 + h1) / 2, -out]);
    const shape = (pts: [number, number][], off: number, c: THREE.Color) => m.poly(pts.map(([a, v]): V3 => [a, y0 + v * band, out * off]), c, [pts[0][0], y0, -out]);
    face(0, len, g - 0.6, y0, 0.03, WALL_RED);
    face(0, len, y0 - 0.1, y0, 0.05, WALL_COURSE);
    face(0, len, y0, floor, 0.03, WALL_BLUE);
    m.box(0, len, out > 0 ? -0.1 : -0.12, out > 0 ? 0.12 : 0.1, floor, floor + 0.1, BALUSTER_LIGHT);
    // white wave crests along the band's foot, pale clouds under its top
    for (let u = Math.ceil(p0.u / 0.62) * 0.62; u < p1.u; u += 0.62) {
      const a = u - p0.u, k = Math.round(u / 0.62), h = 0.2 + 0.1 * taHash(k, 5);
      shape([[a - 0.3, 0], [a + 0.3, 0], [a + 0.13, h], [a - 0.13, h]], 0.045, WALL_WHITE);
      if (k % 4 === 1) shape([[a - 0.34, 0.86], [a + 0.34, 0.86], [a + 0.2, 0.95], [a - 0.2, 0.95]], 0.045, WALL_CLOUD);
    }
    // the dragons: a wavy body of short pieces, thin at the tail, a head with horns at the leading end
    for (const [k, d] of dragons.entries()) {
      const n = Math.max(4, Math.round((d.u1 - d.u0) / 0.4)), c = d.gold ? [WALL_GOLD, WALL_GOLD_2] : [WALL_GREEN, WALL_GREEN_2], spike = d.gold ? WALL_GREEN : WALL_GOLD;
      const at = (j: number): [number, number, number] => { const t = j / n, tt = d.flip ? 1 - t : t; return [d.u0 + (d.u1 - d.u0) * t - p0.u, taDragonWave(tt, k), 0.05 + 0.1 * Math.sin(Math.PI * Math.min(1, tt * 1.15))]; };
      for (let j = 0; j < n; j++) {
        const [a0, v0, w0] = at(j), [a1, v1, w1] = at(j + 1), mid = (a0 + a1) / 2;
        if (mid < 0 || mid >= len) continue;
        shape([[a0, v0 - w0], [a1, v1 - w1], [a1, v1 + w1], [a0, v0 + w0]], 0.06, c[j % 2]);
        if (j % 3 === 1) shape([[a0, v0 + w0], [a1, v1 + w1], [mid, (v0 + v1) / 2 + Math.max(w0, w1) + 0.09]], 0.065, spike);
      }
      const [ha, hv] = at(d.flip ? 0 : n), dir = d.flip ? -1 : 1;
      if (ha >= 0 && ha < len) {
        shape([[ha - 0.12 * dir, hv - 0.2], [ha + 0.3 * dir, hv - 0.12], [ha + 0.46 * dir, hv + 0.02], [ha + 0.26 * dir, hv + 0.2], [ha - 0.12 * dir, hv + 0.22]], 0.07, c[0]);
        shape([[ha + 0.02 * dir, hv + 0.2], [ha + 0.2 * dir, hv + 0.2], [ha - 0.08 * dir, hv + 0.4]], 0.075, spike);
        shape([[ha + 0.3 * dir, hv - 0.1], [ha + 0.46 * dir, hv - 0.02], [ha + 0.58 * dir, hv - 0.16]], 0.075, WALL_RED);
      }
    }
    // the balustrade: posts with a cap, panels with a lighter field, a rail
    const nPan = Math.max(1, Math.round(len / 1.7)), pl = len / nPan;
    for (let k = 0; k < nPan; k++) {
      const a = k * pl;
      m.box(a - 0.12, a + 0.12, -0.12, 0.12, floor + 0.1, floor + T.rail + 0.1, BALUSTER);
      m.box(a - 0.15, a + 0.15, -0.15, 0.15, floor + T.rail + 0.1, floor + T.rail + 0.2, BALUSTER_LIGHT);
      m.box(a + 0.12, a + pl - 0.12, -0.07, 0.07, floor + 0.1, floor + T.rail - 0.08, BALUSTER);
      face(a + 0.3, a + pl - 0.3, floor + 0.26, floor + T.rail - 0.24, 0.078, BALUSTER_LIGHT);
      m.box(a + 0.12, a + pl - 0.12, -0.1, 0.1, floor + T.rail - 0.08, floor + T.rail + 0.02, BALUSTER_LIGHT);
    }
    // pennants: a pole leaning out over the street, a long triangle in yellow or red with a border
    for (const [k, f] of flags.entries()) {
      const a = f.u - p0.u;
      if (a < 0 || a >= len) continue;
      const lean = 0.55 + 0.25 * taHash(k, 3), top = floor + 4.1 + 0.5 * taHash(k, 9), dir = k % 2 ? 1 : -1;
      m.tube([a, floor + 0.2, out * 0.2], [a, top, out * (0.2 + lean)], 0.04, 0.03, 4, POLE);
      const at = (h: number): V3 => { const t = (h - floor - 0.2) / (top - floor - 0.2); return [a, h, out * (0.2 + lean * t)]; };
      const hi = at(top - 0.1), lo = at(top - 1.7), tip: V3 = [a + dir * 1.25, top - 1.15, out * (0.2 + lean * 0.8)];
      const c = f.red ? WALL_RED : FLAG_YELLOW, edge = f.red ? FLAG_YELLOW : WALL_RED;
      m.poly([hi, lo, tip], edge);
      // the field: a smaller triangle in the pennant's own plane, a hair off it on each side
      const mix = (wa: number, wb: number, wc: number, s: number): V3 => [hi[0] * wa + lo[0] * wb + tip[0] * wc, hi[1] * wa + lo[1] * wb + tip[1] * wc, hi[2] * wa + lo[2] * wb + tip[2] * wc + s];
      for (const s of [-0.015, 0.015]) m.poly([mix(0.78, 0.11, 0.11, s), mix(0.11, 0.78, 0.11, s), mix(0.16, 0.16, 0.68, s)], c, [a, top - 1, hi[2] - s * 50]);
    }
  }
  // the pillar that ends the wall at the plot's west corner
  const e = P[P.length - 1];
  m.world();
  m.box(e.x - ox - 0.4, e.x - ox + 0.4, e.z - oz - 0.4, e.z - oz + 0.4, g - 0.6, floor + T.rail + 0.35, BALUSTER);
  m.box(e.x - ox - 0.48, e.x - ox + 0.48, e.z - oz - 0.48, e.z - oz + 0.48, floor + T.rail + 0.35, floor + T.rail + 0.5, BALUSTER_LIGHT);
}

export const buildTuaPekKong: LandmarkBuilder = ({ data, ctx }) => {
  const b = findBuilding(data, [TUA_PEK_KONG_BUILDING]);
  if (!b) return null;
  const fp = fitFootprint(b, data, ctx);
  // Front = the short end facing the river (falls back to +a).
  const front = towardWater(fp, data, ctx);
  const flip = front && front[0] < 0;
  const L = fp.L, W = fp.W;
  const g = fp.gMin, gTop = Math.max(g, fp.gMean);
  // Street fix 13 (district/tunkuAbdulRahman.ts): the temple stands above the street behind its wall of relief.
  const ta = taEnabled() && `${data.cx}_${data.cz}` === TA_TEMPLE.key;
  const floor = gTop + (ta ? TA_TEMPLE.floor : 1.0);
  let mu = flip ? { cx: fp.cx, cz: fp.cz, ux: -fp.ux, uz: -fp.uz } : { cx: fp.cx, cz: fp.cz, ux: fp.ux, uz: fp.uz };
  const m = new Model().frame(mu);

  let sideSW = 1;
  if (ta) {
    const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, wall = taWall(), T = TA_TEMPLE;
    // the front is the end that faces the junction (D-A), whatever the river test said
    const fx = (T.D[0] + T.A[0]) / 2 - ox - fp.cx, fz = (T.D[1] + T.A[1]) / 2 - oz - fp.cz;
    if (mu.ux * fx + mu.uz * fz < 0) mu = { cx: fp.cx, cz: fp.cz, ux: -mu.ux, uz: -mu.uz };
    const sSW = -mu.uz * wall.e1[0] + mu.ux * wall.e1[1] > 0 ? 1 : -1; // the b side of the plot's south-west side
    sideSW = sSW;
    // the terrace: the plot, out to the wall's face on its two street sides, with the round corner
    m.world();
    const ring = wall.ring.map((v, i) => v - (i % 2 ? oz : ox));
    m.walls(ring, g - 0.6, floor, STONE);
    m.cap(ring, [], floor, STONE);
    templeWall(m, wall, ox, oz, g, floor);
    // the stair on the south-west side, down towards the mapped footway
    const foot = ctx.height.sample(wall.stair.x + wall.stair.ox * T.steps * T.run, wall.stair.z + wall.stair.oz * T.steps * T.run);
    m.frame({ cx: wall.stair.x - ox, cz: wall.stair.z - oz, ux: wall.stair.ox, uz: wall.stair.oz });
    const rise = (floor - foot) / T.steps;
    for (let k = 0; k < T.steps; k++) m.box(k * T.run, (k + 1) * T.run, -T.stairW / 2, T.stairW / 2, g - 0.6, floor - (k + 1) * rise, STONE);
    for (const s of [-1, 1]) m.box(0, T.steps * T.run + 0.3, s * (T.stairW / 2 + 0.25) - 0.25, s * (T.stairW / 2 + 0.25) + 0.25, g - 0.6, floor + 0.9 - rise * T.steps * 0.5, CREAM);
    m.frame(mu);
    // the cream parapet stays on the south-west side, open at the stair
    const b0 = sSW * (W / 2) - (sSW > 0 ? 0.3 : 0), b1 = b0 + 0.3, sa = L / 2 - T.stairAt;
    m.box(-L / 2, sa - T.stairW / 2 - 0.5, b0, b1, floor, floor + 0.9, CREAM);
    m.box(sa + T.stairW / 2 + 0.5, L / 2, b0, b1, floor, floor + 0.9, CREAM);
  } else {
    // Terrace filling the mapped plot, with front steps.
    m.box(-L / 2, L / 2 - 2.4, -W / 2, W / 2, g - 0.6, floor, STONE);
    m.box(L / 2 - 2.4, L / 2, -W / 2, -W * 0.22, g - 0.6, floor, STONE);
    m.box(L / 2 - 2.4, L / 2, W * 0.22, W / 2, g - 0.6, floor, STONE);
    for (let i = 0; i < 3; i++) m.box(L / 2 - 2.4 + i * 0.8, L / 2 - 1.6 + i * 0.8, -W * 0.22, W * 0.22, g - 0.6, floor - (i + 1) * (floor - gTop) * 0.25, STONE);
    m.box(L / 2 - 0.3, L / 2, -W / 2, -W * 0.22, floor, floor + 0.9, CREAM);
    m.box(L / 2 - 0.3, L / 2, W * 0.22, W / 2, floor, floor + 0.9, CREAM);
    for (const s of [-1, 1]) m.box(-L / 2, L / 2 - 0.3, s * (W / 2) - (s > 0 ? 0.3 : 0), s * (W / 2) + (s > 0 ? 0 : 0.3), floor, floor + 0.9, CREAM);
  }

  // Street fix round 3, priority 3: the temple's own buildings at the photographs' scale (templeHalls, below).
  if (ta && elEnabled()) {
    templeHalls(m, L, W, floor, sideSW);
    return m.mesh(ctx, 'tua-pek-kong');
  }

  // Main hall (rear).
  const hA0 = -L / 2 + 1.6, hA1 = L * 0.1, hB = W / 2 - 2.2;
  const hallEave = floor + 4.6;
  m.box(hA0, hA1, -hB, hB, floor, hallEave, RED, null);
  m.box(hA0 - 0.05, hA1 + 0.05, -hB - 0.05, hB + 0.05, floor, floor + 1.0, CREAM, null);
  const hallMid: [number, number] = [(hA0 + hA1) / 2, 0];
  windowRow(m, hA1, -hB, hA1, hB, floor + 0.2, floor + 3.3, (2 * hB) / 3, 1.9, DARK, hallMid);
  windowRow(m, hA0, -hB, hA1, -hB, floor + 1.6, floor + 3.2, 3.4, 1.3, DARK, hallMid);
  windowRow(m, hA0, hB, hA1, hB, floor + 1.6, floor + 3.2, 3.4, 1.3, DARK, hallMid);
  curvedRoof(m, (hA0 + hA1) / 2, 0, hB, (hA1 - hA0) / 2, hallEave, 3.3, 1.5, RED);

  // Open front pavilion with a two-tier roof.
  const pA0 = hA1 + 0.6, pA1 = L / 2 - 3.4, pB = W / 2 - 3.6;
  const pavEave = floor + 5.0;
  for (const a of [pA0 + 0.4, pA1 - 0.4]) for (const bb of [-pB + 0.4, -pB / 3, pB / 3, pB - 0.4]) m.lathe(a, bb, [[0.3, floor], [0.26, pavEave + 0.2]], 6, RED);
  m.box(pA0, pA1, -pB, pB, pavEave - 0.5, pavEave, RED_DARK, null, true);
  curvedRoof(m, (pA0 + pA1) / 2, 0, pB, (pA1 - pA0) / 2, pavEave, 2.0, 1.5, RED_DARK);
  const uA = (pA1 - pA0) * 0.27, uB = pB * 0.62, pc = (pA0 + pA1) / 2;
  m.box(pc - uA, pc + uA, -uB, uB, pavEave + 1.0, pavEave + 3.0, RED, null);
  windowRow(m, pc + uA, -uB, pc + uA, uB, pavEave + 1.9, pavEave + 2.7, 1.6, 1.0, GOLD, [pc, 0]);
  curvedRoof(m, pc, 0, uB, uA, pavEave + 3.0, 2.3, 1.3, RED_DARK);
  return m.mesh(ctx, 'tua-pek-kong');
};

// ---- street fix round 3, priority 3 (tunku-abdul-rahman/GAPS.md row 10): the temple's own buildings ----
// VERIFIED FORM (east-tunku-abdul-rahman-04, -05; Mapillary, filipb, 2024-09-26, CC BY-SA 4.0): from the street the
// temple is low behind its balustrade: a red hall whose dark tiled roof, edged in green, rises about 4 m above the
// terrace, swallowtail ridge ends and figures on the ridge; a second red hall beside and behind it; a small red
// pagoda of two six-sided tiers with dark roofs edged in green and a gold finial, as high as the hall's ridge.
// APPROXIMATE: every measure (read off -04 against the wall's 3.4 m), where each building stands on the plot (no
// outline of its own is mapped), the number of tiers, the ridge figures (gold and green strokes, not a copy).
const HALL_TILE = col(0x5c4e47), HALL_TILE_2 = col(0x574a43), HALL_EDGE = col(0x3f7a55);

/** Model frame: a along the plot (+a the junction end), b across; `sw` the b side of the plot's south-west side. */
export function templeHalls(m: Model, L: number, W: number, floor: number, sw: number): void {
  // the main hall: 7.5 m across, 8 m deep, 7 m back from the junction end; a porch in front of it
  const hB = W / 2 - 4, hA1 = L / 2 - 7, hA0 = hA1 - 8, eave = floor + 3.0;
  m.box(hA0, hA1, -hB, hB, floor, eave, RED, null);
  m.box(hA0 - 0.05, hA1 + 0.05, -hB - 0.05, hB + 0.05, floor, floor + 0.6, CREAM, null);
  const mid: [number, number] = [(hA0 + hA1) / 2, 0];
  windowRow(m, hA1, -hB, hA1, hB, floor + 0.2, floor + 2.5, (2 * hB) / 3, 1.6, DARK, mid);
  curvedRoof(m, (hA0 + hA1) / 2, 0, hB, (hA1 - hA0) / 2, eave, 1.6, 0.8, RED, [HALL_TILE, HALL_TILE_2]);
  ridgeFigures(m, (hA0 + hA1) / 2, hB, eave + 1.6);
  // the porch: four columns and a low roof
  const pA0 = hA1 + 0.2, pA1 = hA1 + 3.0, pB = hB - 1.2, pEave = floor + 2.6;
  for (const a of [pA0 + 0.3, pA1 - 0.3]) for (const bb of [-pB + 0.3, pB - 0.3]) m.lathe(a, bb, [[0.22, floor], [0.2, pEave]], 6, RED);
  curvedRoof(m, (pA0 + pA1) / 2, 0, pB, (pA1 - pA0) / 2, pEave, 1.0, 0.7, RED_DARK, [HALL_TILE, HALL_TILE_2]);
  // the rear hall across an open court: as wide, a little higher
  const rA1 = hA0 - 2.5, rA0 = Math.max(-L / 2 + 1.5, rA1 - 7), rEave = floor + 3.4;
  m.box(rA0, rA1, -hB, hB, floor, rEave, RED, null);
  windowRow(m, rA1, -hB, rA1, hB, floor + 1.2, floor + 2.6, 2.6, 1.2, DARK, [(rA0 + rA1) / 2, 0]);
  curvedRoof(m, (rA0 + rA1) / 2, 0, hB, (rA1 - rA0) / 2, rEave, 1.7, 0.8, RED, [HALL_TILE, HALL_TILE_2]);
  ridgeFigures(m, (rA0 + rA1) / 2, hB, rEave + 1.7);
  // the pagoda beside the main hall on the south-west side, behind the stair: two six-sided tiers
  const ca = hA1 - 2.5, cb = sw * (W / 2 - 2.3);
  m.lathe(ca, cb, [[1.3, floor], [1.3, floor + 2.4]], 6, RED, 0, false, false);
  pagodaRoof(m, ca, cb, floor + 2.4, 1.9, 0.8);
  m.lathe(ca, cb, [[0.9, floor + 3.0], [0.9, floor + 4.3]], 6, RED, 0, false, false);
  pagodaRoof(m, ca, cb, floor + 4.3, 1.45, 0.9);
  m.lathe(ca, cb, [[0.22, floor + 5.2], [0.3, floor + 5.5], [0.12, floor + 6.0], [0, floor + 6.5]], 6, GOLD);
}

/** A six-sided roof tier: dark tiles from its eave ring to the next body, a green edge, gold tips at the corners. */
function pagodaRoof(m: Model, ca: number, cb: number, y: number, r: number, rise: number): void {
  m.lathe(ca, cb, [[r, y], [r * 0.62, y + rise * 0.45], [r * 0.38, y + rise]], 6, HALL_TILE, 0, false, true);
  m.lathe(ca, cb, [[r + 0.05, y - 0.22], [r + 0.05, y]], 6, HALL_EDGE);
  for (let k = 0; k < 6; k++) {
    const t = (k / 6) * Math.PI * 2, x = ca + Math.cos(t) * r, z = cb + Math.sin(t) * r;
    m.tube([x, y - 0.05, z], [ca + Math.cos(t) * (r + 0.45), y + 0.45, cb + Math.sin(t) * (r + 0.45)], 0.09, 0.02, 4, GOLD);
  }
}

/** Figures on a ridge running along b at a: a pair of dragons (gold and green strokes) facing the roof's gold ornament. */
function ridgeFigures(m: Model, a: number, half: number, y: number): void {
  for (const s of [-1, 1]) {
    const b0 = s * half * 0.75, b1 = s * half * 0.2;
    for (let k = 0; k < 4; k++) {
      const t0 = k / 4, t1 = (k + 1) / 4, w = (t: number) => y + 0.45 + 0.28 * Math.sin(t * Math.PI * 2);
      m.tube([a, w(t0), b0 + (b1 - b0) * t0], [a, w(t1), b0 + (b1 - b0) * t1], 0.16 - 0.02 * k, 0.14 - 0.02 * k, 5, k % 2 ? HALL_EDGE : GOLD);
    }
  }
}
