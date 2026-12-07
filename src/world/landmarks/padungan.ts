// N1-M5 hero place 5: the Cat Column, the Great Cat of Kuching and the Kuching Chinatown Paifang (Jalan Padungan).
// Procedural models. What is real, what is a verified form and what is approximate: src/world/district/padungan.ts
// and docs/night/m5-padungan-cat-statue.md. Registered only when the m5 flag is on (landmarks/index.ts), so `?m5=0`
// keeps the N1-M4 rendering (the gate as a generic block, no statues).
// Icons Q3 (flag `icons`): the Great Cat's eyes are electric blue (repainted in early 2025, Borneo Post 4 Apr 2025)
// and it wears the festival outfit of the game's date (src/world/icons/calendar.ts). It raises its LEFT forepaw
// (360tour; the gate photograph): `cat(..., paw = true)` raises the cat's own left (-b) paw, checked and unchanged.
import * as THREE from 'three';
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import type { BuildContext } from '../ChunkManager.ts';
import { CHUNK_SIZE } from '../config.ts';
import { CAT, CAT_COLUMN, COLUMN, GATE, GREAT_CAT, carriageways, gateClock, paifang } from '../district/padungan.ts';
import { ctColumnHeight, ctEnabled, ctIsland } from '../district/padunganCats.ts';
import { catColumnPhoto, catColumnPhotoFar, catHall, catPink, gateConifers, greatCatGarden } from './padunganCats.ts';
import { cjHall } from '../district/catJunction.ts';
import { pdEnabled } from '../district/padunganStreet.ts';
import { iconsEnabled } from '../icons/iconsFlag.ts';
import { pageCalendar, type Outfit } from '../icons/calendar.ts';
import { Model, col, type V3 } from './kit.ts';

const WHITE = col(0xf4f2ec), WHITE_2 = col(0xdedbd2), EYE = col(0x2a2d33), EYE_BLUE = col(0x1f6dff);
const PLINTH = col(0x5b6068), DRUM = col(0x8b9198), SHAFT = col(0x9aa0a8), SHAFT_2 = col(0x8a9099);
const LEAF = col(0x1f7a4d), FLOWER = col(0xc8202a), GOLD = col(0xd9b23a), BLUE = col(0x24418f);
const PIER = col(0xdba892), PIER_2 = col(0xc98f7c), BASE = col(0x8e3b35), BEAM = col(0xc8504a), CREAM = col(0xeee3c2);
const PANEL = col(0x4b2e26), TEAL = col(0x2d5a57), CHEVRON = col(0x2f6f8f), TILE = col(0x4d5a66), TILE_2 = col(0x3c4650), EAVE = col(0xd9cfa0);
const SHRUB = [col(0x3f7a3d), col(0x4f8f45), col(0x356b38)], BED = col(0x58823f), PAVE = col(0xb9a888), FRAME = col(0xc23a3a);
const KERB = [col(0xf0efe9), col(0x1d1e20)];
/** The gate's paint: as built in M5, and as the street photographs show it (street fix 4: east-padungan-01, -05, -18, -19). */
const GATE_M5 = { pier: PIER, pier2: PIER_2, base: BASE, beam: BEAM, frieze: TEAL, panel: PANEL, tile: TILE, tile2: TILE_2, eave: EAVE, pink: col(0xe27a84), cream: CREAM, chevron: CHEVRON };
const GATE_PHOTO = { pier: col(0xe9d3cb), pier2: col(0xdcbab2), base: col(0x7d4440), beam: col(0xeadfc6), frieze: col(0x2e7868), panel: col(0xb8485a), tile: col(0x2b3d5f), tile2: col(0x212f4b), eave: col(0xe9c658), pink: col(0xd96f80), cream: col(0xf1e7c8), chevron: col(0x2a7f8a) };
let G = GATE_M5;
const CLOCK_STONE = col(0xcbb5aa), CLOCK_RIM = col(0x2a2c30);

