// S1 (PLAN_SOUTH.md, roundabouts): keep each roundabout's ring and the first metres of its approaches clear of
// buildings. Used by build.ts on every footprint before chunks are written.
//
// Why: OSM and machine-detected footprints are conflated with the roads by class-default widths (overture.ts drops a
// machine footprint only when half of it lies on a carriageway or a centre line runs through it), and nothing trimmed
// a building that overhangs a carriageway. At a roundabout that showed as a building over the ring (#52: a mapped
// apartment block, `layer=1`, drawn over its own drop-off ring) or a house wall at the lane's edge (#62, #45). A
// machine-detected footprint inside a ring is never crossed by a centre line, so it was kept on the island (#36, #51,
// #55).
//
// Rules (all inferred from the mapped roads, never surveyed):
//  - the clear zone of a roundabout is its ring carriageway plus the first APPROACH_M of every arm, each at its drawn
//    (N2-M2 true) width plus ML_CLEAR_MARGIN for the roadside drain and verge (CLEAR_MARGIN, the kerb, for the ring
//    zone that mapped outlines are trimmed by);
//  - a machine-detected footprint that overlaps the zone is trimmed by it; a mapped (OSM) outline only by the ring
//    carriageway (on the approaches the mapped outline is more trustworthy than a class-default road width, and
//    hand-built places address some mapped outlines by vertex index); when the largest piece left is under half of
//    the footprint or under MIN_KEEP_M2 it is dropped instead;
//  - a machine-detected footprint whose centre lies inside a ring is dropped, unless the ring also holds a mapped (OSM)
//    building: then the "island" is a city block (Bulatan Engleham holds Transit Inn) and its footprints are kept;
//  - protected landmark sites and `building=roof` canopies (they stand over roads on purpose) are never touched.
import polygonClipping from 'polygon-clipping';
import { cleanRing, pointInRing, ringArea, roadTypeOf, isTunnel } from './osm.ts';
import type { Pt } from './osm.ts';
import { ROAD_STYLE } from '../../src/world/types.ts';

type Poly = Pt[][];
export const APPROACH_M = 35;
/** Beyond the carriageway edge: the kerb (mapped outlines, ring only) and the roadside drain and verge (machine outlines). */
export const CLEAR_MARGIN = 0.5, ML_CLEAR_MARGIN = 2.0;
const MIN_KEEP_M2 = 12;
/** A mapped outline that reaches less than this into the ring's kerb margin is left alone (mapping noise). */
const MIN_OSM_CUT_M2 = 2;

export interface ClearRoad { id: number; tags: Record<string, string>; pts: Pt[]; nodes: number[]; rw: number }
export interface RingZone {
  /** OSM way ids of the ring. */
  ids: number[];
  /** Ring centre line as a closed polygon (the inside of the roundabout). */
  ring: Pt[];
  /** The clear zone: a polygon-clipping MultiPolygon in world metres (ring and approaches). */
  zone: Pt[][][];
  /** The ring carriageway alone (what mapped OSM outlines are trimmed by). */
  ringZone: Pt[][][];
  bb: [number, number, number, number];
}

function ribbon(pts: Pt[], hw: number): Pt[][][] {
  const out: Pt[][][] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const l = Math.hypot(bx - ax, bz - az);
    if (l < 1e-3) continue;
    const ux = ((bx - ax) / l) * hw * 0.45, uz = ((bz - az) / l) * hw * 0.45; // overlap at bends, as build-roads-true
    const nx = (-(bz - az) / l) * hw, nz = ((bx - ax) / l) * hw;
    out.push([[[ax - ux + nx, az - uz + nz], [bx + ux + nx, bz + uz + nz], [bx + ux - nx, bz + uz - nz], [ax - ux - nx, az - uz - nz], [ax - ux + nx, az - uz + nz]]]);
  }
  return out;
}
/** The first `len` metres of a polyline. */
function head(pts: Pt[], len: number): Pt[] {
  const out: Pt[] = [pts[0]];
  let rem = len;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az);
    if (l >= rem) { out.push([ax + ((bx - ax) / l) * rem, az + ((bz - az) / l) * rem]); break; }
    out.push(pts[i]);
    rem -= l;
  }
  return out;
}

