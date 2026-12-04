import { assertGeneric } from '../landmarks/protect.ts';
import * as THREE from 'three';
import type { BuildingData } from '../types.ts';
import type { GeoBuf } from '../Materials.ts';
import type { BuildContext } from '../ChunkManager.ts';
import { ARCADE_DEPTH, edgeOutward, insetEdges, pointInRingFlat, ringArea2 } from './frontage.ts';
import { quad, rowFrame } from './Shophouse.ts';
import type { RowFrame } from './Shophouse.ts';
import { HT, HT_WHITE, htSub, htUV } from './HeritageAtlas.ts';
import { AWN, FRONT, ORN, STYLE, TOP, WIN, planFront, sideFront, v9FacadePaint } from '../district/mainBazaar.ts';
import type { Lot } from '../district/mainBazaar.ts';
import { v9Lot, v9SeamEdge, v9TrimCorner } from '../district/v9flag.ts';
import { FLOOR_RISE, ITEM, lotFloor, lotItems } from '../district/frontLayout.ts';
import { blob } from '../district/Dressing.ts';

// High-fidelity shophouse rows for the Main Bazaar test district. Unlike arch/Shophouse.ts (flat
// painted facades), every lot here is modelled: masonry piers, a raised five-foot way, an open
// shopfront with a lit interior, recessed windows with hinged louvre shutters, awnings, cornices,
// parapets or tiled eaves, per-lot roof heights and the goods shops stack outside.
//
// Real: block outline, frontage edges, lot count (see district/mainBazaar.ts).
// Approximate: each lot's style, colours and storey count unless the lot is "described".

type P3 = [number, number, number];
/** Heights above the block's ground datum (metres). */
export const HH = { floor: 0.14, beam0: 3.05, beam1: 3.85, upper: 3.25, upper3: 3.05 };
const D = ARCADE_DEPTH;

export function lotTop(lot: Lot): number {
  return HH.beam1 + HH.upper + (lot.storeys - 2) * HH.upper3;
}
/** Height of the parapet above the eaves line for a lot (0 = tiled eave, no parapet). */
function parapet(lot: Lot): number {
  if (lot.top !== undefined) return lot.top === TOP.eave ? 0 : lot.top === TOP.cornice ? 0.4 : lot.top === TOP.parapet ? 0.95 : 0.5; // street fix
  return lot.style === STYLE.vernacular ? 0 : lot.style === STYLE.straits ? 0.95 : lot.style === STYLE.deco ? 1.15 : 0.6;
}

const c1 = new THREE.Color(), c2 = new THREE.Color(), c3 = new THREE.Color();
const hex = (c: THREE.Color, h: number, m = 1) => c.setHex(h).multiplyScalar(m);
const rgb = (c: THREE.Color, r: number, g: number, b: number) => c.setRGB(r, g, b);

/** Local frame of one lot: a = metres along the frontage, d = depth behind the street face, y = height. */
class Frame {
  constructor(readonly buf: GeoBuf, readonly x0: number, readonly z0: number, readonly ex: number, readonly ez: number, readonly nx: number, readonly nz: number) {}
  p(a: number, d: number, y: number): P3 {
    return [this.x0 + this.ex * a - this.nx * d, y, this.z0 + this.ez * a - this.nz * d];
  }
  /** Vertical quad facing the street at depth d. */
  face(a0: number, a1: number, y0: number, y1: number, d: number, col: THREE.Color, uv: readonly number[] = HT_WHITE): void {
    if (a1 - a0 < 1e-3 || y1 - y0 < 1e-3) return;
    quad(this.buf, this.p(a0, d, y0), this.p(a1, d, y0), this.p(a1, d, y1), this.p(a0, d, y1), this.nx, 0, this.nz, col, uv);
  }
  /** Vertical quad across the frontage at position a, facing along +e (dir 1) or -e (dir -1). */
  side(a: number, d0: number, d1: number, y0: number, y1: number, dir: number, col: THREE.Color, uv: readonly number[] = HT_WHITE): void {
    quad(this.buf, this.p(a, d0, y0), this.p(a, d1, y0), this.p(a, d1, y1), this.p(a, d0, y1), this.ex * dir, 0, this.ez * dir, col, uv);
  }
  /** Horizontal quad facing up (dir 1) or down (dir -1). */
  flat(a0: number, a1: number, d0: number, d1: number, y: number, dir: number, col: THREE.Color, uv: readonly number[] = HT_WHITE): void {
    quad(this.buf, this.p(a0, d0, y), this.p(a1, d0, y), this.p(a1, d1, y), this.p(a0, d1, y), 0, dir, 0, col, uv);
  }
  /** Box (no bottom). d0 is the street-side face. */
  box(a0: number, a1: number, d0: number, d1: number, y0: number, y1: number, col: THREE.Color, uv: readonly number[] = HT_WHITE, top = true): void {
    this.face(a0, a1, y0, y1, d0, col, uv);
    quad(this.buf, this.p(a1, d1, y0), this.p(a0, d1, y0), this.p(a0, d1, y1), this.p(a1, d1, y1), -this.nx, 0, -this.nz, col, uv);
    this.side(a0, d0, d1, y0, y1, -1, col, uv);
    this.side(a1, d0, d1, y0, y1, 1, col, uv);
    if (top) this.flat(a0, a1, d0, d1, y1, 1, col, uv);
  }
  /** Sloping quad from (d0, y0) to (d1, y1) across a0..a1 (awnings, eaves). */
  slope(a0: number, a1: number, d0: number, y0: number, d1: number, y1: number, col: THREE.Color, uv: readonly number[] = HT_WHITE): void {
    const run = d1 - d0, rise = y1 - y0, l = Math.hypot(run, rise) || 1;
    // Upward-facing normal of the slope.
    let ny = Math.abs(run) / l, k = (rise / l) * Math.sign(run || 1);
    quad(this.buf, this.p(a0, d0, y0), this.p(a1, d0, y0), this.p(a1, d1, y1), this.p(a0, d1, y1), this.nx * k, ny, this.nz * k, col, uv);
  }
}

interface Win { a0: number; a1: number; y0: number; y1: number }

/** Wall from y0 to y1 across the lot with recessed openings; plaster streaks hang from vTop. */
function wallWithOpenings(f: Frame, w: number, y0: number, y1: number, vBot: number, vTop: number, wins: Win[], col: THREE.Color, reveal: THREE.Color, recess: number): void {
  const uv = (a0: number, a1: number, ya: number, yb: number) => htSub(HT.plaster, Math.max(0, a0 / w), (ya - vBot) / (vTop - vBot), Math.min(1, a1 / w), (yb - vBot) / (vTop - vBot));
  let a = 0;
  for (const o of wins) {
    f.face(a, o.a0, y0, y1, 0, col, uv(a, o.a0, y0, y1));
    f.face(o.a0, o.a1, y0, o.y0, 0, col, uv(o.a0, o.a1, y0, o.y0));
    f.face(o.a0, o.a1, o.y1, y1, 0, col, uv(o.a0, o.a1, o.y1, y1));
    f.side(o.a0, 0, recess, o.y0, o.y1, 1, reveal);
    f.side(o.a1, 0, recess, o.y0, o.y1, -1, reveal);
    f.flat(o.a0, o.a1, 0, recess, o.y0, 1, reveal);
    f.flat(o.a0, o.a1, 0, recess, o.y1, -1, reveal);
    a = o.a1;
  }
  f.face(a, w, y0, y1, 0, col, uv(a, w, y0, y1));
}

/** One hinged louvre leaf. hinge = a of the jamb, dir = -1 for the left leaf, open = 0 closed .. 1 perpendicular. */
function leaf(f: Frame, hinge: number, dir: number, lw: number, y0: number, y1: number, recess: number, open: number, col: THREE.Color): void {
  const uv = htUV(HT.louvre);
  if (open <= 0) { f.face(dir < 0 ? hinge : hinge - lw, dir < 0 ? hinge + lw : hinge, y0, y1, recess - 0.04, col, uv); return; }
  const ang = open * 2.6; // radians swung out from the closed position (past 90 degrees it folds back toward the wall)
  const aEnd = hinge - dir * lw * Math.cos(ang), dEnd = -lw * Math.sin(ang) - 0.02;
  // Leaf plane from the hinge (at the wall face) to its free edge.
  const p0 = f.p(hinge, 0, y0), p1 = f.p(aEnd, dEnd, y0), p2 = f.p(aEnd, dEnd, y1), p3 = f.p(hinge, 0, y1);
  const vx = p1[0] - p0[0], vz = p1[2] - p0[2], l = Math.hypot(vx, vz) || 1;
  quad(f.buf, p0, p1, p2, p3, (vz / l) * dir, 0, (-vx / l) * dir, col, uv);
}

/** Street fix: a flat octagon on the wall (a plaster roundel), three quads. */
function disc(f: Frame, a: number, y: number, r: number, d: number, col: THREE.Color): void {
  const p = (k: number): P3 => f.p(a + r * Math.cos((Math.PI * (k + 0.5)) / 4), d, y + r * Math.sin((Math.PI * (k + 0.5)) / 4));
  for (const [i, j, k, l] of [[7, 0, 1, 2], [7, 2, 3, 6], [6, 3, 4, 5]]) quad(f.buf, p(i), p(j), p(k), p(l), f.nx, 0, f.nz, col, HT_WHITE);
}

/**
 * Street fix: the upper floors of a Main Bazaar lot as the 2024 photographs show the row (docs/research/street-photos):
 * a flat plastered wall in the lot's own paint, two windows or one glazed band per floor rather than three shuttered
 * ones, a modern skin on the few rebuilt lots, and a facade that ends under the roof's eave or a low cornice.
 * Drawn for every lot that carries `win` (district/mainBazaar.ts LOT_TABLE and its photo rule).
 */
