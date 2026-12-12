// PLAN_ECONOMY.md E7, time trials on closed courses (src/play/trials.ts, trialsDesk.ts, the closures in
// src/life/traffic.ts): the three courses built from their named roads alone, in the roads' one-way direction; the
// checkpoints; medal times and prizes (each medal once); a run through every checkpoint in order; the ghost; the saved
// records read back strictly, and a save from before E7 loading with none; the traffic kept off a closed course, with
// the vehicles bound for it holding at its ends and going on once it opens; and the desk with a fake host (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tuning, parseEconomy } from '../../src/play/economy.ts';
import { RouteGraph } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import {
  buildCourse, clock, COURSE_IDS, COURSES, ghostAt, LINK_MAX, medalOf, medalTimes, packGhost, prizeFor, readCourses, recordRun, sample,
  segDist, startRun, stepRun,
} from '../../src/play/trials.ts';
import type { Course, CourseBook } from '../../src/play/trials.ts';
import { TrialsDesk } from '../../src/play/trialsDesk.ts';
import type { TrialsHost } from '../../src/play/trialsDesk.ts';
import { freshSave2, parseSave2 } from '../../src/play/save2.ts';
import { INCOME, SPENDING } from '../../src/play/ledger.ts';
import { parseFlags } from '../../src/flags.ts';
import { Traffic } from '../../src/life/traffic.ts';
import type { FillOptions, TrafficHost } from '../../src/life/traffic.ts';

const graph = new RouteGraph(JSON.parse(readFileSync('public/data/kuching/drive-graph.json', 'utf8')) as GraphFile);
const T = tuning('trials');
const courses = new Map<string, Course>(COURSES.map((d) => [d.id, buildCourse(graph, d)!]));
const between = (v: number, lo: number, hi: number, what = '') => assert.ok(v >= lo && v <= hi, `${what} ${v} not in ${lo}..${hi}`);

/** Drive a course's polyline at `speed` m/s in steps of `dt`, calling `at` at each step; returns the seconds driven. */
function along(c: Course, speed: number, dt: number, at: (x: number, z: number, heading: number, t: number) => boolean | void): number {
  const p = c.points;
  let t = 0;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2], az = p[i - 1], bx = p[i], bz = p[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / (speed * dt)));
    for (let k = 1; k <= n; k++) { t += l / n / speed; if (at(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, Math.atan2(bx - ax, bz - az), t)) return t; }
  }
  return t;
}

test('the three courses are built from their named roads alone, in their one-way direction, and are logged', () => {
  assert.deepEqual(COURSES.map((d) => d.id), [...COURSE_IDS]);
  for (const d of COURSES) {
    const c = courses.get(d.id);
    assert.ok(c, `${d.id} joins up on the drive graph`);
    console.log(`  ${c.id}: ${c.name} · ${Math.round(c.length)} m · ${c.roads.join(', ')} · ${c.edges.length} edges · ${c.checkpoints.length} checkpoints · gold ${c.times.gold} s, silver ${c.times.silver} s, bronze ${c.times.bronze} s`);
    for (const e of c.edges) {
      const name = graph.nameOf(e);
      if (name) assert.ok(d.roads.includes(name), `${d.id}: ${name} is not one of its roads`);
      else { assert.ok(graph.elen[e] <= LINK_MAX, `${d.id}: unnamed edge ${e} is a short link`); assert.notEqual(graph.typeOf(e), 'service'); }
    }
    assert.deepEqual(new Set(c.roads), new Set(d.roads), `${d.id} drives every one of its roads`);
    // the way is continuous, starts and ends at its points, and runs with each one-way edge
    const p = c.points;
    for (let i = 2; i < p.length; i += 2) assert.ok(Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) < 200, `${d.id}: no jump at point ${i / 2}`);
    assert.ok(Math.hypot(p[0] - d.via[0][0], p[1] - d.via[0][1]) < 30, `${d.id} starts at its first point`);
    const [lx, lz] = d.via[d.via.length - 1];
    assert.ok(Math.hypot(p[p.length - 2] - lx, p[p.length - 1] - lz) < 30, `${d.id} ends at its last point`);
    let checked = 0;
    for (let i = 2; i < p.length; i += 2) {
      const mx = (p[i] + p[i - 2]) / 2, mz = (p[i + 1] + p[i - 1]) / 2, dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1];
      if (Math.hypot(dx, dz) < 1) continue;
      // the course edge under this piece of the way, and its direction there
      let best = Infinity, tx = 0, tz = 0, one = false;
      for (const e of c.edges) {
        const q = graph.epts[e];
        for (let j = 2; j < q.length; j += 2) {
          const s = segDist(mx, mz, q[j - 2], q[j - 1], q[j], q[j + 1]);
          if (s < best) { best = s; tx = q[j] - q[j - 2]; tz = q[j + 1] - q[j - 1]; one = graph.isOneWay(e); }
        }
      }
      assert.ok(best < 1, `${d.id}: the way lies on its edges (${best.toFixed(2)} m off)`);
      if (one) { assert.ok(dx * tx + dz * tz > 0, `${d.id}: driven with a one-way street near (${mx.toFixed(0)}, ${mz.toFixed(0)})`); checked++; }
    }
    assert.ok(checked > 3, `${d.id}: its one-way pieces were checked`);
  }
  // round Padang Merdeka is a loop of two laps; the others run from one end to the other
  const padang = courses.get('padang')!;
  assert.equal(padang.def.laps, 2);
  assert.ok(Math.hypot(padang.points[0] - padang.points.at(-2)!, padang.points[1] - padang.points.at(-1)!) < 1, 'the loop finishes where it starts');
  between(courses.get('padang')!.length, 1200, 1500, 'padang m');
  between(courses.get('waterfront')!.length, 1100, 1400, 'waterfront m');
  between(courses.get('padungan')!.length, 850, 1150, 'padungan m');
  // the Cat Statue (landmarks.json) is at the finish of the Padungan course
  const cat = { x: 1104, z: 244 }, end = courses.get('padungan')!.checkpoints.at(-1)!;
  assert.ok(Math.hypot(end.x - cat.x, end.z - cat.z) < 20, 'the finish is at the Cat Statue');
});