/** A cat sitting upright, `h` metres tall, at the origin of the model's current frame, facing +a. */
function cat(m: Model, y: number, h: number, paw: boolean, eye = EYE): void {
  const P = (a: number, yy: number, b: number): V3 => [a * h, y + yy * h, b * h];
  const L = (a: number, b: number, prof: [number, number][], n: number, c: THREE.Color) => m.lathe(a * h, b * h, prof.map(([r, yy]) => [r * h, y + yy * h]), n, c);
  L(-0.04, 0, [[0.2, 0], [0.27, 0.1], [0.26, 0.28], [0.2, 0.46], [0.14, 0.6], [0.1, 0.66]], 10, WHITE);
  for (const s of [-1, 1]) L(-0.02, s * 0.17, [[0.12, 0], [0.14, 0.08], [0.11, 0.2], [0, 0.26]], 6, WHITE_2);
  L(0.02, 0, [[0.07, 0.645], [0.13, 0.7], [0.155, 0.78], [0.13, 0.86], [0.07, 0.915], [0, 0.93]], 8, WHITE);
  for (const s of [-1, 1]) m.tube(P(0.02, 0.88, s * 0.085), P(0.02, 1.0, s * 0.115), 0.05 * h, 0, 4, WHITE_2);
  m.tube(P(0.12, 0.76, 0), P(0.19, 0.75, 0), 0.06 * h, 0.035 * h, 6, WHITE_2, true);
  for (const s of [-1, 1]) m.poly([P(0.158, 0.79, s * 0.05 - 0.016), P(0.158, 0.79, s * 0.05 + 0.016), P(0.15, 0.825, s * 0.05 + 0.016), P(0.15, 0.825, s * 0.05 - 0.016)], eye, P(0, 0.8, 0));
  m.tube(P(0.17, 0, 0.09), P(0.13, 0.44, 0.09), 0.06 * h, 0.055 * h, 6, WHITE);
  if (paw) m.tube(P(0.12, 0.46, -0.1), P(0.27, 0.62, -0.1), 0.055 * h, 0.05 * h, 6, WHITE, true);
  else m.tube(P(0.17, 0, -0.09), P(0.13, 0.44, -0.09), 0.06 * h, 0.055 * h, 6, WHITE);
  m.tube(P(-0.26, 0.045, 0), P(-0.04, 0.045, 0.31), 0.045 * h, 0.03 * h, 5, WHITE_2, true);
}

/** Flat ring or disc facing up (chunk-local frame). */
function disc(m: Model, ca: number, cb: number, r0: number, r1: number, y: number, n: number, c: THREE.Color): void {
  for (let k = 0; k < n; k++) {
    const u0 = (k / n) * Math.PI * 2, u1 = ((k + 1) / n) * Math.PI * 2;
    const p = (r: number, u: number): V3 => [ca + Math.cos(u) * r, y, cb + Math.sin(u) * r];
    if (r0 < 1e-6) m.poly([p(r1, u0), p(r1, u1), [ca, y, cb]], c);
    else m.poly([p(r0, u0), p(r1, u0), p(r1, u1), p(r0, u1)], c);
  }
}

/** A clipped shrub: a low dome. */
function shrub(m: Model, a: number, b: number, y: number, r: number, c: THREE.Color): void {
  m.lathe(a, b, [[r, y], [r * 0.95, y + r * 0.55], [r * 0.6, y + r * 1.0], [0, y + r * 1.2]], 6, c, a + b);
}

