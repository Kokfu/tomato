// Street fix round 2, place 11: the Cat Column as photographed, its planted island, the Great Cat's garden and the
// columnar trees by the gate (what and why: src/world/district/padunganCats.ts). Drawn into the two landmark meshes of
// landmarks/padungan.ts: no new mesh, material or texture.
import * as THREE from 'three';
import { CT_COLUMN, CT_CONIFERS, CT_GARDEN, CT_ISLAND_N, ctGardenPlants, ctIxora } from '../district/padunganCats.ts';
import { Model, col, type V3 } from './kit.ts';
import { CJ_COLOURS, CJ_HALL, type Hall } from '../district/catJunction.ts';

const STONE = col(0x8b877d), STONE_2 = col(0x7b776e), PEDESTAL = col(0x7a7c7e), SLAB = col(0x878a8c), DRUM = col(0x9a9ea3);
const SHAFT = col(0x9aa0a8), SHAFT_2 = col(0x8d939c), RELIEF = col(0xb1b6bd), WHITE = col(0xf1efe8);
const LEAF = col(0x1f6557), LEAF_2 = col(0x2b7868), LEAF_PALE = col(0x7fa598), FLOWER = col(0xc8202a), STAMEN = col(0xe8c23a), GOLD = col(0xd9b23a), GOLD_2 = col(0xb8922a), BLUE = col(0x24418f);
const GRASS = [col(0x5f8a3f), col(0x55803a)], IX = [col(0x28552c), col(0x2f6a34), col(0x3b7438)], IX_RED = col(0xc23a2a);
const EARTH = [col(0x8a6a4c), col(0x7c6a48), col(0x6f7a45)], SOIL = col(0x4a3a2c), LOG = [col(0x4a3728), col(0x3a2c21)];
const TUFT = [col(0xb9c77a), col(0x93b05c)], SHRUB = [col(0x3f7a3d), col(0x4f8f45), col(0x356b38)], DRAC = [col(0xb04a66), col(0x7c3450)], STEM = col(0x6a5a48);
const PAD = [col(0x86b441), col(0x6f9d3a)], PLAQUE = col(0x2e3033), PINK = col(0xf0a3ad), CONIFER = [col(0x24402e), col(0x2b4a33), col(0x1f3829)], PATCH = [col(0x6f7f45), col(0x64803f)];

/** Pink inner ears, nose and the pads of the raised paw (east-padungan-19), on a cat drawn by `cat()` of padungan.ts. */
export function catPink(m: Model, y: number, h: number): void {
  const P = (a: number, yy: number, b: number): V3 => [a * h, y + yy * h, b * h];
  for (const s of [-1, 1]) m.poly([P(0.066, 0.892, s * 0.062), P(0.066, 0.892, s * 0.112), P(0.05, 0.975, s * 0.108)], PINK, P(0, 0.9, s * 0.09));
  m.poly([P(0.196, 0.768, -0.016), P(0.196, 0.768, 0.016), P(0.196, 0.746, 0)], PINK, P(0, 0.75, 0));
  // the raised paw's pads face forwards and up
  const c: V3 = [0.279, 0.63, -0.1], e2: V3 = [-0.729, 0.684, 0];
  m.poly(Array.from({ length: 6 }, (_, k): V3 => { const u = (k / 6) * Math.PI * 2, r = 0.034; return P(c[0] + e2[0] * Math.cos(u) * r, c[1] + e2[1] * Math.cos(u) * r, c[2] + Math.sin(u) * r); }), PINK, P(0.2, 0.54, -0.1));
}

/** A clipped ixora in flower: a low green dome flecked with red flower heads. */
function ixora(m: Model, a: number, b: number, y: number, r: number, h: number, phase = 0): void {
  m.lathe(a, b, [[r * 0.86, y], [r, y + h * 0.3], [r * 0.87, y + h * 0.68], [r * 0.5, y + h * 0.94], [0, y + h]], 7, (k) => IX[Math.min(2, k)], phase);
  for (let k = 0; k < 9; k++) {
    // a flower head: a small diamond lying on the dome
    const u = phase + k * 2.4, t = 0.3 + ((k * 5) % 9) / 9 * 0.62, f = (t * Math.PI) / 2, rr = r * Math.cos(f) * 0.96 + 0.05, yy = y + h * (0.3 + 0.7 * Math.sin(f)) + 0.03, s = 0.13;
    const c: V3 = [a + Math.cos(u) * rr, yy, b + Math.sin(u) * rr], tx = -Math.sin(u), tz = Math.cos(u), mx = -Math.sin(f) * Math.cos(u), my = Math.cos(f), mz = -Math.sin(f) * Math.sin(u);
    m.poly([[c[0] + tx * s, c[1], c[2] + tz * s], [c[0] + mx * s, c[1] + my * s, c[2] + mz * s], [c[0] - tx * s, c[1], c[2] - tz * s], [c[0] - mx * s, c[1] - my * s, c[2] - mz * s]], IX_RED, [a, y, b]);
  }
}

