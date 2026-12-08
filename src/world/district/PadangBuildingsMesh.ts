// Street fix round 3, priority 2b: the walls of the buildings round Padang Merdeka (padangBuildings.ts says which, where
// and why). Vertex colours into the district's dressing mesh: no new material or texture. The footprints keep their
// collision (a solid block; the colonial row keeps its walkable arcade strip, which is where its columns stand).
import * as THREE from 'three';
import { QUANT } from '../config.ts';
import type { ChunkData } from '../types.ts';
import type { GeoBuf } from '../Materials.ts';
import { Fr } from './Dressing.ts';
import { insetRing } from '../landmarks/kit.ts';
import { ARCADE_DEPTH } from '../arch/frontage.ts';
import { PB, PB_LOOKS } from './padangBuildings.ts';
import { PLAZA_EDGE, PLAZA_ID } from './plazaMerdeka.ts';

const C = (hex: number) => new THREE.Color(hex);
// Plaza Merdeka (padang-merdeka-02)
const TAN = C(0x8f7360), CREAM = C(0xe6dbc1), CREAM_D = C(0xd6c8a8), TRIM = C(0x5e4a3c), ROOF_D = C(0x5f544c);
const GLASS = C(0x5f7f7c), GLASS_D = C(0x3f4f50), SHOP = C(0x2b3033);
// white tower (khoo-barrack-05), Post Office (padang-merdeka-03), colonial row (khoo-barrack-03)
const WHITE = C(0xebeae5), WHITE_D = C(0xd8d6cf), RIBBON = C(0x3f4c58), FLAT = C(0x8a8781);
const ARCH_DARK = C(0x474b4a), WIN = C(0x4b5552), DOOR = C(0xb7ab94), CEIL = C(0xcfccc4);
// the 1960s clinic (khoo-barrack-06, -07)
const OCHRE = C(0x9c7f48), SLAB = C(0x6f655a), GREEN = C(0x55664f), FASCIA = C(0x5a5f57), DARK = C(0x2f302c), LATTICE = C(0x5e4630), SLAT = C(0x9a8260), ROOF = C(0x6a645c);

/** One wall edge of a ring: a frame at its start with a along the edge (0..L) and b pointing out of the building. */
interface Edge { f: Fr; L: number; i: number }

function ringArea(r: number[]): number {
  let a = 0;
  for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i, i++) a += r[j * 2] * r[i * 2 + 1] - r[i * 2] * r[j * 2 + 1];
  return a;
}
function edgesOf(buf: GeoBuf, r: number[], y: number): Edge[] {
  const n = r.length / 2, s = ringArea(r) > 0, out: Edge[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // walk each edge so that the frame's b axis (right of travel) points outward
    const [ax, az, bx, bz] = s ? [r[j * 2], r[j * 2 + 1], r[i * 2], r[i * 2 + 1]] : [r[i * 2], r[i * 2 + 1], r[j * 2], r[j * 2 + 1]];
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 0.3) continue;
    out.push({ f: new Fr(buf, ax, y, az, (bx - ax) / L, (bz - az) / L), L, i });
  }
  return out;
}
const wall = (e: Edge, h0: number, h1: number, c: THREE.Color, b = 0) => e.f.poly([[0, b, h0], [e.L, b, h0], [e.L, b, h1], [0, b, h1]], c);
const rect = (f: Fr, u0: number, u1: number, h0: number, h1: number, c: THREE.Color, b = 0.03) => f.poly([[u0, b, h0], [u1, b, h0], [u1, b, h1], [u0, b, h1]], c);
/** A round-headed opening: straight sides from h0 to the springing h1, a half circle over them. */
function arch(f: Fr, u0: number, u1: number, h0: number, h1: number, c: THREE.Color, b = 0.03): void {
  const m = (u0 + u1) / 2, r = (u1 - u0) / 2, p: [number, number, number][] = [[u0, b, h0], [u1, b, h0], [u1, b, h1]];
  for (let k = 1; k < 6; k++) { const t = (k / 6) * Math.PI; p.push([m + Math.cos(t) * r, b, h1 + Math.sin(t) * r]); }
  p.push([u0, b, h1]);
  f.poly(p, c);
}
/** Centres of openings `step` apart, centred on the edge, at least `margin` from its ends. */
function cols(L: number, step: number, margin: number): number[] {
  if (L < 2 * margin) return [];
  const n = Math.floor((L - 2 * margin) / step) + 1, u0 = (L - (n - 1) * step) / 2;
  return Array.from({ length: n }, (_, k) => u0 + k * step);
}
/** Flat cap over a ring at height h above y. */
function cap(buf: GeoBuf, r: number[], y: number, c: THREE.Color): void {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < r.length; i += 2) pts.push(new THREE.Vector2(r[i], r[i + 1]));
  const base = buf.count;
  for (const p of pts) buf.vert(p.x, y, p.y, 0, 1, 0, c);
  for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) buf.triUp(base + t[0], base + t[1], base + t[2]);
}