/** The Cat Column on the island at the Jalan Abell junction (tour view 07). */
export const buildCatColumn: LandmarkBuilder = ({ data, ctx }) => {
  if (`${data.cx}_${data.cz}` !== CAT_COLUMN.key) return null;
  const lx = CAT_COLUMN.x - data.cx * CHUNK_SIZE, lz = CAT_COLUMN.z - data.cz * CHUNK_SIZE;
  const g = ctx.height.sample(CAT_COLUMN.x, CAT_COLUMN.z), R = COLUMN.plinthR, r = COLUMN.shaftR;
  const m = new Model().world();
  if (ctEnabled()) {
    // street fix 11: the column as the photographs show it, on its planted island (landmarks/padunganCats.ts)
    if (ctx.detail !== 'high') catColumnPhotoFar(m, lx, lz, g, g + ctColumnHeight());
    else catColumnPhoto(m, lx, lz, g, ctIsland(CAT_COLUMN.x, CAT_COLUMN.z, carriageways(data)), (y, h, paw) => cat(m, y, h, paw));
    // street fix round 3, 2c: the white hall on the block's corner north-west of the column (district/catJunction.ts),
    // a mesh of its own so the column's bounds (and the tests that read them) stay the column's
    const hall = cjHall(), column = m.mesh(ctx, 'cat-column');
    if (!hall) return column;
    const hm = new Model().world();
    catHall(hm, hall, data.cx * CHUNK_SIZE, data.cz * CHUNK_SIZE, (x, z) => ctx.height.sample(data.cx * CHUNK_SIZE + x, data.cz * CHUNK_SIZE + z), ctx.detail === 'high');
    const group = new THREE.Group(), hallMesh = hm.mesh(ctx, 'cat-hall');
    group.name = 'cat-column-group';
    if (column) group.add(column);
    if (hallMesh) group.add(hallMesh);
    return group;
  }
  const y1 = g + COLUMN.plinthH, y2 = y1 + 0.75, top = g + COLUMN.height;
  if (ctx.detail !== 'high') {
    m.lathe(lx, lz, [[R, g - 0.4], [R - 0.1, y1]], 6, PLINTH, Math.PI / 8, false, true);
    m.lathe(lx, lz, [[r, y1], [r, g + 6.6]], 6, SHAFT);
    m.box(lx - 0.62, lx + 0.62, lz - 0.62, lz + 0.62, g + 6.6, top, BLUE);
    for (let k = 0; k < COLUMN.cats; k++) {
      const u = (k / COLUMN.cats) * Math.PI * 2 + Math.PI / 4, d = R - 0.75;
      m.box(lx + Math.cos(u) * d - 0.25, lx + Math.cos(u) * d + 0.25, lz + Math.sin(u) * d - 0.25, lz + Math.sin(u) * d + 0.25, y1, y1 + COLUMN.catH, WHITE);
    }
    return m.mesh(ctx, 'cat-column');
  }
  m.lathe(lx, lz, [[R, g - 0.4], [R, y1 - 0.1], [R - 0.15, y1]], 8, PLINTH, Math.PI / 8, false, true);
  m.lathe(lx, lz, [[0.95, y1], [0.95, y2 - 0.15], [0.7, y2]], 10, DRUM, 0, false, true);
  // shaft, in bands (the real one carries a key-pattern relief)
  const s0 = y2, s1 = g + 5.0, bands: [number, number][] = [];
  for (let k = 0; k <= 6; k++) bands.push([r - 0.02 * (k / 6), s0 + ((s1 - s0) * k) / 6]);
  m.lathe(lx, lz, bands, 10, (k) => (k % 2 ? SHAFT_2 : SHAFT));
  // leaves and flowers at the foot, a white collar, leaves, hibiscus, the gold crown ring
  m.lathe(lx, lz, [[r + 0.16, s0], [r + 0.22, s0 + 0.6], [r + 0.04, s0 + 0.95]], 10, LEAF);
  for (let k = 0; k < 4; k++) { const u = k * Math.PI / 2 + 0.4; m.lathe(lx + Math.cos(u) * (r + 0.16), lz + Math.sin(u) * (r + 0.16), [[0, s0 + 0.75], [0.13, s0 + 0.88], [0, s0 + 1.02]], 5, FLOWER); }
  m.lathe(lx, lz, [[r + 0.02, s1], [r + 0.1, s1 + 0.1], [r + 0.02, s1 + 0.2]], 10, WHITE);
  m.lathe(lx, lz, [[r + 0.02, s1 + 0.2], [r + 0.16, s1 + 0.5], [r + 0.14, s1 + 0.9], [r + 0.04, s1 + 1.0]], 10, LEAF);
  m.lathe(lx, lz, [[r + 0.04, s1 + 1.0], [r + 0.36, s1 + 1.25], [r + 0.3, s1 + 1.5], [r + 0.06, s1 + 1.6]], 8, FLOWER);
  m.lathe(lx, lz, [[r + 0.12, s1 + 1.6], [r + 0.5, s1 + 1.75], [r + 0.5, s1 + 1.95], [r + 0.26, s1 + 2.0]], 8, GOLD);
  for (let k = 0; k < 4; k++) { const u = k * Math.PI / 2 + Math.PI / 4; m.tube([lx + Math.cos(u) * (r + 0.5), s1 + 1.8, lz + Math.sin(u) * (r + 0.5)], [lx + Math.cos(u) * (r + 0.62), s1 + 2.6, lz + Math.sin(u) * (r + 0.62)], 0.09, 0.05, 4, GOLD, true); }
  // the blue block with the arms: a white and red band, a crenellated top
  const h = 0.62, b0 = s1 + 1.98, b1 = top - 0.22;
  m.box(lx - h, lx + h, lz - h, lz + h, b0, b1, BLUE);
  m.box(lx - h - 0.02, lx + h + 0.02, lz - h - 0.02, lz + h + 0.02, b0 + 0.42, b0 + 0.62, WHITE, null);
  m.box(lx - h - 0.03, lx + h + 0.03, lz - h - 0.03, lz + h + 0.03, b0 + 0.49, b0 + 0.55, FLOWER, null);
  m.box(lx - 0.16, lx + 0.16, lz - h - 0.035, lz + h + 0.035, b0 + 0.72, b0 + 0.92, GOLD, null);
  m.box(lx - h - 0.035, lx + h + 0.035, lz - 0.16, lz + 0.16, b0 + 0.72, b0 + 0.92, GOLD, null);
  m.crenels([lx - h, lz - h, lx + h, lz - h, lx + h, lz + h, lx - h, lz + h], b1, 0.22, BLUE, 0.42, 0.14);
  // four white cats on the plinth, facing outwards
  for (let k = 0; k < COLUMN.cats; k++) {
    const u = (k / COLUMN.cats) * Math.PI * 2 + Math.PI / 4, d = R - 0.75;
    m.frame({ cx: lx + Math.cos(u) * d, cz: lz + Math.sin(u) * d, ux: Math.cos(u), uz: Math.sin(u) });
    cat(m, y1, COLUMN.catH, k === 1);
  }
  return m.mesh(ctx, 'cat-column');
};