/**
 * The Cat Column as the photographs show it, standing at (lx, lz) on ground `g` (the model's world frame), and its
 * island: `island` is how far the island reaches in CT_ISLAND_N directions (district ctIsland). `cat` draws one cat.
 */
export function catColumnPhoto(m: Model, lx: number, lz: number, g: number, island: number[], cat: (y: number, h: number, paw: boolean) => void): void {
  const K = CT_COLUMN, N = CT_ISLAND_N;
  // the island: grass from the stone apron to its edge, clipped ixora where it is deep enough
  const at = (k: number, r: number, y: number): V3 => { const u = (k / N) * Math.PI * 2; return [lx + Math.cos(u) * r, y, lz + Math.sin(u) * r]; };
  for (let k = 0; k < N; k++) {
    const j = (k + 1) % N, r0 = island[k], r1 = island[j];
    if (Math.min(r0, r1) <= K.apronR + 0.2) continue;
    m.poly([at(k, K.apronR - 0.1, g + 0.2), at(k, r0, g + 0.2), at(j, r1, g + 0.2), at(j, K.apronR - 0.1, g + 0.2)], GRASS[k % 2]);
    m.poly([at(k, r0, g - 0.15), at(j, r1, g - 0.15), at(j, r1, g + 0.2), at(k, r0, g + 0.2)], GRASS[1], [lx, g, lz]);
  }
  for (const c of ctIxora(island)) { const p = at(c.k, c.d, 0); ixora(m, p[0], p[2], g + 0.18, c.r, 0.66 + (c.k % 3) * 0.07, c.k); }
  // stone apron, square pedestal, the wide slab the cats sit on
  m.lathe(lx, lz, [[K.apronR, g - 0.4], [K.apronR, g + 0.1], [K.apronR - 0.55, g + K.apronH]], 8, (k) => (k ? STONE : STONE_2), Math.PI / 8, false, true);
  m.box(lx - K.pedestal, lx + K.pedestal, lz - K.pedestal, lz + K.pedestal, g + K.apronH, g + K.slabY[0], PEDESTAL, null);
  m.box(lx - K.slab, lx + K.slab, lz - K.slab, lz + K.slab, g + K.slabY[0], g + K.slabY[1], SLAB, SLAB, true);
  const y1 = g + K.slabY[1], s0 = y1 + K.drum, s1 = s0 + K.shaft, r = K.shaftR;
  for (let k = 0; k < 4; k++) {
    const u = (k / 4) * Math.PI * 2 + Math.PI / 4, d = K.slab * Math.SQRT2 - 0.72;
    m.frame({ cx: lx + Math.cos(u) * d, cz: lz + Math.sin(u) * d, ux: Math.cos(u), uz: Math.sin(u) });
    cat(y1, K.catH, k === 1);
  }
  m.world();
  // drum with a moulded foot
  m.lathe(lx, lz, [[K.drumR + 0.14, y1], [K.drumR + 0.14, y1 + 0.12], [K.drumR, y1 + 0.2], [K.drumR, s0 - 0.07], [r + 0.02, s0]], 10, DRUM);
  // shaft in bands, a raised diamond on four sides of each band (the key relief), turned half a step from band to band
  const B = 8, bh = K.shaft / B, bands: [number, number][] = [];
  for (let k = 0; k <= B; k++) bands.push([r - 0.025 * (k / B), s0 + bh * k]);
  m.lathe(lx, lz, bands, 10, (k) => (k % 2 ? SHAFT_2 : SHAFT));
  for (let k = 2; k < B; k++) for (let q = 0; q < 4; q++) {
    const u = q * Math.PI / 2 + (k % 2) * Math.PI / 4, ym = s0 + bh * (k + 0.5), rr = r + 0.03, du = 0.52;
    const pt = (uu: number, yy: number): V3 => [lx + Math.cos(uu) * rr, yy, lz + Math.sin(uu) * rr], ref: V3 = [lx, ym, lz];
    m.poly([pt(u, ym + bh * 0.46), pt(u - du, ym), pt(u, ym - bh * 0.46)], RELIEF, ref);
    m.poly([pt(u, ym + bh * 0.46), pt(u, ym - bh * 0.46), pt(u + du, ym)], RELIEF, ref);
  }
  // leaves and red flowers at the shaft's foot
  m.lathe(lx, lz, [[r + 0.04, s0], [r + 0.1, s0 + 0.25], [r + 0.09, s0 + 0.55], [r + 0.015, s0 + 0.76]], 8, (k) => (k % 2 ? LEAF_2 : LEAF));
  for (let k = 0; k < 5; k++) { const u = k * 1.257 + 0.3; m.lathe(lx + Math.cos(u) * (r + 0.1), lz + Math.sin(u) * (r + 0.1), [[0, s0 + 0.68], [0.07, s0 + 0.76], [0, s0 + 0.85]], 5, FLOWER); }
  // white collar, leaves, a pale band with red stars, the leaf bell with four hibiscus flowers
  m.lathe(lx, lz, [[r, s1 - 0.05], [r + 0.09, s1 + 0.03], [r + 0.01, s1 + 0.12]], 10, WHITE);
  const c0 = s1 + 0.12, cap = K.capital - 0.12;
  m.lathe(lx, lz, [[r + 0.02, c0], [r + 0.14, c0 + 0.16], [r + 0.14, c0 + 0.4], [r + 0.05, c0 + 0.48]], 8, (k) => (k === 1 ? LEAF_2 : LEAF));
  m.lathe(lx, lz, [[r + 0.04, c0 + 0.48], [r + 0.06, c0 + 0.82]], 8, LEAF_PALE);
  for (let k = 0; k < 8; k++) { const u = (k / 8) * Math.PI * 2 + 0.2, yy = c0 + 0.6 + (k % 2) * 0.1, rr = r + 0.085, d = 0.07; const pt = (du: number, dy: number): V3 => [lx + Math.cos(u + du) * rr, yy + dy, lz + Math.sin(u + du) * rr]; m.poly([pt(-d * 2, 0), pt(0, -d), pt(d * 2, 0), pt(0, d)], FLOWER, [lx, yy, lz]); }
  m.lathe(lx, lz, [[r + 0.06, c0 + 0.82], [r + 0.15, c0 + 1.0], [r + 0.17, c0 + cap - 0.25], [r + 0.1, c0 + cap + 0.04]], 8, (k) => (k === 1 ? LEAF : LEAF_PALE));
  for (let k = 0; k < 4; k++) {
    const u = k * Math.PI / 2 + Math.PI / 4, R = r + 0.2, yy = c0 + cap - 0.5, cx = lx + Math.cos(u) * R, cz = lz + Math.sin(u) * R, tx = -Math.sin(u), tz = Math.cos(u);
    const ring = (rad: number, out: number): V3[] => Array.from({ length: 5 }, (_, i): V3 => { const v = (i / 5) * Math.PI * 2 + 0.3; return [cx + Math.cos(u) * out + tx * Math.cos(v) * rad, yy + Math.sin(v) * rad, cz + Math.sin(u) * out + tz * Math.cos(v) * rad]; });
    m.poly(ring(0.24, 0), FLOWER, [lx, yy, lz]);
    m.poly(ring(0.06, 0.03), STAMEN, [lx, yy, lz]);
  }
  // the gold ribbon round the block's foot, a scroll rising at each corner
  const g0 = s1 + K.capital, h = K.blockHalf, rib = (h + 0.07) * Math.SQRT2;
  m.lathe(lx, lz, [[h * Math.SQRT2 - 0.04, g0 + 0.02], [rib, g0 + 0.08], [rib, g0 + K.ribbon - 0.05], [h * Math.SQRT2, g0 + K.ribbon]], 4, (k) => (k === 1 ? GOLD : GOLD_2), Math.PI / 4);
  for (let k = 0; k < 4; k++) {
    const u = k * Math.PI / 2 + Math.PI / 4, cu = Math.cos(u), su = Math.sin(u);
    m.tube([lx + cu * (rib - 0.05), g0 + 0.14, lz + su * (rib - 0.05)], [lx + cu * (rib + 0.1), g0 + 0.5, lz + su * (rib + 0.1)], 0.06, 0.045, 4, GOLD);
    m.tube([lx + cu * (rib + 0.1), g0 + 0.5, lz + su * (rib + 0.1)], [lx + cu * (rib - 0.03), g0 + 0.82, lz + su * (rib - 0.03)], 0.045, 0.025, 4, GOLD, true);
  }
  // the blue block with the arms: a white and red band, gold devices, a crenellated top
  const b0 = g0 + K.ribbon - 0.02, b1 = b0 + K.block - 0.2;
  m.box(lx - h, lx + h, lz - h, lz + h, b0, b1, BLUE);
  m.box(lx - h - 0.02, lx + h + 0.02, lz - h - 0.02, lz + h + 0.02, b0 + 0.4, b0 + 0.58, WHITE, null);
  m.box(lx - h - 0.03, lx + h + 0.03, lz - h - 0.03, lz + h + 0.03, b0 + 0.46, b0 + 0.52, FLOWER, null);
  m.box(lx - 0.15, lx + 0.15, lz - h - 0.035, lz + h + 0.035, b0 + 0.68, b0 + 0.9, GOLD, null);
  m.box(lx - h - 0.035, lx + h + 0.035, lz - 0.15, lz + 0.15, b0 + 0.68, b0 + 0.9, GOLD, null);
  m.box(lx - 0.2, lx + 0.2, lz - h - 0.035, lz + h + 0.035, b0 + 0.12, b0 + 0.3, GOLD, null);
  m.box(lx - h - 0.035, lx + h + 0.035, lz - 0.2, lz + 0.2, b0 + 0.12, b0 + 0.3, GOLD, null);
  m.crenels([lx - h, lz - h, lx + h, lz - h, lx + h, lz + h, lx - h, lz + h], b1, 0.2, BLUE, 0.3, 0.12);
}

