// PLAN_ECONOMY.md E6c, the tour guide (src/play/tour.ts, tourDesk.ts, tourStops.json): the tour stops, chosen offline by
// tools/dev/tour-stops.ts, checked again here (in view of their landmark at a fitting distance, no building footprint
// across the line of sight, on a stopping road, reachable from the old town and back); tours from hotels on the real map
// (three landmarks, the loop in range, the hotel named by category only); the Done-when (a tour with three stops is
// paid, its stops and the bonus); a skipped stop; holding still at a stop; the unlock; and the save (a tour in hand read
// strictly, a save from before E6c loading with no tours) (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseEconomy, tuning } from '../../src/play/economy.ts';
import {
  FAR_SIGHTS, TOUR_KINDS, TOUR_STOPS, allStopsBonus, footprint, holdStop, lineClear, makeTour, nextStop, sightsOf, skipStop, stopPay,
  tourFare, tourMost, tourOffers, tourPar, viewRange,
} from '../../src/play/tour.ts';
import type { Footprint } from '../../src/play/tour.ts';
import { ridesDone, stopToast, tourLock, tourStep, tourView } from '../../src/play/tourDesk.ts';
import { arrive, goalOf, JOB_KINDS, parTime, payout, readJob, sen, startJob } from '../../src/play/missions.ts';
import type { Job, Offer } from '../../src/play/missions.ts';
import { freshSave2, parseSave2, JOB_NAMES } from '../../src/play/save2.ts';
import { INCOME, INCOME_LABEL } from '../../src/play/ledger.ts';
import { parseFlags } from '../../src/flags.ts';
import { RouteGraph, isStoppingEdge, EDGE_BRIDGE } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { describeSite, isPublicLandmark, sitesOf } from '../../src/play/sites.ts';
import type { JobsFile, Site } from '../../src/play/sites.ts';
import { CHUNK_SIZE } from '../../src/world/config.ts';
import { rng } from '../../src/life/traffic.ts';

const DATA = 'public/data/kuching';
const graph = new RouteGraph(JSON.parse(readFileSync(`${DATA}/drive-graph.json`, 'utf8')) as GraphFile);
const stopping = (e: number) => isStoppingEdge(graph, e);
const road = (ax: number, az: number, bx: number, bz: number) => graph.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null;
const sites: Site[] = sitesOf(JSON.parse(readFileSync(`${DATA}/jobs.json`, 'utf8')) as JobsFile);
const landmarks = JSON.parse(readFileSync(`${DATA}/landmarks.json`, 'utf8')) as { id: string; kind: string; name: string; x: number; z: number }[];
const sights = sightsOf(landmarks);
const hotels = sites.filter((s) => s.group === 'stay');
/** The old town's hub, Jalan Main Bazaar on the Waterfront (as E11b's tests). */
const HUB = { x: 169, z: -112 };
const between = (v: number, lo: number, hi: number, what = '') => assert.ok(v >= lo && v <= hi, `${what} ${v} not in ${lo}..${hi}`);

/** The chunk files' building footprints within `r` of a point (world metres), as the offline tool reads them. */
const chunkFiles = new Set(readdirSync(`${DATA}/chunks`));
function footprintsNear(x: number, z: number, r: number): Footprint[] {
  const out: Footprint[] = [];
  for (let cx = Math.floor((x - r) / CHUNK_SIZE); cx <= Math.floor((x + r) / CHUNK_SIZE); cx++) for (let cz = Math.floor((z - r) / CHUNK_SIZE); cz <= Math.floor((z + r) / CHUNK_SIZE); cz++) {
    if (!chunkFiles.has(`${cx}_${cz}.json`)) continue;
    const c = JSON.parse(readFileSync(`${DATA}/chunks/${cx}_${cz}.json`, 'utf8')) as { buildings?: { r: number[][] }[] };
    for (const b of c.buildings ?? []) out.push(footprint(b.r[0].map((v, i) => (i % 2 ? cz : cx) * CHUNK_SIZE + v / 100)));
  }
  return out;
}

/** A tour offer from a hotel near the Waterfront, on the real map (the first that the draws give). */
function realTour(seed = 3): Offer {
  for (let s = seed; s < seed + 20; s++) {
    const list = tourOffers(hotels, sights, HUB.x, HUB.z, { road, rand: rng(s), nextId: 1 });
    if (list.length) return list[0];
  }
  throw new Error('no tour near the Waterfront');
}