/** Hipped tile roof with upturned corners over a0..a1 (along the gate) and -hb..hb, eaves at y. */
function tiledRoof(m: Model, a0: number, a1: number, hb: number, y: number, rise: number): void {
  const am = (a0 + a1) / 2, lift = 0.34, hip = Math.min(hb * 0.95, (a1 - a0) / 2 - 0.25), ref: V3 = [am, y - 3, 0];
  const E: V3[] = [[a0, y + lift, -hb], [a1, y + lift, -hb], [a1, y + lift, hb], [a0, y + lift, hb]];
  const M: V3[] = [[am, y, -hb], [a1, y, 0], [am, y, hb], [a0, y, 0]];
  const R0: V3 = [a0 + hip, y + rise, 0], R1: V3 = [a1 - hip, y + rise, 0];
  for (const t of [[E[0], M[0], R0], [M[0], R1, R0], [M[0], E[1], R1], [E[2], M[2], R1], [M[2], R0, R1], [M[2], E[3], R0], [E[1], M[1], R1], [M[1], E[2], R1], [E[3], M[3], R0], [M[3], E[0], R0]]) m.poly(t, G.tile, ref);
  // eaves board (cream) and soffit
  const d = 0.2;
  for (const [p, q] of [[E[0], M[0]], [M[0], E[1]], [E[1], M[1]], [M[1], E[2]], [E[2], M[2]], [M[2], E[3]], [E[3], M[3]], [M[3], E[0]]]) m.poly([[p[0], p[1] - d, p[2]], [q[0], q[1] - d, q[2]], q, p], G.eave, [am, y, 0]);
  m.poly([[a0, y - d, -hb], [a1, y - d, -hb], [a1, y - d, hb], [a0, y - d, hb]], G.tile2, [am, y + 1, 0]);
  // ridge crest with raised ends
  m.box(a0 + hip - 0.1, a1 - hip + 0.1, -0.13, 0.13, y + rise - 0.05, y + rise + 0.3, G.tile2);
  for (const a of [a0 + hip - 0.1, a1 - hip + 0.1]) m.box(a - 0.14, a + 0.14, -0.15, 0.15, y + rise + 0.3, y + rise + 0.55, G.tile2);
}