/** The far column (not the `high` detail): the same outline in a few boxes. */
export function catColumnPhotoFar(m: Model, lx: number, lz: number, g: number, top: number): void {
  const K = CT_COLUMN, y1 = g + K.slabY[1], h = K.blockHalf;
  m.box(lx - K.pedestal, lx + K.pedestal, lz - K.pedestal, lz + K.pedestal, g - 0.4, g + K.slabY[0], PEDESTAL, null);
  m.box(lx - K.slab, lx + K.slab, lz - K.slab, lz + K.slab, g + K.slabY[0], y1, SLAB);
  m.lathe(lx, lz, [[K.shaftR, y1], [K.shaftR, top - K.block - K.ribbon - K.capital]], 6, SHAFT);
  m.lathe(lx, lz, [[K.shaftR + 0.2, top - K.block - K.ribbon - K.capital], [K.shaftR + 0.3, top - K.block - K.ribbon]], 6, LEAF);
  m.box(lx - h, lx + h, lz - h, lz + h, top - K.block - K.ribbon, top, BLUE);
  for (let k = 0; k < 4; k++) {
    const u = (k / 4) * Math.PI * 2 + Math.PI / 4, d = K.slab * Math.SQRT2 - 0.72, cx = lx + Math.cos(u) * d, cz = lz + Math.sin(u) * d;
    m.box(cx - 0.24, cx + 0.24, cz - 0.24, cz + 0.24, y1, y1 + K.catH, WHITE);
  }
}