function addUpperPhoto(f: Frame, lot: Lot, w: number, g: number): void {
  const win = lot.win!, levels = lot.storeys - 1, base = g + HH.beam1, top = g + lotTop(lot), h = lot.h;
  const tone = 0.96 + ((h >>> 4) % 8) / 100;
  const trim = hex(c2, lot.trim).clone(), join = hex(c3, lot.joinery).clone();
  const m = 0.42; // plain wall at each party wall
  const lat = htUV(HT.lattice), lou = htUV(HT.louvre), span = w - 2 * m;
  let wallC = hex(c1, lot.wall, tone).clone();
  for (let l = 0; l < levels; l++) {
    const y0 = base + (l === 0 ? 0 : HH.upper + (l - 1) * HH.upper3), y1 = y0 + (l === 0 ? HH.upper : HH.upper3);
    wallC = hex(c1, l > 0 && lot.wall2 !== undefined ? lot.wall2 : lot.wall, tone).clone();
    const reveal = wallC.clone().multiplyScalar(0.72);
    const kind = win[Math.min(l, win.length - 1)];
    if (kind === WIN.screen || kind === WIN.glass || kind === WIN.trellis) {
      // A modern skin over the whole floor, a hand in front of the old wall line, between the concrete floor edges.
      const d = -0.12, a0 = 0.06, a1 = w - 0.06, yb = y0 + 0.12;
      const cols = kind === WIN.screen ? 1 : Math.max(2, Math.round((a1 - a0) / 1.15)), rows = kind === WIN.trellis ? 3 : kind === WIN.glass ? 2 : 1;
      const col = kind === WIN.screen ? join : kind === WIN.glass ? wallC.clone().multiplyScalar(1.7) : wallC;
      const uv = kind === WIN.screen ? htSub(HT.roller, 0, 0.08, 1, 0.6) : kind === WIN.glass ? htUV(HT.glass) : lat;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) f.face(a0 + ((a1 - a0) * i) / cols, a0 + ((a1 - a0) * (i + 1)) / cols, yb + ((y1 - yb) * j) / rows, yb + ((y1 - yb) * (j + 1)) / rows, d, col, uv);
      f.side(a0, d, 0, y0, y1, -1, reveal); f.side(a1, d, 0, y0, y1, 1, reveal);
      f.face(0, w, y0 - 0.02, yb, -0.16, kind === WIN.glass ? reveal : wallC); f.flat(0, w, -0.16, 0, yb, 1, wallC); f.flat(0, w, -0.16, 0, y0 - 0.02, -1, reveal);
      f.face(0, a0, y0, y1, 0, wallC); f.face(a1, w, y0, y1, 0, wallC);
      continue;
    }
    const sill = y0 + 0.78, head = y0 + 2.38;
    const n = kind === WIN.lv3 || kind === WIN.cs3 ? 3 : kind === WIN.lv2 || kind === WIN.cs2 || kind === WIN.arch2 ? 2 : kind === WIN.board ? 0 : 1;
    const wins: Win[] = [];
    if (n >= 2) {
      const ww = n === 3 ? Math.min(0.86, span / 3 - 0.24) : Math.min(1.16, span / 2 - 0.34);
      for (let k = 0; k < n; k++) { const c = m + (span * (k + 0.5)) / n; wins.push({ a0: c - ww / 2, a1: c + ww / 2, y0: sill, y1: kind === WIN.arch2 ? head - ww / 2 + 0.12 : head }); }
    } else if (n === 1) {
      if (kind === WIN.balc) wins.push({ a0: m - 0.1, a1: w - m + 0.1, y0: y0 + 0.14, y1: y0 + 2.5 });
      else wins.push({ a0: m + 0.12, a1: w - m - 0.12, y0: kind === WIN.lv4 ? sill : y0 + 0.98, y1: kind === WIN.lv4 ? head : head - 0.06 });
    }
    const recess = kind === WIN.balc ? 1.0 : 0.16;
    wallWithOpenings(f, w, y0, y1, base, top, wins, wallC, reveal, recess);
    for (const o of wins) {
      const ow = o.a1 - o.a0, mid = (o.a0 + o.a1) / 2, d = recess - 0.05;
      if (kind === WIN.lv2 || kind === WIN.lv3) { f.face(o.a0, mid, o.y0, o.y1, d, join, lou); f.face(mid, o.a1, o.y0, o.y1, d, join, lou); }
      else if (kind === WIN.lv4) for (let q = 0; q < 4; q++) f.face(o.a0 + (ow * q) / 4, o.a0 + (ow * (q + 1)) / 4, o.y0, o.y1, d, join, lou);
      else if (kind === WIN.band) { const k = Math.max(2, Math.round(ow / 1.05)); for (let q = 0; q < k; q++) f.face(o.a0 + (ow * q) / k, o.a0 + (ow * (q + 1)) / k, o.y0, o.y1, d, join, lat); }
      else if (kind === WIN.balc) {
        // Back wall in shade with a pair of shuttered doors, and the balustrade on the street face.
        f.face(o.a0, o.a1, o.y0, o.y1, recess, wallC.clone().multiplyScalar(0.55), htSub(HT.plaster, 0, 0.2, 1, 0.8));
        f.face(mid - 0.78, mid, o.y0, o.y0 + 2.08, recess - 0.03, join, lou); f.face(mid, mid + 0.78, o.y0, o.y0 + 2.08, recess - 0.03, join, lou);
        f.face(o.a0, o.a1, o.y0, o.y0 + 0.86, 0, wallC, htSub(HT.stripes, 0, 0.3, 1, 0.7));
        f.box(o.a0, o.a1, -0.05, 0.1, o.y0 + 0.86, o.y0 + 0.94, trim);
      } else {
        f.face(o.a0, o.a1, o.y0, o.y1, d, join, lat);
        if (kind === WIN.arch2) f.face(o.a0 - 0.05, o.a1 + 0.05, o.y1, o.y1 + ow / 2 + 0.05, -0.012, wallC, htUV(HT.fanlight));
      }
      if (kind !== WIN.balc) { f.face(o.a0 - 0.06, o.a1 + 0.06, o.y0 - 0.08, o.y0, -0.07, trim); f.flat(o.a0 - 0.06, o.a1 + 0.06, -0.07, 0, o.y0, 1, trim); }
      // Ornament tied to an opening.
      if (lot.orn === ORN.hoods) f.slope(o.a0 - 0.2, o.a1 + 0.2, -0.02, o.y1 + 0.46, -0.85, o.y1 + 0.12, rgb(c1, 0.62, 0.63, 0.63), htUV(HT.zinc));
      else if (lot.orn === ORN.ledges) f.box(o.a0 - 0.14, o.a1 + 0.14, -0.46, 0, o.y1 + 0.05, o.y1 + 0.15, wallC.clone().multiplyScalar(0.9));
      else if (lot.orn === ORN.panels && l === 0) {
        // Stucco panels each side of the shutters, with a painted tablet over them (the light-blue lot).
        for (const a of [o.a0 - 0.3, o.a1 + 0.06]) f.face(a, a + 0.24, o.y0 - 0.06, o.y1 + 0.06, -0.015, trim);
        f.face(o.a0 + 0.1, o.a1 - 0.1, o.y1 + 0.2, o.y1 + 0.46, -0.015, hex(c1, 0x2f6fb5));
      }
    }
    if (lot.orn === ORN.ledges && kind !== WIN.balc) f.box(m - 0.1, w - m + 0.1, -0.42, 0, y0 + 0.14, y0 + 0.7, wallC.clone().multiplyScalar(0.94), htSub(HT.plaster, 0, 0.6, 1, 0.9));
    else if (lot.orn === ORN.roundels && n === 2) { const gold = hex(c1, lot.wall2 ?? 0xd9a531).clone(); disc(f, w / 2, (sill + head) / 2 + 0.34, 0.33, -0.02, gold); disc(f, w / 2, (sill + head) / 2 - 0.42, 0.21, -0.02, gold); }
    else if (lot.orn === ORN.panels && l === 0) f.face(m - 0.2, w - m + 0.2, head + 0.14, head + 0.52, -0.01, trim);
    else if (lot.orn === ORN.bands) for (const y of [sill - 0.36, head + 0.3]) { f.face(0, w, y, y + 0.11, -0.04, trim); f.flat(0, w, -0.04, 0, y + 0.11, 1, trim); }
    else if (lot.orn === ORN.pent) f.slope(0.05, w - 0.05, -0.02, y0 + 0.5, -0.8, y0 + 0.14, hex(c1, 0xa5573f), htUV(HT.zinc));
    // String course at the floor line.
    f.face(0, w, y0 - 0.02, y0 + 0.12, -0.07, trim); f.flat(0, w, -0.07, 0, y0 + 0.12, 1, trim); f.flat(0, w, -0.07, 0, y0 - 0.02, -1, trim);
  }
  // Contrasting pilasters at the party walls, where the lot has them.
  if (lot.pil !== undefined) {
    const pc = hex(c1, lot.pil).clone();
    f.face(0, 0.3, base, top, -0.06, pc); f.side(0.3, -0.06, 0, base, top, 1, pc);
    f.face(w - 0.3, w, base, top, -0.06, pc); f.side(w - 0.3, -0.06, 0, base, top, -1, pc);
  }
  // Top: nothing under an oversailing eave (the roof draws eave, soffit and fascia); otherwise cornice and parapet, or a plain coping.
  const pp = parapet(lot);
  if (pp > 0) {
    const uv = htSub(HT.plaster, 0, 0.7, 1, 1);
    if (lot.top !== TOP.flat) { f.box(0, w, -0.22, 0, top - 0.14, top + 0.06, trim); f.box(0, w, -0.1, 0, top - 0.28, top - 0.14, trim); }
    f.face(0, w, top, top + pp, 0, wallC, uv);
    quad(f.buf, f.p(w, 0.22, top), f.p(0, 0.22, top), f.p(0, 0.22, top + pp), f.p(w, 0.22, top + pp), -f.nx, 0, -f.nz, wallC, uv);
    f.box(0, w, -0.05, 0.27, top + pp, top + pp + 0.08, lot.top === TOP.flat ? wallC : trim);
    if (lot.top === TOP.parapet && (h >>> 9) % 2 === 0) f.box(w / 2 - 1.05, w / 2 + 1.05, -0.03, 0.22, top + pp + 0.08, top + pp + 0.5, wallC, uv);
  }
  // Air-conditioner condenser and a rain-water downpipe: on almost every lot.
  if ((h >>> 26) % 4 !== 0 && win[0] !== WIN.screen && win[0] !== WIN.glass) {
    const a = w - 1.12, y = base + 0.2;
    f.box(a, a + 0.78, -0.34, -0.02, y, y + 0.55, rgb(c1, 0.82, 0.83, 0.82));
    f.face(a + 0.08, a + 0.5, y + 0.08, y + 0.47, -0.345, rgb(c1, 0.3, 0.31, 0.32));
  }
  f.box(w - 0.14, w - 0.04, -0.1, 0, g + HH.beam0, top - 0.2, rgb(c1, 0.78, 0.77, 0.73), HT_WHITE, false);
}