/** The paifang across both carriageways, and the Great Cat on the island in front of it. */
export const buildPaifang: LandmarkBuilder = ({ data, ctx }) => {
  const p = paifang(data);
  if (!p) return null;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  const m = new Model().frame({ cx: p.x - ox, cz: p.z - oz, ux: p.ux, uz: p.uz });
  let g = -Infinity;
  for (const s of p.piers) g = Math.max(g, ctx.height.sample(p.x + p.ux * s, p.z + p.uz * s));
  const [p0, p1, p2, p3] = p.piers, w = GATE.pier / 2, C = GATE.clear;
  G = pdEnabled() ? GATE_PHOTO : GATE_M5;
  if (ctx.detail !== 'high') {
    for (const s of p.piers) m.box(s - w, s + w, -w, w, g - 0.6, g + C, G.pier, null);
    m.box(p0 - 0.9, p3 + 0.9, -0.42, 0.42, g + C, g + 9.2, G.beam);
    m.box(p0 - 3.3, p3 + 3.3, -1.9, 1.9, g + 9.2, g + GATE.top, G.tile);
    const cx = GREAT_CAT.x - ox, cz = GREAT_CAT.z - oz, cg = ctx.height.sample(GREAT_CAT.x, GREAT_CAT.z);
    m.world();
    disc(m, cx, cz, 0, CAT.bed, cg + 0.16, 8, BED);
    m.box(cx - CAT.plinth, cx + CAT.plinth, cz - CAT.plinth, cz + CAT.plinth, cg + 0.1, cg + 0.18 + CAT.plinthH + CAT.height, WHITE);
    return m.mesh(ctx, 'padungan-paifang');
  }
  for (const s of p.piers) {
    m.box(s - w - 0.16, s + w + 0.16, -w - 0.16, w + 0.16, g - 0.6, g + 1.05, G.base);
    m.box(s - w, s + w, -w, w, g + 1.05, g + C, G.pier, null);
    for (const b of [-1, 1]) m.poly([[s - 0.3, g + 1.5, b * (w + 0.02)], [s + 0.3, g + 1.5, b * (w + 0.02)], [s + 0.3, g + C - 0.6, b * (w + 0.02)], [s - 0.3, g + C - 0.6, b * (w + 0.02)]], G.pier2, [s, g + 3, 0]);
    m.box(s - w - 0.06, s + w + 0.06, -w - 0.06, w + 0.06, g + C - 0.28, g + C, G.base, null);
  }
  // painted beam over all four piers: a cream panel over the middle bay, pink panels with blue ends over the others
  m.box(p0 - 0.9, p3 + 0.9, -0.42, 0.42, g + C, g + C + 0.9, G.beam);
  const pane = (a0: number, a1: number, y0: number, y1: number, c: THREE.Color, off: number) => {
    for (const b of [-1, 1]) m.poly([[a0, g + y0, b * off], [a1, g + y0, b * off], [a1, g + y1, b * off], [a0, g + y1, b * off]], c, [(a0 + a1) / 2, g + y0, 0]);
  };
  pane(p1 + w, p2 - w, C + 0.1, C + 0.8, G.cream, 0.44);
  for (const [a0, a1] of [[p0 + w, p1 - w], [p2 + w, p3 - w]]) {
    pane(a0 + 0.9, a1 - 0.9, C + 0.14, C + 0.76, G.pink, 0.44);
    pane(a0 + 0.1, a0 + 0.8, C + 0.14, C + 0.76, G.chevron, 0.44);
    pane(a1 - 0.8, a1 - 0.1, C + 0.14, C + 0.76, G.chevron, 0.44);
  }
  // name panels (dark, gold frame; the inscriptions are not reproduced) and the posts that carry the roofs
  const bays: [number, number, number][] = [[p0, p1, 9.2], [p1, p2, 8.4], [p2, p3, 9.2]];
  for (const [a0, a1, eave] of bays) {
    m.box(a0 - 0.2, a1 + 0.2, -0.3, 0.3, g + C + 0.9, g + eave, G.frieze);
    if (G === GATE_PHOTO) {
      // street fix 4: a rose panel nearly as wide as the bay in a gold frame, a paler field in it (inscriptions not reproduced)
      const d0 = a0 + 0.85, d1 = a1 - 0.85;
      pane(d0 - 0.08, d1 + 0.08, C + 1.04, C + 2.44, GOLD, 0.31);
      pane(d0, d1, C + 1.12, C + 2.36, G.panel, 0.33);
      pane(d0 + 0.55, d1 - 0.55, C + 1.42, C + 2.06, G.pink, 0.34);
      continue;
    }
    const c0 = (a0 + a1) / 2 - Math.min(2.3, (a1 - a0) / 2 - 1), c1 = (a0 + a1) / 2 + Math.min(2.3, (a1 - a0) / 2 - 1);
    pane(c0 - 0.08, c1 + 0.08, C + 1.12, C + 2.08, GOLD, 0.31);
    pane(c0, c1, C + 1.2, C + 2.0, G.panel, 0.33);
  }
  for (const s of p.piers) m.box(s - 0.32, s + 0.32, -0.32, 0.32, g + C + 0.9, g + 9.2, G.frieze, null);
  // roofs: low wings beyond the outer piers, a high roof over each carriageway bay, a lower one over the middle bay
  tiledRoof(m, p0 - 3.3, p0 + 1.7, 1.9, g + 7.3, 1.5);
  tiledRoof(m, p3 - 1.7, p3 + 3.3, 1.9, g + 7.3, 1.5);
  tiledRoof(m, p0 + 0.3, p1 + 0.7, 2.3, g + 9.2, 1.9);
  tiledRoof(m, p2 - 0.7, p3 - 0.3, 2.3, g + 9.2, 1.9);
  tiledRoof(m, p1 - 1.0, p2 + 1.0, 2.05, g + 8.4, 1.6);
  for (const am of [(p0 + p1) / 2 + 0.5, (p2 + p3) / 2 - 0.5]) {
    m.box(am - 1.5, am + 1.5, -0.3, 0.3, g + 11.0, g + GATE.top - 0.3, G.tile2, null);
    m.box(am - 1.75, am + 1.75, -0.5, 0.5, g + GATE.top - 0.3, g + GATE.top, G.tile);
  }

  // Street fix 4: the clock pillar on the island in front of the gate's west face (east-padungan-01, -05).
  const clock = gateClock(data);
  if (clock) {
    const cg = ctx.height.sample(clock.x, clock.z), K = m.frame({ cx: clock.x - ox, cz: clock.z - oz, ux: p.ux, uz: p.uz });
    K.box(-0.85, 0.85, -0.85, 0.85, cg - 0.3, cg + 0.45, G.base);
    K.box(-0.55, 0.55, -0.55, 0.55, cg + 0.45, cg + 3.3, CLOCK_STONE);
    K.box(-0.66, 0.66, -0.66, 0.66, cg + 3.3, cg + 3.45, G.pier2);
    K.box(-0.6, 0.6, -0.6, 0.6, cg + 3.45, cg + 4.65, CLOCK_STONE);
    K.box(-0.7, 0.7, -0.7, 0.7, cg + 4.65, cg + 4.85, G.base);
    for (const [ua, ub] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      // a white dial with a dark rim and two hands on each face
      const q = (r: number, u: number, out: number): V3 => [ua * out + ub * Math.cos(u) * r, cg + 4.05 + Math.sin(u) * r, ub * out + ua * Math.cos(u) * r];
      const dial = (r: number, out: number, c: THREE.Color) => K.poly(Array.from({ length: 10 }, (_, k) => q(r, (k / 10) * Math.PI * 2, out)), c, [0, cg + 4.05, 0]);
      dial(0.5, 0.605, CLOCK_RIM); dial(0.43, 0.615, WHITE);
      for (const [u, l] of [[1.9, 0.3], [0.5, 0.22]]) K.poly([q(0.03, u + Math.PI / 2, 0.625), q(l, u, 0.625), q(0.03, u - Math.PI / 2, 0.625)], CLOCK_RIM, [0, cg + 4.05, 0]);
    }
  }
  // The Great Cat, facing away from the gate, on a white plinth in a planted bed with a black and white kerb.
  const cx = GREAT_CAT.x - ox, cz = GREAT_CAT.z - oz, cg = ctx.height.sample(GREAT_CAT.x, GREAT_CAT.z);
  m.world();
  const garden = ctEnabled();
  const N = garden ? 0 : 28, R = CAT.bed;
  for (let k = 0; k < N; k++) {
    const u0 = (k / N) * Math.PI * 2, u1 = ((k + 1) / N) * Math.PI * 2, c = KERB[k % 2];
    const q = (r: number, u: number, y: number): V3 => [cx + Math.cos(u) * r, y, cz + Math.sin(u) * r];
    m.poly([q(R, u0, cg - 0.2), q(R, u1, cg - 0.2), q(R, u1, cg + 0.2), q(R, u0, cg + 0.2)], c, [cx, cg, cz]);
    m.poly([q(R - 0.28, u0, cg + 0.2), q(R, u0, cg + 0.2), q(R, u1, cg + 0.2), q(R - 0.28, u1, cg + 0.2)], c);
  }
  const P = CAT.plinth;
  if (garden) {
    // street fix 11: a garden, not a lawn (east-padungan-19), and the columnar trees by the gate's south end (-18)
    const side = Math.sign(p.fx * -p.uz + p.fz * p.ux) || 1;
    m.frame({ cx: p.x - ox, cz: p.z - oz, ux: p.ux, uz: p.uz });
    gateConifers(m, p3, side, (a, b) => ctx.height.sample(p.x + p.ux * a - p.uz * b, p.z + p.uz * a + p.ux * b));
    m.frame({ cx, cz, ux: p.fx, uz: p.fz });
    greatCatGarden(m, cg, P, cg + 0.18 + CAT.plinthH, (a, b) => ctx.height.sample(GREAT_CAT.x + p.fx * a - p.fz * b, GREAT_CAT.z + p.fz * a + p.fx * b));
    m.world();
  } else {
    disc(m, cx, cz, 2.6, R - 0.28, cg + 0.16, 14, BED);
    disc(m, cx, cz, 0, 2.6, cg + 0.18, 14, PAVE);
    m.box(cx - P, cx + P, cz - P, cz + P, cg + 0.1, cg + 0.18 + CAT.plinthH, WHITE_2, WHITE);
  }
  for (let k = 0; k < (garden ? 0 : 12); k++) {
    const u = (k / 12) * Math.PI * 2 + 0.2, d = 3.3 + (k % 3) * 0.55;
    shrub(m, cx + Math.cos(u) * d, cz + Math.sin(u) * d, cg + 0.16, 0.5 + (k % 4) * 0.13, SHRUB[k % 3]);
  }
  // the thin red frame that stands round the statue in the photograph
  const F = 2.3, fy = cg + 3.1;
  for (const [a, b] of [[-F, -F], [F, -F], [F, F], [-F, F]]) m.tube([cx + a, cg + 0.18, cz + b], [cx + a, fy, cz + b], 0.045, 0.045, 4, FRAME);
  for (const [a0, b0, a1, b1] of [[-F, -F, F, -F], [F, -F, F, F], [F, F, -F, F], [-F, F, -F, -F]]) m.tube([cx + a0, fy, cz + b0], [cx + a1, fy, cz + b1], 0.04, 0.04, 4, FRAME);
  // Icons Q3: the festival outfit of the day (lanterns or lights on the red frame, clothes on the cat)
  const outfit: Outfit = iconsEnabled() ? pageCalendar().outfit : 'none';
  const glow = new Model().world();
  if (outfit === 'cny') for (const [a, b] of [[-F, 0], [F, 0], [0, -F], [0, F]]) lantern(m, cx + a, cz + b, fy - 0.05);
  if (outfit === 'deepavali' || outfit === 'christmas') frameLights(glow, cx, cz, cg + 0.18, fy, F, outfit === 'christmas');
  m.frame({ cx, cz, ux: p.fx, uz: p.fz });
  const cy = cg + 0.18 + CAT.plinthH;
  cat(m, cy, CAT.height, true, iconsEnabled() ? EYE_BLUE : EYE);
  if (garden) catPink(m, cy, CAT.height);
  dress(m, cy, CAT.height, outfit);
  return withGlow(m.mesh(ctx, 'padungan-paifang'), glow, ctx);
};