/**
 * The Great Cat's garden, in the cat's own frame (the model's frame must be the cat's: a = the way it faces, the
 * origin under it), on ground `g`: bare earth, a horseshoe bed edged with upright logs behind and beside the cat, the
 * small clipped tree in a round bed of its own, the low white plinth with its plaque. `plinthTop` is where the cat sits.
 */
export function greatCatGarden(m: Model, g: number, plinthHalf: number, plinthTop: number, ground: (a: number, b: number) => number): void {
  const G = CT_GARDEN, y = g + 0.17, span = 2 * Math.PI - 2 * G.open, R = G.r1 + 0.2;
  // the garden's surface: level round the cat, meeting the terrain at its outer edge
  const surf = (a: number, b: number): number => { const t = Math.max(0, Math.min(1, (Math.hypot(a, b) - G.r0) / (R - G.r0))); return y * (1 - t) + (ground(a, b) + 0.07) * t; };
  const at = (u: number, r: number, lift = 0): V3 => { const a = Math.cos(u) * r, b = Math.sin(u) * r; return [a, surf(a, b) + lift, b]; };
  const sector = (u0: number, u1: number, r0: number, r1: number, lift: number, c: THREE.Color) => {
    if (r0 < 1e-6) m.poly([at(u0, r1, lift), at(u1, r1, lift), [0, y + lift, 0]], c);
    else { m.poly([at(u0, r0, lift), at(u0, r1, lift), at(u1, r1, lift)], c); m.poly([at(u0, r0, lift), at(u1, r1, lift), at(u1, r0, lift)], c); }
  };
  // bare earth: the middle, and the open front out to the edge; a few patches of thin grass on it
  const S = 16;
  for (let k = 0; k < S; k++) sector((k / S) * Math.PI * 2, ((k + 1) / S) * Math.PI * 2, 0, G.r0, 0, EARTH[0]);
  for (let k = 0; k < 6; k++) sector(-G.open + (k / 6) * 2 * G.open, -G.open + ((k + 1) / 6) * 2 * G.open, G.r0, R, 0, EARTH[k % 2]);
  for (const [k, [u, r, w]] of ([[0.3, 1.9, 0.7], [-0.5, 3.6, 0.9], [0.55, 4.2, 0.6], [2.4, 1.7, 0.6], [-2.1, 1.9, 0.5], [-0.1, 4.6, 0.5]] as [number, number, number][]).entries()) {
    const du = w / r;
    m.poly([at(u - du, r - w * 0.7, 0.012), at(u - du * 0.6, r + w * 0.8, 0.012), at(u + du, r + w * 0.5, 0.012), at(u + du * 0.8, r - w * 0.6, 0.012)], PATCH[k % 2]);
  }
  // the bed's soil, a skirt round the whole garden, the log edging along the bed's inner edge and its two ends
  const BS = 22;
  for (let k = 0; k < BS; k++) sector(G.open + (k / BS) * span, G.open + ((k + 1) / BS) * span, G.r0, R, 0.05, SOIL);
  for (let k = 0; k < 28; k++) { const u0 = (k / 28) * Math.PI * 2, u1 = ((k + 1) / 28) * Math.PI * 2, p0 = at(u0, R, 0.05), p1 = at(u1, R, 0.05); m.poly([[p0[0], p0[1] - 0.4, p0[2]], [p1[0], p1[1] - 0.4, p1[2]], p1, p0], EARTH[1], [0, g, 0]); }
  const logs = (p: (t: number) => [number, number], len: number, seed: number) => {
    const n = Math.max(3, Math.round(len / 0.34));
    for (let i = 0; i < n; i++) {
      const [a0, b0] = p(i / n), [a1, b1] = p((i + 1) / n), yb = Math.min(surf(a0, b0), surf(a1, b1)), top = Math.max(surf(a0, b0), surf(a1, b1)) + G.log + ((i * 3 + seed) % 4) * 0.025, c = LOG[(i + seed) % 2];
      const da = a1 - a0, db = b1 - b0, l = Math.hypot(da, db) || 1, na = (-db / l) * 0.07, nb = (da / l) * 0.07, mid: V3 = [(a0 + a1) / 2, yb, (b0 + b1) / 2];
      m.poly([[a0 + na, yb - 0.1, b0 + nb], [a1 + na, yb - 0.1, b1 + nb], [a1 + na, top, b1 + nb], [a0 + na, top, b0 + nb]], c, mid);
      m.poly([[a0 - na, yb - 0.1, b0 - nb], [a1 - na, yb - 0.1, b1 - nb], [a1 - na, top, b1 - nb], [a0 - na, top, b0 - nb]], c, mid);
      m.poly([[a0 + na, top, b0 + nb], [a1 + na, top, b1 + nb], [a1 - na, top, b1 - nb], [a0 - na, top, b0 - nb]], LOG[0]);
    }
  };
  logs((t) => { const u = G.open + t * span; return [Math.cos(u) * G.r0, Math.sin(u) * G.r0]; }, G.r0 * span, 0);
  for (const s of [1, -1]) logs((t) => { const r = G.r0 + t * (R - G.r0); return [Math.cos(s * G.open) * r, Math.sin(s * G.open) * r]; }, R - G.r0, s + 2);
  // what grows in the bed
  for (const [i, p] of ctGardenPlants().entries()) {
    const y0 = surf(p.a, p.b) + 0.05;
    if (p.kind === 'grass') m.lathe(p.a, p.b, [[p.r * 0.7, y0], [p.r, y0 + p.h * 0.55], [0, y0 + p.h]], 5, TUFT[i % 2], i);
    else if (p.kind === 'ixora') ixora(m, p.a, p.b, y0, p.r, p.h, i);
    else if (p.kind === 'shrub') {
      m.lathe(p.a, p.b, [[p.r * 0.75, y0], [p.r, y0 + p.h * 0.35], [p.r * 0.86, y0 + p.h * 0.62]], 6, SHRUB[i % 3], i * 0.7);
      m.lathe(p.a + 0.12, p.b - 0.1, [[p.r * 0.86, y0 + p.h * 0.62], [p.r * 0.6, y0 + p.h * 0.86], [0, y0 + p.h]], 6, SHRUB[(i + 1) % 3], i * 0.7 + 0.5);
    } else {
      // a dracaena: a thin stem and a rosette of long red leaves
      const top = y0 + p.h * 0.62;
      m.tube([p.a, y0, p.b], [p.a + 0.08, top, p.b], 0.06, 0.045, 5, STEM);
      for (let k = 0; k < 9; k++) {
        const u = (k / 9) * Math.PI * 2 + i, rise = 0.25 + (k % 3) * 0.28, cu = Math.cos(u), su = Math.sin(u), L = p.r * (1.1 - rise * 0.25);
        m.poly([[p.a + 0.08 - su * 0.07, top, p.b + cu * 0.07], [p.a + 0.08 + su * 0.07, top, p.b - cu * 0.07], [p.a + 0.08 + cu * L, top + L * rise * 1.5, p.b + su * L]], DRAC[k % 2]);
      }
    }
  }
  // the small clipped tree in its own round bed of logs
  const T = G.tree, ty = surf(T.a, T.b) + 0.02;
  m.poly(Array.from({ length: 10 }, (_, k): V3 => [T.a + Math.cos((k / 10) * Math.PI * 2) * T.r, ty + 0.12, T.b + Math.sin((k / 10) * Math.PI * 2) * T.r]), SOIL);
  logs((t) => [T.a + Math.cos(t * Math.PI * 2) * T.r, T.b + Math.sin(t * Math.PI * 2) * T.r], T.r * Math.PI * 2, 1);
  m.tube([T.a, ty, T.b], [T.a + 0.1, ty + 1.15, T.b - 0.05], 0.1, 0.07, 5, STEM);
  m.tube([T.a + 0.1, ty + 1.15, T.b - 0.05], [T.a - 0.35, ty + 1.9, T.b + 0.3], 0.06, 0.04, 4, STEM);
  m.tube([T.a + 0.1, ty + 1.15, T.b - 0.05], [T.a + 0.55, ty + 1.55, T.b - 0.4], 0.06, 0.04, 4, STEM);
  const pad = (a: number, b: number, y0: number, r: number, k: number) => m.lathe(a, b, [[r * 0.35, y0], [r, y0 + r * 0.25], [r * 0.92, y0 + r * 0.6], [0, y0 + r * 0.85]], 7, (q) => PAD[(q + k) % 2], k);
  pad(T.a, T.b, ty + 0.25, 0.85, 0);
  pad(T.a - 0.35, T.b + 0.3, ty + 1.8, 0.8, 1);
  pad(T.a + 0.55, T.b - 0.4, ty + 1.45, 0.6, 2);
  pad(T.a + 0.1, T.b - 0.05, ty + 2.35, 0.55, 3);
  // the plinth: low and wide, a step in front of it with a dark plaque
  m.box(-plinthHalf - 0.05, plinthHalf + 0.05, -plinthHalf, plinthHalf, g + 0.1, plinthTop, WHITE);
  const P = G.slab;
  m.box(P.a0, P.a1, -P.hb, P.hb, g + 0.1, y + P.h, WHITE);
  m.poly([[P.a0 + 0.12, y + P.h + 0.012, -P.hb + 0.2], [P.a1 - 0.1, y + P.h + 0.012, -P.hb + 0.2], [P.a1 - 0.1, y + P.h + 0.012, P.hb - 0.2], [P.a0 + 0.12, y + P.h + 0.012, P.hb - 0.2]], PLAQUE);
}

