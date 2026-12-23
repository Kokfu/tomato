// PLAN_ECONOMY.md E8a, fines (src/play/fines.ts): the Done-when (a red light run at a signal junction issues one summons,
// paying clears it), and around it: green, amber and the first red second never count, nor creeping over the line or a
// second node of the same junction's box; a turn on red counts; one summons in a cooldown; a run against a one-way
// street counts after its metres (never reversing, never a service road); the summons doubles once when late; paying
// is all or nothing; the dealer refuses while one is unpaid; the save reads them strictly (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FineWatch, MAX_FINES, daysLeft, fineOf, isLate, issue, newlyLate, owedOn, payFines, totalOwed } from '../../src/play/fines.ts';
import type { FineRoads, FineSample, Issued, LightAt } from '../../src/play/fines.ts';
import { FinesDesk } from '../../src/play/finesDesk.ts';
import { parseEconomy, tuning } from '../../src/play/economy.ts';
import { freshSave2, parseSave2 } from '../../src/play/save2.ts';
import type { Save2 } from '../../src/play/save2.ts';
import { buyAtDealer } from '../../src/play/dealer.ts';
import { parseFlags } from '../../src/flags.ts';
import { RouteGraph, EDGE_ONEWAY } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';

const F = tuning('fines');

// ---- a small road network ----------------------------------------------------------------------------------------
// Jalan Utara runs north (+z) from node 0 (0, 0) to the signal junction's nodes 1 (0, 100) and 6 (0, 106) (one box,
// junction 7) and on to node 2 (0, 200); Jalan Timur leaves node 1 east to node 3 (100, 100). Jalan Sehala is one way
// north from node 4 (-60, 0) to node 5 (-60, 200); a one-way service road runs north at x = 60 (nodes 8, 9).
const NODES: [number, number][] = [[0, 0], [0, 100], [0, 200], [100, 100], [-60, 0], [-60, 200], [0, 106], [0, 0], [60, 0], [60, 200]];
const EDGES: { a: number; b: number; flags: number; type: number; name: number }[] = [
  { a: 0, b: 1, flags: 0, type: 0, name: 0 }, // 0: Jalan Utara, into the junction
  { a: 6, b: 2, flags: 0, type: 0, name: 0 }, // 1: Jalan Utara, out of it
  { a: 1, b: 3, flags: 0, type: 0, name: 1 }, // 2: Jalan Timur
  { a: 4, b: 5, flags: EDGE_ONEWAY, type: 0, name: 2 }, // 3: Jalan Sehala, one way north
  { a: 1, b: 6, flags: 0, type: 0, name: 0 }, // 4: inside the junction's box
  { a: 8, b: 9, flags: EDGE_ONEWAY, type: 1, name: -1 }, // 5: a one-way service road
];
const roads: FineRoads = {
  ea: EDGES.map((e) => e.a), eb: EDGES.map((e) => e.b), eflags: EDGES.map((e) => e.flags), etype: EDGES.map((e) => e.type),
  ename: EDGES.map((e) => e.name), names: ['Jalan Utara', 'Jalan Timur', 'Jalan Sehala'], types: ['residential', 'service'],
  epts: EDGES.map((e) => [...NODES[e.a], ...NODES[e.b]]),
  elen: EDGES.map((e) => Math.hypot(NODES[e.b][0] - NODES[e.a][0], NODES[e.b][1] - NODES[e.a][1])),
  snap(x, z, maxDist = 220, _blocked, accept) {
    const out: { edge: number; offset: number; dist: number }[] = [];
    for (let e = 0; e < EDGES.length; e++) {
      if (accept && !accept(e)) continue;
      const [ax, az, bx, bz] = this.epts[e], vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2));
      const d = Math.hypot(x - ax - vx * t, z - az - vz * t);
      if (d <= maxDist) out.push({ edge: e, offset: t * Math.sqrt(l2), dist: d });
    }
    return out.sort((p, q) => p.dist - q.dist || p.edge - q.edge);
  },
};