/** Plaza Merdeka: dark tan shop storeys, cream upper storeys with arched windows, gabled bays standing forward. */
function mall(es: Edge[], plaza: boolean): void {
  const m = PB.mall, hb = m.bay / 2;
  for (const e of es) {
    const { f, L } = e;
    wall(e, -0.6, m.base, TAN);
    wall(e, m.base, m.parapet, CREAM);
    f.box(0, L, -0.05, 0.25, m.base - 0.35, m.base, TRIM);
    f.box(0, L, -0.05, 0.18, m.parapet - 0.45, m.parapet, TRIM);
    const portal = plaza && e.i === PLAZA_EDGE; // the N1-M5 portal stands in the middle of this face
    const bays = !portal && L >= 24 ? cols(L, (L - 2 * (hb + 1)) / Math.max(1, Math.round(L / m.baySpacing)), hb + 1) : [];
    for (const u of bays) {
      const bo = m.bayOut, g = m.top + m.gable;
      f.box(u - hb, u + hb, 0, bo, -0.6, m.base, TAN);
      f.box(u - hb, u + hb, 0, bo, m.base, m.top, CREAM_D);
      f.poly([[u - hb - 0.4, bo + 0.02, m.top], [u + hb + 0.4, bo + 0.02, m.top], [u, bo + 0.02, g]], CREAM_D);
      f.poly([[u - hb - 0.5, bo + 0.35, m.top - 0.1], [u, bo + 0.35, g + 0.1], [u, -m.pitch, g + 0.1], [u - hb - 0.5, -m.pitch, m.top - 0.1]], ROOF_D);
      f.poly([[u + hb + 0.5, bo + 0.35, m.top - 0.1], [u + hb + 0.5, -m.pitch, m.top - 0.1], [u, -m.pitch, g + 0.1], [u, bo + 0.35, g + 0.1]], ROOF_D);
      f.box(u - hb, u + hb, bo - 0.05, bo + 0.22, m.base - 0.35, m.base, TRIM);
      const b = bo + 0.03;
      rect(f, u - 3.4, u + 3.4, 0.3, 3.9, SHOP, b);
      arch(f, u - 2.3, u + 2.3, 4.6, 5.6, GLASS_D, b);
      arch(f, u - 2.2, u + 2.2, m.base + 1.0, m.top - 6.6, TRIM, b);
      arch(f, u - 1.7, u + 1.7, m.base + 1.3, m.top - 6.8, GLASS, b + 0.01);
      rect(f, u - 1.7, u + 1.7, m.top - 3.6, m.top - 1.2, GLASS, b);
    }
    for (const u of cols(L, 3.2, 1.6)) {
      if (bays.some((v) => Math.abs(u - v) < hb + 1.0)) continue;
      if (!portal || Math.abs(u - L / 2) > 6.6) {
        rect(f, u - 1.35, u + 1.35, 0.3, 3.8, SHOP);
        arch(f, u - 1.1, u + 1.1, 4.6, 6.2, GLASS_D);
      }
      rect(f, u - 0.8, u + 0.8, 10.0, 12.4, GLASS);
      arch(f, u - 0.8, u + 0.8, 13.4, 15.4, GLASS);
      arch(f, u - 0.8, u + 0.8, 17.4, 20.6, GLASS);
    }
  }
}

/** White tower on a white podium, dark window ribbons (khoo-barrack-05). */
function tower(buf: GeoBuf, es: Edge[], r: number[], y: number): void {
  const t = PB.tower;
  for (const e of es) {
    wall(e, -0.6, t.podiumTop, WHITE);
    for (const u of cols(e.L, 3.0, 1.4)) { rect(e.f, u - 1.15, u + 1.15, 1.0, 3.4, RIBBON); rect(e.f, u - 1.15, u + 1.15, 5.2, 7.6, RIBBON); }
    e.f.box(0, e.L, -0.05, 0.12, t.podium, t.podiumTop, WHITE_D);
  }
  cap(buf, r, y + t.podiumTop, FLAT);
  let inner = insetRing(r, t.inset);
  if (ringArea(inner) * ringArea(r) <= 0 || Math.abs(ringArea(inner)) < 0.15 * Math.abs(ringArea(r))) inner = insetRing(r, t.inset / 2);
  const top = t.podiumTop + t.floors * t.floor + t.crown;
  for (const e of edgesOf(buf, inner, y)) {
    wall(e, t.podiumTop, top, WHITE);
    for (let k = 0; k < t.floors; k++) if (e.L > 2) rect(e.f, 0.6, e.L - 0.6, t.podiumTop + k * t.floor + 0.9, t.podiumTop + k * t.floor + 2.6, RIBBON);
    e.f.box(0, e.L, -0.05, 0.15, top - 0.5, top, WHITE_D);
  }
  cap(buf, inner, y + top, FLAT);
}