/** One tall columnar tree at (a, b) of the model's frame: a dark spindle on a short stem. */
function conifer(m: Model, a: number, b: number, g: number, h: number, r: number, k: number): void {
  m.tube([a, g, b], [a, g + 1.2, b], 0.14, 0.12, 5, STEM);
  m.lathe(a, b, [[r * 0.5, g + 0.9], [r, g + h * 0.16], [r, g + h * 0.55], [r * 0.82, g + h * 0.8], [r * 0.4, g + h * 0.95], [0, g + h]], 7, (q) => CONIFER[(q + k) % 3], k * 0.9);
}

/**
 * The row of columnar trees beside the gate's south end (east-padungan-18, -19), in the gate's frame: `a0` is the last
 * pier's place along the gate, `side` (+1 or -1) the way from the gate to the Great Cat. `ground` samples the terrain
 * at a point of that frame.
 */
export function gateConifers(m: Model, a0: number, side: number, ground: (a: number, b: number) => number): void {
  const K = CT_CONIFERS;
  for (let k = 0; k < K.n; k++) {
    const a = a0 + K.beyond + (k % 2) * 0.5, b = side * (0.8 + K.step * k);
    conifer(m, a, b, ground(a, b), K.h[k], K.r * (0.9 + (k % 3) * 0.08), k);
  }
}