test('checkpoints run evenly along each course to the finish; medal times follow the length; a run is limited', () => {
  for (const c of courses.values()) {
    const n = c.checkpoints.length;
    assert.equal(n, Math.max(2, Math.round(c.length / T.checkpointM)));
    assert.ok(Math.abs(c.checkpoints[n - 1].along - c.length) < 1e-6, 'the last is the finish');
    for (let i = 0; i < n; i++) assert.ok(Math.abs(c.checkpoints[i].along - (c.length * (i + 1)) / n) < 1e-6);
    assert.ok(Math.hypot(c.checkpoints[0].x - c.start.x, c.checkpoints[0].z - c.start.z) > T.startM + T.reachM, 'the first checkpoint is clear of the start');
    assert.deepEqual(c.times, medalTimes(c.length));
    assert.equal(c.times.gold, Math.ceil(c.length / T.goldPace));
    assert.ok(c.times.gold < c.times.silver && c.times.silver < c.times.bronze);
    assert.equal(c.limit, Math.ceil(c.times.bronze * T.limitFactor));
    assert.ok(c.edges.length === new Set(c.edges).size);
  }
});

test('medals and prizes: each medal pays once, a first gold pays all three, a gold again pays the repeat prize', () => {
  const times = { gold: 100, silver: 120, bronze: 150 };
  assert.deepEqual([99, 100, 100.1, 120, 149.9, 150, 150.1].map((t) => medalOf(t, times)), [3, 3, 2, 2, 1, 1, 0]);
  assert.deepEqual(prizeFor(1, 0), { amount: T.bronze, tiers: [1], repeat: false });
  assert.deepEqual(prizeFor(3, 0), { amount: T.bronze + T.silver + T.gold, tiers: [1, 2, 3], repeat: false });
  assert.deepEqual(prizeFor(2, 1), { amount: T.silver, tiers: [2], repeat: false });
  assert.deepEqual(prizeFor(1, 1), { amount: 0, tiers: [], repeat: false }, 'a bronze again pays nothing');
  assert.deepEqual(prizeFor(2, 3), { amount: 0, tiers: [], repeat: false });
  assert.deepEqual(prizeFor(0, 0), { amount: 0, tiers: [], repeat: false });
  assert.deepEqual(prizeFor(3, 3), { amount: T.repeatGold, tiers: [], repeat: true });
  assert.ok(T.repeatGold < T.entry, 'a gold again does not pay back its entry: repeating is for mastery, not money');
  assert.equal(clock(67.44), '1:07.4');
  assert.equal(clock(5), '0:05.0');
});