/** The junction's light: one aspect for every approach (the tests set it); nodes 1 and 6 are its box. */
let aspect: { state: 'green' | 'amber' | 'red'; redFor: number } = { state: 'green', redFor: 0 };
const light: LightAt = (n) => (n === 1 || n === 6 ? { ...aspect, jct: 7 } : null);

/** Drive the polyline `path` at `v` m/s (nose first; `reverse`: backwards), a check every 0.25 s; `each` runs before each check. */
function drive(w: FineWatch, path: [number, number][], v: number, opts: { reverse?: boolean; each?: (t: number, x: number, z: number) => void } = {}): Issued[] {
  const out: Issued[] = [], dt = 0.25;
  let t = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1], len = Math.hypot(bx - ax, bz - az);
    const heading = Math.atan2(bx - ax, bz - az) + (opts.reverse ? Math.PI : 0);
    for (let s = 0; s < len; s += v * dt) {
      const x = ax + ((bx - ax) * s) / len, z = az + ((bz - az) * s) / len;
      opts.each?.(t, x, z);
      const r = w.step({ x, z, heading, vf: opts.reverse ? -v : v } satisfies FineSample, dt);
      if (r) out.push(r);
      t += dt;
    }
  }
  return out;
}
const watch = () => new FineWatch(roads, light);
const NORTH: [number, number][] = [[1.5, 40], [1.5, 160]];

test('E8a Done when (1): running a red light at a signal junction issues one summons, on the street of its approach', () => {
  aspect = { state: 'red', redFor: 5 };
  assert.deepEqual(drive(watch(), NORTH, 10), [{ kind: 'redLight', street: 'Jalan Utara' }]);
});

test('E8a: green and amber never count, nor the first red second (the all-red gap between the phases)', () => {
  aspect = { state: 'green', redFor: 0 };
  assert.deepEqual(drive(watch(), NORTH, 10), []);
  aspect = { state: 'amber', redFor: 0 };
  assert.deepEqual(drive(watch(), NORTH, 10), []);
  aspect = { state: 'red', redFor: F.redGrace - 0.5 };
  assert.deepEqual(drive(watch(), NORTH, 10), []);
});

test('E8a: waiting at the red light and going on green is no summons; the light turning green as it is passed is none', () => {
  const w = watch();
  aspect = { state: 'red', redFor: 5 };
  assert.deepEqual(drive(w, [[1.5, 40], [1.5, 96]], 8), []);
  for (let i = 0; i < 20; i++) assert.equal(w.step({ x: 1.5, z: 96, heading: 0, vf: 0 }, 0.25), null);
  aspect = { state: 'green', redFor: 0 };
  assert.deepEqual(drive(w, [[1.5, 96], [1.5, 160]], 8), []);
  // red at the last check before the line, green by the check after it
  aspect = { state: 'red', redFor: 5 };
  assert.deepEqual(drive(watch(), NORTH, 10, { each: (_t, _x, z) => { if (z > 99) aspect = { state: 'green', redFor: 0 }; } }), []);
});

test('E8a: creeping over the line on red (under minSpeed) is no summons', () => {
  aspect = { state: 'red', redFor: 5 };
  assert.deepEqual(drive(watch(), [[1.5, 90], [1.5, 115]], F.minSpeed * 0.6), []);
});

test('E8a: a turn on red counts (no left turn on red is mapped); the box\'s second node is not a second light', () => {
  aspect = { state: 'red', redFor: 5 };
  assert.deepEqual(drive(watch(), [[1.5, 40], [1.5, 98], [6, 101.5], [80, 101.5]], 8), [{ kind: 'redLight', street: 'Jalan Utara' }]);
  // already inside the box (between nodes 1 and 6), its second node is no light of its own: driving on is no summons
  aspect = { state: 'red', redFor: 5 };
  assert.deepEqual(drive(watch(), [[1.5, 101], [1.5, 160]], 10), []);
});

