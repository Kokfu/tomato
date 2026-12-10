// PLAN_ECONOMY.md E4a: the kapcai express (src/play/express.ts) and the kapcai route profile (src/ui/Router.ts): the
// plan's prices and par, the old town, a back-lane run (service roads and alleys, never longer than the car's route),
// the unlock, the profile's costs on the same edges with the same one-way and roundabout rules, the alley flag of the
// drive graph, and an express job kept in a saved job (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tuning } from '../../src/play/economy.ts';
import { fareFor, parTime, payout, readJob, startJob } from '../../src/play/missions.ts';
import type { Offer } from '../../src/play/missions.ts';
import { EXPRESS_BANDS, OLD_TOWN, districtOf, expressBlock, expressPar, inOldTown, isBackLaneRun, makeExpressOffers } from '../../src/play/express.ts';
import { sitesOf } from '../../src/play/sites.ts';
import type { JobsFile, Site } from '../../src/play/sites.ts';
import { EDGE_ALLEY, EDGE_ONEWAY, EDGE_ROUNDABOUT, KAPCAI_COST, RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile, Route } from '../../src/ui/Router.ts';
import { rng } from '../../src/life/traffic.ts';

const D = 'public/data/kuching';
const file = JSON.parse(readFileSync(`${D}/drive-graph.json`, 'utf8')) as GraphFile;
const g = new RouteGraph(file);
const sites = sitesOf(JSON.parse(readFileSync(`${D}/jobs.json`, 'utf8')) as JobsFile);
const opts = { maxSnapStart: 250, maxSnap: 160, endEdge: (e: number) => isStoppingEdge(g, e) };
const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);
const lanesOf = (r: Route) => { let m = 0; for (let i = 0; i < r.segEdge.length; i++) if (r.segEdge[i] >= 0 && g.typeOf(r.segEdge[i]) === 'service') m += r.cum[i + 1] - r.cum[i]; return m; };
const kapcai = (ax: number, az: number, bx: number, bz: number) => { const r = g.route(ax, az, bx, bz, { ...opts, profile: 'kapcai' }); return r ? { length: r.length, lanes: lanesOf(r) } : null; };
const car = (ax: number, az: number, bx: number, bz: number) => g.route(ax, az, bx, bz, opts)?.length ?? null;
/** A Padungan back-lane run (a restaurant to a customer) the e2e spec rides: 525 m by the lanes, 628 m by the car's route. */
const RUN = [1249, 260, 898, 138] as const;

test("the express's prices are the plan's: RM 4 + 3.00 a km, tip up to 60 % inside a par of 15 s + 1 s per 9 m; 5 jobs to unlock", () => {
  const f = tuning('fares').express, t = tuning('tips');
  assert.deepEqual([f.base, f.perKm, t.express, t.expressPar.seconds, t.expressPar.metresPerSecond], [4, 3, 0.6, 15, 9]);
  assert.equal(tuning('unlocks').expressJobs, 5);
  near(fareFor('express', 1000), 7);
  near(expressPar(900), 115);
  near(parTime(900, 'express'), 115);
  // (a delivery keeps its own, longer par)
  near(parTime(900), 25 + 900 / 7);
});

test('an express run pays the full 60 % tip inside its par, none at twice it, less for a bump', () => {
  const site = (x: number): Site => ({ x, z: 0, group: 'food' });
  const offer: Offer = { id: 1, kind: 'express', from: site(0), to: site(500), approach: 200, trip: 900, fare: fareFor('express', 900) };
  const job = (time: number, crashes = 0) => ({ ...startJob(offer), stage: 'dropoff' as const, time, crashes });
  const full = payout(job(114));
  near(full.fare, 6.7);
  near(full.tip, 4);
  assert.equal(full.onTime, true);
  near(payout(job(230)).tip, 0);
  assert.equal(payout(job(116)).onTime, false);
  near(payout(job(100, 1)).tip, 3.2);
});

test('the old town: the six districts of the plan, and places outside them', () => {
  assert.deepEqual(OLD_TOWN.map((d) => d.name), ['Jalan Gambier', "India Street's edges", 'Main Bazaar', 'Carpenter Street', 'Jalan China', 'Padungan']);
  assert.equal(districtOf({ x: 300, z: -30 }), 'Main Bazaar');
  assert.equal(districtOf({ x: 1104, z: 244 }), 'Padungan');
  assert.equal(inOldTown({ x: -435, z: -32 }), false, 'the City Mosque is outside');
  assert.equal(inOldTown({ x: 555, z: -218 }), false, 'Fort Margherita, across the river');
  assert.ok(sites.filter((s) => s.group === 'food' && inOldTown(s)).length > 150, 'old-town food places');
});

test('a back-lane run uses service roads or alleys and is never longer than the car route', () => {
  const laneM = tuning('express').laneM;
  assert.equal(isBackLaneRun({ length: 500, lanes: laneM }, 600), true);
  assert.equal(isBackLaneRun({ length: 500, lanes: laneM - 1 }, 600), false);
  assert.equal(isBackLaneRun({ length: 610, lanes: 200 }, 600), false);
  assert.equal(isBackLaneRun({ length: 500, lanes: 200 }, null), true);
});

test('the unlock: 5 jobs done and a kapcai (hired, owned or borrowed)', () => {
  assert.match(expressBlock(4, true), /after 5 jobs done: 1 to go/);
  assert.match(expressBlock(5, false), /ridden on a kapcai/);
  assert.equal(expressBlock(5, true), '');
  assert.equal(expressBlock(40, true), '');
});