/** Drive a tour job: collect, then hold still at each stop (or skip the ones in `skip`), then back at the hotel. */
function driveTour(offer: Offer, skip: number[] = [], crashes = 0): { job: Job; pay: ReturnType<typeof payout> } {
  const job = startJob(offer);
  assert.equal(arrive(job), null, 'collected');
  assert.equal(job.stage, 'dropoff');
  const t = tuning('tour');
  for (let k = 0; k < offer.stops!.length; k++) {
    const stop = nextStop(job)!;
    assert.deepEqual(goalOf(job), stop, 'the GPS leads to the next stop');
    if (skip.includes(k)) { assert.equal(skipStop(job), true); continue; }
    // (driving past is not a stop; then four steps a second, still, within reach)
    assert.equal(holdStop(job, 0.25, 5, 6), 'away');
    let h = holdStop(job, 0.25, 5, 0);
    assert.equal(h, 'start');
    for (let s = 0; s < 100 && h !== 'done'; s++) h = holdStop(job, 0.25, 5, 0.1);
    assert.equal(h, 'done');
    job.time += t.stopSeconds;
  }
  assert.equal(nextStop(job), null);
  assert.deepEqual(goalOf(job), offer.to, 'then back to the hotel');
  job.crashes = crashes;
  job.time += offer.trip / 9;
  const pay = arrive(job);
  assert.ok(pay, 'paid at the hotel');
  return { job, pay };
}

test('every tour stop is in view of its landmark: at a fitting distance, no building footprint across the line, the landmark a public sight', () => {
  const ids = Object.keys(TOUR_STOPS);
  assert.ok(ids.length >= 20, `${ids.length} sights with stops`);
  for (const id of ids) {
    const l = landmarks.find((x) => x.id === id);
    assert.ok(l, `${id} is a landmark`);
    assert.ok(isPublicLandmark(l!) && TOUR_KINDS.includes(l!.kind), `${id}: a public sight, not a street or a business`);
    const [lo, hi] = viewRange(id), prints = footprintsNear(l!.x, l!.z, hi + 40);
    assert.ok(TOUR_STOPS[id].length >= 1 && TOUR_STOPS[id].length <= 3);
    for (const [x, z] of TOUR_STOPS[id]) {
      between(Math.hypot(x - l!.x, z - l!.z), lo, hi, `${id} view m`);
      assert.ok(lineClear(x, z, l!.x, l!.z, prints), `${id}: the line of sight from (${x}, ${z}) is clear`);
    }
  }
  // (no street or business among them; the hero places of M5 are)
  for (const id of ['main-bazaar', 'india-street', 'plaza-merdeka', 'the-spring']) assert.ok(!(id in TOUR_STOPS), id);
  for (const id of ['waterfront', 'square-tower', 'old-courthouse', 'fort-margherita', 'cat-statue', 'kuching-mosque', 'floating-mosque', 'tua-pek-kong']) assert.ok(id in TOUR_STOPS, id);
});

test('every tour stop is a stopping point of a public road (not a bridge deck), reachable by road from the old town and back to it', () => {
  for (const [id, list] of Object.entries(TOUR_STOPS)) for (const [x, z] of list) {
    const snap = graph.snap(x, z, 160, undefined, stopping)[0];
    assert.ok(snap && Math.hypot(snap.x - x, snap.z - z) < 1.5, `${id}: (${x}, ${z}) is on a stopping edge`);
    assert.equal(graph.eflags[snap.edge] & EDGE_BRIDGE, 0, `${id}: not on a bridge`);
    assert.ok(!['motorway', 'trunk'].includes(graph.typeOf(snap.edge)), `${id}: not on a trunk road`);
    assert.ok((road(HUB.x, HUB.z, x, z) ?? 0) > 0, `${id}: reached from the old town`);
    assert.ok((road(x, z, HUB.x, HUB.z) ?? 0) > 0, `${id}: and back`);
  }
});

test('the big sights across the river are shown from the town\'s bank, as from the Waterfront: Fort Margherita from Jalan Main Bazaar', () => {
  const fort = TOUR_STOPS['fort-margherita'][0], nameAt = (x: number, z: number) => graph.nameOf(graph.snap(x, z, 3, undefined, stopping)[0].edge);
  assert.equal(nameAt(fort[0], fort[1]), 'Jalan Main Bazaar');
  // (Satok Bridge is far upstream, west of the town: it is seen from its own bank)
  for (const id of FAR_SIGHTS.filter((x) => x !== 'satok-bridge')) {
    const p = TOUR_STOPS[id]?.[0];
    assert.ok(p, id);
    // (the town's bank: a short drive from the hub, no bridge to cross)
    assert.ok(road(HUB.x, HUB.z, p[0], p[1])! < 2500, `${id}: ${road(HUB.x, HUB.z, p[0], p[1])} m from the hub`);
  }
});