/** Clear zones of every roundabout (ring ways grouped by shared nodes, as build-roads-true.ts groups them). */
export function roundaboutZones(roads: ClearRoad[]): RingZone[] {
  const drivable = roads.filter((r) => { const t = roadTypeOf(r.tags); return !!t && ROAD_STYLE[t].group >= 2 && !isTunnel(r.tags) && r.pts.length === r.nodes.length && r.pts.length > 1; });
  const rings = drivable.filter((r) => r.tags.junction === 'roundabout' || r.tags.junction === 'circular');
  const parent = new Map<ClearRoad, ClearRoad>(rings.map((r) => [r, r]));
  const find = (r: ClearRoad): ClearRoad => { while (parent.get(r) !== r) r = parent.get(r)!; return r; };
  const byNode = new Map<number, ClearRoad>();
  for (const r of rings) for (const n of r.nodes) { const o = byNode.get(n); if (o) parent.set(find(r), find(o)); else byNode.set(n, r); }
  const groups = new Map<ClearRoad, ClearRoad[]>();
  for (const r of rings) { const g = find(r); if (!groups.has(g)) groups.set(g, []); groups.get(g)!.push(r); }
  const atNode = new Map<number, ClearRoad[]>();
  for (const r of drivable) for (const n of r.nodes) { let l = atNode.get(n); if (!l) atNode.set(n, (l = [])); if (!l.includes(r)) l.push(r); }

  const zones: RingZone[] = [];
  for (const grp of groups.values()) {
    // Stitch the ring in node order (ways may run either way round).
    let curN = grp[0].nodes.slice(), curP = grp[0].pts.slice();
    const rest = grp.slice(1);
    for (let guard = 0; rest.length && curN[0] !== curN[curN.length - 1] && guard < 50; guard++) {
      const end = curN[curN.length - 1];
      let i = rest.findIndex((p) => p.nodes[0] === end);
      if (i >= 0) { const nx = rest.splice(i, 1)[0]; curN = curN.concat(nx.nodes.slice(1)); curP = curP.concat(nx.pts.slice(1)); continue; }
      i = rest.findIndex((p) => p.nodes[p.nodes.length - 1] === end);
      if (i >= 0) { const nx = rest.splice(i, 1)[0]; curN = curN.concat([...nx.nodes].reverse().slice(1)); curP = curP.concat([...nx.pts].reverse().slice(1)); continue; }
      break;
    }
    const ring = cleanRing(curP);
    if (ring.length < 3) continue;
    const ringNodes = new Set<number>();
    for (const r of grp) for (const n of r.nodes) ringNodes.add(n);
    const ringParts: Pt[][][] = [], parts: Pt[][][] = [];
    for (const r of grp) { ringParts.push(...ribbon(r.pts, r.rw / 2 + CLEAR_MARGIN)); parts.push(...ribbon(r.pts, r.rw / 2 + ML_CLEAR_MARGIN)); }
    if (!ringParts.length) continue;
    let ringZone: Pt[][][];
    try { ringZone = polygonClipping.union(ringParts[0] as any, ...(ringParts.slice(1) as any)) as unknown as Pt[][][]; } catch { continue; }
    for (const n of ringNodes) {
      for (const r of atNode.get(n) ?? []) {
        if (grp.includes(r) || r.tags.bridge && r.tags.bridge !== 'no') continue;
        const i = r.nodes.indexOf(n);
        const branches: Pt[][] = [];
        if (i < r.pts.length - 1) branches.push(r.pts.slice(i));
        if (i > 0) branches.push(r.pts.slice(0, i + 1).reverse());
        for (const b of branches) parts.push(...ribbon(head(b, APPROACH_M), r.rw / 2 + ML_CLEAR_MARGIN));
      }
    }
    if (!parts.length) continue;
    let zone: Pt[][][];
    try { zone = polygonClipping.union(parts[0] as any, ...(parts.slice(1) as any)) as unknown as Pt[][][]; } catch { continue; }
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const poly of zone) for (const [x, z] of poly[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    zones.push({ ids: grp.map((r) => r.id).sort((a, b) => a - b), ring, zone, ringZone, bb: [x0, z0, x1, z1] });
  }
  return zones;
}

export interface ClearBuilding { id: number; poly: Poly; s: 0 | 1 | 2; bb: number[]; k: number; lm?: string }
export type ClearAction = { kind: 'trim'; poly: Poly; cutM2: number } | { kind: 'drop'; reason: 'inRing' | 'mostlyOnRoad' };

const areaOf = (mp: Pt[][][]) => mp.reduce((s, p) => s + Math.abs(ringArea(cleanRing(p[0]))) - p.slice(1).reduce((t, h) => t + Math.abs(ringArea(cleanRing(h))), 0), 0);
const closed = (p: Poly) => p.map((r) => (r.length && (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1]) ? [...r, r[0]] : r));
const centre = (bb: number[]): Pt => [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];

