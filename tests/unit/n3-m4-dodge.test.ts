// PLAN_N3.md N3-M4: walkers make way for the player's vehicle, run from a speeding one and look round at its horn (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Walkers } from '../../src/life/walkers.ts';
import type { Walker } from '../../src/life/walkers.ts';
import { DODGE, inTheWay, outOfBody, waysOut } from '../../src/life/dodge.ts';
import type { Threat } from '../../src/life/dodge.ts';
import { rng } from '../../src/life/traffic.ts';
import { parseFlags } from '../../src/flags.ts';

const NONE = { want: 0, rMin: 14, rMax: 90, far: 1e6 };
const car = (o: Partial<Threat> = {}): Threat => ({ x: 0, z: 0, hx: 0, hz: 1, vx: 0, vz: 0, halfLen: 1.95, halfWid: 0.865, ...o });

function street(clear: (x: number, z: number) => boolean = () => true) {
  const w = new Walkers({ chunk: () => ({}) as never, ground: () => 0, clear }, rng(1));
  w.dodging = true;
  /** A walker at (x, z) on a route of 40 m along z (or standing there). */
  const add = (x: number, z: number, stand = false): Walker => {
    const p = { id: w.list.length + 1, pts: new Float32Array([x, z - 20, x, z + 20]), cum: new Float32Array([0, 40]), len: 40, s: 20, dir: 1, pace: 1.2, v: stand ? 0 : 1.2, wait: 0, stand, arcade: false, x, y: 0, z, gy: 0, heading: 0, phase: 0, look: 1, height: 1.7, dead: false } as Walker;
    w.list.push(p);
    return p;
  };
  return { w, add };
}
/** Drive the vehicle straight along z at `v` for `s` seconds; `each` sees every step. */
function drive(w: Walkers, t: Threat, v: number, s: number, each?: () => void, dt = 1 / 30): void {
  t.vz = v;
  for (let i = 0; i < Math.round(s / dt); i++) { t.z += v * dt; w.update(dt, 0, 0, NONE, t.x, t.z, false, t); each?.(); }
}
const inside = (p: Walker, t: Threat, body = 0) => {
  const left = (p.x - t.x) * t.hz - (p.z - t.z) * t.hx, ahead = (p.x - t.x) * t.hx + (p.z - t.z) * t.hz;
  return Math.abs(left) < t.halfWid + body && Math.abs(ahead) < t.halfLen + body;
};

test('a slow vehicle: people in its way step aside, look, and go back to what they were doing', () => {
  const { w, add } = street(), p = add(0.3, 0), s = add(-0.4, 6, true), t = car({ z: -16 });
  let top = 0;
  drive(w, t, 5, 8, () => { for (const q of [p, s]) { assert.ok(!inside(q, t, 0.2), 'clear of the body'); top = Math.max(top, q.v); } });
  assert.ok(top > 1 && top <= DODGE.step + 1e-6, `stepped, did not run (${top})`);
  drive(w, t, 5, 8);
  assert.equal(p.dodge ?? null, null); assert.equal(s.dodge ?? null, null);
  assert.ok(Math.abs(p.x - 0.3) < 0.05 && p.v > 0.8, 'walking its route again');
  assert.ok(Math.hypot(s.x + 0.4, s.z - 6) < 0.05 && Math.cos(s.heading) > 0.99 && s.v === 0, 'standing as before');
});

test('a speeding vehicle: people run, sooner and further, and are never touched at any speed', () => {
  for (const v of [9, 14, 20, 28]) for (const x of [-0.9, 0, 0.6]) for (const stand of [false, true]) {
    const { w, add } = street(), p = add(x, 0, stand), t = car({ z: -90 });
    let top = 0, gap = Infinity;
    drive(w, t, v, 120 / v, () => { top = Math.max(top, p.v); assert.ok(!inside(p, t), `inside at ${v} m/s`); if (Math.abs(p.z - t.z) < 3) gap = Math.min(gap, Math.abs(p.x - t.x)); });
    assert.ok(top > 3.5, `ran at ${v} m/s (${top.toFixed(1)})`);
    assert.ok(gap > t.halfWid + 0.5, `room at ${v} m/s: ${gap.toFixed(2)} m`);
  }
});

test('ordinary driving past a footpath leaves people alone, and so does a parked or creeping vehicle', () => {
  const { w, add } = street(), p = add(1.9, 0), q = add(0.2, 5), t = car({ z: -40 });
  drive(w, t, 14, 2.5);
  assert.equal(p.dodge ?? null, null, '1 m from the side of a passing car');
  const park = street(), r = park.add(0.2, 5);
  drive(park.w, car({ z: 0 }), 0.3, 1);
  assert.equal(r.dodge ?? null, null);
  assert.ok(q);
});