test('E8a: one summons in a cooldown, the next after it', () => {
  const w = watch();
  aspect = { state: 'red', redFor: 5 };
  // a lap: through the red light, back south past it (inside the cooldown), then wait and through again
  const there: [number, number][] = [[1.5, 40], [1.5, 160]], back: [number, number][] = [[-1.5, 160], [-1.5, 40]];
  const first = [...drive(w, there, 10), ...drive(w, back, 10)];
  assert.equal(first.length, 1);
  for (let t = 0; t < F.cooldown; t += 0.25) w.step({ x: -1.5, z: 40, heading: 0, vf: 0 }, 0.25);
  assert.equal(drive(w, there, 10).length, 1);
});

test('E8a: against a one-way street, after oneWayMetres; never reversing, the right way, or on a service road', () => {
  const south: [number, number][] = [[-60, 180], [-60, 20]];
  assert.deepEqual(drive(watch(), south, 10), [{ kind: 'oneWay', street: 'Jalan Sehala' }]);
  assert.deepEqual(drive(watch(), [[-60, 180], [-60, 180 - F.oneWayMetres * 0.6]], 10), []);
  assert.deepEqual(drive(watch(), [[-60, 20], [-60, 180]], 10), []);
  // reversing south (nose north, the flow's way): no summons
  assert.deepEqual(drive(watch(), south, 3, { reverse: true }), []);
  assert.deepEqual(drive(watch(), [[60, 180], [60, 20]], 10), []);
});

test('E8a: a run against the flow is fined once; after the right way for a moment, another run is fined again', () => {
  const w = watch();
  const south: [number, number][] = [[-60, 190], [-60, 10]];
  assert.equal(drive(w, south, 10).length, 1);
  for (let t = 0; t < F.cooldown; t += 0.25) w.step({ x: -60, z: 10, heading: 0, vf: 0 }, 0.25);
  assert.equal(drive(w, [[-60, 10], [-60, 150]], 10).length, 0);
  assert.equal(drive(w, [[-60, 150], [-60, 10]], 10).length, 1);
});

// ---- the summonses in the save ------------------------------------------------------------------------------------

const book = (day = 4): Save2 => ({ ...freshSave2(), day, money: 100 } as Save2);

test('E8a: a summons is the plan\'s fine, due in dueDays game days, doubled once after them', () => {
  assert.equal(fineOf('redLight'), 15);
  assert.equal(fineOf('oneWay'), 10);
  const s = book(4);
  const f = issue(s, 'redLight', 'Jalan Padungan')!;
  assert.deepEqual(f, { kind: 'redLight', amount: 15, day: 4, street: 'Jalan Padungan' });
  for (const [day, owed, late, left] of [[4, 15, false, 2], [5, 15, false, 1], [6, 15, false, 0], [7, 30, true, -1], [20, 30, true, -14]] as const) {
    assert.equal(owedOn(f, day), owed, `day ${day}`);
    assert.equal(isLate(f, day), late);
    assert.equal(daysLeft(f, day), left);
  }
  s.day = 7;
  assert.deepEqual(newlyLate(s), [f]);
  s.day = 8;
  assert.deepEqual(newlyLate(s), []);
  issue(s, 'oneWay', 'Jalan Sehala');
  assert.equal(totalOwed(s), 40);
});