// ---- Icons Q3: the Great Cat's festival outfits ------------------------------------------------------------------
// Described: red for Chinese New Year (2026: recycled tyres and community lanterns; here a red robe with gold trim and
// red lanterns on the frame), green songket for Hari Raya 2026 (a green baju and a sampin with gold bands, a black
// songkok), Orang Ulu dress for Gawai 2025 (a black top with bands of beadwork, a beaded headband with hornbill
// feathers), Santa clothes at Christmas, lights for Deepavali. The shapes are the game's own (APPROXIMATE); the colours
// follow the descriptions. Sources: docs/night2/icons/NOTES.md.

const RED = col(0xc0161d), GOLD_2 = col(0xe0b43c), GREEN = col(0x1d7a3c), BLACK = col(0x1b1b1d), FUR = col(0xf6f4ef);
const MAROON = col(0x6e1a2a), SAFFRON = col(0xf08a12), MARIGOLD = [col(0xf59a12), col(0xe86a0c)];
const BEADS = [col(0xe8b923), col(0xb3261e), col(0xf2efe6), col(0x1fa3a3)], FEATHER = [col(0x161616), col(0xf2f0ea)];
const BULBS = [col(0xffc23a), col(0xff5a2a), col(0x3ad07a), col(0x4aa8ff), col(0xff4fa8)];
/** The Great Cat's body profile (radius, height) in cat heights, as `cat()` draws it. */
const BODY: [number, number][] = [[0.2, 0], [0.27, 0.1], [0.26, 0.28], [0.2, 0.46], [0.14, 0.6], [0.1, 0.66]];

