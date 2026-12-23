// PLAN_N3.md N3-M4: kerbs and drains felt through the wheels (node --test): the profile, where it applies on the real
// roads, and that the driving, collisions and damage are the same with it on or off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHUNK_SIZE, QUANT } from '../../src/world/config.ts';
import { ROAD_TYPES } from '../../src/world/types.ts';
import type { ChunkData } from '../../src/world/types.ts';
import { EDGE_REACH, KERB_H } from '../../src/world/StreetEdges.ts';
import { KERB_REACH, KerbField, PROFILE, profileAt } from '../../src/vehicle/kerbs.ts';
import { roadPieces } from '../../src/vehicle/RoadQuery.ts';
import { NEUTRAL, VEHICLE_SPECS, VehicleBody } from '../../src/vehicle/VehiclePhysics.ts';
import type { Controls, DriveKind, VehicleEnv } from '../../src/vehicle/VehiclePhysics.ts';
import { parseFlags } from '../../src/flags.ts';

const D = 'public/data/kuching/chunks/';
const chunks = new Map<string, ChunkData>();
for (const k of ['3_0', '4_0', '3_1', '4_1', '5_1', '-7_3', '-6_3', '-7_4', '-6_4']) chunks.set(k, JSON.parse(readFileSync(`${D}${k}.json`, 'utf8')) as ChunkData);
const dataAt = (cx: number, cz: number) => chunks.get(`${cx}_${cz}`);

test('the profile is the one StreetEdges draws: its kerb height and its reach', () => {
  assert.equal(Math.max(...PROFILE.big.filter((_, i) => i % 2)), KERB_H);
  assert.equal(profileAt('big', 0.16), 0.13 - (0.012 * 0.1) / 1.64);
  for (const [edge, type] of [['big', 'primary'], ['tertiary', 'tertiary'], ['small', 'residential'], ['kerb', 'service']] as const) {
    const reach = EDGE_REACH[type]!;
    assert.ok(profileAt(edge, reach) > 0, `${edge} reaches ${reach} m`);
    assert.equal(profileAt(edge, reach + 0.2), 0);
    assert.equal(profileAt(edge, -0.1), 0);
  }
  assert.equal(profileAt('big', 2.1), 0, 'the drain behind the footpath');
  assert.equal(profileAt('small', 0.45), 0, 'the drain at the road edge');
  assert.equal(PROFILE.big[PROFILE.big.length - 2], KERB_REACH);
});

test('on the real roads: flat on every carriageway (junction mouths too), a step beside most of them', () => {
  const field = new KerbField(dataAt);
  let on = 0, beside = 0, stepped = 0;
  for (const d of chunks.values()) for (const r of d.roads) {
    const type = ROAD_TYPES[r.t];
    if (!(type in EDGE_REACH) || r.f & 3) continue;
    const ox = d.cx * CHUNK_SIZE, oz = d.cz * CHUNK_SIZE;
    for (let i = 2; i < r.p.length; i += 2) {
      const ax = ox + r.p[i - 2] / QUANT, az = oz + r.p[i - 1] / QUANT, dx = ox + r.p[i] / QUANT - ax, dz = oz + r.p[i + 1] / QUANT - az, l = Math.hypot(dx, dz);
      if (l < 6) continue;
      const mx = ax + dx / 2, mz = az + dz / 2, half0 = r.w / QUANT / 2;
      for (const o of [-0.8, 0, 0.8]) { on++; assert.equal(field.height(mx + (dz / l) * half0 * o, mz - (dx / l) * half0 * o), 0); }
      for (const s of [-1, 1]) { beside++; if (field.height(mx + (dz / l) * (half0 + 0.08) * s, mz - (dx / l) * (half0 + 0.08) * s) > 0.05) stepped++; }
    }
  }
  assert.ok(on > 1000, `${on} points`);
  assert.ok(stepped / beside > 0.75, `${stepped} of ${beside} road sides have a kerb`);
});

test('no kerb runs across the end of a way, and the pieces are gathered only as the vehicle moves', () => {
  const field = new KerbField((cx, cz) => (cx === 0 && cz === 0 ? ({ cx: 0, cz: 0, roads: [{ id: 1, t: ROAD_TYPES.indexOf('primary'), f: 0, w: 8 * QUANT, p: [50 * QUANT, 50 * QUANT, 50 * QUANT, 90 * QUANT] }], buildings: [], shore: [], names: [] } as never) : undefined));
  for (let z = 70; z < 100; z += 0.1) assert.equal(field.height(50, z), 0, `at the end, ${z.toFixed(1)}`);
  assert.ok(field.height(54.1, 70) > 0.12 && field.height(45.9, 70) > 0.12, 'both sides');
  assert.ok(field.gathered < 12, `${field.gathered} look-ups for 300 questions`);
});

