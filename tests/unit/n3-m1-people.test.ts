// PLAN_N3.md N3-M1: people where the player looks (node --test), on the real chunk data and collision: walks round the
// goods of a five-foot way, along India Street, in the streets the player can see, and more traffic by a main road.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// (the hand-built streets are laid as in a browser: their flags are read once, from `location`)
(globalThis as { location?: { search: string } }).location = { search: '' };
const { HeightMap } = await import('../../src/world/HeightMap.ts');
const { CollisionWorld } = await import('../../src/world/CollisionWorld.ts');
const { patchChunkData } = await import('../../src/world/worker/chunkData.ts');
const { INDIA_NORTH, indiaPosts, indiaStalls } = await import('../../src/world/district/indiaStreet.ts');
const { ARCADE_DEPTH } = await import('../../src/world/arch/frontage.ts');
const { LANE_STEP, LEDGE, SIDESTEP, arcadeLane, indiaLanes } = await import('../../src/life/lanes.ts');
const { Walkers } = await import('../../src/life/walkers.ts');
const { Traffic, rng } = await import('../../src/life/traffic.ts');
const { RouteGraph } = await import('../../src/ui/Router.ts');
const { parseFlags } = await import('../../src/flags.ts');
import type { ChunkData } from '../../src/world/types.ts';
import type { WalkOptions, WalkerHost } from '../../src/life/walkers.ts';

