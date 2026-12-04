// Street cars, step 5: borrowing a stopped traffic vehicle from its friendly driver (src/play/borrow.ts), and taking it
// out of the traffic (Traffic.remove), which then refills (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RouteGraph } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { KIND, Traffic } from '../../src/life/traffic.ts';
import type { FillOptions, TrafficHost, Vehicle } from '../../src/life/traffic.ts';
import { STOPPED, borrowTip, borrowable, borrowedKind, canTip } from '../../src/play/borrow.ts';
import { tuning } from '../../src/play/economy.ts';
import { freshSave2, parseSave2, setCurrentVehicle } from '../../src/play/save2.ts';
import { buyHired, buyPrice } from '../../src/play/ownership.ts';

const graph = new RouteGraph(JSON.parse(readFileSync('public/data/kuching/drive-graph.json', 'utf8')) as GraphFile);
const host = (): TrafficHost => ({ ground: () => 0, loaded: () => true, width: () => null, signal: () => false });
const FILL: FillOptions = { want: 20, rMin: 60, rMax: 220, far: 300, kinds: [3, 3, 2, 4, 1, 2], tints: 8 };
const stopped = { kind: KIND.saloon, v: 0, past: 0, ghost: 0, halt: 0, dead: false };

test('who may be asked: a stopped driver only; never moving, edging, just bumped, gone, or a taxi on shift', () => {
  assert.equal(borrowable(stopped), 'ok');
  assert.equal(borrowable({ ...stopped, v: STOPPED * 0.5 }), 'ok');
  assert.equal(borrowable({ ...stopped, v: STOPPED }), 'moving');
  assert.equal(borrowable({ ...stopped, v: 6 }), 'moving');
  assert.equal(borrowable({ ...stopped, v: NaN }), 'moving');
  assert.equal(borrowable({ ...stopped, past: 2 }), 'moving', 'edging past something: about to move');
  assert.equal(borrowable({ ...stopped, ghost: 1 }), 'moving');
  assert.equal(borrowable({ ...stopped, halt: 1.5 }), 'bumped');
  assert.equal(borrowable({ ...stopped, dead: true }), 'gone');
  assert.equal(borrowable({ ...stopped, kind: KIND.taxi }), 'taxi');
  for (const k of [KIND.hatch, KIND.saloon, KIND.suv, KIND.kapcai, KIND.pickup]) assert.equal(borrowable({ ...stopped, kind: k }), 'ok');
});

test('same kind it was in the traffic; the tip from economy.json', () => {
  assert.deepEqual([KIND.hatch, KIND.saloon, KIND.suv, KIND.kapcai, KIND.taxi, KIND.pickup].map((k) => borrowedKind({ kind: k })), ['hatch', 'saloon', 'suv', 'kapcai', 'taxi', 'pickup']);
  assert.equal(borrowTip(), tuning('vehicles').borrowTip);
  assert.ok(canTip(borrowTip()) && !canTip(borrowTip() - 0.1));
});

test('taken out of the traffic at once, and the ring refills; a second removal does nothing', () => {
  const t = new Traffic(graph, host());
  for (let i = 0; i < 300; i++) t.update(1 / 30, -1600, 900, FILL, [], i < 40);
  const n = t.vehicles.length, v = t.vehicles[0] as Vehicle, id = v.id;
  assert.ok(t.remove(v));
  assert.equal(t.vehicles.length, n - 1);
  assert.ok(!t.vehicles.some((w) => w.id === id));
  assert.ok(v.dead);
  assert.equal(t.remove(v), false);
  for (let i = 0; i < 120; i++) t.update(1 / 30, -1600, 900, FILL);
  assert.ok(t.vehicles.length >= n - 1 && !t.vehicles.some((w) => w.id === id), 'refilled with others, never the borrowed one');
});

test('a borrowed vehicle is a hire with no meter; it survives a reload, and can be bought once', () => {
  const s = freshSave2();
  setCurrentVehicle(s, null, { kind: 'suv', x: 1, z: 2, heading: 0, damage: 0, paint: 0x22427a });
  s.hire!.borrowed = true;
  // (saving puts the place again: the borrowed mark stays)
  setCurrentVehicle(s, null, { kind: 'suv', x: 5, z: 6, heading: 0, damage: 0, paint: 0x22427a });
  assert.equal(s.hire!.borrowed, true);
  const back = parseSave2(JSON.stringify(s))!;
  assert.equal(back.hire?.borrowed, true);
  assert.equal(back.hire?.kind, 'suv');
  // an ordinary hire stays without the mark (older saves read the same as before)
  const plain = freshSave2();
  setCurrentVehicle(plain, null, { kind: 'hatch', x: 1, z: 2, heading: 0, damage: 0, paint: 0 });
  assert.equal('borrowed' in parseSave2(JSON.stringify(plain))!.hire!, false);
  let paid = 0;
  const r = buyHired(back, { price: buyPrice('suv'), kind: 'suv' }, { kind: 'suv', paint: 0x22427a, damage: 0 }, (p) => { paid += p; return true; });
  assert.ok(r.ok);
  assert.equal(paid, buyPrice('suv'));
  assert.equal(back.hire, null);
});