/** A primary road along z, 8 m wide, with its street edges; `kerb` off gives the flat world of before. */
const world = (kerb: boolean): VehicleEnv => ({
  ground: () => ({ h: 0, deck: false }), loaded: () => true, hasData: () => true, water: () => false, boxContact: () => null,
  road: (x, z) => ({ id: 1, name: 'T', type: 'primary', width: 8, dist: Math.abs(x), x: 0, z, dx: 0, dz: 1, oneWay: false, bridge: false }),
  ...(kerb ? { kerb: (x: number) => profileAt('big', Math.abs(x) - 4) } : {}),
});
const run = (kind: DriveKind, kerb: boolean, fps: number, seconds: number, c: (t: number) => Partial<Controls>, each?: (b: VehicleBody) => void) => {
  const b = new VehicleBody(world(kerb), VEHICLE_SPECS[kind]);
  b.place(0, 0, 0);
  for (let i = 0; i < seconds * fps; i++) { b.update(1 / fps, { ...NEUTRAL, ...c(i / fps) }); each?.(b); }
  return b;
};
/** Off the road over the kerb, along the footpath and back, weaving. */
const weave = (t: number): Partial<Controls> => ({ throttle: t < 14 ? 0.7 : -0.4, steer: Math.sin(t * 1.1) * 0.8 });

test('every vehicle over kerbs and drains: the driving is exactly the same, no blow and nothing to damage a load', () => {
  for (const kind of Object.keys(VEHICLE_SPECS) as DriveKind[]) {
    let bumps = 0, impact = 0, up = 0;
    const a = run(kind, true, 60, 18, weave, (b) => { if (b.bump > 0.5) bumps++; impact = Math.max(impact, b.impact); up = Math.max(up, Math.abs(b.kerbY)); }), b = run(kind, false, 60, 18, weave);
    assert.deepEqual([a.x, a.y, a.z, a.heading, a.vf, a.vl, a.pitch, a.roll, a.odometer], [b.x, b.y, b.z, b.heading, b.vf, b.vl, b.pitch, b.roll, b.odometer], kind);
    assert.ok(bumps > 3, `${kind} felt ${bumps} bumps`);
    assert.equal(impact, 0, `${kind}: no collision`);
    assert.ok(up > 0.05 && up < 0.22, `${kind} rode up ${up.toFixed(3)} m`);
    assert.equal(b.kerbY + b.kerbPitch + b.kerbRoll + b.bump, 0);
  }
});

test('up a kerb head on: nose up, then the whole car stands on the footpath, still; the same at 20 and 144 fps', () => {
  const side = (fps: number) => {
    const b = new VehicleBody({ ...world(true), kerb: (x: number) => (x < 4 ? 0 : x > 4.16 ? 0.13 : ((x - 4) / 0.16) * 0.13) });
    b.place(-4, 0, Math.PI / 2);
    let nose = 0, thump = 0;
    for (let i = 0; i < 6 * fps; i++) { b.update(1 / fps, { ...NEUTRAL, throttle: i < 2 * fps ? 0.6 : 0, handbrake: i > 3 * fps }); nose = Math.max(nose, b.kerbPitch); thump = Math.max(thump, b.bump); }
    return { b, nose, thump };
  };
  for (const fps of [20, 60, 144]) {
    const { b, nose, thump } = side(fps);
    assert.ok(nose > 0.03 && nose < 0.12, `${fps} fps: nose up ${nose.toFixed(3)} rad`);
    assert.ok(thump > 0.5, `${fps} fps: a thump of ${thump.toFixed(1)} m/s`);
    assert.ok(Math.abs(b.kerbY - 0.13) < 1e-3 && Math.abs(b.kerbPitch) < 1e-3, `${fps} fps: settled at ${b.kerbY.toFixed(3)}`);
  }
});

test('put down on a footpath it stands on it at once, without a bump', () => {
  const b = new VehicleBody(world(true));
  b.place(5.2, 0, 0);
  assert.ok(b.kerbY > 0.03);
  b.update(1 / 60, NEUTRAL);
  assert.equal(b.bump, 0);
});

test('roadPieces: the ways round a point, their ends marked; the flag turns it all off', () => {
  const near = roadPieces(dataAt, 1075, 239, 9);
  assert.ok(near.length > 0 && near.every((p) => p.half > 0));
  assert.equal(parseFlags('').kerbbump, true);
  assert.equal(parseFlags('?kerbbump=0').kerbbump, false);
});
