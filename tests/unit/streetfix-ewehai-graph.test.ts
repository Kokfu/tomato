// Street fix round 2: Ewe Hai Street in the car graph (node --test). Place 3 redrew the street's carriageway midway
// between its rows; the car graph kept the mapped centre line, so traffic drove through the north parking bays. The
// override (src/world/district/eweHaiGraph.ts) is applied where the graph file is decoded. These tests use the real
// drive-graph.json and jobs.json: the edge follows the redrawn street, nothing else in the graph moves, and routes,
// jobs and ride stops still work.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EDGE_ONEWAY, RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { sitesOf } from '../../src/play/sites.ts';
import type { JobsFile } from '../../src/play/sites.ts';
import { KIND, SIZE, Traffic } from '../../src/life/traffic.ts';
import type { TrafficHost } from '../../src/life/traffic.ts';
import { EH_BAY, EH_LINE, EH_WIDTH, ehLaneWidth, ehLength } from '../../src/world/district/eweHai.ts';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import { patchEweHaiGraph } from '../../src/world/district/eweHaiGraph.ts';

const DATA = 'public/data/kuching';
const read = (): GraphFile => JSON.parse(readFileSync(`${DATA}/drive-graph.json`, 'utf8')) as GraphFile;
const before = new RouteGraph(read());
const fixedFile = read(), EDGE = patchEweHaiGraph(fixedFile, true);
const after = new RouteGraph(fixedFile);
const sites = sitesOf(JSON.parse(readFileSync(`${DATA}/jobs.json`, 'utf8')) as JobsFile);

/** Metres from a point to the redrawn centre line. */
function offLine(x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < EH_LINE.length; i++) {
    const [ax, az] = EH_LINE[i - 1], [bx, bz] = EH_LINE[i], vx = bx - ax, vz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
    best = Math.min(best, Math.hypot(ax + vx * t - x, az + vz * t - z));
  }
  return best;
}
/** The farthest a polyline strays from the redrawn centre line, sampled every half metre. */
function maxOff(p: number[]): number {
  let far = 0;
  for (let i = 2; i < p.length; i += 2) {
    const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]), n = Math.max(1, Math.ceil(l / 0.5));
    for (let k = 0; k <= n; k++) far = Math.max(far, offLine(p[i - 2] + ((p[i] - p[i - 2]) * k) / n, p[i - 1] + ((p[i + 1] - p[i - 1]) * k) / n));
  }
  return far;
}

test('the override finds Jalan Ewe Hai and nothing happens without the street fix or on the walking graph', () => {
  assert.ok(EDGE >= 0, 'the edge was found');
  assert.equal(after.names[after.ename[EDGE]], 'Jalan Ewe Hai');
  const plain = read();
  assert.equal(patchEweHaiGraph(plain), -1, 'under node the street fix is off: the graph is the generated one');
  assert.deepEqual(plain, read());
  const walk = JSON.parse(readFileSync(`${DATA}/graph.json`, 'utf8')) as GraphFile, geom = walk.geom.slice();
  assert.equal(patchEweHaiGraph(walk, true), -1, 'the pedestrian graph is left alone');
  assert.deepEqual(walk.geom, geom);
});

test('the edge follows the redrawn carriageway: it was in the north parking bays, it is in the lane now', () => {
  const was = maxOff(before.epts[EDGE]), is = maxOff(after.epts[EDGE]);
  // the lane between the bays is EH_WIDTH - 2 * EH_BAY wide; a car's centre must stay inside it
  const lane = EH_WIDTH / 2 - EH_BAY;
  assert.ok(was > lane, `before: ${was.toFixed(2)} m off the centre line, past the lane's edge at ${lane.toFixed(2)} m`);
  assert.ok(is < 0.35, `after: ${is.toFixed(2)} m off the centre line (the junction nodes are the mapped ones)`);
  assert.ok(Math.abs(after.elen[EDGE] - ehLength()) < 0.5, `length ${after.elen[EDGE].toFixed(1)} m is the street's`);
  assert.ok(Math.abs(after.elen[EDGE] - before.elen[EDGE]) < 1, 'the length is within a metre of the mapped one');
});