test('walls: they go to the free side; in a lane walled on both sides they go ahead of the vehicle', () => {
  const one = street((x) => x < 0.8), p = one.add(0.4, 0), t = car({ x: 0, z: -20 });
  drive(one.w, t, 5, 3.7, () => assert.ok(p.x < 0.8 && !inside(p, t)));
  assert.ok(p.x < -1, `crossed to the free side (${p.x.toFixed(2)})`);
  const lane = street((x) => Math.abs(x) < 1.1), q = lane.add(0, 0), c = car({ z: -14 });
  drive(lane.w, c, 3, 8, () => assert.ok(Math.abs(q.x) < 1.1, 'not through a wall'));
  assert.ok(q.z > 3, `went on ahead (${q.z.toFixed(1)})`);
});

test('a vehicle standing across the footpath: a walker turns round, and is never in its body', () => {
  const { w, add } = street(), p = add(0, 0), t = car({ z: 8, hx: 1, hz: 0 });
  drive(w, t, 0, 12, () => assert.ok(!inside(p, t)));
  assert.equal(p.dir, -1);
  assert.ok(p.z < 6);
});

test('the horn: those ahead look round, those in front of the vehicle step out of its way even while it stands', () => {
  const { w, add } = street(), front = add(0.2, 6, true), side = add(5, 7), behind = add(0, -6), far = add(0, 30), t = car();
  side.dir = -1;
  assert.equal(w.startle(0, 0, 0, 1), 2);
  drive(w, t, 0, 1);
  assert.ok(Math.abs(front.x) > t.halfWid + 0.6, `out of the way (${front.x.toFixed(2)})`);
  const at = Math.atan2(t.x - side.x, t.z - side.z);
  assert.ok(Math.abs(Math.atan2(Math.sin(side.heading - at), Math.cos(side.heading - at))) < 0.1 && side.v < 0.05, 'stands and looks');
  assert.equal(behind.dodge ?? null, null); assert.equal(far.dodge ?? null, null);
  drive(w, t, 0, 8);
  assert.equal(front.dodge ?? null, null); assert.ok(Math.abs(front.x - 0.2) < 0.05, 'back where it stood');
});

test('N3-M1: a vehicle that stops on the way back does not keep them out in the road: they go round it, and the traffic is free', () => {
  for (const peopled of [false, true]) for (const stand of [false, true]) {
    const { w, add } = street(), p = add(0.5, 0, stand), t = car({ z: -14 });
    w.peopled = peopled;
    // (it comes, they step aside, and it stops level with them)
    for (let i = 0; i < 300 && t.z < p.z - 0.2; i++) drive(w, t, 4, 1 / 30);
    assert.ok(Math.abs(p.x - t.x) > 1, 'aside');
    let out = 0;
    t.vz = 0;
    for (let i = 0; i < 30 * 20; i++) { w.update(1 / 30, 0, 0, NONE, t.x, t.z, false, t); assert.ok(!inside(p, t, 0.2), 'not in the body'); if (Math.abs(p.x - 0.5) > 0.4) out += 1 / 30; }
    // (a driver held by someone in the road edges past after 12 s, traffic.ts: they are back well before)
    if (peopled) assert.ok(out < 9 && !p.dodge, `back on the route after ${out.toFixed(1)} s`);
    else assert.ok(out > 19, `before: out for as long as it stands (${out.toFixed(1)} s)`);
  }
});

test('off (?dodge=0): the vehicle changes nothing, as before N3-M4', () => {
  assert.equal(parseFlags('').dodge, true);
  assert.equal(parseFlags('?dodge=0').dodge, false);
  const a = street(), b = street();
  a.w.dodging = b.w.dodging = false;
  const p = a.add(0.3, 0), q = b.add(0.3, 0), t = car({ z: -16 });
  t.vz = 9;
  for (let i = 0; i < 200; i++) { t.z += 0.3; a.w.update(1 / 30, 0, 0, NONE, 1e9, 1e9, false, t); b.w.update(1 / 30, 0, 0, NONE, 1e9, 1e9); }
  assert.deepEqual([p.x, p.z, p.v, p.heading], [q.x, q.z, q.v, q.heading]);
});

test('dodge.ts: a reversing or sliding vehicle is noticed where it is going, not where it faces', () => {
  assert.ok(inTheWay(0, -5, car({ vz: -3 })), 'behind a reversing car');
  assert.equal(inTheWay(0, 5, car({ vz: -3 })), null);
  assert.ok(inTheWay(5, 1.5, car({ vx: 6 })), 'beside a car sliding sideways, by its nose');
  assert.equal(outOfBody(3, 0, car()), null);
  assert.ok(outOfBody(0.5, 0, car())!.length === 3);
  const [[ox, oz]] = waysOut(0.3, 0.865, false, 0, 1);
  assert.ok(ox > 1 && Math.abs(oz) < 1e-9, 'aside, on the near side');
});
