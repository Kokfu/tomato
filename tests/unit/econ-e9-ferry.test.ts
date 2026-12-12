// PLAN_ECONOMY.md E9: the tambang river ferry. The boat's physics on a stub river (it cannot leave the water, it cannot
// pass under a low deck, it steers like the cars), the crossing rules (ferry.ts), and the bundled jetties against the
// shipped chunks' collision: every mooring lies free with open water ahead, every boarding place is within reach on
// dry ground or a deck, every crossing offered can be sailed, and a helmsman at the wheel of every tambang, steering
// at random, never puts it on land.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WATER_LEVEL } from '../../src/world/config.ts';
import { BoatBody, TAMBANG } from '../../src/vehicle/BoatPhysics.ts';
import type { BoatEnv } from '../../src/vehicle/BoatPhysics.ts';
import { BOARD_RANGE, CHOICES, CROSS_MAX, DOCK_RANGE, DOCK_SPEED, across, alongside, board, crossingLine, fareFor, hullGap, nearestJetty, parseJetties, waterRoute } from '../../src/play/ferry.ts';
import type { Jetty } from '../../src/play/ferry.ts';
import { riverWorld } from '../../tools/generate-world/river-world.ts';
import economy from '../../src/play/economy.json' with { type: 'json' };

// ---- a stub river: water for |x| < 30, a low deck across it at z 40..44 for x < 0 and a high one at z 80..84
function stubEnv(over: Partial<BoatEnv> = {}): BoatEnv {
  return {
    loaded: () => true, hasData: () => true,
    water: (x) => Math.abs(x) < 30,
    overhead: (x, z) => (z >= 40 && z <= 44 && x < 0 ? 2.1 : z >= 80 && z <= 84 ? 12 : Infinity),
    boxContact: () => null,
    ...over,
  };
}
const run = (b: BoatBody, seconds: number, c: { throttle: number; steer: number; handbrake?: boolean }, each?: () => void) => {
  for (let t = 0; t < seconds * 60; t++) { b.update(1 / 60, { throttle: c.throttle, steer: c.steer, handbrake: c.handbrake ?? false }); each?.(); }
};

test('E9 boat: full ahead settles at about 13 km/h in a straight line, and slows to a stop with the throttle off', () => {
  const b = new BoatBody(stubEnv());
  b.place(10, 0, 0);
  run(b, 20, { throttle: 1, steer: 0 });
  const top = b.vf;
  run(b, 10, { throttle: 1, steer: 0 });
  assert.ok(top > 3.4 && top < TAMBANG.maxSpeed && Math.abs(b.vf - top) < 0.01, `top speed ${top} (${(top * 3.6).toFixed(1)} km/h)`);
  assert.ok(Math.abs(b.x - 10) < 1e-6 && Math.abs(b.heading) < 1e-9, 'straight ahead');
  run(b, 30, { throttle: 0, steer: 0 });
  assert.ok(b.speed < 0.2, `drifted to ${b.speed}`);
  b.place(10, 0, 0);
  run(b, 10, { throttle: -1, steer: 0 });
  assert.ok(b.vf < 0 && b.vf >= -TAMBANG.maxReverse - 1e-6, `astern ${b.vf}`);
});

test('E9 boat: steers like the cars (right input turns right), and turns faster under way than at rest', () => {
  const b = new BoatBody(stubEnv());
  b.place(0, 0, 0);
  run(b, 1, { throttle: 0, steer: 1 });
  const atRest = -b.heading;
  b.place(0, 0, 0);
  run(b, 8, { throttle: 1, steer: 0 });
  const h0 = b.heading;
  run(b, 1, { throttle: 1, steer: 1 });
  assert.ok(b.heading < h0, 'positive steer turns toward -heading (right)');
  assert.ok(h0 - b.heading > atRest, `under way ${h0 - b.heading} > at rest ${atRest}`);
  assert.ok(atRest > 0, 'a tambang turns a little even at rest (the outboard swung)');
});