test('a run passes every checkpoint in order and finishes; standing at a loop\'s start does not finish it', () => {
  for (const c of courses.values()) {
    const run = startRun(c, 'hatch', c.start.x, c.start.z);
    const seen: string[] = [];
    along(c, 10, 1 / 30, (x, z) => { const s = stepRun(run, c, x, z, 1 / 30); if (s) seen.push(s); return s === 'finish'; });
    assert.equal(seen.length, c.checkpoints.length, c.id);
    assert.deepEqual(seen, [...Array(c.checkpoints.length - 1).fill('checkpoint'), 'finish']);
    assert.equal(run.next, c.checkpoints.length);
    assert.equal(run.splits.length, c.checkpoints.length);
    between(run.t, c.length / 10 - 3, c.length / 10 + 1, `${c.id} seconds at 10 m/s`);
  }
  const loop = courses.get('padang')!, run = startRun(loop, 'hatch', loop.start.x, loop.start.z);
  for (let i = 0; i < 300; i++) assert.equal(stepRun(run, loop, loop.start.x + (i % 3), loop.start.z, 1 / 30), null);
  // a checkpoint further on does not count before the one before it
  const cp = loop.checkpoints[2];
  assert.equal(stepRun(run, loop, cp.x, cp.z, 1 / 30), null);
  assert.equal(run.next, 0);
});

test('the ghost: sampled at its rate, packed to decimetres, eased between samples, capped', () => {
  const c = courses.get('waterfront')!, run = startRun(c, 'kapcai', c.start.x, c.start.z);
  along(c, 9, 1 / 60, (x, z, h) => { const s = stepRun(run, c, x, z, 1 / 60); sample(run, x, z, 3.2, h); return s === 'finish'; });
  between(run.samples.length / 4, run.t * T.ghostHz - 1, run.t * T.ghostHz + 2, 'samples');
  const g = packGhost('kapcai', run.samples);
  assert.equal(g.kind, 'kapcai');
  assert.equal(g.hz, T.ghostHz);
  assert.ok(g.pts.every((v) => Number.isInteger(v)));
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  assert.ok(ghostAt(g, 0, at));
  assert.ok(Math.hypot(at.x - c.start.x, at.z - c.start.z) < 0.2);
  // halfway between two samples: halfway between their points
  ghostAt(g, 2.5 / T.ghostHz, at);
  const a = 2 * 4, b = 3 * 4;
  assert.ok(Math.abs(at.x - (g.pts[a] + g.pts[b]) / 20) < 1e-6 && Math.abs(at.y - 3.2) < 1e-6);
  ghostAt(g, 1e6, at);
  assert.ok(Math.hypot(at.x - c.points.at(-2)!, at.z - c.points.at(-1)!) < T.reachM + 3, 'past its end it waits at the finish (a run ends within reach of the line)');
  // the heading eases the short way round
  ghostAt({ kind: 'hatch', hz: 1, pts: [0, 0, 0, 3100, 10, 0, 0, -3100] }, 0.5, at);
  assert.ok(Math.abs(Math.abs(at.heading) - Math.PI) < 0.05, `${at.heading}`);
  // never more than ghostMax samples
  const long = startRun(c, 'hatch', 0, 0);
  for (let i = 0; i < T.ghostMax * 2; i++) { long.t += 1 / T.ghostHz; sample(long, i, 0, 0, 0); }
  assert.equal(long.samples.length / 4, T.ghostMax);
});