test('the line of sight: a building between blocks it, the landmark\'s own footprint and grounds do not, nor one off to the side', () => {
  const box = (x0: number, z0: number, x1: number, z1: number) => footprint([x0, z0, x1, z0, x1, z1, x0, z1]);
  assert.equal(lineClear(0, 0, 100, 0, [box(40, -5, 50, 5)]), false, 'a building across the line');
  assert.equal(lineClear(0, 0, 100, 0, [box(40, 10, 50, 20)]), true, 'off to the side');
  assert.equal(lineClear(0, 0, 100, 0, [box(90, -10, 110, 10)]), true, 'the landmark\'s own footprint');
  assert.equal(lineClear(0, 0, 100, 0, [box(85, 5, 95, 15)]), true, 'a building of its grounds');
  assert.equal(lineClear(0, 0, 100, 0, [box(-5, -5, 5, 5)]), false, 'the stop inside a building');
});

test('tours from hotels on the real map: three landmarks no two close together, a loop in range, back to the hotel, named by category only', () => {
  const t = tuning('tour'), n = tuning('fares').tour.stops;
  let count = 0;
  for (const p of [HUB, { x: 1104, z: 244 }, { x: -435, z: -32 }]) for (let seed = 1; seed <= 4; seed++) {
    const list = tourOffers(hotels, sights, p.x, p.z, { road, rand: rng(seed), nextId: 10 });
    assert.ok(list.length <= t.offers);
    for (const o of list) {
      count++;
      assert.equal(o.kind, 'tour');
      assert.equal(o.from, o.to, 'back to the hotel');
      assert.equal(o.from.group, 'stay');
      assert.equal(o.from.name, undefined, 'a hotel is never named');
      assert.match(describeSite({ ...o.from, street: 'Jalan X' }), /^a hotel, Jalan X$/);
      assert.ok(Math.hypot(o.from.x - p.x, o.from.z - p.z) <= t.hotelM);
      assert.equal(o.stops!.length, n);
      const names = o.stops!.map((s) => s.name!);
      assert.equal(new Set(names).size, n, 'three different landmarks');
      for (const s of o.stops!) {
        const sight = sights.find((x) => x.name === s.name)!;
        assert.ok(sight.stops.some(([x, z]) => x === s.x && z === s.z), 'at one of its tour stops');
        assert.ok(Math.hypot(sight.x - o.from.x, sight.z - o.from.z) <= t.sightM);
      }
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = sights.find((x) => x.name === names[i])!, b = sights.find((x) => x.name === names[j])!;
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= t.apartM, `${names[i]} / ${names[j]}`);
      }
      between(o.trip, t.tripMin, t.tripMax, 'loop m');
      assert.equal(o.fare, tourFare(o.trip));
      assert.ok(o.approach >= 0);
    }
  }
  assert.ok(count >= 12, `${count} tours`);
});

test('Done when: a tour with three stops is paid: its fare, every stop, the bonus for all three, and the tip for a smooth ride on time', () => {
  const o = realTour(), { job, pay } = driveTour(o), f = tuning('fares').tour;
  assert.equal(job.seen, 3);
  assert.equal(pay.fare, sen(o.fare + 3 * f.perStop + allStopsBonus()));
  assert.equal(pay.fare, tourMost(o));
  assert.ok(pay.onTime);
  assert.equal(pay.tip, sen(pay.fare * tuning('tips').tour));
  assert.equal(pay.total, sen(pay.fare + pay.tip));
  // (the plan's prices: a stop RM 4, tip up to 30 %)
  assert.equal(stopPay(), 4);
  assert.equal(tuning('tips').tour, 0.3);
});

test('a skipped stop pays nothing and costs the bonus; a bump costs tip; a slow tour past its par tips less', () => {
  const o = realTour(5), f = tuning('fares').tour;
  const skipped = driveTour(o, [1]);
  assert.equal(skipped.job.seen, 2);
  assert.equal(skipped.pay.fare, sen(o.fare + 2 * f.perStop), 'two stops, no bonus');
  const all = driveTour(o).pay;
  assert.ok(all.total - skipped.pay.total > f.perStop + allStopsBonus() - 0.05);
  const bumped = driveTour(o, [], 1).pay;
  assert.ok(bumped.tip < all.tip && bumped.fare === all.fare);
  // (the par: the loop's road time, and each stop's hold and slack)
  const t = tuning('tour');
  assert.equal(tourPar(o.trip, 3), parTime(o.trip) + 3 * (t.stopSeconds + t.stopSlack));
  const slow = startJob(o);
  arrive(slow); slow.at = 3; slow.seen = 3; slow.time = tourPar(o.trip, 3) * 1.5;
  const p = payout(slow);
  assert.ok(!p.onTime && p.tip > 0 && p.tip < all.tip);
});