test('nothing else in the graph moves: nodes, ends, type, one-way and every other edge are the generated ones', () => {
  assert.equal(after.nodeCount, before.nodeCount);
  assert.equal(after.edgeCount, before.edgeCount);
  assert.deepEqual(after.nx, before.nx);
  assert.deepEqual(after.nz, before.nz);
  assert.deepEqual(after.ea, before.ea);
  assert.deepEqual(after.eb, before.eb);
  assert.deepEqual(after.eflags, before.eflags);
  assert.deepEqual(after.etype, before.etype);
  assert.deepEqual(after.comp, before.comp);
  assert.ok(after.eflags[EDGE] & EDGE_ONEWAY, 'still one way, eastbound');
  assert.ok(after.epts[EDGE][0] < after.epts[EDGE][after.epts[EDGE].length - 2], 'from the west junction to the east one');
  let changed = 0;
  for (let e = 0; e < before.edgeCount; e++) {
    if (e === EDGE) continue;
    if (before.epts[e].length !== after.epts[e].length || before.epts[e].some((v, i) => v !== after.epts[e][i])) changed++;
  }
  assert.equal(changed, 0, 'every other edge keeps its shape (the geometry stream stays aligned)');
});

test('a GPS route along the street runs on the redrawn line and is as long as before', () => {
  // from Carpenter Street, west of the junction, to Lebuh Wayang beyond the east end: the one-way street is the way
  const a = before.route(200, 40, 415, 82, { endEdge: (e) => isStoppingEdge(before, e) })!;
  const b = after.route(200, 40, 415, 82, { endEdge: (e) => isStoppingEdge(after, e) })!;
  assert.ok(a && b, 'a route both ways of building the graph');
  assert.ok(a.edges.includes(EDGE) && b.edges.includes(EDGE), 'both go along Jalan Ewe Hai');
  assert.deepEqual(b.edges, a.edges, 'the same streets in the same order');
  assert.ok(Math.abs(b.length - a.length) < 1.5, `length ${a.length.toFixed(1)} -> ${b.length.toFixed(1)} m`);
  // the part of the route on the street stays within a third of a metre of the centre line
  let far = 0;
  for (let i = 0; i < b.segEdge.length; i++) if (b.segEdge[i] === EDGE) far = Math.max(far, maxOff(b.points.slice(i * 2, i * 2 + 4)));
  assert.ok(far < 0.35, `on the street the route is ${far.toFixed(2)} m off the centre line at most`);
});

test('jobs and ride stops by the street: every place is reached as before, and a stop on the street is in the lane', () => {
  const near = sites.filter((s) => offLine(s.x, s.z) < 150);
  assert.ok(near.length >= 5, `${near.length} job places within 150 m of the street`);
  const from: [number, number] = [-120, 150]; // Padang Merdeka side: a trip into the old town
  let onStreet = 0;
  for (const s of near) {
    const a = before.route(from[0], from[1], s.x, s.z, { endEdge: (e) => isStoppingEdge(before, e) });
    const b = after.route(from[0], from[1], s.x, s.z, { endEdge: (e) => isStoppingEdge(after, e) });
    assert.ok(a && b, `a route to ${s.name ?? s.group} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`);
    assert.ok(Math.abs(b!.length - a!.length) < 6, `${s.name ?? s.group}: trip ${a!.length.toFixed(0)} -> ${b!.length.toFixed(0)} m`);
    // where the car stops for the job (the end of the route on the network)
    if (b!.end.edge !== EDGE) { assert.equal(b!.end.edge, a!.end.edge, `${s.name ?? s.group} stops on the same street`); continue; }
    onStreet++;
    assert.ok(offLine(b!.end.x, b!.end.z) < 0.35, `${s.name ?? s.group}: the stop is on the centre line of the redrawn street`);
    assert.ok(b!.end.dist < 30, `${s.name ?? s.group}: ${b!.end.dist.toFixed(1)} m from the stop to the door`);
  }
  assert.ok(onStreet >= 1, `${onStreet} of them stop on Jalan Ewe Hai itself`);
  // a ride picked up on the street and set down on it: both ends snap to the lane
  const p = after.snap(300, 71, 60, undefined, (e) => isStoppingEdge(after, e))[0], q = after.snap(350, 93, 60, undefined, (e) => isStoppingEdge(after, e))[0];
  assert.equal(p.edge, EDGE); assert.equal(q.edge, EDGE);
  assert.ok(q.offset > p.offset, 'set down further east along the one-way street');
  const ride = after.route(300, 71, 350, 93, { endEdge: (e) => isStoppingEdge(after, e) })!;
  assert.ok(ride && Math.abs(ride.networkLength - (q.offset - p.offset)) < 0.5, 'the ride runs straight along the street');
});