test('records: the best and its ghost and checkpoint times, the medal paid, the runs; read back strictly', () => {
  const book: Record<string, CourseBook> = {};
  const g = packGhost('hatch', [0, 0, 0, 0, 1, 1, 0, 0.1]);
  assert.equal(recordRun(book, 'padang', 150.04, 1, g, [40, 80.05, 150.04]), true);
  assert.deepEqual(book.padang, { best: 150, paid: 1, runs: 1, ghost: g, splits: [40, 80.1, 150] });
  assert.equal(recordRun(book, 'padang', 160, 0, packGhost('suv', [5, 5, 0, 0, 6, 6, 0, 0])), false, 'slower: no new best');
  assert.equal(book.padang.best, 150);
  assert.equal(book.padang.ghost, g, 'the best run\'s ghost is kept');
  assert.equal(book.padang.paid, 1);
  assert.equal(book.padang.runs, 2);
  recordRun(book, 'padang', 120, 3, g, [30, 60, 120]);
  assert.deepEqual({ ...book.padang, ghost: null }, { best: 120, paid: 3, runs: 3, ghost: null, splits: [30, 60, 120] });
  // a JSON round trip gives the same; damage is dropped piece by piece
  assert.deepEqual(readCourses(JSON.parse(JSON.stringify(book))), book);
  // (a vehicle's heading runs on past a turn over laps: the ghost keeps it within one turn, so it reads back)
  const laps = packGhost('hatch', [0, 0, 0, 13.5, 1, 1, 0, -20.2]);
  assert.ok(laps.pts.every((v, i) => i % 4 !== 3 || Math.abs(v) <= 3142), String(laps.pts));
  recordRun(book, 'padungan', 90, 2, laps);
  assert.deepEqual(readCourses(JSON.parse(JSON.stringify(book))).padungan.ghost, laps);
  delete book.padungan;
  assert.deepEqual(readCourses(undefined), {});
  assert.deepEqual(readCourses([1, 2]), {});
  assert.deepEqual(readCourses({ nowhere: { best: 50, paid: 3, runs: 1 } }), {}, 'an unknown course is dropped');
  const bad = readCourses({
    padang: { best: -4, paid: 9, runs: 2.5, ghost: g },
    waterfront: { best: 99.94, paid: 2, runs: 0, ghost: { kind: 'tank', hz: 4, pts: [0, 0, 0, 0, 1, 1, 1, 1] }, splits: [50, 40] },
    padungan: { best: 80, paid: 1, runs: 4, ghost: { kind: 'hatch', hz: 4, pts: [0, 0, 0, 0, 1.5, 1, 1, 1] }, splits: [20, 81] },
  });
  assert.deepEqual(bad.padang, { best: null, paid: 0, runs: 0, ghost: null, splits: [] });
  assert.deepEqual(bad.waterfront, { best: 99.9, paid: 2, runs: 1, ghost: null, splits: [] }, 'a best means at least one run; a bad ghost or falling splits are dropped');
  assert.deepEqual(bad.padungan, { best: 80, paid: 1, runs: 4, ghost: null, splits: [] }, 'a ghost of fractions, and a split past the best, are dropped');
  const huge = { kind: 'hatch', hz: 4, pts: new Array((T.ghostMax + 1) * 4).fill(0) };
  assert.equal(readCourses({ padang: { best: 100, paid: 1, runs: 1, ghost: huge } }).padang.ghost, null, 'a ghost over the cap is dropped');
});

test('save v2: a new save has no course records; a save from before E7 loads with none; records survive a reload', () => {
  assert.deepEqual(freshSave2().courses, {});
  // (a save as E11b wrote it: no `courses` field)
  const old = freshSave2() as unknown as Record<string, unknown>;
  delete old.courses;
  old.money = 42; old.trials = { precision: 80 };
  const back = parseSave2(JSON.stringify(old))!;
  assert.ok(back, 'it loads');
  assert.equal(back.money, 42);
  assert.deepEqual(back.courses, {});
  assert.deepEqual(back.trials, { precision: 80 }, 'the precision-stop and echo records are untouched');
  // a record with its ghost, through JSON
  const s = freshSave2();
  recordRun(s.courses, 'waterfront', 101.3, 3, packGhost('saloon', [1, 2, 3, 0.5, 4, 5, 6, 0.6]), [50, 101.3]);
  const again = parseSave2(JSON.stringify(s))!;
  assert.deepEqual(again.courses, s.courses);
  // a damaged record never costs the rest of the save
  const damaged = JSON.parse(JSON.stringify(s));
  damaged.courses = 'nonsense';
  assert.deepEqual(parseSave2(JSON.stringify(damaged))!.courses, {});
  assert.equal(parseSave2(JSON.stringify(damaged))!.money, 0);
  // the Wallet has the lines
  assert.ok(INCOME.includes('trials') && SPENDING.includes('trials'));
});

// ---- the closure -----------------------------------------------------------------------------------------------------

const host = (): TrafficHost => ({ ground: () => 0, loaded: () => true, width: () => null, signal: () => false });
const FILL: FillOptions = { want: 26, rMin: 20, rMax: 260, far: 340, kinds: [3, 3, 2, 4, 1, 2], tints: 8 };