/** A garment round the body from `y0` to `y1` (cat heights), just outside its surface; `c` may vary per ring. */
function robe(m: Model, y: number, h: number, y0: number, y1: number, c: THREE.Color | ((ring: number) => THREE.Color), out = 0.018): void {
  const r = (yy: number) => {
    for (let i = 1; i < BODY.length; i++) if (yy <= BODY[i][1]) { const [r0, a] = BODY[i - 1], [r1, b] = BODY[i]; return r0 + ((r1 - r0) * (yy - a)) / (b - a); }
    return 0.1;
  };
  const prof: [number, number][] = [];
  // (flared at the hem, over the haunches)
  for (let k = 0; k <= 6; k++) { const yy = y0 + ((y1 - y0) * k) / 6; prof.push([(r(yy) + out + Math.max(0, 0.22 - yy) * 0.3) * h, y + yy * h]); }
  m.lathe(-0.04 * h, 0, prof, 12, c);
}

function dress(m: Model, y: number, h: number, o: Outfit): void {
  const P = (a: number, yy: number, b: number): V3 => [a * h, y + yy * h, b * h];
  const head = (ring: [number, number][], c: THREE.Color) => m.lathe(0.02 * h, 0, ring.map(([r, yy]) => [r * h, y + yy * h]), 12, c);
  // sleeves over the standing foreleg and the root of the raised (left) paw, in the garment's colour
  const sleeves = (c: THREE.Color) => {
    m.tube(P(0.18, 0.03, 0.09), P(0.14, 0.45, 0.09), 0.072 * h, 0.068 * h, 6, c);
    m.tube(P(0.11, 0.45, -0.1), P(0.2, 0.545, -0.1), 0.07 * h, 0.066 * h, 6, c, true);
  };
  if (o !== 'none') sleeves(o === 'raya' ? GREEN : o === 'gawai' ? BLACK : o === 'deepavali' ? MAROON : RED);
  if (o === 'cny') {
    robe(m, y, h, 0.03, 0.62, RED);
    robe(m, y, h, 0.03, 0.08, GOLD_2, 0.03);
    robe(m, y, h, 0.57, 0.63, GOLD_2, 0.03);
    for (let k = 0; k < 4; k++) m.tube(P(0.22, 0.48 - k * 0.09, -0.04), P(0.23, 0.48 - k * 0.09, 0.04), 0.012 * h, 0.012 * h, 4, GOLD_2, true);
  } else if (o === 'raya') {
    robe(m, y, h, 0.28, 0.62, GREEN);
    robe(m, y, h, 0.03, 0.3, (k) => (k % 2 ? GOLD_2 : GREEN), 0.035); // the songket sampin: gold bands in green
    robe(m, y, h, 0.57, 0.63, GOLD_2, 0.03);
    head([[0.118, 0.85], [0.12, 0.95], [0.1, 0.965], [0, 0.97]], BLACK); // songkok
  } else if (o === 'gawai') {
    robe(m, y, h, 0.05, 0.62, (k) => (k === 2 || k === 4 ? BEADS[k / 2] : BLACK));
    robe(m, y, h, 0.05, 0.09, BEADS[1], 0.03);
    robe(m, y, h, 0.57, 0.63, BEADS[0], 0.03);
    head([[0.15, 0.83], [0.152, 0.87], [0.13, 0.875]], BEADS[3]); // beaded headband
    for (let k = -1; k <= 1; k++) m.tube(P(-0.1, 0.87, k * 0.05), P(-0.16, 1.18 - Math.abs(k) * 0.05, k * 0.09), 0.018 * h, 0.006 * h, 4, FEATHER[(k + 2) % 2], true);
  } else if (o === 'deepavali') {
    // Round 2: a sari as well as the lights (Borneo Post 9 Oct 2025 and its photographs, looked at only): a maroon top,
    // a saffron skirt with a gold border, the draped end over the left shoulder, marigold garlands, a gold head ornament.
    robe(m, y, h, 0.03, 0.42, SAFFRON, 0.03);
    robe(m, y, h, 0.03, 0.08, GOLD_2, 0.045);
    robe(m, y, h, 0.4, 0.62, MAROON);
    m.tube(P(0.1, 0.24, 0.2), P(0.16, 0.6, -0.12), 0.05 * h, 0.04 * h, 6, SAFFRON); // the pallu, across the body
    for (const [yy, r0, n] of [[0.6, 0.165, 18], [0.5, 0.215, 22]] as const) {
      for (let k = 0; k < n; k++) {
        const u = (k / n) * Math.PI * 2, a = -0.04 + Math.cos(u) * r0, b = Math.sin(u) * r0, d = 0.022;
        if (Math.cos(u) < -0.5 && yy < 0.55) continue; // (the long garland hangs in front only)
        m.box((a - d) * h, (a + d) * h, (b - d) * h, (b + d) * h, y + (yy - d) * h, y + (yy + d) * h, MARIGOLD[k % 2]);
      }
    }
    head([[0.158, 0.855], [0.16, 0.875], [0.14, 0.88]], GOLD_2); // head band
    m.lathe(0.172 * h, 0, [[0.001, y + 0.85 * h], [0.022 * h, y + 0.865 * h], [0.001, y + 0.885 * h]], 6, GOLD_2); // forehead ornament
  } else if (o === 'christmas') {
    robe(m, y, h, 0.03, 0.62, RED);
    robe(m, y, h, 0.03, 0.1, FUR, 0.04);
    robe(m, y, h, 0.56, 0.63, FUR, 0.04);
    robe(m, y, h, 0.29, 0.335, BLACK, 0.03);
    m.box(0.24 * h, 0.28 * h, -0.035 * h, 0.035 * h, y + 0.29 * h, y + 0.335 * h, GOLD_2);
    head([[0.16, 0.83], [0.165, 0.87], [0.15, 0.88]], FUR); // hat brim
    m.tube(P(0.0, 0.87, 0), P(-0.05, 1.08, 0.06), 0.14 * h, 0.07 * h, 8, RED);
    m.tube(P(-0.05, 1.08, 0.06), P(-0.17, 1.12, 0.17), 0.07 * h, 0.03 * h, 6, RED, true);
    m.lathe(-0.17 * h, 0.17 * h, [[0.001, y + 1.08 * h], [0.045 * h, y + 1.12 * h], [0.001, y + 1.165 * h]], 6, FUR);
  }
}