// ---- street fix round 3, 2c: the white hall north-west of the column (district/catJunction.ts says what and why) ----
const HALL_C = { wall: col(CJ_COLOURS.wall), roof: col(CJ_COLOURS.roof), under: col(0x8a7a70), trim: col(CJ_COLOURS.trim), glass: col(CJ_COLOURS.glass), door: col(CJ_COLOURS.door), plinth: col(CJ_COLOURS.plinth) };

/**
 * The hall on the block's corner, in the model's chunk-local frame (`ox`, `oz`: the chunk's origin in world metres).
 * `ground` samples the terrain at a chunk-local point. Far, only its walls, gables and roof.
 */
export function catHall(m: Model, hall: Hall, ox: number, oz: number, ground: (x: number, z: number) => number, near: boolean): void {
  const K = CJ_HALL, L = (p: [number, number]): [number, number] => [p[0] - ox, p[1] - oz];
  const A = L(hall.a), B = L(hall.b), C = L(hall.c), D = L(hall.d), [ux, uz] = hall.u, [vx, vz] = hall.v;
  const gs = [A, B, C, D].map(([x, z]) => ground(x, z)), g = gs.reduce((s, y) => s + y, 0) / 4, base = Math.min(...gs) - 0.3;
  const eave = g + K.eave, ridge = g + K.ridge, mid = (p: [number, number], q: [number, number]): [number, number] => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const cx = (A[0] + B[0] + C[0] + D[0]) / 4, cz = (A[1] + B[1] + C[1] + D[1]) / 4, inside: V3 = [cx, g + K.eave / 2, cz];
  const P = (p: [number, number], y: number): V3 => [p[0], y, p[1]];
  // walls and the two gables (east, to the junction, and west)
  m.walls([...A, ...B, ...C, ...D], base, eave, HALL_C.wall);
  const mE = mid(A, B), mW = mid(D, C);
  m.poly([P(A, eave), P(B, eave), P(mE, ridge)], HALL_C.wall, inside);
  m.poly([P(D, eave), P(C, eave), P(mW, ridge)], HALL_C.wall, inside);
  // the roof: two planes with eaves and gable overhangs, soffits under them, dark bargeboards and fascias
  const oe = K.overEave, og = K.overGable, drop = (oe * (K.ridge - K.eave)) / (K.w / 2);
  const off = (p: [number, number], a: number, b: number): [number, number] => [p[0] + ux * a + vx * b, p[1] + uz * a + vz * b];
  const A2 = off(A, -oe, -og), B2 = off(B, oe, -og), C2 = off(C, oe, og), D2 = off(D, -oe, og), R1 = off(mE, 0, -og), R2 = off(mW, 0, og);
  const ye = eave - drop, ridgeRef: V3 = [cx, eave - 3, cz];
  for (const [p, q] of [[A2, D2], [B2, C2]] as const) {
    m.poly([P(p, ye), P(q, ye), P(R2, ridge), P(R1, ridge)], HALL_C.roof, ridgeRef);
    if (near) m.poly([P(p, ye - 0.12), P(q, ye - 0.12), P(R2, ridge - 0.12), P(R1, ridge - 0.12)], HALL_C.under, [cx, ridge + 3, cz]);
    // fascia along the eaves
    m.poly([P(p, ye - 0.3), P(q, ye - 0.3), P(q, ye + 0.02), P(p, ye + 0.02)], HALL_C.trim, inside);
  }
  // bargeboards along the four rakes
  for (const [p, r] of [[A2, R1], [B2, R1], [D2, R2], [C2, R2]] as const) m.poly([P(p, ye - 0.3), P(r, ridge - 0.3), P(r, ridge + 0.04), P(p, ye + 0.02)], HALL_C.trim, inside);
  if (!near) return;
  // the photographed faces: the east gable end (A to B) and the street face (A to D)
  const faces: { p: [number, number]; t: [number, number]; len: number; wins: { at: number; tall: number }[]; doors: number[] }[] = [
    { p: A, t: [ux, uz], len: K.w, wins: [{ at: 3.2, tall: 0 }, { at: 6, tall: 0.8 }, { at: 8.8, tall: 0 }], doors: [9.4] },
    { p: A, t: [vx, vz], len: K.d, wins: [{ at: 3, tall: 0 }, { at: 7, tall: 0 }, { at: 11, tall: 0 }, { at: 15, tall: 0 }], doors: [4.6, 13.2] },
  ];
  for (const f of faces) {
    // outward normal of this face: away from the hall's centre
    let nx = -f.t[1], nz = f.t[0];
    const fx = f.p[0] + f.t[0] * f.len / 2, fz = f.p[1] + f.t[1] * f.len / 2;
    if (nx * (fx - cx) + nz * (fz - cz) < 0) { nx = -nx; nz = -nz; }
    const at = (s: number, y: number, o: number): V3 => [f.p[0] + f.t[0] * s + nx * o, y, f.p[1] + f.t[1] * s + nz * o];
    const ref = at(f.len / 2, g + 3, -1);
    // a plinth and the dark string course
    m.poly([at(0, base + 0.25, 0.02), at(f.len, base + 0.25, 0.02), at(f.len, g + 0.45, 0.02), at(0, g + 0.45, 0.02)], HALL_C.plinth, ref);
    m.poly([at(0, g + K.string, 0.03), at(f.len, g + K.string, 0.03), at(f.len, g + K.string + 0.16, 0.03), at(0, g + K.string + 0.16, 0.03)], HALL_C.trim, ref);
    // tall pointed windows: a dark blue-grey frame, the glass inside it
    for (const w of f.wins) {
      const spring = g + K.spring + w.tall, sill = g + K.sill;
      const lancet = (hw: number, y0: number, y1: number, o: number): V3[] => [at(w.at - hw, y0, o), at(w.at + hw, y0, o), at(w.at + hw, y1, o), at(w.at + hw * 0.72, y1 + hw * 0.62, o), at(w.at, y1 + hw * 1.5, o), at(w.at - hw * 0.72, y1 + hw * 0.62, o), at(w.at - hw, y1, o)];
      m.poly(lancet(K.win / 2 + 0.12, sill - 0.12, spring, 0.04), HALL_C.trim, ref);
      m.poly(lancet(K.win / 2 - 0.05, sill, spring, 0.06), HALL_C.glass, ref);
    }
    for (const s of f.doors) {
      m.poly([at(s - 0.85, g, 0.04), at(s + 0.85, g, 0.04), at(s + 0.85, g + 2.6, 0.04), at(s - 0.85, g + 2.6, 0.04)], HALL_C.trim, ref);
      m.poly([at(s - 0.7, g, 0.06), at(s + 0.7, g, 0.06), at(s + 0.7, g + 2.45, 0.06), at(s - 0.7, g + 2.45, 0.06)], HALL_C.door, ref);
    }
  }
}