function addUpper(f: Frame, lot: Lot, w: number, g: number): void {
  if (lot.win) { addUpperPhoto(f, lot, w, g); return; }
  const levels = lot.storeys - 1;
  const top = g + lotTop(lot), base = g + HH.beam1;
  const wallC = hex(c1, lot.wall, 0.96 + ((lot.h >>> 4) % 8) / 100).clone();
  const trim = hex(c2, lot.trim).clone();
  const join = hex(c3, lot.joinery).clone();
  const reveal = wallC.clone().multiplyScalar(0.78);
  const pil = lot.style === STYLE.vernacular ? 0.3 : 0.4; // clear margin at each party wall
  const h = lot.h;
  for (let l = 0; l < levels; l++) {
    const y0 = base + (l === 0 ? 0 : HH.upper + (l - 1) * HH.upper3), y1 = l === levels - 1 ? top : y0 + HH.upper;
    const wins: Win[] = [];
    const nW = lot.style === STYLE.deco || lot.style === STYLE.modern ? 2 : 3;
    const ww = lot.style === STYLE.deco ? Math.min(1.5, (w - 2 * pil) / 2 - 0.4) : lot.style === STYLE.modern ? Math.min(1.45, (w - 2 * pil) / 2 - 0.35) : Math.min(0.98, (w - 2 * pil) / 3 - 0.28);
    const s0 = y0 + (lot.style === STYLE.vernacular ? 0.62 : lot.style === STYLE.straits ? 0.7 : 0.95);
    const s1 = y0 + (lot.style === STYLE.vernacular ? 2.42 : lot.style === STYLE.straits ? 2.2 : 2.25);
    for (let k = 0; k < nW; k++) {
      const c = pil + ((w - 2 * pil) * (k + 0.5)) / nW;
      wins.push({ a0: c - ww / 2, a1: c + ww / 2, y0: s0, y1: s1 });
    }
    const recess = lot.style === STYLE.modern ? 0.1 : 0.2;
    wallWithOpenings(f, w, y0, y1, base, top, wins, wallC, reveal, recess);
    wins.forEach((o, k) => {
      const bits = (h >>> (5 + k * 3 + l * 9)) & 7;
      const casement = lot.style === STYLE.straits && (lot.group + (h >>> 28)) % 3 === 0; // multi-pane glazed casements in painted frames
      if (casement) { f.face(o.a0, o.a1, o.y0, o.y1, recess - 0.06, join.clone().lerp(rgb(c1, 1, 1, 1), 0.55), htUV(HT.glass)); f.box(o.a0 - 0.06, o.a1 + 0.06, -0.07, 0, o.y0 - 0.08, o.y0, trim); return; }
      if (lot.style === STYLE.deco || lot.style === STYLE.modern) {
        f.face(o.a0, o.a1, o.y0, o.y1, recess, rgb(c1, 0.95, 0.95, 0.95), htUV(HT.glass));
        if (lot.style === STYLE.deco) {
          // Concrete sunshade over the window and a projecting sill: the 1930s-50s look.
          f.box(o.a0 - 0.18, o.a1 + 0.18, -0.42, 0, o.y1 + 0.04, o.y1 + 0.14, trim);
          f.box(o.a0 - 0.08, o.a1 + 0.08, -0.1, 0, o.y0 - 0.1, o.y0, trim);
        }
        return;
      }
      // Dark room behind (the upper halls are unlit by day), then the two louvre leaves.
      f.face(o.a0, o.a1, o.y0, o.y1, recess, rgb(c1, 0.16, 0.15, 0.14));
      const lw = (o.a1 - o.a0) / 2;
      const openL = bits & 1 ? 0 : bits & 2 ? 0.9 : 0.45, openR = bits & 4 ? 0 : bits & 2 ? 0.9 : 0.3;
      leaf(f, o.a0, -1, lw, o.y0, o.y1, recess, openL, join);
      leaf(f, o.a1, 1, lw, o.y0, o.y1, recess, openR, join);
      f.box(o.a0 - 0.06, o.a1 + 0.06, -0.07, 0, o.y0 - 0.08, o.y0, trim); // sill
      if (lot.style === STYLE.straits) {
        // Moulded surround and a flat hood.
        f.box(o.a0 - 0.14, o.a1 + 0.14, -0.1, 0, o.y1 + 0.02, o.y1 + 0.14, trim);
        f.box(o.a0 - 0.1, o.a0, -0.05, 0, o.y0, o.y1 + 0.02, trim, HT_WHITE, false);
        f.box(o.a1, o.a1 + 0.1, -0.05, 0, o.y0, o.y1 + 0.02, trim, HT_WHITE, false);
      } else {
        f.box(o.a0 - 0.08, o.a1 + 0.08, -0.06, 0, o.y1, o.y1 + 0.1, trim); // timber head
      }
    });
    // String course at each floor line.
    f.box(0, w, -0.09, 0, y0 - 0.02, y0 + 0.13, trim);
    if (lot.style === STYLE.deco) { f.box(0, w, -0.05, 0, s0 - 0.28, s0 - 0.2, trim); f.box(0, w, -0.05, 0, s1 + 0.3, s1 + 0.38, trim); }
  }
  // Pilasters at the party walls (shared with the neighbour: drawn at this lot's start only).
  if (lot.style !== STYLE.vernacular) f.box(-0.2, 0.2, -0.08, 0, base, top + parapet(lot), trim);
  // Top: tiled eave, or cornice + parapet.
  const pp = parapet(lot);
  if (pp > 0) {
    f.box(0, w, -0.2, 0, top - 0.16, top + 0.04, trim);
    f.box(0, w, -0.1, 0, top - 0.3, top - 0.16, trim);
    const uv = htSub(HT.plaster, 0, 0.7, 1, 1);
    f.face(0, w, top + 0.04, top + pp, 0, wallC, uv);
    quad(f.buf, f.p(w, 0.22, top), f.p(0, 0.22, top), f.p(0, 0.22, top + pp), f.p(w, 0.22, top + pp), -f.nx, 0, -f.nz, wallC, uv);
    f.box(0, w, -0.06, 0.28, top + pp, top + pp + 0.09, trim);
    if (lot.style === STYLE.straits && (h >>> 9) % 2 === 0) {
      // Small pediment in the middle of the parapet.
      f.box(w / 2 - 1.1, w / 2 + 1.1, -0.04, 0.22, top + pp + 0.09, top + pp + 0.5, wallC, uv);
      f.box(w / 2 - 0.7, w / 2 + 0.7, -0.04, 0.22, top + pp + 0.5, top + pp + 0.82, wallC, uv);
      f.box(w / 2 - 1.2, w / 2 + 1.2, -0.08, 0.26, top + pp + 0.82 - 0.36, top + pp + 0.82 - 0.3, trim);
    } else if (lot.style === STYLE.deco) {
      f.box(w / 2 - 0.9, w / 2 + 0.9, -0.05, 0.22, top + pp + 0.09, top + pp + 0.55, wallC, uv);
      f.box(w / 2 - 0.22, w / 2 + 0.22, -0.12, 0.1, top - 1.2, top + pp + 1.1, trim);
      f.box(w / 2 - 0.03, w / 2 + 0.03, -0.05, 0.01, top + pp + 1.1, top + pp + 3.0, rgb(c1, 0.75, 0.75, 0.73));
    }
  }
  // Air-conditioner condenser and a rain-water downpipe: on almost every lot.
  if ((h >>> 26) % 3 !== 0 && lot.style !== STYLE.vernacular) {
    const a = w - 1.15, y = base + 0.5;
    f.box(a, a + 0.78, -0.34, -0.02, y, y + 0.55, rgb(c1, 0.82, 0.83, 0.82));
    f.face(a + 0.08, a + 0.5, y + 0.08, y + 0.47, -0.345, rgb(c1, 0.3, 0.31, 0.32));
  }
  f.box(w - 0.14, w - 0.04, -0.1, 0, g + HH.beam0, top - 0.3, rgb(c1, 0.78, 0.77, 0.73), HT_WHITE, false);
}

/** V9: round-arch party wall, in segments of the semicircle (the brief allows 10-12). */
export const V9_ARCH_SEGS = 10;
/** V9: half-thickness of the party wall, metres. */
const V9_WALL_T = 0.11;
/** V9: where the party wall starts (behind the street-edge pier) and the opening's nominal half-width. */
const V9_WALL_D0 = 0.46, V9_ARCH_R = 0.75;
/** Springing height above the floor and crown clearance under the flat ceiling, metres. */
const V9_CROWN_GAP = 0.12, V9_MIN_JAMB = 1.8;

/** Radius of the V9 arch for a walkway between floor fy and flat ceiling b0 (shrinks on steep ground, never below 0.55 m). */
export function v9ArchRadius(fy: number, b0: number): number {
  return Math.max(0.55, Math.min(V9_ARCH_R, b0 - V9_CROWN_GAP - fy - V9_MIN_JAMB));
}

/**
 * The V9 opening between floor fy and flat ceiling b0: a round-headed arch of radius r springing at ys,
 * or, where the walkway is too low for even the 0.55 m arch to leave a 1.77 m jamb (a lot on a steep
 * rise), a flat-topped opening of the full width under a 0.12 m lintel. The flat branch is a fallback that draws nothing on the
 * shipped terrain: the one lot that low (236495776 edge 16, lot 0) is a run start, which has no wall (the clearance test asserts this).
 */
export function v9Opening(fy: number, b0: number): { r: number; ys: number; half: number; flat: boolean } {
  const r = v9ArchRadius(fy, b0);
  if (b0 - V9_CROWN_GAP - r - fy >= V9_MIN_JAMB - 0.03) return { r, ys: b0 - V9_CROWN_GAP - r, half: r, flat: false };
  return { r: 0, ys: b0 - V9_CROWN_GAP, half: V9_ARCH_R, flat: true };
}