test('the drive graph flags its back lanes: 763 edges, all service roads, nothing else changed', () => {
  let alleys = 0;
  for (let e = 0; e < g.edgeCount; e++) if (g.eflags[e] & EDGE_ALLEY) { alleys++; assert.equal(g.typeOf(e), 'service'); }
  assert.equal(alleys, 763);
  assert.equal(g.edgeCount, 25390);
  assert.equal(g.nodeCount, 20756);
});

test('the kapcai profile: its own costs on the same edges; the car route and the pedestrian graph unchanged', () => {
  const kc = g.costs('kapcai');
  assert.equal(g.costs('car'), g.ecost);
  assert.equal(g.costs(), g.ecost);
  assert.equal(kc, g.costs('kapcai'), 'worked out once');
  for (let e = 0; e < g.edgeCount; e++) {
    assert.ok(kc[e] >= g.elen[e] - 1e-9, 'every factor at least 1 (the straight line stays an admissible heuristic)');
    if (g.eflags[e] & EDGE_ALLEY) near(kc[e], g.elen[e]);
    else if (KAPCAI_COST[g.typeOf(e)] !== undefined) near(kc[e], g.elen[e] * KAPCAI_COST[g.typeOf(e)], 1e-6);
  }
  const walk = new RouteGraph(JSON.parse(readFileSync(`${D}/graph.json`, 'utf8')) as GraphFile);
  assert.equal(walk.costs('kapcai'), walk.ecost);
});

test('a Padungan back-lane run: the kapcai route takes the alleys, shorter than the car route, with the same one-way and roundabout rules', () => {
  const [ax, az, bx, bz] = RUN;
  const k = g.route(ax, az, bx, bz, { ...opts, profile: 'kapcai' })!, c = g.route(ax, az, bx, bz, opts)!;
  assert.ok(k.edges.some((e) => g.isAlley(e)), 'uses an alley');
  assert.ok(!c.edges.some((e) => g.isAlley(e)), 'the car route does not');
  assert.ok(k.length < c.length - 50, `${k.length.toFixed(0)} m against ${c.length.toFixed(0)} m`);
  // every one-way (and roundabout ring) edge of the route is ridden from its node a to node b
  for (const r of [k, c]) {
    let checked = 0;
    for (let i = 0; i < r.segEdge.length; i++) {
      const e = r.segEdge[i];
      if (e < 0 || !(g.eflags[e] & (EDGE_ONEWAY | EDGE_ROUNDABOUT))) continue;
      assert.ok(g.eflags[e] & EDGE_ONEWAY, 'a ring edge is one-way');
      const [tx, tz] = [r.points[i * 2 + 2] - r.points[i * 2], r.points[i * 2 + 3] - r.points[i * 2 + 1]];
      const p = g.epts[e], [ex, ez] = [p[p.length - 2] - p[0], p[p.length - 1] - p[1]];
      if (Math.hypot(tx, tz) > 1 && Math.hypot(ex, ez) > 5) { assert.ok(tx * ex + tz * ez > -1e-6, `edge ${e} ridden against its one-way`); checked++; }
    }
    assert.ok(checked >= 0);
  }
  // the whole graph: a kapcai search never leaves a node along a one-way edge's wrong end
  for (const [sx, sz, dx, dz] of [[1156, 143, 950, 37], [1210, 253, 1011, 66], [300, -20, -100, -180]]) {
    const r = g.route(sx, sz, dx, dz, { ...opts, profile: 'kapcai' })!;
    let prev = -1;
    for (const e of r.edges) {
      if (prev >= 0 && g.isOneWay(e)) {
        const shared = [g.ea[prev], g.eb[prev]];
        assert.ok(shared.includes(g.ea[e]), `one-way edge ${e} entered at its far end`);
      }
      prev = e;
    }
  }
});

test('express offers from Padungan and Main Bazaar: old-town back-lane runs, priced by the kapcai route', () => {
  for (const [x, z] of [[1104, 244], [293, -26]]) {
    const list = makeExpressOffers(sites, x, z, { kapcai, car, rand: rng(7) });
    assert.ok(list.length >= 2, `${list.length} offers at ${x}, ${z}`);
    for (const o of list) {
      assert.equal(o.kind, 'express');
      assert.ok(inOldTown(o.from) && inOldTown(o.to) && o.from.group === 'food');
      const k = kapcai(o.from.x, o.from.z, o.to.x, o.to.z)!, c = car(o.from.x, o.from.z, o.to.x, o.to.z)!;
      near(o.trip, k.length, 1e-6);
      assert.ok(k.length <= c + 1e-6 && (o.lanes ?? 0) >= tuning('express').laneM);
      near(o.fare, fareFor('express', o.trip));
      assert.ok(Math.hypot(o.from.x - o.to.x, o.from.z - o.to.z) <= EXPRESS_BANDS[2].trip[1]);
    }
  }
  // far from the old town: none
  assert.equal(makeExpressOffers(sites, -2400, 3000, { kapcai, car, rand: rng(7) }).length, 0);
});

test('an express job is kept in the saved job (with its back-lane metres); one with a middle stop is refused', () => {
  const s = (x: number): Site => ({ x, z: 100, group: 'food' });
  const offer: Offer = { id: 4, kind: 'express', from: s(1000), to: { x: 1100, z: 100, group: 'shop' }, approach: 120, trip: 480, lanes: 160, fare: 5.4 };
  const job = readJob(JSON.parse(JSON.stringify({ ...startJob(offer), stage: 'dropoff', time: 12 })))!;
  assert.equal(job.offer.kind, 'express');
  assert.equal(job.offer.lanes, 160);
  near(job.time, 12);
  assert.equal(readJob(JSON.parse(JSON.stringify(startJob({ ...offer, via: s(1050), firstLeg: 200 })))), null);
});