/** The 1960s clinic: dark yellow-brown, deep eaves over each storey, a lattice band, green frames (khoo-barrack-06, -07). */
function clinic(es: Edge[]): void {
  const k = PB.clinic;
  for (const e of es) {
    const { f, L } = e;
    wall(e, -0.6, k.top, OCHRE);
    for (const u of cols(L, 2.6, 1.2)) for (const h of [0.8, k.storey + 0.8]) {
      rect(f, u - 0.95, u + 0.95, h - 0.1, h + 2.0, GREEN);
      rect(f, u - 0.8, u + 0.8, h, h + 1.9, DARK, 0.05);
    }
    f.box(-k.eave1, L + k.eave1, 0, k.eave1, k.storey, k.storey + 0.22, SLAB);
    rect(f, 0, L, k.top - k.lattice, k.top - 0.02, LATTICE);
    for (let u = 0.25; u < L - 0.1; u += 0.5) rect(f, u - 0.06, u + 0.06, k.top - k.lattice + 0.05, k.top - 0.07, SLAT, 0.05);
    f.box(-k.eave2, L + k.eave2, 0, k.eave2, k.top, k.top + 0.32, FASCIA);
  }
}

/** White colonial row: columns along the arcade, round-arched windows with mouldings, timber doors (khoo-barrack-03). */
function colonial(es: Edge[], front: ReadonlySet<number>): void {
  const c = PB.colonial, D = ARCADE_DEPTH;
  for (const e of es) {
    const { f, L } = e, bays = cols(L, c.col, 1.0);
    if (front.has(e.i)) {
      wall(e, -0.6, c.arcade, WHITE, -D);
      wall(e, c.arcade - 0.45, c.top, WHITE);
      f.poly([[0, -D, c.arcade - 0.45], [L, -D, c.arcade - 0.45], [L, 0, c.arcade - 0.45], [0, 0, c.arcade - 0.45]], CEIL);
      f.box(0, L, -0.4, 0.06, c.arcade - 0.5, c.arcade, WHITE_D);
      for (const u of bays) { rect(f, u - 0.6, u + 0.6, 0.1, 2.7, DOOR, -D + 0.03); arch(f, u - 0.75, u + 0.75, 2.75, 2.9, WHITE_D, -D + 0.02); arch(f, u - 0.6, u + 0.6, 2.8, 2.85, WIN, -D + 0.04); }
      for (const u of [...bays.map((v) => v - c.col / 2), (bays.at(-1) ?? 0) + c.col / 2]) {
        if (u < 0.2 || u > L - 0.2) continue;
        f.cyl(u, -0.3, -0.2, c.arcade - 0.5, 0.24, 0.21, 8, WHITE, false);
        f.box(u - 0.3, u + 0.3, -0.6, 0.0, c.arcade - 0.75, c.arcade - 0.5, WHITE_D);
      }
    } else {
      wall(e, -0.6, c.top, WHITE);
      for (const u of bays) rect(f, u - 0.55, u + 0.55, 1.0, 2.9, WIN);
    }
    for (const u of bays) { arch(f, u - 0.75, u + 0.75, 5.0, 6.9, WHITE_D, 0.02); arch(f, u - 0.55, u + 0.55, 5.1, 6.8, WIN, 0.04); }
    f.box(0, L, -0.05, 0.25, c.top - 0.55, c.top - 0.25, WHITE_D);
  }
}

/** The General Post Office: white, round-arched openings below, rectangular windows with hoods above (padang-merdeka-03). */
function gpo(es: Edge[]): void {
  const g = PB.gpo;
  for (const e of es) {
    const { f, L } = e;
    wall(e, -0.6, g.parapet, WHITE);
    for (const u of cols(L, g.bay, 1.6)) {
      arch(f, u - 1.2, u + 1.2, 0.2, 3.3, ARCH_DARK);
      rect(f, u - 0.6, u + 0.6, 6.2, 8.6, WIN);
      f.box(u - 0.85, u + 0.85, 0, 0.15, 8.75, 8.95, WHITE_D);
    }
    f.box(0, L, -0.05, 0.22, g.ground, g.ground + 0.35, WHITE_D);
    f.box(0, L, -0.05, 0.35, g.top, g.top + 0.35, WHITE_D);
  }
}

export function buildPadangBuildings(data: ChunkData, solid: GeoBuf, H: (lx: number, lz: number) => number): void {
  for (const b of data.buildings) {
    const look = PB_LOOKS.get(b.id);
    if (!look) continue;
    const r = b.r[0].map((v) => v / QUANT);
    let y = Infinity;
    for (let i = 0; i < r.length; i += 2) y = Math.min(y, H(r[i], r[i + 1]));
    const es = edgesOf(solid, r, y);
    switch (look) {
      case 'mall': mall(es, b.id === PLAZA_ID); cap(solid, r, y + PB.mall.parapet, FLAT); break;
      case 'tower': tower(solid, es, r, y); break;
      case 'clinic': clinic(es); cap(solid, r, y + PB.clinic.top + 0.3, ROOF); break;
      case 'colonial': colonial(es, new Set(b.a?.f ?? [])); cap(solid, r, y + PB.colonial.top, FLAT); break;
      case 'gpo': gpo(es); cap(solid, r, y + PB.gpo.parapet, FLAT); break;
    }
  }
}