test('E9 boat: it cannot leave the water: driven at the bank it stops and slides along, every pose afloat', () => {
  const env = stubEnv(), b = new BoatBody(env);
  for (const steer of [-0.15, -0.05, 0.05, 0.15]) {
    b.place(0, -100, 0);
    let blocked = 0;
    run(b, 60, { throttle: 1, steer }, () => {
      assert.ok(b.canLie(b.x, b.z, b.heading), `pose ${b.x}, ${b.z}, ${b.heading} lies afloat`);
      if (b.blocked === 'bank') blocked++;
    });
    assert.ok(blocked > 0, `steer ${steer}: the bank was met`);
    assert.ok(Math.abs(b.x) < 30, 'still in the river');
  }
  // straight at the bank, full ahead for a minute: it does not climb out
  b.place(20, 0, Math.PI / 2);
  run(b, 60, { throttle: 1, steer: 0 });
  assert.equal(b.blocked, 'bank');
  assert.ok(b.x + TAMBANG.halfLen < 30 + 1e-6, `bow at ${b.x + TAMBANG.halfLen}`);
});

test('E9 boat: a low deck stops it, a high bridge it passes under; unloaded water and the edge of the map stop it', () => {
  const b = new BoatBody(stubEnv());
  b.place(-10, 20, 0);
  run(b, 20, { throttle: 1, steer: 0 });
  assert.equal(b.blocked, 'deck', 'the low deck (2.1 m) is under the 4.5 m headroom');
  assert.ok(b.z + TAMBANG.halfLen <= 40 + 1e-6, `bow ${b.z + TAMBANG.halfLen} short of the deck`);
  b.place(10, 60, 0);
  run(b, 20, { throttle: 1, steer: 0 });
  assert.ok(b.z > 90, `under the 12 m bridge (${b.z})`);
  for (const [hasData, why] of [[true, 'loading'], [false, 'edge']] as const) {
    const s = new BoatBody(stubEnv({ loaded: (_x, z) => z < 10, hasData: () => hasData }));
    s.place(0, 0, 0);
    run(s, 10, { throttle: 1, steer: 0 });
    assert.equal(s.blocked, why);
    assert.ok(s.z + TAMBANG.halfLen < 10, 'never onto ground not yet loaded');
  }
});

test('E9 boat: what boxContact reports (a post, another tambang) stops it', () => {
  const b = new BoatBody(stubEnv({ boxContact: (x, z, _fx, _fz, a) => (z + a > 30 && Math.abs(x) < 3 ? { px: 0, pz: -(z + a - 30), cx: 0, cz: 31 } : null) }));
  b.place(0, 0, 0);
  run(b, 20, { throttle: 1, steer: 0 });
  assert.equal(b.blocked, 'wall');
  assert.ok(b.z < 30, `stopped at ${b.z}`);
});

// ---- the rules
const J = (id: number, bank: number, x: number, z: number, name = `J${id}`): Jetty => ({ id, name, bank, dock: [x, z, 0], stand: [x + 3, 2, z] });
const SET = [J(1, 0, 0, 0), J(2, 1, 200, 0), J(3, 1, 0, 300), J(4, 1, 500, 500), J(5, 1, -400, 0), J(6, 0, 100, 100), J(7, 1, 2000, 0)];

test('E9 rules: the jetties across are the nearest CHOICES on the other bank within CROSS_MAX', () => {
  assert.equal(CHOICES, 3);
  assert.deepEqual(across(SET[0], SET).map((j) => j.id), [2, 3, 5]);
  assert.deepEqual(across(SET[1], SET).map((j) => j.id), [6, 1]);
  assert.ok(across(SET[6], SET).every((j) => Math.hypot(j.dock[0] - 2000, j.dock[1]) <= CROSS_MAX));
  assert.deepEqual(across(SET[6], SET), []);
});

test('E9 rules: passengers, fares and the HUD line', () => {
  const t = economy.ferry;
  assert.deepEqual(t, { perPassenger: 1.5, passengersMin: 1, passengersMax: 6 });
  assert.equal(fareFor(4, 1.5), 6);
  assert.equal(fareFor(3, 1.15), 3.5, 'to the 10 sen, as every fare');
  const lo = board(SET[0], SET, t, 0, 0)!, hi = board(SET[0], SET, t, 0.9999, 0.9999)!;
  assert.equal(lo.passengers, 1); assert.equal(lo.fare, 1.5); assert.equal(lo.to.id, 2);
  assert.equal(hi.passengers, 6); assert.equal(hi.fare, 9); assert.equal(hi.to.id, 5);
  for (let i = 0; i < 50; i++) {
    const c = board(SET[0], SET, t, i / 50, ((i * 7) % 50) / 50)!;
    assert.ok(c.passengers >= 1 && c.passengers <= 6 && c.to.bank === 1 && c.fare === fareFor(c.passengers, 1.5));
  }
  assert.equal(board(SET[6], SET, t, 0.5, 0.5), null, 'no jetty across within reach');
  assert.equal(crossingLine(hi), 'Tambang: 6 passengers to J5 · RM 9.00');
  assert.equal(crossingLine(lo), 'Tambang: 1 passenger to J2 · RM 1.50');
  assert.equal(crossingLine(null), 'Tambang: no passengers aboard');
});