const D = 'public/data/kuching/';
const man = JSON.parse(readFileSync(D + 'manifest.json', 'utf8'));
const hb = readFileSync(D + man.height.file);
const height = new HeightMap(man.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
const cw = new CollisionWorld(height);
const chunks = new Map<string, ChunkData>();
for (const k of ['-1_-1', '-2_-1', '0_-1', '-1_0', '0_0', '1_-1', '1_0', '-1_-2', '-2_0']) {
  const d = JSON.parse(readFileSync(`${D}chunks/${k}.json`, 'utf8')) as ChunkData;
  patchChunkData(d); chunks.set(k, d); cw.addChunk(d);
}
const clear = (x: number, z: number, y: number) => {
  if (!cw.isLoaded(x, z) || cw.inWater(x, z) || cw.insideBuilding(x, z, y)) return false;
  const [rx, rz] = cw.resolve(x, z, 0.32, y);
  return Math.abs(rx - x) + Math.abs(rz - z) < 0.02;
};
const open = (fx: number, fz: number, x: number, z: number, y: number) => { const e = cw.groundAt(fx, fz, y + 2).h + 1.6; return cw.rayWalls(fx, e, fz, (x - fx) * 0.98, y + 1.4 - e, (z - fz) * 0.98) >= 1; };
const host = (yaw = 0): WalkerHost => ({
  chunk: (cx, cz) => chunks.get(`${cx}_${cz}`),
  ground: (x, z, y) => cw.groundAt(x, z, y).h,
  clear,
  view: (fx, fz, x, z, y) => ({ open: open(fx, fz, x, z, y), onScreen: (-Math.sin(yaw) * (x - fx) - Math.cos(yaw) * (z - fz)) / (Math.hypot(x - fx, z - fz) || 1) > 0.73 }),
});
const OPT: WalkOptions = { want: 22, rMin: 14, rMax: 75, far: 95 };
const crowd = (fx: number, fz: number, peopled: boolean, seed = 3, seconds = 40, yaw = 0) => {
  const w = new Walkers(host(yaw), rng(seed));
  w.peopled = peopled;
  for (let i = 0; i < 80 + seconds * 20; i++) w.update(0.05, fx, fz, OPT, 1e9, 1e9, i < 80);
  return w;
};

test('a five-foot way: the walk steps round a table and a column, and ends where nothing can pass', () => {
  // along +x, the street towards -z; a table from x = 10 to 12 reaching from the shopfront to 0.95 m behind the street face
  const at = (blocked: (x: number, d: number) => boolean) => arcadeLane(0, 0, 1, 0, 0, -1, 40, (x, z) => !blocked(x, z), 9);
  const table = at((x, d) => x > 9.7 && x < 12.3 && d > 0.95 - 0.32)!;
  assert.ok(table[0] >= 12.3 && table.length / 2 > 20, 'no room beside a table that leaves 0.63 m: the longer walk, beyond it');
  assert.equal(at((x) => x % 8 < 1), null, 'nothing long enough between blocks 8 m apart');
  const passed = at((x, d) => x > 9.7 && x < 12.3 && d > 1.4 - 0.32)!;
  assert.equal(passed.length / 2, 39, 'one walk from end to end');
  for (let i = 2; i < passed.length; i += 2) {
    assert.ok(Math.abs(passed[i] - passed[i - 2] - LANE_STEP) < 1e-9 && Math.abs(passed[i + 1] - passed[i - 1]) <= SIDESTEP + 1e-9, 'small steps');
    assert.ok(passed[i + 1] > 0.3 && passed[i + 1] < ARCADE_DEPTH - 0.3, 'inside the five-foot way');
  }
});

test('the ledge in front of the columns is a walk of its own, on the street side, and steps out no further than 0.7 m', () => {
  const lane = arcadeLane(0, 0, 1, 0, 0, -1, 40, (x, z) => !(x > 9 && x < 11 && z > -0.5), 9, LEDGE)!;
  assert.equal(lane.length / 2, 39);
  for (let i = 0; i < lane.length; i += 2) assert.ok(lane[i + 1] <= -0.45 && lane[i + 1] >= -0.7);
});

test('India Street: walks on both sides of the canopy columns, clear of them and of the stalls, along the whole street', () => {
  assert.deepEqual(indiaLanes(0, 0), []);
  const lanes = indiaLanes(-1, -1);
  assert.equal(lanes.length, 6);
  const [w, , e] = INDIA_NORTH, long = Math.hypot(e[0] - w[0], e[1] - w[1]);
  for (const l of lanes) {
    let far = 0;
    for (let i = 0; i < l.length; i += 2) {
      far = Math.max(far, Math.hypot(l[i] - l[0], l[i + 1] - l[1]));
      for (const p of indiaPosts()) assert.ok(Math.hypot(p.x - l[i], p.z - l[i + 1]) > 0.55, 'clear of the columns');
      for (const s of indiaStalls()) {
        const dx = l[i] - s.x, dz = l[i + 1] - s.z, a = Math.abs(dx * s.tx + dz * s.tz), b = Math.abs(dx * s.tz - dz * s.tx);
        assert.ok(a > 1.0 || b > 0.7, 'clear of the stalls');
      }
    }
    assert.ok(far > long * 0.95, `${far.toFixed(0)} of ${long.toFixed(0)} m`);
  }
  // (tour view 04, looking the way it looks)
  const street = [1, 2, 3, 4].map((seed) => crowd(-134.1, -110.1, true, seed, 40, -0.219).list.filter((p) => !p.arcade && cw.isLoaded(p.x, p.z) && lanes.some((l) => { for (let i = 0; i < l.length; i += 2) if (Math.hypot(l[i] - p.x, l[i + 1] - p.z) < 1.7) return true; return false; })).length);
  assert.ok(street.reduce((a, b) => a + b, 0) >= 4 * street.length, `${street} people in the street`);
});

test('the same number of people, more of them where the player can see them; nobody inside a wall, on the river or in the road', () => {
  const places: [number, number][] = [[-188.9, -202], [285.5, -8.9], [-134.1, -110.1], [-45.8, -222.4], [274.4, -38.7]];
  let before = 0, now = 0;
  for (const [x, z] of places) for (const seed of [1, 2]) {
    const seen = (w: InstanceType<typeof Walkers>) => w.list.filter((p) => Math.hypot(p.x - x, p.z - z) < 60 && open(x, z, p.x, p.z, p.y)).length;
    const old = crowd(x, z, false, seed), neu = crowd(x, z, true, seed);
    assert.ok(neu.list.length <= OPT.want && neu.list.length >= OPT.want - 3, `${neu.list.length} walkers`);
    before += seen(old); now += seen(neu);
    for (const p of neu.list) assert.ok(!cw.insideBuilding(p.x, p.z, p.y + 0.5) && !cw.inWater(p.x, p.z), `at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  }
  assert.ok(now > before * 1.25, `${now} in sight, ${before} before`);
});

test('nobody walks or stands on the median of a dual carriageway (tour view 12); Main Bazaar, a single one-way road, has people on both sides', () => {
  for (const [cx, cz] of [[-2, 5], [-2, 4], [-1, 5], [-2, 6], [-1, 4], [-1, 6]]) {
    const k = `${cx}_${cz}`;
    if (chunks.has(k)) continue;
    const d = JSON.parse(readFileSync(`${D}chunks/${k}.json`, 'utf8')) as ChunkData;
    patchChunkData(d); chunks.set(k, d); cw.addChunk(d);
  }
  // (between the two carriageways of Jalan Tun Abang Haji Openg: a main road close by on both sides)
  const sides = (x: number, z: number) => {
    let left = false, right = false, own = false; // (own: on a side road or a path that crosses there)
    for (const d of chunks.values()) for (const r of d.roads) {
      const main = r.t <= 4 && !!(r.f & 8);
      for (let i = 2; i < r.p.length; i += 2) {
        const ax = d.cx * 256 + r.p[i - 2] / 100 - x, az = d.cz * 256 + r.p[i - 1] / 100 - z, vx = (r.p[i] - r.p[i - 2]) / 100, vz = (r.p[i + 1] - r.p[i - 1]) / 100;
        const t = -(ax * vx + az * vz) / (vx * vx + vz * vz || 1);
        if (t < 0 || t > 1 || Math.hypot(ax + vx * t, az + vz * t) > 14) continue;
        if (!main) { if (Math.hypot(ax + vx * t, az + vz * t) < r.w / 200 + 2) own = true; } else if (ax + vx * t < 0) left = true; else right = true;
      }
    }
    return left && right && !own;
  };
  for (const seed of [1, 2, 3, 4]) for (const p of crowd(-321, 1290, true, seed).list) assert.ok(!sides(p.x, p.z), `on the median at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  // (Main Bazaar's right-hand footpath, by the river)
  const right = [1, 2, 3, 4].flatMap((seed) => crowd(285.5, -8.9, true, seed).list).filter((p) => !p.arcade);
  assert.ok(right.length > 10);
});

test('nobody appears in plain view near the player once the streets are full', () => {
  const x = -45.8, z = -222.4, h = host(), w = new Walkers(h, rng(8));
  w.peopled = true;
  for (let i = 0; i < 80; i++) w.update(0.05, x, z, OPT, 1e9, 1e9, true);
  let known = new Set(w.list.map((p) => p.id)), came = 0;
  for (let i = 0; i < 6000; i++) {
    if (i % 200 === 0) w.list.length = Math.min(w.list.length, 12); // (some leave)
    w.update(0.05, x, z, OPT, 1e9, 1e9);
    for (const p of w.list) if (!known.has(p.id)) {
      came++;
      const v = h.view!(x, z, p.x, p.z, p.y);
      assert.ok(!(v.open && v.onScreen && Math.hypot(p.x - x, p.z - z) < OPT.rMax * 0.5 - 0.5), 'popped up in view');
    }
    known = new Set(w.list.map((p) => p.id));
  }
  assert.ok(came > 50, `${came} came`);
});

test('walking through the old town: more people ahead than before, and no fewer behind when the player turns round', () => {
  const g = new RouteGraph(JSON.parse(readFileSync(D + 'drive-graph.json', 'utf8')));
  const stroll = (peopled: boolean, o: WalkOptions) => {
    let ahead = 0, back = 0, n = 0;
    for (const [ax, az, bx, bz, seed] of [[285.5, -8.9, 166.4, 28.4, 1], [166.4, 28.4, -134.1, -110.1, 2], [-45.8, -222.4, 285.5, -8.9, 3]]) {
      const p = g.route(ax, az, bx, bz, { maxSnapStart: 120, maxSnap: 120 })!.points;
      let yaw = 0, x = p[0], z = p[1], i = 2;
      const w = new Walkers({ ...host(), view: (fx, fz, px, pz, y) => host(yaw).view!(fx, fz, px, pz, y) }, rng(seed));
      w.peopled = peopled;
      const seen = (turn: number) => { const h = host(yaw + turn); return w.list.filter((q) => { const v = h.view!(x, z, q.x, q.z, q.y); return v.open && v.onScreen && Math.hypot(q.x - x, q.z - z) < 60; }).length; };
      for (let s = 0; s < 4000 && i < p.length; s++) {
        const dx = p[i] - x, dz = p[i + 1] - z, l = Math.hypot(dx, dz), step = 1.7 * 0.05;
        if (l <= step) { x = p[i]; z = p[i + 1]; i += 2; } else { x += (dx / l) * step; z += (dz / l) * step; yaw = Math.atan2(-dx, -dz); }
        w.update(0.05, x, z, o, 1e9, 1e9, s < 80);
        if (s > 200 && s % 20 === 0) { n++; ahead += seen(0); back += seen(Math.PI); }
      }
    }
    return { ahead: ahead / n, back: back / n };
  };
  for (const o of [OPT, { want: 9, rMin: 12, rMax: 55, far: 72 }]) {
    const old = stroll(false, o), now = stroll(true, o);
    assert.ok(now.ahead > old.ahead * 1.4, `${o.want} walkers, ahead: ${now.ahead.toFixed(1)}, ${old.ahead.toFixed(1)} before`);
    assert.ok(now.back > old.back * 0.85, `behind: ${now.back.toFixed(1)}, ${old.back.toFixed(1)} before`);
  }
});

test('by a main road the same number of vehicles is nearer (tour view 12), fewer on Low; elsewhere nothing changes', () => {
  const g = new RouteGraph(JSON.parse(readFileSync(D + 'drive-graph.json', 'utf8')));
  const flat = { ground: () => 0, loaded: () => true, width: () => null, signal: () => false } as const;
  const run = (fx: number, fz: number, want: number, rMax: number, far: number, busy: number | undefined, seed: number) => {
    const t = new Traffic(g, flat, seed), o = { want, rMin: 55, rMax, far, kinds: [6, 6, 4, 8, 1, 3], tints: 8, busy };
    let seen = 0, n = 0;
    for (let i = 0; i < 2400; i++) {
      t.update(0.05, fx, fz, o, [], i < 80);
      if (i > 400 && i % 40 === 0) { n++; for (const v of t.vehicles) if (v.z < fz === false && Math.hypot(v.x - fx, v.z - fz) < 130 && Math.abs(Math.atan2(v.x - fx, v.z - fz)) < 0.75) seen++; }
    }
    return { seen: seen / n, count: t.vehicles.length, at: t.vehicles.map((v) => [v.x, v.z]) };
  };
  const mean = (want: number, rMax: number, far: number, busy?: number) => [1, 2, 3].reduce((s, k) => s + run(-321, 1290, want, rMax, far, busy, k).seen, 0) / 3;
  const old = mean(18, 190, 245), now = mean(18, 190, 245, 0.7), low = mean(8, 130, 175, 0.8);
  assert.ok(now >= 4 && now > old * 1.3, `${now.toFixed(1)} in view, ${old.toFixed(1)} before`);
  assert.ok(low < now, `Low ${low.toFixed(1)}`);
  assert.ok(run(-321, 1290, 18, 190, 245, 0.7, 1).count <= 18);
  // (Jalan Nanas Barat, a suburb: no main road within reach)
  assert.deepEqual(run(-1610, 1003, 18, 190, 245, 0.7, 2).at, run(-1610, 1003, 18, 190, 245, undefined, 2).at);
});

test('flags `people`, `busyroads`, `jobpeople`: on by default, each off with =0', () => {
  for (const f of ['people', 'busyroads', 'jobpeople'] as const) {
    assert.equal(parseFlags('')[f], true);
    assert.equal(parseFlags(`?${f}=0`)[f], false);
    assert.equal(parseFlags(`?${f}=0`).dodge, true);
    assert.equal(parseFlags('', false)[f], false);
  }
});