/** How a V9 lot meets its neighbours (see addHeritageRow). */
export interface V9Lot {
  /** Hex arcade paint of the building (derived from its facade colour, see v9FacadePaint). */
  paint: number;
  /** Hex paint of the flush end pier at a run start / run end (the paint of the run it closes, see addHeritageRow). */
  pier0: number; pier1: number;
  /** Grow that end pier by 3 mm (it shares its square with an old pier or stands free); false where it is drawn inside a V9 pier. */
  grow0: boolean; grow1: boolean;
  /** a = 0 end: 'wall' = straight arched party wall, 'mitre' = arched wall on the bisector of a corner, 'end' = run end (flush end pier, no wall). */
  start: 'wall' | 'mitre' | 'end';
  /** a = w end: 'none' = the next lot draws the wall, 'mitre' = corner bisector, 'end' = run end. */
  end: 'none' | 'mitre' | 'end';
  /** Mitre slopes: along-frontage shift per metre of depth of the start line / end line. */
  s0: number; s1: number;
  /** Floor level of the lot before this one (null at a run end): a riser fills the step. */
  prevFy: number | null;
  /**
   * V9-P3: frontage (from a = 0 / up to a = w) kept clear of shopfront and shop interior at the shopfront line, where the other arcade of a
   * sharp corner crosses the lot, and how that clear width changes per metre of depth (the interior's flank follows the other arcade's inner line).
   */
  clip0: number; clip1: number; cs0: number; cs1: number;
}

/** Depth of an open shop's interior behind the shopfront (ID in addGround), metres. */
const V9_SHOP_DEPTH = 3.4;

/** V9 run-end piers are 3 mm larger than the column: where the neighbouring (old) lot has its own pier on the same square, the V9 pier wins instead of z-fighting with it. */
const V9_PIER_GROW = 0.003;
/** A V9 run-end lot lies 3 mm under the lower of its own floor and the neighbouring old lot's floor, as a whole (one height, so no seam between its tiles): the old floor always wins in the overlap. */
const V9_FLOOR_SINK = 0.003;

/** Subtle per-face tone of a wall (0.97 .. 1.03), by vertex colour only. */
function v9Tone(h: number, face: number): number {
  return 0.97 + (((Math.imul(h ^ (face * 0x9e3779b1), 2246822519) >>> 9) % 7) / 100);
}

/**
 * V9: party wall between two bays, a slab of masonry pierced by a semicircular (round-headed)
 * arch, as in the Commons photos of the real five-foot way (M3/M4). Drawn at the start of a lot.
 * Both faces and the reveals are drawn so a tunnel of arches reads along the walkway. The faces use
 * the flat white atlas cell with the arcade paint as vertex colour (the plaster tile's rain
 * streaks read as curtain folds under strong paint). At a corner the wall stands on the bisector:
 * its centre line is a = s * d. The opening is 2r wide (1.5 m) and at least 1.8 m to the springing:
 * the 0.7 m walking circle and a 1.72 m figure pass (the wall is not part of collision).
 * prevFy: the previous lot's floor level, when it differs a riser closes the step in the opening.
 */
function addV9Arch(f: Frame, fy: number, b0: number, paint: THREE.Color, s: number, h: number, prevFy: number | null): void {
  const T = V9_WALL_T, d0 = V9_WALL_D0, dEnd = D, dc = (d0 + dEnd) / 2;
  const { r, ys, half, flat } = v9Opening(fy, b0);
  const rev = paint.clone().multiplyScalar(0.9);
  const P = (a: number, d: number, y: number): P3 => f.p(a + s * d, d, y);
  // Face normal of the (sheared) wall plane, dir = +-1 along the frontage.
  const wn = (dir: number): [number, number] => { const x = f.ex * dir + s * dir * f.nx, z = f.ez * dir + s * dir * f.nz, l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
  const dArc: number[] = [], yArc: number[] = [];
  for (let k = 0; k <= V9_ARCH_SEGS; k++) {
    const t = (Math.PI * k) / V9_ARCH_SEGS;
    dArc.push(flat ? dc - half + (2 * half * k) / V9_ARCH_SEGS : dc - r * Math.cos(t)); yArc.push(flat ? ys : ys + r * Math.sin(t));
  }
  const dl = dArc[0], dr = dArc[V9_ARCH_SEGS];
  // The wall (strips and jambs) stands on the lower of the two floors it separates, so a rising step leaves no gap under it.
  const yb = prevFy === null ? fy : Math.min(fy, prevFy);
  for (const dir of [-1, 1]) {
    const a = dir * T, [nx, nz] = wn(dir), col = paint.clone().multiplyScalar(v9Tone(h, dir));
    quad(f.buf, P(a, d0, yb), P(a, dl, yb), P(a, dl, b0), P(a, d0, b0), nx, 0, nz, col, HT_WHITE);
    quad(f.buf, P(a, dr, yb), P(a, dEnd, yb), P(a, dEnd, b0), P(a, dr, b0), nx, 0, nz, col, HT_WHITE);
    for (let k = 0; k < V9_ARCH_SEGS; k++) quad(f.buf, P(a, dArc[k], yArc[k]), P(a, dArc[k + 1], yArc[k + 1]), P(a, dArc[k + 1], b0), P(a, dArc[k], b0), nx, 0, nz, col, HT_WHITE);
  }
  // Reveals: the two jambs and the curved soffit of the opening.
  quad(f.buf, P(-T, dl, yb), P(T, dl, yb), P(T, dl, ys), P(-T, dl, ys), -f.nx, 0, -f.nz, rev, HT_WHITE);
  quad(f.buf, P(T, dr, yb), P(-T, dr, yb), P(-T, dr, ys), P(T, dr, ys), f.nx, 0, f.nz, rev, HT_WHITE);
  for (let k = 0; k < V9_ARCH_SEGS; k++) {
    const tm = (Math.PI * (k + 0.5)) / V9_ARCH_SEGS, c = flat ? 0 : Math.cos(tm), sn = flat ? 1 : Math.sin(tm);
    quad(f.buf, P(-T, dArc[k], yArc[k]), P(T, dArc[k], yArc[k]), P(T, dArc[k + 1], yArc[k + 1]), P(-T, dArc[k + 1], yArc[k + 1]), -f.nx * c, -sn, -f.nz * c, rev, HT_WHITE);
  }
  // Step between this lot's floor and the previous one's: a terracotta riser across the opening, facing the lower floor.
  if (prevFy !== null && Math.abs(prevFy - fy) > 1e-4) {
    const lo = Math.min(fy, prevFy), hi = Math.max(fy, prevFy), dir = prevFy < fy ? -1 : 1, [nx, nz] = wn(dir);
    quad(f.buf, P(0, dl, lo), P(0, dr, lo), P(0, dr, hi), P(0, dl, hi), nx, 0, nz, hex(c1, 0xa65a40, 0.85), HT_WHITE);
  }
}

/**
 * V9: walkway floor of plain terracotta/brown square tiles (single tone, slight variation per
 * tile), as vertex-coloured squares on the white atlas cell: no atlas tile and no new material.
 * aS / aE give the start / end line of the lot at depth d (straight, or the mitre of a corner).
 */
function addV9Floor(f: Frame, w: number, fy: number, h: number, aS: (d: number) => number, aE: (d: number) => number): void {
  const nc = Math.max(1, Math.round(w / 0.6)), nr = Math.max(1, Math.round(D / 0.575));
  const x = (d: number, k: number) => aS(d) + ((aE(d) - aS(d)) * k) / nc;
  for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) {
    const v = 0.9 + (((Math.imul(h, 2654435761) ^ Math.imul(i * 31 + j * 7 + 1, 2246822519)) >>> 7) % 21) / 100; // 0.90 .. 1.10
    const d0 = (D * j) / nr, d1 = (D * (j + 1)) / nr;
    quad(f.buf, f.p(x(d0, i), d0, fy), f.p(x(d0, i + 1), d0, fy), f.p(x(d1, i + 1), d1, fy), f.p(x(d1, i), d1, fy), 0, 1, 0, hex(c1, 0xa65a40, v), HT_WHITE);
  }
}

/**
 * V9-P3 round 3: shopfront trim of an old (non-V9) lot at a trimmed corner (V9_TRIM_CORNERS): frontage from a = 0 / up to a = w kept
 * clear of shopfront and shop interior (0 = no trim). The interior stays rectangular: there the other arcade's inner line runs out of the
 * lot before the shop's back wall.
 */
export interface OldCut { c0: number; c1: number }