test('E9 rules: alongside a jetty means near its mooring and nearly stopped; the nearest jetty; the hull gap', () => {
  assert.equal(alongside(0, DOCK_RANGE - 0.5, 0.5, SET)?.id, 1);
  assert.equal(alongside(0, DOCK_RANGE + 0.5, 0.5, SET), null);
  assert.equal(alongside(0, 2, DOCK_SPEED + 0.1, SET), null);
  assert.equal(nearestJetty(190, 5, SET)?.jetty.id, 2);
  assert.equal(hullGap(0, 0, 0, 0, 0), 0);
  assert.ok(Math.abs(hullGap(0, 0, 0, TAMBANG.halfWid + 2, 0) - 2) < 1e-9, 'beside the hull');
  assert.ok(Math.abs(hullGap(0, 0, Math.PI / 2, TAMBANG.halfLen + 1, 0) - 1) < 1e-9, 'off the bow, turned');
});

test('E9 rules: a bad jetty file gives no jetties', () => {
  assert.deepEqual(parseJetties(null), []);
  assert.deepEqual(parseJetties({ v: 2, jetties: SET }), []);
  assert.equal(parseJetties({ v: 1, jetties: [...SET, { id: 9, name: 'x', bank: 0, dock: [1, 2], stand: [1, 2, 3] }, { id: 10, name: 'y', bank: 3, dock: [1, 2, 3], stand: [1, 2, 3] }] }).length, SET.length);
});

// ---- the bundled jetties on the shipped river
const jetties = parseJetties(JSON.parse(readFileSync('src/play/jetties.json', 'utf8')));
const xs = jetties.map((j) => j.dock[0]), zs = jetties.map((j) => j.dock[1]);
const river = riverWorld(Math.min(...xs) - 500, Math.min(...zs) - 500, Math.max(...xs) + 500, Math.max(...zs) + 500);
const { world, boat } = river;

test('E9 jetties: the nine mapped ferry terminals, on both banks, each with a jetty across', () => {
  assert.equal(jetties.length, 9);
  assert.equal(new Set(jetties.map((j) => j.id)).size, 9);
  const banks = jetties.map((j) => j.bank);
  assert.ok(banks.includes(0) && banks.includes(1));
  for (const j of jetties) assert.ok(across(j, jetties).length > 0, `${j.name} has a jetty across`);
});

test('E9 jetties: every tambang lies free, with a clear lane ahead; every boarding place is on dry ground or a deck within reach', () => {
  for (const j of jetties) {
    const [x, z, h] = j.dock, s = Math.sin(h), c = Math.cos(h);
    assert.ok(boat.canLie(x, z, h, 0.5), `${j.name}: moored free`);
    for (let d = 1; d <= 16; d++) assert.ok(boat.canLie(x + s * d, z + c * d, h, 0.3), `${j.name}: open water ${d} m ahead`);
    const [sx, sy, sz] = j.stand, g = world.groundAt(sx, sz, 60);
    assert.ok(!world.inWater(sx, sz) || g.deck, `${j.name}: stand not in the water`);
    assert.ok(Math.abs(g.h - sy) < 0.05, `${j.name}: stand height ${sy} = ground ${g.h}`);
    const gap = hullGap(x, z, h, sx, sz);
    assert.ok(gap > 0.5 && gap < BOARD_RANGE, `${j.name}: ${gap.toFixed(2)} m from the hull`);
    assert.ok(!world.insideBuilding(sx, sz, sy + 0.1), `${j.name}: stand free`);
  }
});