test('E8a Done when (2): paying a summons clears it; all or nothing, at the amount shown, never more than the wallet', () => {
  const s = book(4);
  issue(s, 'redLight', 'A');
  issue(s, 'oneWay', 'B');
  let wallet = 20;
  const pay = (p: number) => (wallet >= p ? ((wallet -= p), true) : false);
  assert.deepEqual(payFines(s, -1, 25, pay), { ok: false, reason: 'money' });
  assert.equal(s.fines.length, 2);
  assert.deepEqual(payFines(s, 0, 30, pay), { ok: false, reason: 'changed' });
  assert.deepEqual(payFines(s, 0, 15, pay), { ok: true, paid: 15, count: 1 });
  assert.deepEqual(s.fines.map((f) => f.street), ['B']);
  assert.equal(wallet, 5);
  assert.deepEqual(payFines(s, 3, 10, pay), { ok: false, reason: 'none' });
  wallet = 50;
  s.day = 7; // B is late: doubled
  assert.deepEqual(payFines(s, -1, 10, pay), { ok: false, reason: 'changed' });
  assert.deepEqual(payFines(s, -1, 20, pay), { ok: true, paid: 20, count: 1 });
  assert.deepEqual(s.fines, []);
  assert.deepEqual(payFines(s, -1, 0, pay), { ok: false, reason: 'none' });
});

test('E8a: a save keeps at most MAX_FINES summonses', () => {
  const s = book();
  for (let i = 0; i < MAX_FINES + 5; i++) issue(s, 'oneWay', 'x');
  assert.equal(s.fines.length, MAX_FINES);
  assert.equal(issue(s, 'oneWay', 'x'), null);
});

test('E8a: an unpaid summons stops a purchase at a dealer, before any money is taken', () => {
  const s = book();
  let paid = 0;
  const place = { i: 0, group: 'moto_dealer' }, spot = { x: 0, z: 0, heading: 0 };
  const r = buyAtDealer(s, place, { kind: 'kapcai', price: tuning('vehicles').usedKapcai }, spot, 0, (p) => ((paid += p), true), 15);
  assert.deepEqual(r, { ok: false, reason: 'summons' });
  assert.equal(paid, 0);
  assert.equal(buyAtDealer(s, place, { kind: 'kapcai', price: tuning('vehicles').usedKapcai }, spot, 0, (p) => ((paid += p), true), 0).ok, true);
});

test('E8a: the save reads summonses strictly; the street survives a reload; older saves (no street) read as ""', () => {
  const s = book(3);
  issue(s, 'redLight', 'Jalan Tunku Abdul Rahman');
  const back = parseSave2(JSON.stringify(s))!;
  assert.deepEqual(back.fines, s.fines);
  const raw = { ...JSON.parse(JSON.stringify(s)), fines: [{ kind: 'oneWay', amount: 10, day: 1 }, { kind: 'redLight', amount: 15, day: 2, street: 7 }, { kind: 'speeding', amount: 5, day: 1 }, { kind: 'redLight', amount: -3, day: 1 }, { kind: 'oneWay', amount: 10, day: 1, street: 'x'.repeat(200) }] };
  const r = parseSave2(JSON.stringify(raw))!;
  assert.deepEqual(r.fines.map((f) => [f.kind, f.street.length]), [['oneWay', 0], ['redLight', 0], ['oneWay', 60]]);
});

test('E8a: the flag, and the tuning file\'s checks on the new numbers', () => {
  assert.equal(parseFlags('').fines, true);
  assert.equal(parseFlags('?fines=0').fines, false);
  assert.equal(parseFlags('?econ=0').fines, false);
  const file = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
  for (const [k, bad] of [['redGrace', -1], ['minSpeed', 0], ['oneWayMetres', 1], ['cooldown', 1e4]] as const) {
    assert.throws(() => parseEconomy({ ...file, fines: { ...file.fines, [k]: bad } }), new RegExp(`fines\\.${k}`), k);
  }
});

test('E8a: on the real drive graph, every one-way public street can be fined, and signal-less nodes give no light', () => {
  const g = new RouteGraph(JSON.parse(readFileSync('public/data/kuching/drive-graph.json', 'utf8')) as GraphFile);
  let oneWay = 0, e = -1;
  for (let i = 0; i < g.edgeCount; i++) if ((g.eflags[i] & EDGE_ONEWAY) && g.types[g.etype[i]] !== 'service' && g.elen[i] > 60) { oneWay++; if (e < 0) e = i; }
  assert.ok(oneWay > 50, `${oneWay} one-way public edges over 60 m`);
  // drive edge e from b to a (against its flow) at 10 m/s along its polyline
  const p = g.epts[e], path: [number, number][] = [];
  for (let i = p.length - 2; i >= 0; i -= 2) path.push([p[i], p[i + 1]]);
  const w = new FineWatch(g, () => null);
  assert.equal(drive(w, path, 10).filter((r) => r.kind === 'oneWay').length, 1, `edge ${e}, ${Math.round(g.elen[e])} m`);
});