test('a closed course: the traffic on it leaves, none enters it, those bound for it hold at its ends and go on once it opens', () => {
  for (const id of ['padang', 'waterfront'] as const) {
    const c = courses.get(id)!, t = new Traffic(graph, host(), 77);
    const fx = c.points[Math.floor(c.points.length / 4) * 2], fz = c.points[Math.floor(c.points.length / 4) * 2 + 1];
    for (let i = 0; i < 30 * 20; i++) t.update(1 / 30, fx, fz, FILL, [], i < 60);
    const on = t.vehicles.filter((v) => c.edges.includes(v.cur.e)).length;
    assert.ok(t.vehicles.length > 10, 'traffic round the course');
    const removed = t.close('trial', c.edges);
    assert.equal(removed, on, `${id}: those on the course left the traffic`);
    assert.deepEqual(t.closed, ['trial']);
    for (const e of c.edges) assert.equal(t.isClosed(e), true);
    const held = new Set<number>();
    for (let i = 0; i < 30 * 90; i++) {
      t.update(1 / 30, fx, fz, FILL);
      for (const v of t.vehicles) {
        assert.ok(!c.edges.includes(v.cur.e), `${id}: vehicle ${v.id} entered the closed course`);
        if (v.why === 'hold' && v.v < 0.2) held.add(v.id);
      }
    }
    assert.equal(t.intrusions, 0);
    assert.ok(held.size >= 1, `${id}: some vehicles wait at the course's ends (${held.size})`);
    assert.ok(t.vehicles.length > 8, `${id}: the rest of the traffic runs on (${t.vehicles.length})`);
    // the holders stand clear of the course's roads
    for (const v of t.vehicles) if (held.has(v.id) && v.why === 'hold') {
      let d = Infinity;
      for (let i = 2; i < c.points.length; i += 2) d = Math.min(d, segDist(v.x, v.z, c.points[i - 2], c.points[i - 1], c.points[i], c.points[i + 1]));
      assert.ok(d > 3, `${id}: a holder stands ${d.toFixed(1)} m from the course`);
    }
    // opened: the holders go on, onto the course too
    const waiting = t.vehicles.filter((v) => held.has(v.id) && v.why === 'hold');
    const where = new Map(waiting.map((v) => [v.id, `${v.cur.e}:${v.s.toFixed(1)}`]));
    t.open('trial');
    assert.deepEqual(t.closed, []);
    assert.equal(t.isClosed(c.edges[0]), false);
    let onCourse = 0;
    for (let i = 0; i < 30 * 40; i++) { t.update(1 / 30, fx, fz, FILL); onCourse = Math.max(onCourse, t.vehicles.filter((v) => c.edges.includes(v.cur.e)).length); }
    const moved = waiting.filter((v) => v.dead || `${v.cur.e}:${v.s.toFixed(1)}` !== where.get(v.id)).length;
    assert.ok(moved >= Math.min(1, waiting.length), `${id}: the holders drove on (${moved} of ${waiting.length})`);
    assert.ok(onCourse > 0, `${id}: traffic is back on the course`);
  }
});

test('closures add up: two sharing an edge keep it closed until both open; closing an id again replaces its edges', () => {
  const t = new Traffic(graph, host(), 5), a = courses.get('padang')!.edges;
  t.close('a', a);
  t.close('b', [a[0], a[1]]);
  t.open('a');
  assert.equal(t.isClosed(a[0]), true);
  assert.equal(t.isClosed(a[3]), false);
  t.close('b', [a[5]]);
  assert.equal(t.isClosed(a[0]), false);
  assert.equal(t.isClosed(a[5]), true);
  t.open('b');
  t.open('nothing');
  assert.equal(t.isClosed(a[5]), false);
  assert.deepEqual(t.closed, []);
});

// ---- the desk ----------------------------------------------------------------------------------------------------------