/**
 * Decide what happens to each footprint near a roundabout. Returns only the footprints that change, by index.
 * `skipKind` is the kind index of `building=roof` canopies.
 */
export function clearRoundabouts(zones: RingZone[], buildings: ClearBuilding[], skipKind: number): Map<number, ClearAction> {
  const actions = new Map<number, ClearAction>();
  const near = (z: RingZone) => buildings.map((b, i) => [b, i] as const).filter(([b]) => !(b.bb[2] < z.bb[0] || b.bb[0] > z.bb[2] || b.bb[3] < z.bb[1] || b.bb[1] > z.bb[3]));
  for (const z of zones) {
    const cands = near(z);
    const inRing = (b: ClearBuilding) => { const [x, y] = centre(b.bb); return pointInRing(x, y, z.ring); };
    const cityBlock = cands.some(([b]) => b.s === 0 && !b.lm && b.k !== skipKind && inRing(b));
    for (const [b, i] of cands) {
      if (b.lm || b.k === skipKind || actions.get(i)?.kind === 'drop') continue;
      if (b.s !== 0 && !cityBlock && inRing(b)) { actions.set(i, { kind: 'drop', reason: 'inRing' }); continue; }
      const cur = actions.get(i);
      const poly = cur?.kind === 'trim' ? cur.poly : b.poly;
      // Mapped outlines win against class-default approach widths: only the ring itself is kept clear of them.
      const zone = b.s === 0 ? z.ringZone : z.zone;
      let cut = 0;
      try { cut = areaOf(polygonClipping.intersection(closed(poly) as any, zone as any) as unknown as Pt[][][]); } catch { continue; }
      if (cut < (b.s === 0 ? MIN_OSM_CUT_M2 : 0.25)) continue;
      let rest: Pt[][][];
      try { rest = polygonClipping.difference(closed(poly) as any, zone as any) as unknown as Pt[][][]; } catch { continue; }
      const pieces = rest.map((p) => p.map(cleanRing).filter((r) => r.length >= 3)).filter((p) => p.length);
      let best: Poly | null = null, bestA = 0;
      for (const p of pieces) { const a = areaOf([p]); if (a > bestA) { bestA = a; best = p; } }
      const orig = areaOf([b.poly]);
      if (!best || bestA < Math.max(MIN_KEEP_M2, orig * 0.5)) { actions.set(i, { kind: 'drop', reason: 'mostlyOnRoad' }); continue; }
      actions.set(i, { kind: 'trim', poly: best, cutM2: (cur?.kind === 'trim' ? cur.cutM2 : 0) + cut });
    }
  }
  return actions;
}