function addGround(f: Frame, lot: Lot, w: number, g: number, fy: number, first: boolean, last: boolean, v9: V9Lot | null = null, cut: OldCut | null = null): void {
  const b0 = g + HH.beam0, b1 = g + HH.beam1;
  const wallC = hex(c1, lot.wall, 0.95).clone();
  const trim = hex(c2, lot.trim).clone();
  const join = hex(c3, lot.joinery).clone();
  const h = lot.h;
  // V9 arcade paint (observed in Commons photos M3/M4, 2010-2012; typology, not per-lot survey).
  const paint = v9 ? new THREE.Color().setHex(v9.paint) : wallC;
  // V9 lot extent at depth d: straight, or cut by the mitre line of a corner.
  const aS = (d: number) => (v9 && v9.start === 'mitre' ? v9.s0 * d : 0);
  const aE = (d: number) => w + (v9 && v9.end === 'mitre' ? v9.s1 * d : 0);
  // Raised five-foot way: tiled floor and its kerb face.
  if (v9) addV9Floor(f, w, fy, h, aS, aE);
  else {
    const ft = htUV(HT.floorTile);
    const tint = rgb(c1, 0.92 + ((h >>> 2) % 8) / 100, 0.92, 0.9).clone();
    f.flat(0, w / 2, 0, D, fy, 1, tint, [ft[0], ft[1], ft[2], ft[1] + (ft[3] - ft[1]) * 0.96]);
    f.flat(w / 2, w, 0, D, fy, 1, tint, [ft[0], ft[1], ft[2], ft[1] + (ft[3] - ft[1]) * 0.96]);
  }
  f.face(0, w, fy - 0.6, fy, 0, rgb(c1, 0.62, 0.6, 0.56));
  // Ceiling of the walkway (flat) with the floor beam at each party wall.
  if (v9) quad(f.buf, f.p(aS(0), 0, b0), f.p(aE(0), 0, b0), f.p(aE(D), D, b0), f.p(aS(D), D, b0), 0, -1, 0, rgb(c1, 0.9, 0.89, 0.85), HT_WHITE);
  else f.flat(0, w, 0, D, b0, -1, rgb(c1, 0.9, 0.89, 0.85));
  if (v9) { if (v9.start !== 'end') addV9Arch(f, fy, b0, paint, v9.start === 'mitre' ? v9.s0 : 0, h, v9.prevFy); }
  else {
    f.box(-0.12, 0.12, 0, D, b0 - 0.22, b0, trim, HT_WHITE, false);
    f.flat(-0.12, 0.12, 0, D, b0 - 0.22, -1, trim);
    // Shallow arch across the walkway at the party wall (the openings between adjoining shops).
    const AS = 6, inner0 = 0.46, span = D - inner0;
    for (let k = 0; k < AS; k++) {
      const t0 = k / AS, t1 = (k + 1) / AS;
      const drop = (t: number) => 0.22 + 0.62 * Math.pow(Math.abs(2 * t - 1), 2.6);
      quad(f.buf, f.p(0, inner0 + span * t0, b0 - drop(t0)), f.p(0, inner0 + span * t1, b0 - drop(t1)), f.p(0, inner0 + span * t1, b0), f.p(0, inner0 + span * t0, b0), f.ex, 0, f.ez, wallC, HT_WHITE);
    }
  }

  // Shopfront on the recessed line.
  const j = 0.24, yo = fy + 2.5;
  // Shopfront between the jambs. A V9-P3 corner clip moves a jamb only where it is set (> 0): at a concave mitre aS(D) < 0 or aE(D) > w and stays.
  // An old lot without a cut keeps its V8.6 jambs exactly (0..j and w - j..w).
  const x0 = v9 ? (v9.clip0 > 0 ? Math.max(aS(D), v9.clip0) : aS(D)) + j : cut && cut.c0 > 0 ? cut.c0 + j : j;
  const x1 = v9 ? (v9.clip1 > 0 ? Math.min(aE(D), w - v9.clip1) : aE(D)) - j : cut && cut.c1 > 0 ? w - cut.c1 - j : w - j;
  const jamb = wallC.clone().multiplyScalar(0.92);
  f.face(x0 - j, x0, fy, b0, D, jamb, htSub(HT.plaster, 0, 0, 0.1, 0.6));
  f.face(x1, v9 || (cut && cut.c1 > 0) ? x1 + j : w, fy, b0, D, jamb, htSub(HT.plaster, 0.9, 0, 1, 0.6));
  if (lot.front === FRONT.doors) {
    f.face(x0, x1, fy, yo + 0.2, D, hex(c1, [0xffffff, 0xd9c9b0, 0xb9d0c0, 0xc8d4e0][(h >>> 9) % 4]), htUV(HT.timberDoor));
    f.face(x0, x1, yo + 0.2, b0, D, jamb, htSub(HT.plaster, 0.1, 0.6, 0.9, 0.75));
  } else if (lot.front === FRONT.roller) {
    // Street fix: the photographed shutters are painted dark (brown, green, grey), not factory silver.
    const pal = lot.win ? [0x6f5443, 0x4f6f58, 0x8a8f92, 0x5a4a3e, 0x9aa3a8, 0x3f5f7a] : [0xb9c0c4, 0x9fb3a6, 0xc9c2b0, 0x8fa3b8, 0xb8b8b6];
    f.face(x0, x1, fy, b0, D, hex(c1, pal[(h >>> 9) % pal.length]), htUV(HT.roller));
  } else {
    const ID = 3.4;
    const tile = [HT.shopCraft, HT.shopCafe, HT.shopDry][lot.interior];
    const lit = rgb(c1, 1.75, 1.62, 1.4).clone();
    const sideC = rgb(c1, 1.1, 1.02, 0.9).clone();
    if (v9 && (v9.cs0 !== 0 || v9.cs1 !== 0)) {
      // V9-P3 corner lot: the interior is a trapezoid whose flank runs along the inner line of the other arcade.
      const E = D + ID, xa = x0 + v9.cs0 * ID, xb = x1 - v9.cs1 * ID;
      const flank = (a0: number, a1: number, dir: number, cs: number, uv: readonly number[]) => {
        const l = Math.hypot(1, cs), na = dir / l, nd = -cs / l;
        quad(f.buf, f.p(a0, D, fy), f.p(a1, E, fy), f.p(a1, E, yo), f.p(a0, D, yo), f.ex * na - f.nx * nd, 0, f.ez * na - f.nz * nd, sideC, uv);
      };
      f.face(xa, xb, fy, yo, E, lit, htUV(tile));
      flank(x0, xa, 1, v9.cs0, htSub(tile, 0.02, 0.12, 0.6, 0.86));
      flank(x1, xb, -1, v9.cs1, htSub(tile, 0.4, 0.12, 0.98, 0.86));
      quad(f.buf, f.p(x0, D, fy + 0.01), f.p(x1, D, fy + 0.01), f.p(xb, E, fy + 0.01), f.p(xa, E, fy + 0.01), 0, 1, 0, rgb(c1, 0.62, 0.58, 0.52), htSub(HT.floorTile, 0, 0, 1, 0.5));
      quad(f.buf, f.p(x0, D, yo), f.p(x1, D, yo), f.p(xb, E, yo), f.p(xa, E, yo), 0, -1, 0, rgb(c1, 0.75, 0.72, 0.66));
    } else {
      f.face(x0, x1, fy, yo, D + ID, lit, htUV(tile));
      f.side(x0, D, D + ID, fy, yo, 1, sideC, htSub(tile, 0.02, 0.12, 0.6, 0.86));
      f.side(x1, D, D + ID, fy, yo, -1, sideC, htSub(tile, 0.4, 0.12, 0.98, 0.86));
      f.flat(x0, x1, D, D + ID, fy + 0.01, 1, rgb(c1, 0.62, 0.58, 0.52), htSub(HT.floorTile, 0, 0, 1, 0.5));
      f.flat(x0, x1, D, D + ID, yo, -1, rgb(c1, 0.75, 0.72, 0.66));
    }
    // Transom over the opening: timber ventilation bars.
    f.face(x0, x1, yo, b0, D, jamb, htSub(HT.plaster, 0.1, 0.6, 0.9, 0.75));
    f.box(x0, x1, D - 0.12, D, yo - 0.16, yo + 0.04, rgb(c1, 0.5, 0.52, 0.53));
    if (lot.front === FRONT.half) f.face(x0, x1, yo - 1.15, yo, D - 0.03, hex(c1, 0xb9c0c4), htSub(HT.roller, 0, 0.5, 1, 1));
    // Red lanterns under the beam outside dry-goods and craft shops.
    if (lot.interior !== 1 && (h >>> 21) % 2 === 0) {
      for (const a of [w * 0.3, w * 0.7]) {
        f.box(a - 0.13, a + 0.13, 0.42, 0.68, b0 - 0.62, b0 - 0.3, rgb(c1, 0.86, 0.12, 0.1));
        f.box(a - 0.07, a + 0.07, 0.48, 0.62, b0 - 0.3, b0 - 0.24, rgb(c1, 0.85, 0.68, 0.25));
        f.box(a - 0.07, a + 0.07, 0.48, 0.62, b0 - 0.68, b0 - 0.62, rgb(c1, 0.85, 0.68, 0.25));
        f.box(a - 0.008, a + 0.008, 0.545, 0.555, b0 - 0.24, b0, rgb(c1, 0.2, 0.2, 0.2), HT_WHITE, false);
      }
    }
  }

  // Fascia beam (the signboard sits here) with a shadow line under it.
  f.face(0, w, b0, b1, 0, wallC.clone().multiplyScalar(0.93), htSub(HT.plaster, 0, 0.75, 1, 1));
  f.flat(0, w, -0.001, 0.02, b0, -1, trim);

  // Awning over the street edge. Street fix (photo facades): plain canvas, painted zinc, a tiled pent roof, a flat canopy.
  if (lot.win) {
    const col = hex(c1, lot.awningCol).clone();
    if (lot.awning === AWN.canvas) { f.slope(0.1, w - 0.1, -0.02, b0 + 0.02, -1.45, b0 - 0.46, col); f.face(0.1, w - 0.1, b0 - 0.62, b0 - 0.46, -1.45, col); }
    else if (lot.awning === AWN.zinc) f.slope(0.05, w - 0.05, -0.02, b0 + 0.04, -1.6, b0 - 0.42, col, htUV(HT.zinc));
    else if (lot.awning === AWN.tiled) f.slope(0.03, w - 0.03, -0.02, b0 + 0.12, -1.3, b0 - 0.4, hex(c1, 0xa5573f), htUV(HT.zinc));
    else if (lot.awning === AWN.flat) f.box(0.05, w - 0.05, -0.95, 0, b0 - 0.42, b0 - 0.32, col); // under the fascia, so the board stays readable
  } else if (lot.awning === 1) {
    const col = hex(c1, lot.awningCol).clone();
    f.slope(0.12, w - 0.12, -0.02, b0 + 0.02, -1.5, b0 - 0.5, col, htUV(HT.stripes));
    f.face(0.12, w - 0.12, b0 - 0.7, b0 - 0.5, -1.5, col, htSub(HT.stripes, 0, 0, 1, 0.2));
  } else if (lot.awning === 2) {
    f.slope(0.05, w - 0.05, -0.02, b0 + 0.04, -1.6, b0 - 0.42, rgb(c1, 0.72, 0.73, 0.72), htUV(HT.zinc));
  }
  // Chick blind rolled part-way down between the piers.
  if (lot.blind && lot.awning === 0) f.face(0.4, w - 0.4, b0 - 0.9 - ((h >>> 14) % 4) * 0.15, b0, 0.08, hex(c1, [0x7a6a45, 0x3f6b4f, 0xb9a271, 0x2f5d85][(h >>> 23) % 4]), htSub(HT.roller, 0, 0, 1, 0.5));

  // Piers and merchandise.
  for (const it of lotItems(lot, w, first, last)) {
    const a0 = it.a - it.ha, a1 = it.a + it.ha, d0 = it.d - it.hd, d1 = it.d + it.hd;
    switch (it.kind) {
      case ITEM.column: {
        if (v9) {
          const s0 = v9.start === 'end' && a0 > -1e-9 && a1 < 0.46 + 1e-9, s1 = v9.end === 'end' && a1 > w - 1e-9; // run-end piers
          const g = (s0 && v9.grow0) || (s1 && v9.grow1) ? V9_PIER_GROW : 0;
          f.box(a0 - g, a1 + g, d0 - g, d1 + g, fy - 0.6, b0, s0 ? hex(c2, v9.pier0).clone() : s1 ? hex(c2, v9.pier1).clone() : paint, HT_WHITE, false);
          break;
        } // square plastered pier, no capital
        // street fix 3: a painted pier (Ewe Hai Street's orange and pink pillars) has its own colour and no dado
        const dado = lot.pier === undefined && (lot.group + (h >>> 30)) % 2 === 0;
        f.box(a0, a1, d0, d1, fy - 0.6, b0, lot.pier !== undefined ? hex(c2, lot.pier).clone() : wallC, htSub(HT.plaster, 0.3, 0, 0.5, 1), false);
        if (dado) f.box(a0 - 0.005, a1 + 0.005, d0 - 0.005, d1 + 0.005, fy, fy + 1.05, join.clone().multiplyScalar(0.9), HT_WHITE);
        f.box(a0 - 0.05, a1 + 0.05, d0 - 0.05, d1 + 0.05, fy - 0.6, fy + 0.16, rgb(c1, 0.7, 0.69, 0.66));
        f.box(a0 - 0.06, a1 + 0.06, d0 - 0.06, d1 + 0.06, b0 - 0.2, b0, trim, HT_WHITE, false);
        f.flat(a0 - 0.06, a1 + 0.06, d0 - 0.06, d1 + 0.06, b0 - 0.2, -1, trim);
        break;
      }
      case ITEM.pots: {
        f.box(a0 + 0.04, a1 - 0.04, d0 + 0.04, d1 - 0.04, fy, fy + 0.36, hex(c1, it.v % 2 ? 0x9a5a3c : 0x7d7468));
        const gcol = c1.setHSL(0.27 + (it.v % 7) * 0.012, 0.55, 0.22 + (it.v % 5) * 0.02).clone();
        const pc = f.p(it.a, it.d, fy + 0.7);
        blob(f.buf, pc[0], pc[1], pc[2], 0.36, 0.42, 0.36, gcol, it.v, HT_WHITE[0], HT_WHITE[1]);
        break;
      }
      case ITEM.jars:
        for (let k = 0; k < 3; k++) {
          const ja = a0 + 0.02 + k * 0.22, hh = [0.9, 0.62, 0.74][(k + it.v) % 3];
          f.box(ja, ja + 0.2, d0 + 0.05 + (k % 2) * 0.1, d0 + 0.27 + (k % 2) * 0.1, fy, fy + hh, hex(c1, [0xc9a876, 0x6b4a2f, 0x3e3a36, 0xb5653a][(k + it.v) % 4]));
        }
        break;
      case ITEM.table:
        f.box(a0, a1, d0, d1, fy, fy + it.h - 0.06, hex(c1, 0x6f5136), htUV(HT.panel));
        f.flat(a0 - 0.03, a1 + 0.03, d0 - 0.03, d1 + 0.03, fy + it.h, 1, rgb(c1, 1.25, 1.2, 1.1), htSub(HT.goods, 0, 0.5, 1, 1));
        f.face(a0 - 0.03, a1 + 0.03, fy + it.h - 0.06, fy + it.h, d0 - 0.03, hex(c1, 0x8a6a4a));
        for (let k = 0; k < 3; k++) { const ba = a0 + 0.15 + k * 0.5; f.box(ba, ba + 0.26, d0 + 0.14, d0 + 0.4, fy + it.h, fy + it.h + 0.16 + ((it.v >>> k) % 3) * 0.08, hex(c1, [0xb5482f, 0xd7ad3d, 0x2f6f8f, 0xc9a56a, 0x5d8a4a][(it.v + k * 3) % 5]), htSub(HT.goods, 0, 0, 0.2, 0.25)); }
        break;
      case ITEM.rack:
        f.box(a0, a1, d0, d1, fy, fy + it.h, rgb(c1, 1.2, 1.15, 1.05), htSub(HT.shopCraft, 0.03, 0.2, 0.5, 0.82));
        break;
      case ITEM.crates:
        f.box(a0, a1, d0, d1, fy, fy + 0.5, rgb(c1, 1, 1, 1), htUV(HT.panel));
        f.box(a0 + 0.12, a1 - 0.2, d0 + 0.04, d1 - 0.04, fy + 0.5, fy + it.h, hex(c1, 0xc9a56a), htSub(HT.goods, 0.2, 0.25, 0.6, 0.75));
        break;
      case ITEM.cafe:
        f.box(it.a - 0.05, it.a + 0.05, it.d - 0.05, it.d + 0.05, fy, fy + 0.72, rgb(c1, 0.25, 0.25, 0.25), HT_WHITE, false);
        f.box(it.a - 0.38, it.a + 0.38, it.d - 0.38, it.d + 0.38, fy + 0.72, fy + 0.76, rgb(c1, 0.9, 0.89, 0.86));
        for (const [sa, sd] of [[-0.62, 0], [0.62, 0.05], [0, -0.3]]) f.box(it.a + sa - 0.15, it.a + sa + 0.15, it.d + sd - 0.15, it.d + sd + 0.15, fy, fy + 0.45, hex(c1, it.v % 2 ? 0xb6332b : 0x2c5f86));
        break;
    }
  }
}