function fakeDesk(money = 50) {
  const car = { x: 0, y: 2, z: 0, heading: 0, speed: 0 };
  const driving = { active: true, kind: 'hatch', car } as never as TrialsHost['driving'];
  const log = { toasts: [] as string[], closed: [] as (readonly number[] | null)[], marks: 0, routes: [] as (string | null)[], saves: 0, money, won: 0, paid: 0, busy: false, changed: 0 };
  const book = { courses: {} as Record<string, CourseBook> };
  const desk = new TrialsDesk({
    driving, position: () => car, graph: () => graph, load: () => undefined, book: () => book, money: () => log.money,
    pay: (v) => { if (log.money < v) return false; log.money -= v; log.paid += v; return true; },
    win: (v) => { log.money += v; log.won += v; }, save: () => { log.saves++; return true; },
    toast: (t) => log.toasts.push(t), busy: () => log.busy, closeRoads: (e) => log.closed.push(e), mark: () => { log.marks++; },
    route: (at) => log.routes.push(at ? at.name : null), changed: () => { log.changed++; },
  });
  return { desk, car, driving: driving as unknown as { active: boolean; kind: string }, log, book };
}

/** Drive the fake car along a course through the desk, `pace` m/s. */
function driveDesk(f: ReturnType<typeof fakeDesk>, c: Course, pace: number): void {
  const dt = 1 / 30;
  for (let i = 0; i < 30 * T.countdown + 10; i++) f.desk.update(dt);
  assert.equal(f.desk.run?.countdown, 0, 'go');
  along(c, pace, dt, (x, z, h) => { f.car.x = x; f.car.z = z; f.car.heading = h; f.car.speed = pace; f.desk.update(dt); return !f.desk.run; });
  f.car.speed = 0;
}

