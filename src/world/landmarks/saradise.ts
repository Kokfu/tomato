// S3b: Saradise's four shop-office blocks (OSM ways 566860322, 566860321, 566860329, 566860330) as models fitted to their
// mapped outlines: two rows of lots back to back along each long face (the mapped covered back lane between them opens
// at the ends), a five-foot way under three upper floors with columns at the lot lines, a shopfront per lot (glass,
// a roller shutter, or open), the sign band the mapped shops' boards hang on (places/PlaceIndex.ts), window bays,
// pilasters and slab bands, air-conditioners, a parapet, and water tanks and stair cores on the flat roof.
// Everything but the outline, the lane and the shops' names and places is APPROXIMATE: no licensed photograph of
// Saradise exists (district/saradise.ts, docs/south/s3b/NOTES.md). Registered with `?saradise=1`.
import * as THREE from 'three';
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { CHUNK_SIZE, QUANT } from '../config.ts';
import { Model, col, type V3 } from './kit.ts';
import { hash3 } from '../arch/frontage.ts';
import { BOARD_PAINTS, lotBoard, saraFixEnabled } from '../district/saradiseFix.ts';
import { ARCADE_DEPTH as AD, COLUMN, EDGE_CANOPY, EDGE_STOREY, STOREY, blockFaces, blockRoof, blockGround, edgeStoreys, isEdgePavilion, faceTouches, laneMouths, lotDatum, lotSlabs, saradiseBlock, saradiseFronts, type Face } from '../district/saradise.ts';

const FLOOR_TILE = col(0xb7aea0), CEIL = col(0xc9c5bc), KERB = col(0x8d8a84), PLINTH = col(0x3c3f42), MULLION = col(0xc3c7c9), FRAME = col(0xd9dbdc);
const SHUTTER = col(0x9da2a6), GROOVE = col(0x6f7478), INTERIOR = col(0x2a2e31), TUBE = col(0xf4f2e6), ROOF = col(0x8f8d88), COPING = col(0xd4d0c8);
const AC = col(0xd8d8d4), AC_GRILLE = col(0x55595c), TANK = [col(0xe9ece9), col(0x9fc2d6)], CORE = col(0xc9c3b7), LANE = col(0x1e2123), GRILLE = col(0x45494c);
const CURTAIN = [col(0xd9cfb8), col(0xb8c4c9), col(0xe6dfd2)];
/** Street fix round 4 (`sarafix`): the lit shop behind the glass, the goods in its window, the shaded ceiling of the way. */
const LIT = col(0xcfc7ae), GLASS_LIT = col(0x6f8789), POSTER = [col(0xb5332e), col(0xe0b23a), col(0x2f62a8), col(0xe8e4d8), col(0x3f8a55), col(0xd9722a)], CEIL_SHADE = col(0x8f8c85);
/** Saradise Edge paint (APPROXIMATE): pale or dark upper walls, timber-brown slab bands, a dark canopy and coping. */
const EDGE_WALL = [col(0xece8df), col(0xd9d4c8), col(0x494c50)], EDGE_ACC = col(0x7a5a43), EDGE_CANOPY_C = col(0x2f3236);