export interface HeritageRow { fr: RowFrame; plans: Map<number, Lot[]>; datum?: Map<number, number[]> }

/**
 * Street fix 3: the lots of a side frontage (mainBazaar.ts sideFront: Ewe Hai Street) stand on the street they face.
 * A block has one ground level, the mean of its outline's corners, which sinks its uphill frontage into the street
 * (the north block's Ewe Hai face by up to 2.4 m) and lifts its downhill one off it. For these frontages each lot takes
 * the terrain at its own front as its level, and the lots of one building (one `group`) share the mean of theirs.
 * Returns the level per lot (world y), or undefined for every other frontage. (ox, oz) = the chunk's origin.
 */
const SIDE_STEP = 0.8;
export function sideDatum(buildingId: number, ring: number[], area2: number, e: number, lots: Lot[], ox: number, oz: number, sample: (x: number, z: number) => number): number[] | undefined {
  if (!sideFront(buildingId, e) || !lots.length) return undefined;
  const n = ring.length / 2, j = (e + 1) % n, ax = ring[e * 2], az = ring[e * 2 + 1], dx = ring[j * 2] - ax, dz = ring[j * 2 + 1] - az;
  const [nx, nz] = edgeOutward(ring, e, area2);
  const g = lots.map((_, u) => lotFloor(sample, ox + ax + (dx * (u + 0.5)) / lots.length, oz + az + (dz * (u + 0.5)) / lots.length, nx, nz) - FLOOR_RISE);
  for (let u = 0; u < lots.length; ) {
    let v = u, m = 0, lo = g[u], hi = g[u];
    while (v + 1 < lots.length && lots[v + 1].group === lots[u].group) { v++; lo = Math.min(lo, g[v]); hi = Math.max(hi, g[v]); }
    // (on a steep street the building steps with its lots instead: SIDE_STEP is the most its ground may differ)
    if (hi - lo <= SIDE_STEP) { for (let k = u; k <= v; k++) m += g[k] / (v - u + 1); for (let k = u; k <= v; k++) g[k] = m; }
    u = v + 1;
  }
  return g;
}

/** Lots of every frontage edge of a district block (edge index -> lots). */
export function planRow(b: BuildingData, fr: RowFrame): Map<number, Lot[]> {
  const plans = new Map<number, Lot[]>();
  const n = fr.ring.length / 2;
  for (const i of b.a!.f) {
    const j = (i + 1) % n;
    const len = Math.hypot(fr.ring[j * 2] - fr.ring[i * 2], fr.ring[j * 2 + 1] - fr.ring[i * 2 + 1]);
    if (len >= 0.02) plans.set(i, planFront(b.id, i, len));
  }
  // A street corner is one building wrapping both frontages: the corner lots of two adjacent front
  // edges take one height, so their roofs meet in a clean hip (otherwise each side was planned on its
  // own and the corner showed a step wall, or a gable fin, up the hip). Paint and style stay per lot.
  for (const [i, lots] of plans) {
    const next = plans.get((i + 1) % n);
    if (!next || next === lots || !lots.length || !next.length) continue;
    const a = lots[lots.length - 1], c = next[0];
    if (a.storeys === c.storeys || (a.described && c.described)) continue;
    const [src, dst] = a.described ? [a, c] : c.described ? [c, a] : a.storeys >= c.storeys ? [a, c] : [c, a];
    dst.storeys = src.storeys;
  }
  return plans;
}

/** Position on the sign fascia of lot-position t (0..1) of a district frontage, spanning `span` lots. */
export function heritageFascia(fr: RowFrame, buildingId: number, edge: number, t: number, span = 1, at?: { ox: number; oz: number; sample: (x: number, z: number) => number }): { x: number; y: number; z: number; nx: number; nz: number; ex: number; ez: number; w: number; slot: number } {
  const n = fr.ring.length / 2, j = (edge + 1) % n;
  const ax = fr.ring[edge * 2], az = fr.ring[edge * 2 + 1], bx = fr.ring[j * 2], bz = fr.ring[j * 2 + 1];
  const len = Math.hypot(bx - ax, bz - az) || 1;
  const [nx, nz] = edgeOutward(fr.ring, edge, fr.area2);
  const plan = planFront(buildingId, edge, len), lots = plan.length;
  const first = Math.min(lots - span, Math.max(0, Math.round(t * lots - span / 2)));
  const ct = (first + span / 2) / lots;
  // street fix 3: a side frontage's lots stand on their own street level (sideDatum)
  const ground = (at && sideDatum(buildingId, fr.ring, fr.area2, edge, plan, at.ox, at.oz, at.sample)?.[first]) ?? fr.ground;
  return { x: ax + (bx - ax) * ct, y: ground + (HH.beam0 + HH.beam1) / 2, z: az + (bz - az) * ct, nx, nz, ex: (bx - ax) / len, ez: (bz - az) / len, w: (len / lots) * span, slot: first };
}