test('E9 jetties: every crossing offered can be sailed over open water', () => {
  let n = 0;
  for (const f of jetties) for (const t of across(f, jetties)) {
    const r = waterRoute(f, t, (x, z) => river.open(x, z));
    assert.ok(r, `${f.name} -> ${t.name}`);
    n++;
  }
  assert.ok(n >= 20, `${n} crossings`);
});

test('E9 overhead: a low pier deck is under the headroom, the high bridge span is not', () => {
  // (deck segments over the water in the loaded chunks: the boat may pass under only those at least `headroom` up)
  let low = 0, high = 0;
  for (const c of (world as unknown as { chunks: Map<string, { decks: number[] }> }).chunks.values()) {
    const d = c.decks;
    for (let i = 0; i < d.length; i += 7) {
      const mx = (d[i] + d[i + 3]) / 2, mz = (d[i + 1] + d[i + 4]) / 2, h = (d[i + 2] + d[i + 5]) / 2;
      if (!world.inWater(mx, mz)) continue;
      const o = world.overhead(mx, mz);
      assert.ok(o <= h + 1e-6, `overhead ${o} at a deck of ${h}`);
      if (h < WATER_LEVEL + TAMBANG.headroom) { low++; assert.ok(!boat.canLie(mx, mz, 0), 'no hull under a low deck'); }
      else high++;
    }
  }
  assert.ok(low > 0 && high > 0, `${low} low and ${high} high deck segments over the water`);
});

test('E9 boat on the shipped river: a helmsman steering at random from every jetty never puts the tambang on land', () => {
  let rand = 12345;
  const r = () => ((rand = (rand * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  let blocked = 0;
  for (const j of jetties) {
    boat.place(j.dock[0], j.dock[1], j.dock[2]);
    let c = { throttle: 1, steer: 0, handbrake: false };
    for (let f = 0; f < 90 * 60; f++) {
      if (f % 60 === 0) c = { throttle: r() < 0.8 ? 1 : -1, steer: r() * 2 - 1, handbrake: r() < 0.05 };
      boat.update(1 / 60, c);
      if (boat.blocked) blocked++;
      if (f % 6 === 0) assert.ok(boat.canLie(boat.x, boat.z, boat.heading), `${j.name}: afloat at ${boat.x.toFixed(1)}, ${boat.z.toFixed(1)} after ${(f / 60).toFixed(1)} s`);
    }
  }
  assert.ok(blocked > 0, 'the banks were met');
});

test('E9 boat on the shipped river: Batu Jetty to Fort Margherita, steered along the water route, comes alongside', () => {
  const from = jetties.find((j) => j.name === 'Batu Jetty')!, to = jetties.find((j) => j.name === 'Fort Margherita Jetty')!;
  assert.ok(from && to && from.bank !== to.bank);
  const route = waterRoute(from, to, (x, z) => river.open(x, z))!;
  const pts: [number, number][] = [];
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
    for (let q = 1; q <= m; q++) pts.push([a[0] + ((b[0] - a[0]) * q) / m, a[1] + ((b[1] - a[1]) * q) / m]);
  }
  boat.place(from.dock[0], from.dock[1], from.dock[2]);
  let i = 0, t = 0;
  for (; t < 300 && alongside(boat.x, boat.z, boat.speed, jetties) !== to; t += 1 / 60) {
    while (i < pts.length - 1 && Math.hypot(pts[i][0] - boat.x, pts[i][1] - boat.z) < 7) i++;
    const left = Math.hypot(to.dock[0] - boat.x, to.dock[1] - boat.z);
    const err = Math.atan2(Math.sin(Math.atan2(pts[i][0] - boat.x, pts[i][1] - boat.z) - boat.heading), Math.cos(Math.atan2(pts[i][0] - boat.x, pts[i][1] - boat.z) - boat.heading));
    const want = left < 25 ? Math.max(0.6, left / 10) : 9;
    boat.update(1 / 60, { throttle: boat.vf < want ? 1 : boat.vf > want + 0.5 ? -1 : 0, steer: Math.max(-1, Math.min(1, -err * 2.5)), handbrake: false });
  }
  assert.equal(alongside(boat.x, boat.z, boat.speed, jetties), to, `alongside after ${t.toFixed(0)} s`);
  assert.ok(t > 40 && t < 120, `${t.toFixed(0)} s for about 220 m`);
});