test('the desk: refused away from the start, moving, on foot, busy or broke; a run is closed, timed, paid once and saved', () => {
  const c = courses.get('padungan')!, f = fakeDesk();
  const v = f.desk.view();
  assert.equal(v.courses.length, 3);
  assert.equal(v.line, '3 closed courses · medals 0 of 9');
  assert.match(v.rule, /^Entry RM 5\.00 a run, paid at the start\. The course is closed to traffic while you run it\./);
  const row = v.courses.find((x) => x.id === 'padungan')!;
  assert.equal(row.canStart, false);
  assert.equal(row.why, 'Drive to the start first.');
  assert.match(row.times, /^Gold \d:\d\d · Silver \d:\d\d · Bronze \d:\d\d$/);
  assert.equal(row.best, 'No run yet');
  assert.equal(row.prize, 'Next prize: bronze RM 5.00'); // (E8b's balance pass halved the medals: RM 5 / 10 / 20)
  assert.equal(f.desk.start('padungan'), 'Drive to the start first.');
  Object.assign(f.car, { x: c.start.x, z: c.start.z, heading: c.start.heading, speed: 5 });
  assert.equal(f.desk.start('padungan'), 'Stop at the start line first.');
  f.car.speed = 0;
  f.driving.active = false;
  assert.equal(f.desk.start('padungan'), 'Trials are driven: get into a vehicle first.');
  f.driving.active = true;
  f.log.busy = true;
  assert.equal(f.desk.start('padungan'), 'Finish or give up the job in hand first.');
  f.log.busy = false;
  f.log.money = 3;
  assert.match(f.desk.start('padungan'), /^The entry is RM 5\.00/);
  f.log.money = 50;
  assert.equal(f.desk.view().courses.find((x) => x.id === 'padungan')!.at, 'here');
  // started: the entry is paid, the course closed, the beacon and the GPS on its first checkpoint
  assert.match(f.desk.start('padungan'), /^Padungan to the Cat Statue: the course is closed to traffic\. Entry RM 5\.00 paid\. Wait for Go\.$/);
  assert.equal(f.log.paid, 5);
  assert.deepEqual(f.log.closed, [c.edges]);
  assert.deepEqual(f.log.routes, ['Padungan to the Cat Statue: checkpoint 1']);
  assert.equal(f.desk.hud(), 'Time trial: Padungan to the Cat Statue · starts in 3');
  assert.equal(f.desk.start('waterfront'), 'A trial is under way.');
  // a false start: the count-down begins again
  f.desk.update(1);
  f.car.x += 6;
  f.desk.update(1 / 30);
  assert.ok(f.log.toasts.includes('False start: wait for Go.'));
  assert.equal(f.desk.run!.countdown, T.countdown);
  f.car.x -= 6;
  f.desk.update(1 / 30);
  // a bronze-paced run (between silver and bronze)
  const pace = c.length / ((c.times.silver + c.times.bronze) / 2);
  driveDesk(f, c, pace);
  assert.equal(f.desk.run, null);
  assert.deepEqual(f.log.closed.at(-1), null, 'opened again');
  assert.equal(f.desk.results.length, 1);
  assert.equal(f.desk.results[0].medal, 1);
  assert.equal(f.log.won, T.bronze);
  assert.equal(f.book.courses.padungan.paid, 1);
  assert.equal(f.book.courses.padungan.splits.length, c.checkpoints.length);
  assert.ok(f.book.courses.padungan.ghost!.pts.length / 4 > 10, 'its ghost is kept');
  assert.equal(f.log.saves, 1);
  assert.match(f.log.toasts.at(-1)!, /^Padungan to the Cat Statue: \d:\d\d\.\d\. Bronze won: RM 5\.00\. Your first time on this course\.$/);
  // the same again: the bronze is not paid twice; the ghost drives beside the car
  Object.assign(f.car, { x: c.start.x, z: c.start.z, heading: c.start.heading });
  f.desk.start('padungan');
  let ghosts = 0;
  const dt = 1 / 30;
  for (let i = 0; i < 30 * T.countdown + 10; i++) f.desk.update(dt);
  along(c, pace * 0.97, dt, (x, z) => { f.car.x = x; f.car.z = z; f.desk.update(dt); if (f.desk.ghost) ghosts++; return !f.desk.run; });
  assert.ok(ghosts > 30, 'the ghost was drawn');
  assert.equal(f.desk.results[1].medal, 1);
  assert.equal(f.log.won, T.bronze, 'a medal pays once');
  assert.match(f.log.toasts.at(-1)!, /Bronze again: that medal was paid already\. Best /);
  // a gold pays silver and gold now, and is a new best with checkpoint times to beat
  Object.assign(f.car, { x: c.start.x, z: c.start.z });
  f.desk.start('padungan');
  driveDesk(f, c, c.length / (c.times.gold - 2));
  assert.equal(f.log.won, T.bronze + T.silver + T.gold);
  assert.match(f.log.toasts.at(-1)!, /Silver, gold won: RM 30\.00\. A new best, [\d.]+ s faster\./);
  assert.ok(f.log.toasts.some((t) => /^Checkpoint 1 of \d · 0:\d\d\.\d \(-[\d.]+ s on your best\)$/.test(t)), 'checkpoints are timed against the best');
  assert.equal(f.desk.view().line, '3 closed courses · medals 3 of 9');
  // a gold again: the repeat prize
  Object.assign(f.car, { x: c.start.x, z: c.start.z });
  f.desk.start('padungan');
  driveDesk(f, c, c.length / (c.times.gold - 2));
  assert.equal(f.log.won, T.bronze + T.silver + T.gold + T.repeatGold);
  assert.equal(f.log.paid, 4 * T.entry);
  // left the vehicle: abandoned, nothing paid back
  Object.assign(f.car, { x: c.start.x, z: c.start.z });
  f.desk.start('padungan');
  f.driving.active = false;
  f.desk.update(dt);
  assert.equal(f.desk.run, null);
  assert.match(f.log.toasts.at(-1)!, /^Trial abandoned: you left the vehicle\./);
  f.driving.active = true;
  // out of time
  f.desk.start('padungan');
  for (let i = 0; i < 30 * T.countdown + 10; i++) f.desk.update(dt);
  f.desk.update(c.limit + 1);
  assert.equal(f.desk.run, null);
  assert.match(f.log.toasts.at(-1)!, /^Out of time: /);
  // stopped on the phone
  f.desk.start('padungan');
  assert.match(f.desk.stop(), /^Trial stopped\./);
  assert.equal(f.desk.results.length, 4);
  assert.deepEqual(f.log.closed.at(-1), null);
});

test('the flag, and the tuning check on the medal paces', () => {
  assert.equal(parseFlags('').trials, true);
  assert.equal(parseFlags('?trials=0').trials, false);
  assert.equal(parseFlags('?econ=0').trials, false);
  const base = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
  const bad = (f: (e: any) => void) => { const e = structuredClone(base); f(e); return () => parseEconomy(e); };
  assert.throws(bad((e) => { e.trials.goldPace = 8; }), /pace/);
  assert.throws(bad((e) => { e.trials.reachM = 1; }), /reachM/);
  assert.throws(bad((e) => { e.trials.laps = 3; }), /not a known value/);
  assert.doesNotThrow(() => parseEconomy(base));
});