/** Full-detail district row. Returns the frame and the lot plans (needed by the roof). */
export function addHeritageRow(b: BuildingData, ox: number, oz: number, ctx: BuildContext, buf: GeoBuf, onLot?: (edge: number, u: number, lot: Lot) => void): HeritageRow {
  assertGeneric(b, 'heritage shophouse row');
  const fr = rowFrame(b, ox, oz, ctx);
  const { ring, inner, ground } = fr;
  const n = ring.length / 2;
  const plans = planRow(b, fr);
  let datum: Map<number, number[]> | undefined;
  for (const [e, lots] of plans) { const d = sideDatum(b.id, ring, fr.area2, e, lots, ox, oz, (x, z) => ctx.height.sample(x, z)); if (d) (datum ??= new Map()).set(e, d); }
  const yBase = fr.gMin - 0.4, yBeam0 = ground + HH.beam0;
  const baseTop = ground + HH.beam1 + HH.upper;
  const simple = ctx.detail !== 'high';
  const side = hex(c3, 0xdcd6c8, 0.9 + ((b.id % 12) / 100)).clone();

  // V9 (flag on): how consecutive frontage edges meet. The lots of the Main Bazaar frontages (FRONTS) take part, and (V9-P3)
  // the lots of the old frontage edges that meet the run at its ends (V9_SEAM_EDGES).
  const edgeFrame = (e: number) => {
    const k = (e + 1) % n, len = Math.hypot(ring[k * 2] - ring[e * 2], ring[k * 2 + 1] - ring[e * 2 + 1]);
    const [nx, nz] = edgeOutward(ring, e, fr.area2);
    return { ax: ring[e * 2], az: ring[e * 2 + 1], len, ex: (ring[k * 2] - ring[e * 2]) / len, ez: (ring[k * 2 + 1] - ring[e * 2 + 1]) / len, nx, nz };
  };
  const frontEdge = (e: number): boolean => { const l = plans.get(e); return !!l && v9Lot(b.id, l[0].no); };
  const v9Edge = (e: number): boolean => frontEdge(e) || (plans.has(e) && v9SeamEdge(b.id, e));
  const floorAt = (e: number, u: number): number => {
    const g = edgeFrame(e), w = g.len / plans.get(e)!.length;
    return lotFloor((x, z) => ctx.height.sample(x, z), ox + g.ax + g.ex * w * (u + 0.5), oz + g.az + g.ez * w * (u + 0.5), g.nx, g.nz);
  };
  /**
   * Floor level actually drawn for lot u of edge e. A V9 lot at a run end lies 3 mm under the lower of its own floor and the floor of the
   * neighbouring lot it overlaps, unless that lot is a Main Bazaar (FRONTS) lot: one height for the whole lot, so the old checker floor, or
   * the floor of a seam-edge lot (V9-P3), always wins in the overlap and no step or seam is left between the lot's own tiles. Every other
   * lot keeps its natural level (collision is unchanged).
   */
  const drawnFloor = (e: number, u: number): number => {
    let y = floorAt(e, u);
    const cnt = plans.get(e)!.length, nb: number[] = [];
    if (u === 0 && !joint((e + n - 1) % n)) { const pe = (e + n - 1) % n, pl = plans.get(pe); if (pl && !frontEdge(pe)) nb.push(floorAt(pe, pl.length - 1)); }
    if (u === cnt - 1 && !joint(e)) { const ne = (e + 1) % n, nl = plans.get(ne); if (nl && !frontEdge(ne)) nb.push(floorAt(ne, 0)); }
    return nb.length ? Math.min(y, ...nb) - V9_FLOOR_SINK : y;
  };
  /** Mitre between the end of V9 edge e and the start of the next one: slopes of both cut lines, or null (a run end). */
  const joint = (e: number): { s1: number; s0: number } | null => {
    const k = (e + 1) % n;
    if (k === e || !v9Edge(e) || !v9Edge(k)) return null;
    const p1 = edgeFrame(e), p2 = edgeFrame(k), c = p1.nx * p2.nx + p1.nz * p2.nz;
    if (c < 0.5) return null; // a sharp turn is not mitred: both sides end
    return { s1: -(p2.nx * p1.ex + p2.nz * p1.ez) / (1 + c), s0: -(p1.nx * p2.ex + p1.nz * p2.ez) / (1 + c) };
  };

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = ring[i * 2], az = ring[i * 2 + 1], bx = ring[j * 2], bz = ring[j * 2 + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.02) continue;
    const [nx, nz] = edgeOutward(ring, i, fr.area2);
    const ex = (bx - ax) / len, ez = (bz - az) / len;
    const lots = plans.get(i);
    if (!lots) {
      // Side / rear wall: stained plaster in ~5 m panels. Below the beam it follows the recessed
      // outline so the ends of the five-foot way stay open, exactly like the collision outline.
      const qax = inner[i * 2], qaz = inner[i * 2 + 1], qbx = inner[j * 2], qbz = inner[j * 2 + 1];
      const f = new Frame(buf, ax, az, ex, ez, nx, nz);
      const panels = Math.max(1, Math.round(len / 5));
      for (let k = 0; k < panels; k++) f.face((len * k) / panels, (len * (k + 1)) / panels, simple ? yBase : yBeam0, baseTop, 0, side, htUV(HT.plaster));
      if (!simple && Math.hypot(qbx - qax, qbz - qaz) > 0.05) quad(buf, [qax, yBase, qaz], [qbx, yBase, qbz], [qbx, yBeam0, qbz], [qax, yBeam0, qaz], nx, 0, nz, side, htSub(HT.plaster, 0, 0, 1, 0.4));
      continue;
    }
    const w = len / lots.length;
    lots.forEach((lot, u) => {
      const f = new Frame(buf, ax + ex * w * u, az + ez * w * u, ex, ez, nx, nz);
      const lg = datum?.get(i)?.[u] ?? ground; // the lot's own level on a side frontage (street fix 3), else the block's
      if (simple) {
        // Distant rows: lot colours, the dark band of the five-foot way, true lot heights.
        f.face(0, w, yBase, lg + HH.beam0, 0, hex(c1, lot.wall, 0.42));
        f.face(0, w, lg + HH.beam0, lg + lotTop(lot) + parapet(lot), 0, hex(c1, lot.wall, 0.95), htSub(HT.plaster, 0, 0, 1, 1));
        return;
      }
      const mx = ox + ax + ex * w * (u + 0.5), mz = oz + az + ez * w * (u + 0.5);
      const fy = lotFloor((x, z) => ctx.height.sample(x, z), mx, mz, nx, nz);
      onLot?.(i, u, lot); // test hook: called before each lot is drawn
      let v9: V9Lot | null = null;
      // V9-P3 round 3: clear frontage at the shopfront line of the lot end at a trimmed corner onto edge o (side -1 at a = 0, +1 at a = w):
      // the point (a, D) of this lot lies k * a + m * D in from edge o's face (a from the corner; see clear below), so it leaves edge o's
      // walkway at a = (D - m * D) / k. The shopfront plane (depth D) is the only part of the lot that stands in the other walkway.
      const trimW = (o: number, side: number): number => {
        const g = edgeFrame(o), k = side * (g.nx * ex + g.nz * ez), m = g.nx * nx + g.nz * nz;
        return k < 0.2 ? 0 : Math.max(0, (D - m * D) / k);
      };
      const seam = !v9Lot(b.id, lot.no) && v9SeamEdge(b.id, i);
      if (v9Lot(b.id, lot.no) || seam) {
        const lastLot = u === lots.length - 1, pj = u === 0 ? joint((i + n - 1) % n) : null, nj = lastLot ? joint(i) : null;
        const pe = (i + n - 1) % n, ne = (i + 1) % n, paint = v9FacadePaint(lot.wall), start = u > 0 ? 'wall' : pj ? 'mitre' : 'end', end = !lastLot ? 'none' : nj ? 'mitre' : 'end';
        // A seam lot's end pier at a sharp corner onto the Main Bazaar run stands inside the run's own (3 mm larger) end pier: it takes
        // that pier's paint and is not grown, so the two read as one pier. Every other run-end pier keeps the 3 mm growth.
        const cornerPrev = seam && start === 'end' && frontEdge(pe), cornerNext = seam && end === 'end' && frontEdge(ne);
        // At a sharp corner between the run and a seam edge the two arcades cross in the corner bay. The shopfront and shop interior of
        // each corner lot start where the other arcade ends (D in from the other edge's face), so neither stands in the other's walkway
        // (the walkway there is already open in the collision outline). Distance in from edge o's face of the point (a, d) of this lot,
        // a measured from the corner: k * a + m * d (k = -n_o . e before the lot, n_o . e after it; m = n_o . n), so the clear frontage
        // at depth d is (D - m * d) / k: (D - m * D) / k at the shopfront line, changing by -m / k per metre into the shop.
        const clear = (o: number, side: number): [number, number] => {
          const g = edgeFrame(o), k = side * (g.nx * ex + g.nz * ez), m = g.nx * nx + g.nz * nz;
          // Not a convex corner: nothing crosses. Latent limit: a corner whose clear width reaches 0 before the back wall also gets no cut
          // (none of the five shipped corners; the corners test fails if any corner lot stands in the other arcade).
          if (k < 0.2 || (D - m * D) / k <= 0 || (D - m * (D + V9_SHOP_DEPTH)) / k <= 0) return [0, 0];
          return [(D - m * D) / k, -m / k];
        };
        const sharp = (o: number) => v9Edge(o) && (v9SeamEdge(b.id, i) || v9SeamEdge(b.id, o));
        // V9-P3 round 3: at a trimmed corner (V9_TRIM_CORNERS) the shopfront stops at the inner corner of the two walkways, interior straight.
        const [clip0, cs0] = start === 'end' && sharp(pe) ? clear(pe, -1) : start === 'end' && v9TrimCorner(b.id, pe) ? [trimW(pe, -1), 0] : [0, 0];
        const [clip1, cs1] = end === 'end' && sharp(ne) ? clear(ne, 1) : end === 'end' && v9TrimCorner(b.id, i) ? [trimW(ne, 1), 0] : [0, 0];
        v9 = {
          paint,
          pier0: cornerPrev ? v9FacadePaint(plans.get(pe)![plans.get(pe)!.length - 1].wall) : paint,
          pier1: cornerNext ? v9FacadePaint(plans.get(ne)![0].wall) : paint,
          grow0: !cornerPrev, grow1: !cornerNext,
          start, end,
          s0: pj ? pj.s0 : 0, s1: nj ? nj.s1 : 0,
          prevFy: u > 0 ? drawnFloor(i, u - 1) : pj ? drawnFloor((i + n - 1) % n, plans.get((i + n - 1) % n)!.length - 1) : null,
          clip0, clip1, cs0, cs1,
        };
      }
      // Columns: a run end keeps its flush end pier; a party wall or corner gets one shared pier centred on it.
      // An old lot at a trimmed corner (V9-P3 round 3) keeps all its V8.6 geometry except the shopfront end at that corner.
      let cut: OldCut | null = null;
      if (!v9) {
        const c0 = u === 0 && v9TrimCorner(b.id, (i + n - 1) % n) ? trimW((i + n - 1) % n, -1) : 0;
        const c1 = u === lots.length - 1 && v9TrimCorner(b.id, i) ? trimW((i + 1) % n, 1) : 0;
        if (c0 > 0 || c1 > 0) cut = { c0, c1 };
      }
      addGround(f, lot, w, lg, v9 ? drawnFloor(i, u) : fy, v9 ? v9.start === 'end' : u === 0, v9 ? v9.end === 'end' : u === lots.length - 1, v9, cut);
      addUpper(f, lot, w, lg);
    });
  }
  return { fr, plans, datum };
}