test('ambient traffic keeps the lane between the parking bays, on the redrawn line', () => {
  const lane = EH_WIDTH - 2 * EH_BAY, [mx, mz] = [(EH_LINE[1][0] + EH_LINE[2][0]) / 2, (EH_LINE[1][1] + EH_LINE[2][1]) / 2];
  assert.equal(ehLaneWidth(mx, mz), null, 'with the street fix off the traffic sees the mapped width');
  setStreetFix(true);
  try {
    assert.equal(ehLaneWidth(mx, mz), lane, 'on the street: the lane between the bays');
    assert.equal(ehLaneWidth(mx + 6, mz - 15), null, 'not on the rows or the next street');
    assert.equal(ehLaneWidth(279, 8), null, 'not on Jalan Bishopsgate');
    // the traffic as the game builds it (Life.ts): the kerb-to-kerb width everywhere, the lane on this street
    const host = (fixed: boolean): TrafficHost => ({ ground: () => 0, loaded: () => true, signal: () => false, width: (x, z) => (fixed ? ehLaneWidth(x, z) : null) ?? (offLine(x, z) < 3 ? EH_WIDTH : null) });
    const was = new Traffic(before, host(false)), is = new Traffic(after, host(true));
    assert.ok(was.ok[EDGE] && is.ok[EDGE], 'the street carries traffic');
    // before: a car kept a quarter of the carriageway to the left of a centre line that was itself up to 2 m north
    assert.ok(was.laneOffset(EDGE, KIND.saloon) > EH_WIDTH / 2 - EH_BAY, `before: ${was.laneOffset(EDGE, KIND.saloon).toFixed(2)} m left of the line, in the north bays`);
    for (const kind of [KIND.hatch, KIND.saloon, KIND.suv, KIND.kapcai, KIND.taxi, KIND.pickup]) {
      const off = is.laneOffset(EDGE, kind), half = SIZE[kind].hw;
      assert.ok(off + half <= lane / 2 + 1e-9, `kind ${kind}: ${off.toFixed(2)} m left of the line, ${half.toFixed(2)} m half width, inside the ${lane.toFixed(1)} m lane`);
    }
    assert.equal(is.laneOffset(EDGE, KIND.saloon), 0, 'a car drives down the middle of the one lane');
  } finally { setStreetFix(null); }
});

test('city-wide: trips that do not use the street are exactly as before', () => {
  let same = 0;
  for (let i = 0; i + 37 < sites.length && same < 40; i += 23) {
    const s = sites[i], t = sites[i + 37];
    const a = before.route(s.x, s.z, t.x, t.z, { endEdge: (e) => isStoppingEdge(before, e) }), b = after.route(s.x, s.z, t.x, t.z, { endEdge: (e) => isStoppingEdge(after, e) });
    assert.equal(a === null, b === null);
    if (!a || !b) continue;
    if (a.edges.includes(EDGE) || b.edges.includes(EDGE)) { assert.ok(Math.abs(a.length - b.length) < 6); continue; }
    assert.deepEqual(b.edges, a.edges);
    assert.equal(b.length, a.length);
    same++;
  }
  assert.ok(same >= 20, `${same} trips compared`);
});