test('E8a: on the real map, keeping to any lane of a one-way street is never "against a one-way street"; the wrong way still is', () => {
  // Beside the opposite carriageway of a narrow divided road (Batu Tiga Underpass, Jalan Tabuan, Jalan McDougall) that
  // carriageway's centre line is the nearer one: legal driving there used to be fined on 112 streets.
  const g = new RouteGraph(JSON.parse(readFileSync('public/data/kuching/drive-graph.json', 'utf8')) as GraphFile);
  const WIDTH: Record<string, number> = { motorway: 11, trunk: 10, primary: 9, secondary: 8, tertiary: 7, residential: 6 }; // Traffic.ts's
  /** Summonses along a polyline at 10 m/s (a check every 2.5 m), driven `off` metres to the left of it. */
  const summonses = (p: readonly number[], off: number): number => {
    const w = new FineWatch(g, () => null);
    let n = 0;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz);
      for (let s = 0; l > 0 && s < l; s += 2.5) if (w.step({ x: p[i] + (dx * s + dz * off) / l, z: p[i + 1] + (dz * s - dx * off) / l, heading: Math.atan2(dx, dz), vf: 10 }, 0.25)) n++;
    }
    return n;
  };
  const wrongful: string[] = [];
  let streets = 0, long = 0, caught = 0;
  for (let e = 0; e < g.edgeCount; e++) {
    const width = WIDTH[g.types[g.etype[e]]];
    if (!width || !(g.eflags[e] & EDGE_ONEWAY) || g.elen[e] < 20) continue;
    streets++;
    const p = g.epts[e], half = width / 2 - 1;
    for (const off of [-half, -half / 2, 0, half / 2, half]) if (summonses(p, off)) wrongful.push(`edge ${e} ${g.names[g.ename[e]] ?? ''} at ${off} m`);
    if (g.elen[e] < 60) continue;
    long++;
    const back: number[] = [];
    for (let i = p.length - 2; i >= 0; i -= 2) back.push(p[i], p[i + 1]);
    if (summonses(back, 0)) caught++;
  }
  assert.ok(streets > 3000, `${streets} one-way streets`);
  assert.deepEqual(wrongful, []);
  assert.ok(caught / long > 0.99, `${caught} of ${long} drives the wrong way fined`);
});

test('E8a: the desk watches only a driven vehicle: nothing on foot or in a time trial, one summons at the wheel', () => {
  const s = book(), toasts: string[] = [];
  let vehicle: FineSample | null = null, trial = false;
  const desk = new FinesDesk({
    book: () => s, roads: () => ({ roads, light }), vehicle: () => vehicle, suspended: () => trial,
    toast: (t) => toasts.push(t), debit: () => true, refreshPhone: () => {}, save: () => {},
  });
  aspect = { state: 'red', redFor: 5 };
  /** Through the red light at 10 m/s; `driven` false: nobody is at the wheel. */
  const through = (driven: boolean) => { for (let z = 40; z < 160; z += 2.5) { vehicle = driven ? { x: 1.5, z, heading: 0, vf: 10 } : null; desk.update(0.25); } };
  through(false);
  assert.equal(s.fines.length, 0);
  trial = true;
  through(true);
  assert.equal(s.fines.length, 0);
  trial = false;
  through(true);
  assert.deepEqual(s.fines.map((f) => [f.kind, f.amount, f.street]), [['redLight', 15, 'Jalan Utara']]);
  assert.equal(toasts.length, 1);
});