export const buildSaradise: LandmarkBuilder = ({ data, ctx }) => {
  const high = ctx.detail === 'high';
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  const m = new Model().world();
  let any = false;
  const fix = saraFixEnabled();
  for (const b of data.buildings) {
    if (isEdgePavilion(b.id)) { any = true; pavilion(b); continue; }
    const blk = saradiseBlock(b.id);
    if (!blk) continue;
    any = true;
    const ring = b.r[0].map((v) => v / QUANT), holes = b.r.slice(1).map((r) => r.map((v) => v / QUANT));
    const faces = blockFaces(ring, b.a?.f ?? saradiseFronts(b.r[0]));
    const sample = ctx.height.sample.bind(ctx.height), { g, gMin } = blockGround(ring, ox, oz, sample);
    const TOP = blockRoof(faces, sample, ox, oz), H = TOP + STOREY.parapet, base = gMin - 0.6;
    const WALL = col(blk.wall), ACC = col(blk.accent), FASCIA = col(blk.fascia), GLASS = col(blk.glass), END = col(blk.wall).multiplyScalar(0.93);
    // (`sarafix`: the five-foot way is in shade: its back wall and the shutters are darker than the sunlit columns)
    const BACK = fix ? col(blk.wall).multiplyScalar(0.62) : WALL, SHUT = fix ? col(0x9da2a6).multiplyScalar(0.74) : SHUTTER;
    /**
     * `sarafix`: a lot's signboard on the sign band, in the band's own plane (the band is drawn round it, so nothing
     * overlaps): the lot's paint between two thin trims. The mapped shops' boards (places/PlaceIndex.ts) hang over it.
     */
    const band = (f: Face, i: number, y0: number, y1: number, trims: boolean, o = 0.02) => {
      const t0 = i * f.lotW, t1 = t0 + f.lotW, bd = lotBoard(b.id, f.edge, i);
      if (!fix || bd.none) { face(f, t0, t1, o, y0, y1, FASCIA); return; }
      const p = BOARD_PAINTS[bd.paint], a0 = t0 + 0.4, a1 = t1 - 0.4, b0 = y0 + 0.1, b1 = y1 - 0.08, tr = trims ? 0.045 : 0;
      face(f, t0, a0, o, y0, y1, FASCIA);
      face(f, a1, t1, o, y0, y1, FASCIA);
      face(f, a0, a1, o, y0, b0, FASCIA);
      face(f, a0, a1, o, b1, y1, FASCIA);
      if (trims) { face(f, a0, a1, o, b0, b0 + tr, col(p.trim)); face(f, a0, a1, o, b1 - tr, b1, col(p.trim)); }
      face(f, a0, a1, o, b0 + tr, b1 - tr, col(p.board));
    };

    const P = (f: Face, t: number, o: number, y: number): V3 => [f.ax + f.ex * t + f.nx * o, y, f.az + f.ez * t + f.nz * o];
    /** A vertical quad along the face at offset o (outward positive), facing out. */
    const face = (f: Face, t0: number, t1: number, o: number, y0: number, y1: number, c: THREE.Color) => {
      if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return;
      m.poly([P(f, t0, o, y0), P(f, t1, o, y0), P(f, t1, o, y1), P(f, t0, o, y1)], c, P(f, (t0 + t1) / 2, o - 1, (y0 + y1) / 2));
    };
    /** A horizontal quad facing up. */
    const slab = (f: Face, t0: number, t1: number, o0: number, o1: number, y: number, c: THREE.Color) =>
      m.poly([P(f, t0, o0, y), P(f, t1, o0, y), P(f, t1, o1, y), P(f, t0, o1, y)], c);
    /**
     * A ceiling seen from below: wound to face down but with the normal kept up, so the double-sided Lambert material
     * lights it like the sunlit arcade paving rather than black (S3a pitfall).
     */
    const ceil = (f: Face, t0: number, t1: number, o0: number, o1: number, y: number, c: THREE.Color) => {
      const q = [P(f, t0, o0, y), P(f, t1, o0, y), P(f, t1, o1, y), P(f, t0, o1, y)];
      const i = q.map((p) => m.buf.vert(p[0], p[1], p[2], 0, 1, 0, c));
      const cy = (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]); // y of (q1-q0) x (q2-q0)
      if (cy < 0) { m.buf.tri(i[0], i[1], i[2]); m.buf.tri(i[0], i[2], i[3]); } else { m.buf.tri(i[0], i[2], i[1]); m.buf.tri(i[0], i[3], i[2]); }
    };
    /** A box on the face: along t0..t1, out o0..o1, y0..y1 (sides, front, top). */
    const obox = (f: Face, t0: number, t1: number, o0: number, o1: number, y0: number, y1: number, c: THREE.Color, top = true) => {
      const ref = P(f, (t0 + t1) / 2, (o0 + o1) / 2, (y0 + y1) / 2);
      m.poly([P(f, t0, o1, y0), P(f, t1, o1, y0), P(f, t1, o1, y1), P(f, t0, o1, y1)], c, ref);
      m.poly([P(f, t0, o0, y0), P(f, t0, o1, y0), P(f, t0, o1, y1), P(f, t0, o0, y1)], c, ref);
      m.poly([P(f, t1, o0, y0), P(f, t1, o1, y0), P(f, t1, o1, y1), P(f, t1, o0, y1)], c, ref);
      if (top) m.poly([P(f, t0, o0, y1), P(f, t1, o0, y1), P(f, t1, o1, y1), P(f, t0, o1, y1)], c, ref);
    };
    /** A window: glass (or a drawn curtain) in a light aluminium frame with mullions and a sill. */
    const windowAt = (f: Face, t0: number, t1: number, y0: number, y1: number, seed: number, mullions: number) => {
      const glass = seed % 5 === 0 ? CURTAIN[(seed >>> 3) % CURTAIN.length] : GLASS;
      face(f, t0, t1, 0.05, y0, y1, glass);
      face(f, t0 - 0.08, t1 + 0.08, 0.07, y1, y1 + 0.08, FRAME);
      face(f, t0 - 0.08, t0, 0.07, y0, y1, FRAME);
      face(f, t1, t1 + 0.08, 0.07, y0, y1, FRAME);
      obox(f, t0 - 0.1, t1 + 0.1, 0, 0.16, y0 - 0.1, y0, FRAME);
      for (let k = 1; k < mullions; k++) { const t = t0 + ((t1 - t0) * k) / mullions; face(f, t - 0.035, t + 0.035, 0.08, y0, y1, MULLION); }
      if (y1 - y0 > 1.6) face(f, t0, t1, 0.08, y1 - 0.62, y1 - 0.56, MULLION);
    };

    // each lot of a frontage stands on its own five-foot way floor (district/saradise.ts lotSlabs: the ground rises by
    // metres under these blocks), the roof is level over the highest lot
    const slabsOf = new Map(faces.filter((f) => f.front).map((f) => [f, lotSlabs(f, sample, ox, oz)] as const));
    const datums = [...slabsOf.values()].flat().map(lotDatum), gAll = datums.length ? datums.reduce((a, c) => a + c, 0) / datums.length : g;
    /** The storey datum at a face's start (its first lot) or end (its last lot); an end takes its neighbours'. */
    const datumAt = (f: Face, end: boolean) => { const s = slabsOf.get(f); return s ? lotDatum(end ? s[s.length - 1] : s[0]) : gAll; };

    for (let k = 0; k < faces.length; k++) {
      const f = faces[k], prev = faces[(k + faces.length - 1) % faces.length], next = faces[(k + 1) % faces.length];
      const slabs = slabsOf.get(f);
      if (!high) {
        // far form: painted walls, the arcade's shadow, a dark window band per floor and the sign band (at the face's
        // mean datum)
        face(f, 0, f.len, 0, base, H, f.front ? WALL : END);
        if (slabs) {
          const G = slabs.reduce((a, c) => a + lotDatum(c), 0) / slabs.length;
          face(f, 0, f.len, 0.05, G, G + STOREY.beam, INTERIOR);
          if (fix) for (let i = 0; i < f.lots; i++) band(f, i, G + STOREY.beam, G + STOREY.ground, false, 0.05);
          else face(f, 0, f.len, 0.05, G + STOREY.beam, G + STOREY.ground, FASCIA);
          for (let fl = 0; fl < STOREY.uppers; fl++) { const y0 = G + STOREY.ground + fl * STOREY.upper; face(f, 0.4, f.len - 0.4, 0.05, y0 + 0.95, y0 + 3.0, GLASS); }
        }
        continue;
      }
      if (slabs) {
        const G = slabs.map(lotDatum), beamOf = (i: number) => G[i] + STOREY.beam, gfOf = (i: number) => G[i] + STOREY.ground;
        // ---- the five-foot way, lot by lot: paving, the step down to the road side, risers where lots step, the
        // ceiling and sign band, columns at the lot lines
        for (let i = 0; i < f.lots; i++) {
          const t0 = i * f.lotW, t1 = t0 + f.lotW, y = slabs[i];
          slab(f, t0, t1, -AD, 0, y, FLOOR_TILE);
          const xo = f.ax + (f.ex * (t0 + t1)) / 2 + f.nx * 0.4, zo = f.az + (f.ez * (t0 + t1)) / 2 + f.nz * 0.4;
          face(f, t0, t1, 0, Math.min(y - 0.3, ctx.height.sample(ox + xo, oz + zo) - 0.2), y, KERB);
          ceil(f, t0, t1, -AD, 0, beamOf(i), fix ? CEIL_SHADE : CEIL);
          band(f, i, beamOf(i), gfOf(i), true); // the sign band: the mapped shops' boards hang here
          if (i > 0 && Math.abs(slabs[i - 1] - y) > 0.02) {
            const lo = Math.min(slabs[i - 1], y), hi = Math.max(slabs[i - 1], y), up = slabs[i - 1] > y ? -1 : 1;
            m.poly([P(f, t0, -AD, lo), P(f, t0, 0, lo), P(f, t0, 0, hi), P(f, t0, -AD, hi)], KERB, P(f, t0 + up, -AD / 2, lo));
            const blo = Math.min(beamOf(i - 1), beamOf(i)), bhi = Math.max(beamOf(i - 1), beamOf(i));
            m.poly([P(f, t0, -AD, blo), P(f, t0, 0, blo), P(f, t0, 0, bhi), P(f, t0, -AD, bhi)], CEIL, P(f, t0 - up, -AD / 2, bhi));
          }
        }
        for (let i = 0; i <= f.lots; i++) {
          const t = Math.max(COLUMN / 2, Math.min(f.len - COLUMN / 2, i * f.lotW)), a = Math.max(0, i - 1), c = Math.min(f.lots - 1, i);
          obox(f, t - COLUMN / 2, t + COLUMN / 2, -COLUMN - 0.02, -0.02, Math.min(slabs[a], slabs[c]) - 0.1, Math.max(beamOf(a), beamOf(c)), WALL, false);
        }
        // ---- a shopfront per lot, set back behind the way
        for (let i = 0; i < f.lots; i++) {
          const t0 = i * f.lotW, t1 = t0 + f.lotW, h = hash3(b.id, f.edge, i), v = (h % 100) / 100, o = -AD, g = G[i], beam = beamOf(i);
          face(f, t0, t0 + 0.4, o, g, beam, BACK);
          face(f, t1 - 0.4, t1, o, g, beam, BACK);
          const a0 = t0 + 0.4, a1 = t1 - 0.4;
          face(f, a0, a1, o, g + 3.0, beam, BACK);
          if (v < 0.64) {
            // glass shopfront: plinth, glazing in aluminium frames, transom bars
            face(f, a0, a1, o, g, g + 0.4, PLINTH);
            if (fix) {
              // the lit shop seen through the glass: the bright head of the shop over the transom with its strip
              // light, a darker door pane, a poster stuck on two panes in three (all side by side in the glass's
              // plane; the mullions stand 3 cm proud of it)
              const w4 = (a1 - a0) / 4, door = h % 4;
              face(f, a0, a1, o, g + 2.52, g + 3.0, LIT);
              face(f, a0 + 0.25, a1 - 0.25, o + 0.02, g + 2.66, g + 2.78, TUBE);
              for (let q = 0; q < 4; q++) {
                const p0 = a0 + w4 * q, p1 = p0 + w4, hp = hash3(b.id, f.edge * 7 + q, i * 3 + 1);
                if (q === door) { face(f, p0, p1, o, g + 0.4, g + 2.52, GLASS); continue; }
                if (hp % 3 === 0) { face(f, p0, p1, o, g + 0.4, g + 2.52, GLASS_LIT); continue; }
                const m0 = p0 + 0.18 + (hp % 2) * 0.12, m1 = p1 - 0.2, y0 = g + 0.85 + ((hp >>> 2) % 3) * 0.15, y1 = y0 + 0.85 + ((hp >>> 4) % 3) * 0.2;
                face(f, p0, p1, o, g + 0.4, y0, GLASS_LIT);
                face(f, p0, p1, o, y1, g + 2.52, GLASS_LIT);
                face(f, p0, m0, o, y0, y1, GLASS_LIT);
                face(f, m1, p1, o, y0, y1, GLASS_LIT);
                face(f, m0, m1, o, y0, y1, POSTER[(hp >>> 6) % POSTER.length]);
              }
            } else face(f, a0, a1, o, g + 0.4, g + 3.0, GLASS);
            for (let q = 1; q < 4; q++) { const t = a0 + ((a1 - a0) * q) / 4; face(f, t - 0.04, t + 0.04, o + 0.03, g + 0.4, g + 3.0, MULLION); }
            face(f, a0, a1, o + 0.03, g + 2.45, g + 2.52, MULLION);
            face(f, a0, a1, o + 0.03, g + 2.95, g + 3.02, MULLION);
          } else if (v < 0.9) {
            // a roller shutter pulled down, its box above
            face(f, a0, a1, o, g, g + 3.0, SHUT);
            for (let y = g + 0.5; y < g + 2.9; y += 0.5) face(f, a0, a1, o + 0.02, y, y + 0.04, GROOVE);
            obox(f, a0, a1, o, o + 0.28, g + 2.95, g + 3.25, SHUT);
          } else {
            // open to the way: the dark shop inside, a strip light under the transom
            face(f, a0, a1, o, g, g + 3.0, INTERIOR);
            face(f, a0 + 0.3, a1 - 0.3, o + 0.02, g + 2.78, g + 2.9, TUBE);
          }
          // ---- its upper floors: the wall up to the level parapet, slab bands, window bays, air-conditioners
          face(f, t0, t1, 0, gfOf(i), H, WALL);
          for (let fl = 0; fl < STOREY.uppers; fl++) {
            const y0 = gfOf(i) + fl * STOREY.upper, hf = hash3(b.id, f.edge * 31 + fl, i);
            obox(f, t0, t1, 0, 0.2, y0 - 0.18, y0 + 0.22, ACC);
            if (blk.style === 'ribbon') windowAt(f, t0 + 0.75, t1 - 0.75, y0 + 0.95, y0 + 3.05, hf, 4);
            else for (const [c0, c1] of [[0.12, 0.44], [0.56, 0.88]]) windowAt(f, t0 + f.lotW * c0, t0 + f.lotW * c1, y0 + 0.9, y0 + 3.0, hf >>> (c0 > 0.3 ? 5 : 0), 2);
            if ((hf >>> 9) % 4 === 0) {
              // an air-conditioner on a bracket under the window's right half
              const a = t1 - 1.9;
              obox(f, a, a + 0.85, 0.02, 0.42, y0 + 0.28, y0 + 0.86, AC);
              face(f, a + 0.1, a + 0.55, 0.43, y0 + 0.36, y0 + 0.78, AC_GRILLE);
            }
          }
        }
        // pilasters at the lot lines, from the lower of the two lots' first floors to the parapet
        for (let i = 0; i <= f.lots; i++) {
          const t = Math.max(0.3, Math.min(f.len - 0.3, i * f.lotW)), a = Math.max(0, i - 1), c = Math.min(f.lots - 1, i);
          obox(f, t - 0.3, t + 0.3, 0, 0.24, Math.min(gfOf(a), gfOf(c)) - 0.18, H, ACC);
        }
      } else {
        // ---- an end: the corner lots' side walls with windows; open at the ground floor where a five-foot way meets
        // it; the mouth of the covered back lane. Each half takes the datum of the corner lot it belongs to.
        const Gs = datumAt(prev, true), Ge = datumAt(next, false), Gof = (t: number) => (t < f.len / 2 ? Gs : Ge), G0 = Math.min(Gs, Ge);
        const beam = G0 + STOREY.beam;
        const s0 = prev.front ? AD : 0, s1 = next.front ? f.len - AD : f.len;
        const mouths = laneMouths(faces).filter((q) => q.a === f || q.b === f);
        const gaps: [number, number][] = [];
        for (const q of mouths) {
          const t = (q.x - f.ax) * f.ex + (q.z - f.az) * f.ez;
          gaps.push([Math.max(0, t - 2.6), Math.min(f.len, t + 2.6)]);
        }
        gaps.sort((a, c) => a[0] - c[0]);
        let t = s0;
        for (const [a, c] of gaps) { face(f, t, Math.max(t, a), 0, base, beam, END); t = Math.max(t, c); }
        face(f, t, s1, 0, base, beam, END);
        for (const [a, c] of gaps) {
          // the lane: a dark passage under the building behind a steel grille gate, a lintel over it
          face(f, a, c, -0.4, base, beam - 0.4, LANE);
          for (let x = a + 0.15; x < c; x += 0.3) face(f, x, x + 0.05, -0.2, G0, beam - 0.5, GRILLE);
          face(f, a, c, 0, beam - 0.4, beam, END);
        }
        face(f, 0, f.len, 0, beam, H, END);
        for (const [a, c] of [[0, f.len / 2], [f.len / 2, f.len]]) { const y = Gof(a + 0.1) + STOREY.ground; obox(f, a, c, 0, 0.12, y - 0.18, y + 0.18, ACC); }
        // the corner lots' side windows along the end, every upper floor, clear of the lane's mouth
        const nw = Math.max(1, Math.round((f.len - 2) / 4.4)), step = (f.len - 2) / nw;
        for (let fl = 0; fl < STOREY.uppers; fl++) {
          for (let i = 0; i < nw; i++) {
            const c = 1 + (i + 0.5) * step, y0 = Gof(c) + STOREY.ground + fl * STOREY.upper;
            if (gaps.some(([a, e]) => c > a - 1.2 && c < e + 1.2)) continue;
            windowAt(f, c - 1.15, c + 1.15, y0 + 0.9, y0 + 3.0, hash3(b.id, f.edge, fl * 31 + i), 2);
          }
        }
        // a slim vertical fin of the accent colour at each corner of the end (APPROXIMATE)
        for (const c of [0.35, f.len - 0.35]) obox(f, c - 0.35, c + 0.35, 0, 0.3, Gof(c) + STOREY.ground - 0.18, H + 0.6, ACC);
      }
      // parapet coping (all faces)
      obox(f, 0, f.len, -0.15, 0.14, H - 0.2, H, COPING);
    }
    m.cap(ring, holes, TOP, ROOF);
    if (!high) continue;
    // ---- on the roof: water tanks on stands and stair cores along the back lane (the spine between the two mouths)
    const mouths = laneMouths(faces);
    if (mouths.length >= 2) {
      const [p, q] = mouths, L = Math.hypot(q.x - p.x, q.z - p.z), ux = (q.x - p.x) / L, uz = (q.z - p.z) / L, vx = -uz, vz = ux;
      for (let s = 10, k = 0; s < L - 8; s += 16, k++) {
        const side = k % 2 ? 1 : -1, cx = p.x + ux * s + vx * side * 5, cz = p.z + uz * s + vz * side * 5;
        m.box(cx - 1.4, cx + 1.4, cz - 1.4, cz + 1.4, TOP, TOP + 0.6, KERB);
        m.lathe(cx, cz, [[1.15, TOP + 0.6], [1.15, TOP + 2.2], [0.9, TOP + 2.45]], 8, TANK[hash3(b.id, k) % 2], 0, false, true);
      }
      for (const s of [L * 0.3, L * 0.7]) {
        const cx = p.x + ux * s, cz = p.z + uz * s, a = 2.4, w = 1.8;
        const C = (da: number, dw: number): [number, number] => [cx + ux * da + vx * dw, cz + uz * da + vz * dw];
        const r = [C(-a, -w), C(a, -w), C(a, w), C(-a, w)].flat();
        m.walls(r, TOP, TOP + 2.8, CORE);
        m.cap(r, [], TOP + 2.8, ROOF);
      }
    }
  }
  if (!any) return null;
  return m.mesh(ctx, 'saradise');

  /**
   * A Saradise Edge food-and-drink block: glass all round on the ground floor under a canopy whose fascia carries the
   * board, upper floors with a window band, a dark coping, a flat roof. APPROXIMATE (district/saradise.ts).
   */
  function pavilion(b: (typeof data.buildings)[number]): void {
    const ring = b.r[0].map((v) => v / QUANT), faces = blockFaces(ring, []), n = edgeStoreys(ring);
    const { g, gMin } = blockGround(ring, ox, oz, ctx.height.sample.bind(ctx.height));
    const top = g + EDGE_STOREY.ground + (n - 1) * EDGE_STOREY.upper, H = top + EDGE_STOREY.parapet, gf = g + EDGE_STOREY.ground;
    const wall = EDGE_WALL[hash3(b.id) % EDGE_WALL.length], glass = col(0x35505a);
    const others = data.buildings.map((q) => ({ id: q.id, ring: q.r[0].map((v) => v / QUANT) }));
    const P = (f: Face, t: number, o: number, y: number): V3 => [f.ax + f.ex * t + f.nx * o, y, f.az + f.ez * t + f.nz * o];
    const face = (f: Face, t0: number, t1: number, o: number, y0: number, y1: number, c: THREE.Color) => {
      if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return;
      m.poly([P(f, t0, o, y0), P(f, t1, o, y0), P(f, t1, o, y1), P(f, t0, o, y1)], c, P(f, (t0 + t1) / 2, o - 1, (y0 + y1) / 2));
    };
    for (const f of faces) {
      // a face built up against a neighbouring pavilion is a plain wall: no glass, canopy or board
      if (faceTouches(f, b.id, others)) { face(f, 0, f.len, 0, gMin - 0.5, H, wall); continue; }
      if (!high) { face(f, 0, f.len, 0, gMin - 0.5, H, wall); face(f, 0, f.len, 0.05, g, gf - 0.5, glass); continue; }
      face(f, 0, f.len, 0, gMin - 0.5, g + 0.3, PLINTH);
      face(f, 0, f.len, 0, g + 0.3, gf - 0.5, glass);
      for (let t = 1.5; t < f.len - 0.4; t += 1.5) face(f, t - 0.04, t + 0.04, 0.03, g + 0.3, gf - 0.5, MULLION);
      face(f, 0, f.len, 0, gf - 0.5, H, wall);
      // the canopy over the glass: its top, its fascia (the board's place) and its underside (lit as in ceil())
      if (f.len > 2) {
        const yc = gf - 0.45, Q = (t: number, o: number, y: number) => P(f, t, o, y);
        m.poly([Q(0, 0, yc + 0.35), Q(f.len, 0, yc + 0.35), Q(f.len, EDGE_CANOPY, yc + 0.35), Q(0, EDGE_CANOPY, yc + 0.35)], EDGE_CANOPY_C);
        face(f, 0, f.len, EDGE_CANOPY, yc, yc + 0.35, EDGE_CANOPY_C);
        const q = [Q(0, 0, yc), Q(f.len, 0, yc), Q(f.len, EDGE_CANOPY, yc), Q(0, EDGE_CANOPY, yc)], iv = q.map((p) => m.buf.vert(p[0], p[1], p[2], 0, 1, 0, CEIL));
        const cy = (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]);
        if (cy < 0) { m.buf.tri(iv[0], iv[1], iv[2]); m.buf.tri(iv[0], iv[2], iv[3]); } else { m.buf.tri(iv[0], iv[2], iv[1]); m.buf.tri(iv[0], iv[3], iv[2]); }
      }
      for (let fl = 1; fl < n; fl++) {
        const y0 = gf + (fl - 1) * EDGE_STOREY.upper;
        face(f, 0.5, f.len - 0.5, 0.05, y0 + 0.8, y0 + 2.9, glass);
        for (let t = 2; t < f.len - 1; t += 2) face(f, t - 0.05, t + 0.05, 0.08, y0 + 0.8, y0 + 2.9, MULLION);
        face(f, 0, f.len, 0.1, y0 - 0.1, y0 + 0.15, EDGE_ACC);
      }
      face(f, 0, f.len, 0.12, H - 0.35, H, EDGE_CANOPY_C);
    }
    m.cap(ring, b.r.slice(1).map((r) => r.map((v) => v / QUANT)), top, ROOF);
  }
};
