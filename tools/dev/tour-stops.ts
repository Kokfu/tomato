// E6c (PLAN_ECONOMY.md E6, the tour guide): choose each landmark's tour stops offline and write src/play/tourStops.json.
// A tour stop is a road point where a car can stop with the landmark in view:
// - on a stopping edge of the drive graph (Router `isStoppingEdge`: a public carriageway, not a service road or covered
//   way), not a bridge deck, a motorway or a trunk road;
// - `minView`-`maxView` metres from the landmark's point (`maxViewFar` for the big ones seen across the river);
// - with a line of sight to it that no building footprint of the chunk data crosses (src/play/tour.ts `lineClear`; the
//   landmark's own footprint and grounds excepted);
// - reachable by road from the old town (the Waterfront road) and back to it, as a GPS route ends there.
// Candidates every `STEP` metres along the edges; scored by how near the view distance is to `IDEAL` metres and by the
// road's class (a primary road is a worse place to stop); up to `PER_SIGHT` stops a landmark, `SPREAD` metres apart.
// The big sights across the river (tour.ts `FAR_SIGHTS`: the Astana, Fort Margherita, the DUN ...) are seen best from the
// town's bank, as visitors see them: scored by `IDEAL_FAR` and by the road metres from the old town (`HUB_WEIGHT` a metre),
// so a tour from an old-town hotel need not cross the river to show them.
// No heights, no trees and no hand-built hero-place kit: the line is tested against footprints only (tour.ts).
// E6b's photo hunt (a line-of-sight test against the collision world at the shutter) could later replace this check.
// Usage: node tools/dev/tour-stops.ts [--check]   (--check: report only, write nothing)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { RouteGraph, isStoppingEdge, EDGE_BRIDGE } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { isPublicLandmark } from '../../src/play/sites.ts';
import { FAR_SIGHTS, TOUR_KINDS, footprint, lineClear, viewRange } from '../../src/play/tour.ts';
import type { Footprint } from '../../src/play/tour.ts';
import { CHUNK_SIZE } from '../../src/world/config.ts';

const DATA = 'public/data/kuching';
const OUT = 'src/play/tourStops.json';
const STEP = 6, IDEAL = 70, IDEAL_FAR = 250, HUB_WEIGHT = 1 / 8, PER_SIGHT = 3, SPREAD = 90;
/** The old town's hub: the Waterfront road (Jalan Main Bazaar), as E11b's tests use. */
const HUB = { x: 169, z: -112 };
const BAD_ROADS = ['motorway', 'motorway_link', 'trunk', 'trunk_link'];

const graph = new RouteGraph(JSON.parse(readFileSync(`${DATA}/drive-graph.json`, 'utf8')) as GraphFile);
const landmarks = JSON.parse(readFileSync(`${DATA}/landmarks.json`, 'utf8')) as { id: string; kind: string; name: string; x: number; z: number }[];
export const tourSights = landmarks.filter((l) => isPublicLandmark(l) && TOUR_KINDS.includes(l.kind));

/** Every building footprint of the chunks within `r` metres of a point (outer rings, world metres). */
export function footprintsNear(x: number, z: number, r: number, dir = `${DATA}/chunks`): Footprint[] {
  const out: Footprint[] = [];
  const c0 = Math.floor((x - r) / CHUNK_SIZE), c1 = Math.floor((x + r) / CHUNK_SIZE), d0 = Math.floor((z - r) / CHUNK_SIZE), d1 = Math.floor((z + r) / CHUNK_SIZE);
  const have = new Set(readdirSync(dir));
  for (let cx = c0; cx <= c1; cx++) for (let cz = d0; cz <= d1; cz++) {
    const f = `${cx}_${cz}.json`;
    if (!have.has(f)) continue;
    const chunk = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as { buildings?: { r: number[][] }[] };
    for (const b of chunk.buildings ?? []) {
      const ring = b.r[0].map((v, i) => (i % 2 ? cz : cx) * CHUNK_SIZE + v / 100);
      out.push(footprint(ring));
    }
  }
  return out;
}

const stopping = (e: number) => isStoppingEdge(graph, e);
const reachable = (x: number, z: number): boolean =>
  !!graph.route(HUB.x, HUB.z, x, z, { maxSnapStart: 250, maxSnap: 30, endEdge: stopping }) && !!graph.route(x, z, HUB.x, HUB.z, { maxSnapStart: 30, maxSnap: 160, endEdge: stopping });

interface Cand { x: number; z: number; d: number; score: number; road: string; type: string }

function stopsFor(l: { id: string; name: string; x: number; z: number }): Cand[] {
  const [minView, maxView] = viewRange(l.id), prints = footprintsNear(l.x, l.z, maxView + 40);
  const cands: Cand[] = [];
  for (let e = 0; e < graph.edgeCount; e++) {
    if (!stopping(e) || (graph.eflags[e] & EDGE_BRIDGE) || BAD_ROADS.includes(graph.typeOf(e))) continue;
    const p = graph.epts[e];
    let near = false;
    for (let i = 0; i + 1 < p.length; i += 2) if (Math.hypot(p[i] - l.x, p[i + 1] - l.z) <= maxView + 60) { near = true; break; }
    if (!near) continue;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], len = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < len; s += STEP) {
        const x = ax + ((bx - ax) * s) / len, z = az + ((bz - az) * s) / len, d = Math.hypot(x - l.x, z - l.z);
        if (d < minView || d > maxView) continue;
        if (!lineClear(x, z, l.x, l.z, prints)) continue;
        const type = graph.typeOf(e), far = FAR_SIGHTS.includes(l.id);
        const hub = far ? graph.route(HUB.x, HUB.z, x, z, { maxSnapStart: 250, maxSnap: 30, endEdge: stopping })?.length ?? Infinity : 0;
        cands.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, d, type, road: graph.nameOf(e) ?? '', score: Math.abs(d - (far ? IDEAL_FAR : IDEAL)) + hub * HUB_WEIGHT + (type === 'primary' ? 40 : type === 'secondary' ? 15 : 0) });
      }
    }
  }
  cands.sort((a, b) => a.score - b.score);
  const out: Cand[] = [];
  for (const c of cands) {
    if (out.length >= PER_SIGHT) break;
    if (out.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < SPREAD)) continue;
    // (the point must be where a route ends: itself on a stopping edge, and on the network the old town is on)
    const snap = graph.snap(c.x, c.z, 160, undefined, stopping)[0];
    if (!snap || Math.hypot(snap.x - c.x, snap.z - c.z) > 1.5 || !reachable(c.x, c.z)) continue;
    out.push(c);
  }
  return out;
}

if (process.argv[1]?.endsWith('tour-stops.ts')) {
  const stops: Record<string, number[][]> = {};
  for (const l of tourSights) {
    const list = stopsFor(l);
    console.log(`${l.id.padEnd(30)} ${list.length ? list.map((c) => `${c.road || c.type} ${Math.round(c.d)} m`).join(' | ') : 'NO STOP'}`);
    if (list.length) stops[l.id] = list.map((c) => [c.x, c.z]);
  }
  console.log(`${Object.keys(stops).length} of ${tourSights.length} sights have tour stops`);
  if (!process.argv.includes('--check')) {
    const lines = Object.entries(stops).map(([id, list]) => `    ${JSON.stringify(id)}: ${JSON.stringify(list)}`);
    writeFileSync(OUT, `{\n  "v": 1,\n  "stops": {\n${lines.join(',\n')}\n  }\n}\n`);
    console.log(`wrote ${OUT}`);
  }
}