test('a stop is made only by standing still within reach for its seconds: moving, or leaving, starts the hold again; only a tour has stops', () => {
  const o = realTour(), job = startJob(o), t = tuning('tour');
  assert.equal(holdStop(job, 1, 0, 0), 'away', 'on the way to the hotel: no stop');
  arrive(job);
  assert.equal(holdStop(job, 1, t.reachM + 1, 0), 'away', 'too far');
  assert.equal(holdStop(job, 1, 3, 0), 'start');
  assert.equal(holdStop(job, t.stopSeconds - 2, 3, 0), 'hold');
  assert.equal(holdStop(job, 0.25, 3, t.stopSpeed + 0.5), 'away', 'rolled on');
  assert.equal(job.dwell, 0);
  assert.equal(holdStop(job, 1, 3, 0), 'start');
  assert.equal(holdStop(job, t.stopSeconds, 3, 0), 'done');
  assert.equal(job.at, 1);
  assert.equal(job.seen, 1);
  // (a taxi fare has no stops: the drop-off is its goal)
  const fare = startJob({ id: 1, kind: 'taxi', from: o.from, to: { x: 0, z: 0, group: 'shop' }, approach: 1, trip: 900, fare: 7 });
  arrive(fare);
  assert.equal(nextStop(fare), null);
  assert.equal(holdStop(fare, 10, 0, 0), 'away');
  assert.equal(skipStop(fare), false);
});

test('the phone: the unlock (passenger rides and the rating; the photographs are E6b\'s), the car, the rule, the stop line and toasts', () => {
  const u = tuning('unlocks');
  assert.equal(tourLock(u.tourRides, u.tourRating), '');
  assert.match(tourLock(3, u.tourRating), /10 passenger rides \(3 so far\)/);
  assert.match(tourLock(12, 4.2), /a rating of 4\.5 ★ \(4\.2 now\)/);
  assert.equal(tourLock(12, null), '', 'with the rating off, the rides alone');
  // (the integration of E6b: the album's landmarks photographed, counted while the photo hunt is on)
  assert.equal(tourLock(u.tourRides, u.tourRating, u.tourPhotos), '');
  assert.equal(tourLock(u.tourRides, u.tourRating, 2), 'Tours open after 5 landmarks photographed (2 so far).');
  assert.equal(tourLock(3, null, 0), 'Tours open after 10 passenger rides (3 so far) and 5 landmarks photographed (0 so far).');
  assert.match(tourView(10, 4.6, true, false, 4).block, /5 landmarks photographed \(4 so far\)/);
  assert.equal(tourView(10, 4.6, true, false, 5).block, '');
  assert.equal(ridesDone({ delivery: 9, taxi: 2, ride: 3, airport: 1, sentral: 1, tour: 1, express: 4, cargo: 2 }), 8);
  const open = tourView(10, 4.6, true, false), kapcai = tourView(10, 4.6, false, true), foot = tourView(10, 4.6, false, false), locked = tourView(2, 4.5, true, false);
  assert.equal(open.block, '');
  assert.match(open.line, /Three landmarks and back · any car/);
  assert.match(kapcai.block, /kapcai/);
  assert.match(foot.block, /get into one first/);
  assert.match(locked.block, /^Tours open after 10 passenger rides \(2 so far\)\.$/);
  assert.match(locked.line, /^Locked · after 10 passenger rides/);
  assert.match(open.rule, /stand still 5 s/);
  assert.match(open.rule, /RM 4\.00 a stop, RM 4\.00 more for all three/);
  const job = startJob(realTour());
  arrive(job);
  assert.equal(tourStep(job), 'Stop 1 of 3: stop in view of');
  holdStop(job, 0, 3, 0); holdStop(job, 10, 3, 0);
  assert.match(stopToast(job, true, 'Square Tower'), /^Photographs taken at Square Tower \(1 of 3 stops\): RM 4\.00\. Next: /);
  skipStop(job);
  assert.match(stopToast(job, false, 'X'), /^Skipped X: no pay for that stop, and no bonus for all 3\. Next: /);
  skipStop(job);
  assert.equal(tourStep(job), 'Take the tourist back to');
  assert.match(stopToast(job, false, 'Y'), /Now back to the hotel\.$/);
});