const TERRACOTTA = [0xa5573f, 0x9a4f3a, 0xb0634a, 0x8f4a38, 0x86503f, 0x7d5546];
const cR = new THREE.Color(), cW = new THREE.Color();

/**
 * Roofs of a district row: one pitched clay-tile roof per lot at that lot's own height, ridge
 * parallel to the street, party walls showing where neighbours differ, zinc roofing over the deep
 * rear of the block. Roof forms are inferred (not mapped). Returns false when the outline is too
 * shallow or irregular; the caller then falls back to the generic roof.
 */
export function addHeritageRoof(b: BuildingData, row: HeritageRow, roofs: GeoBuf, walls: GeoBuf): boolean {
  const { fr, plans, datum } = row;
  const { ring, ground } = fr;
  const lg = (e: number, u: number): number => datum?.get(e)?.[u] ?? ground;
  const n = ring.length / 2;
  const area = Math.abs(fr.area2) / 2;
  const depth = Math.min(11, Math.sqrt(area) * 0.42);
  if (depth < 5) return false;
  const front = b.a!.f;
  const mid = insetEdges(ring, front, depth / 2), back = insetEdges(ring, front, depth);
  const backArea2 = ringArea2(back);
  if (backArea2 > 0 !== fr.area2 > 0 || Math.abs(backArea2) < Math.abs(fr.area2) * 0.2) return false;
  for (let i = 0; i < back.length; i += 2) {
    const cx = back[i], cz = back[i + 1];
    let ok = pointInRingFlat(cx, cz, ring);
    if (!ok) for (let k = 0; k < n && !ok; k++) { const j = (k + 1) % n; const ax = ring[k * 2], az = ring[k * 2 + 1], vx = ring[j * 2] - ax, vz = ring[j * 2 + 1] - az; const l2 = vx * vx + vz * vz || 1; const t = Math.max(0, Math.min(1, ((cx - ax) * vx + (cz - az) * vz) / l2)); if (Math.hypot(ax + vx * t - cx, az + vz * t - cz) < 0.2) ok = true; }
    if (!ok) return false;
  }
  const rise = depth * 0.27;
  let baseY = ground + HH.beam1 + HH.upper - 0.15;
  // street fix 3: the flat rear roof stays under the lowest lot of a frontage that follows its street
  if (datum) for (const [e, d] of datum) plans.get(e)!.forEach((lot, u) => { baseY = Math.min(baseY, d[u] + lotTop(lot) - 0.3); });
  const slope = (p0: P3, p1: P3, p2: P3, p3: P3) => {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p3[0] - p0[0], vy = p3[1] - p0[1], vz = p3[2] - p0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    quad(roofs, p0, p1, p2, p3, nx / l, ny / l, nz / l, cR);
  };
  const isFront = new Set(front);
  for (const i of front) {
    const lots = plans.get(i);
    if (!lots) continue;
    const j = (i + 1) % n;
    const [onx, onz] = edgeOutward(ring, i, fr.area2);
    const ux = -onz, uz = onx;
    const L = (a: number[], t: number, y: number): P3 => [a[i * 2] + (a[j * 2] - a[i * 2]) * t, y, a[i * 2 + 1] + (a[j * 2 + 1] - a[i * 2 + 1]) * t];
    lots.forEach((lot, u) => {
      const t0 = u / lots.length, t1 = (u + 1) / lots.length;
      const top = lg(i, u) + lotTop(lot);
      const eave = parapet(lot) === 0 ? 0.75 : 0; // tiled eaves oversail the street face
      const flatTop = lot.top === TOP.flat, rs = flatTop ? 0 : rise; // street fix: a rebuilt (modern) lot has a flat concrete roof
      if (flatTop) cR.setHex(0x9c9b95).multiplyScalar(0.9 + ((lot.h >>> 11) % 12) / 100);
      else cR.setHex(TERRACOTTA[(lot.h >>> 6) % TERRACOTTA.length]).multiplyScalar(0.78 + ((lot.h >>> 11) % 20) / 100);
      const f0 = L(ring, t0, top), f1 = L(ring, t1, top), m0 = L(mid, t0, top + rs), m1 = L(mid, t1, top + rs), b0 = L(back, t0, top), b1 = L(back, t1, top);
      if (eave > 0) {
        const drop = (eave * rise) / (depth / 2);
        const e0: P3 = [f0[0] + onx * eave, top - drop, f0[2] + onz * eave], e1: P3 = [f1[0] + onx * eave, top - drop, f1[2] + onz * eave];
        slope(e0, e1, m1, m0);
        // Timber soffit and fascia board under the oversailing eave.
        cW.setRGB(0.36, 0.26, 0.19);
        quad(walls, [f0[0], top - drop - 0.02, f0[2]], [f1[0], top - drop - 0.02, f1[2]], [e1[0], e1[1] - 0.02, e1[2]], [e0[0], e0[1] - 0.02, e0[2]], 0, -1, 0, cW);
        quad(walls, [e0[0], e0[1] - 0.16, e0[2]], [e1[0], e1[1] - 0.16, e1[2]], [e1[0], e1[1] + 0.03, e1[2]], [e0[0], e0[1] + 0.03, e0[2]], onx, 0, onz, cW);
      } else slope(f0, f1, m1, m0);
      slope(m0, m1, b1, b0);
      // Rear wall of the lot down to the flat roof behind.
      cW.setHex(0xd9d3c5);
      quad(walls, [b0[0], baseY, b0[2]], [b1[0], baseY, b1[2]], [b1[0], top, b1[2]], [b0[0], top, b0[2]], -onx, 0, -onz, cW);
      // Party / gable walls at both sides of the lot: from the neighbour's roof (or the flat rear
      // roof at a row end) up to 0.3 m above this roof.
      const sideWall = (t: number, other: Lot | undefined, og: number, dir: number, closeEnd: boolean) => {
        const oTop = other ? og + lotTop(other) : baseY;
        if (other && oTop >= top) return; // the taller neighbour draws it
        const lo = other ? oTop - 0.05 : closeEnd ? baseY : top - 0.05;
        const pf = L(ring, t, 0), pm = L(mid, t, 0), pb = L(back, t, 0);
        cW.setHex(lot.wall).multiplyScalar(0.86);
        const up = 0.18;
        // Two trapezia (front half, rear half): bottom at `lo`, top following the roof slope.
        const a = walls.vert(pf[0], lo, pf[2], ux * dir, 0, uz * dir, cW, HT_WHITE[0], HT_WHITE[1]);
        const c = walls.vert(pm[0], lo, pm[2], ux * dir, 0, uz * dir, cW, HT_WHITE[0], HT_WHITE[1]);
        const d = walls.vert(pb[0], lo, pb[2], ux * dir, 0, uz * dir, cW, HT_WHITE[0], HT_WHITE[1]);
        const a2 = walls.vert(pf[0], top + up, pf[2], ux * dir, 0, uz * dir, cW, HT_WHITE[0], HT_WHITE[1]);
        const c2 = walls.vert(pm[0], top + rs + up, pm[2], ux * dir, 0, uz * dir, cW, HT_WHITE[0], HT_WHITE[1]);
        const d2 = walls.vert(pb[0], top + up, pb[2], ux * dir, 0, uz * dir, cW, HT_WHITE[0], HT_WHITE[1]);
        walls.tri(a, c, c2); walls.tri(a, c2, a2); walls.tri(c, d, d2); walls.tri(c, d2, c2);
      };
      const prevEdgeFront = isFront.has((i + n - 1) % n), nextEdgeFront = isFront.has(j);
      // At a street corner the neighbour is the corner lot of the adjacent front edge: the two roofs
      // meet along the hip, so only a step between different heights needs a wall (no gable fin).
      const prevPlans = prevEdgeFront ? plans.get((i + n - 1) % n) : undefined, nextPlans = nextEdgeFront ? plans.get(j) : undefined;
      const prevCorner = prevPlans?.[prevPlans.length - 1], nextCorner = nextPlans?.[0];
      if (u > 0) sideWall(t0, lots[u - 1], lg(i, u - 1), -1, false);
      else if (!prevEdgeFront || prevCorner) sideWall(t0, prevCorner, lg((i + n - 1) % n, (prevPlans?.length ?? 1) - 1), -1, !prevEdgeFront);
      if (u < lots.length - 1) sideWall(t1, lots[u + 1], lg(i, u + 1), 1, false);
      else if (!nextEdgeFront || nextCorner) sideWall(t1, nextCorner, lg(j, 0), 1, !nextEdgeFront);
    });
  }
  // Rear of the block: zinc roofing a little below the eaves line.
  cR.setHex(0x8f6a5a).multiplyScalar(0.85 + ((b.id >>> 3) % 12) / 100);
  const contour: THREE.Vector2[] = [];
  for (let i = 0; i < back.length; i += 2) contour.push(new THREE.Vector2(back[i], back[i + 1]));
  let tris: number[][];
  try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch { return true; }
  const base = roofs.count;
  for (let i = 0; i < back.length; i += 2) roofs.vert(back[i], baseY, back[i + 1], 0, 1, 0, cR);
  for (const t of tris) roofs.triUp(base + t[0], base + t[1], base + t[2]);
  return true;
}