/** A red paper lantern hanging from the frame at (x, z), its cord's top at y (world frame). */
function lantern(m: Model, x: number, z: number, y: number): void {
  m.tube([x, y, z], [x, y - 0.38, z], 0.01, 0.01, 3, GOLD_2);
  m.lathe(x, z, [[0.05, y - 0.38], [0.2, y - 0.48], [0.24, y - 0.62], [0.2, y - 0.76], [0.05, y - 0.86]], 10, RED, 0, true, true);
  m.tube([x, y - 0.86, z], [x, y - 1.1, z], 0.025, 0.004, 4, GOLD_2);
}

/** Strings of coloured bulbs along the red frame's posts and top (Deepavali; warm white and red at Christmas). */
function frameLights(g: Model, cx: number, cz: number, y0: number, y1: number, F: number, christmas: boolean): void {
  const XMAS = [BULBS[0], BULBS[1], BULBS[2]];
  const bulb = (x: number, y: number, z: number, k: number) => g.box(x - 0.035, x + 0.035, z - 0.035, z + 0.035, y - 0.035, y + 0.035, christmas ? XMAS[k % 3] : BULBS[k % 5]);
  let k = 0;
  const corners: [number, number][] = [[-F, -F], [F, -F], [F, F], [-F, F]];
  for (let i = 0; i < 4; i++) {
    const [a0, b0] = corners[i], [a1, b1] = corners[(i + 1) % 4];
    for (let t = 0; t < 1; t += 0.06) bulb(cx + a0 + (a1 - a0) * t, y1 + 0.06 - Math.sin(t * Math.PI) * 0.22, cz + b0 + (b1 - b0) * t, k++);
    for (let yy = y0 + 0.3; yy < y1; yy += 0.28) bulb(cx + a0 * 1.02, yy, cz + b0 * 1.02, k++);
  }
}

/** The model, plus the bulbs (if any) drawn with the lamp-glow material, which lights up at night. */
function withGlow(mesh: THREE.Mesh | null, glow: Model, ctx: BuildContext): THREE.Object3D | null {
  const bulbs = glow.mesh(ctx, 'great-cat-lights');
  if (!mesh || !bulbs) return mesh;
  bulbs.material = ctx.mats.lampGlow;
  bulbs.castShadow = false;
  delete bulbs.userData.landmark;
  const g = new THREE.Group();
  g.name = 'padungan-paifang-lit';
  g.add(mesh, bulbs);
  return g;
}