test('the save: a tour in hand is kept across a reload (its stops, the next stop, those made; the hold starts again); a broken one is refused', () => {
  const o = realTour(), job = startJob(o);
  const back = readJob(JSON.parse(JSON.stringify(job)))!;
  assert.equal(back.offer.kind, 'tour');
  assert.deepEqual(JSON.parse(JSON.stringify(back.offer.stops)), JSON.parse(JSON.stringify(o.stops)));
  arrive(job); holdStop(job, 0, 3, 0); holdStop(job, 10, 3, 0); holdStop(job, 0.5, 3, 0);
  assert.ok((job.dwell ?? 0) > 0);
  const mid = readJob(JSON.parse(JSON.stringify(job)))!;
  assert.equal(mid.stage, 'dropoff');
  assert.equal(mid.at, 1);
  assert.equal(mid.seen, 1);
  assert.equal(mid.dwell, 0, 'the hold starts again');
  assert.deepEqual([goalOf(mid).x, goalOf(mid).z, goalOf(mid).name], [o.stops![1].x, o.stops![1].z, o.stops![1].name]);
  const raw = () => JSON.parse(JSON.stringify(job));
  for (const [what, bad] of [
    ['seen above at', (j: any) => { j.seen = 2; }],
    ['at past the stops', (j: any) => { j.at = 4; j.seen = 1; }],
    ['no at', (j: any) => { delete j.at; }],
    ['too many stops', (j: any) => { j.offer.stops.push(j.offer.stops[0]); }],
    ['no stops', (j: any) => { j.offer.stops = []; }],
    ['an unnamed stop', (j: any) => { delete j.offer.stops[0].name; }],
    ['a stop that is no landmark', (j: any) => { j.offer.stops[0].group = 'shop'; }],
    ['stops on a fare', (j: any) => { j.offer.kind = 'taxi'; }],
  ] as const) { const j = raw(); bad(j); assert.equal(readJob(j), null, what); }
  // (a tour without stops is no tour)
  const plain = raw(); delete plain.offer.stops;
  assert.equal(readJob(plain), null);
});

test('the save: tours count in save v2\'s jobs, levels and ledger; a save from before E6c loads with none', () => {
  assert.ok(JOB_KINDS.includes('tour'));
  assert.ok((JOB_NAMES as readonly string[]).includes('tour'));
  assert.ok((INCOME as readonly string[]).includes('tour'));
  assert.equal(INCOME_LABEL.tour, 'Tours');
  const old = freshSave2() as any;
  delete old.jobs.tour; delete old.clean.tour;
  const s = parseSave2(JSON.stringify(old))!;
  assert.ok(s);
  assert.equal(s.jobs.tour, 0);
  assert.equal(s.clean.tour, 0);
});

test('the flag: `tour` on by default, off with ?tour=0 and ?econ=0', () => {
  assert.equal(parseFlags('').tour, true);
  assert.equal(parseFlags('?tour=0').tour, false);
  assert.equal(parseFlags('?econ=0').tour, false);
});

test('the tuning checks refuse a tour loop range that runs backwards and tour stops farther than the far view', () => {
  const raw = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
  assert.doesNotThrow(() => parseEconomy(raw));
  const loop = structuredClone(raw); loop.tour.tripMin = loop.tour.tripMax;
  assert.throws(() => parseEconomy(loop), /tour\.tripMin/);
  const view = structuredClone(raw); view.tour.maxView = view.tour.maxViewFar + 1;
  assert.throws(() => parseEconomy(view), /tour stops/);
  const extra = structuredClone(raw); extra.tour.guide = 1;
  assert.throws(() => parseEconomy(extra), /tour\.guide is not a known value/);
});

test('makeTour: no tour where fewer than three sights are near, or where no loop fits; the route searches a screen costs stay few', () => {
  const far = { x: 9000, z: 9000, group: 'stay' as const };
  assert.equal(makeTour(far, sights, 0, 0, { road, rand: rng(1), nextId: 1 }), null);
  let n = 0;
  const counted = (ax: number, az: number, bx: number, bz: number) => { n++; return road(ax, az, bx, bz); };
  tourOffers(hotels, sights, HUB.x, HUB.z, { road: counted, rand: rng(2), nextId: 1 });
  const t = tuning('tour');
  assert.ok(n <= t.offers * 2 * (t.tries * 4 + 1), `${n} route searches`);
});
