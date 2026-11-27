// P1 (PLAN_SOUTH.md, "No hitches"): the chunk worker's message format and the vehicle sub-step cap (node --test).
// The worker itself runs in the browser (tools/dev/worker-compare.ts compares its chunks with the main thread's).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { serializeObjects, deserializeObjects } from '../../src/world/worker/serialize.ts';
import type { MaterialSource } from '../../src/world/worker/serialize.ts';
import { workerEnabled } from '../../src/world/worker/ChunkWorkerClient.ts';
import { patchChunkData, fingerprint } from '../../src/world/worker/chunkData.ts';
import { CAR, NEUTRAL, VehicleBody } from '../../src/vehicle/VehiclePhysics.ts';
import type { VehicleEnv } from '../../src/vehicle/VehiclePhysics.ts';
import { GeoBuf } from '../../src/world/Materials.ts';
import { HeightMap } from '../../src/world/HeightMap.ts';
import { CollisionWorld } from '../../src/world/CollisionWorld.ts';
import { buildRoads } from '../../src/world/RoadBuilder.ts';
import type { BuildContext } from '../../src/world/ChunkManager.ts';
import type { ChunkData, Manifest } from '../../src/world/types.ts';
import { QUALITY } from '../../src/ui/GraphicsSettings.ts';

/** A stand-in material named like the worker's placeholders. */
const key = (k: string) => { const m = new THREE.Material(); m.userData.k3dKey = k; return m; };

test('worker: off under node (no Worker), so unit tests and tools build on the main thread', () => {
  assert.equal(workerEnabled(), false);
});

test('worker: a mesh tree survives the trip (attributes moved, not copied; materials by name; shared geometry sent once)', () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  g.setAttribute('sig', new THREE.Float32BufferAttribute([2, 1, 2, 1, 2, 1], 2));
  g.setIndex([0, 1, 2]);
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, key('roads.2'));
  mesh.renderOrder = 3; mesh.castShadow = true; mesh.name = 'hero-near-props'; mesh.userData.noAO = true;
  mesh.position.set(1, 2, 3);
  const tpl = new THREE.BoxGeometry(1, 1, 1);
  const inst = new THREE.InstancedMesh(tpl, key('crown'), 2);
  inst.userData.sharedGeometry = true;
  inst.setMatrixAt(1, new THREE.Matrix4().makeTranslation(5, 0, 0));
  inst.setColorAt(0, new THREE.Color(1, 0, 0));
  inst.computeBoundingSphere();
  const group = new THREE.Group();
  group.add(mesh);
  const ids = new WeakMap<THREE.BufferGeometry, number>(), sent = new Set<number>(), next = { id: 1 };
  const transfer: Transferable[] = [];
  const s = serializeObjects([group, inst], transfer, ids, sent, next);
  // position, sig, index of the mesh; the template's copies; instance matrix and colours
  assert.ok(transfer.length >= 5, `transfers ${transfer.length}`);
  const used: string[] = [];
  const src: MaterialSource = { shared: (k) => { used.push(k); return new THREE.MeshBasicMaterial({ name: k }); }, terrain: () => new THREE.MeshBasicMaterial(), labels: () => new THREE.MeshBasicMaterial() };
  const [g2, i2] = deserializeObjects(structuredClone(s), src) as [THREE.Group, THREE.InstancedMesh];
  const m2 = g2.children[0] as THREE.Mesh;
  assert.deepEqual(used, ['roads.2', 'crown']);
  assert.equal(m2.name, 'hero-near-props');
  assert.equal(m2.renderOrder, 3);
  assert.equal(m2.castShadow, true);
  assert.equal(m2.userData.noAO, true);
  assert.deepEqual(m2.position.toArray(), [1, 2, 3]);
  assert.deepEqual([...(m2.geometry.attributes.sig.array as Float32Array)], [2, 1, 2, 1, 2, 1]);
  assert.deepEqual([...m2.geometry.index!.array], [0, 1, 2]);
  assert.ok(m2.geometry.boundingSphere && Math.abs(m2.geometry.boundingSphere.radius - g.boundingSphere!.radius) < 1e-6);
  assert.equal(i2.count, 2);
  assert.equal(i2.instanceMatrix.array[16 + 12], 5);
  assert.equal(i2.instanceColor!.array[0], 1);
  // The template stays usable in the worker (it was copied), and the second build only names it.
  assert.equal(tpl.attributes.position.count, 24);
  const again = serializeObjects([inst], [], ids, sent, next);
  assert.equal(again.geos[0].known, true);
  assert.equal(again.geos[0].attrs.length, 0);
  const [i3] = deserializeObjects(again, src) as [THREE.InstancedMesh];
  assert.equal(i3.geometry, i2.geometry, 'one main-thread copy of a shared template');
});

test('worker: a builder material without a placeholder name is refused (the chunk then builds on the main thread)', () => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial());
  assert.throws(() => serializeObjects([m], [], new WeakMap(), new Set(), { id: 1 }), /material without a key/);
});

test('worker: real chunk geometry (the roads stage) round-trips unchanged', () => {
  const DATA = 'public/data/kuching';
  const man = JSON.parse(readFileSync(`${DATA}/manifest.json`, 'utf8')) as Manifest;
  const hb = readFileSync(`${DATA}/${man.height.file}`);
  const height = new HeightMap(man.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
  const collision = new CollisionWorld(height);
  const data = JSON.parse(readFileSync(`${DATA}/chunks/0_0.json`, 'utf8')) as ChunkData;
  collision.addChunk(data);
  const mats = new Proxy({}, { get: (_t, p) => (p === 'roads' ? [0, 1, 2, 3].map((i) => key(`roads.${i}`)) : key(String(p))) });
  const ctx = { height, collision, mats, landmarks: { replacesBuilding: () => false, replacesRoadStructure: () => false }, places: null, quality: QUALITY.low, detail: 'high' } as unknown as BuildContext;
  const run = <T>(it: Generator<void, T>): T => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
  const roads = run(buildRoads(data, ctx, new GeoBuf()));
  const objs: THREE.Object3D[] = roads.groups.filter(Boolean).map((geo, i) => new THREE.Mesh(geo!, ctx.mats.roads[i]));

  const before = objs.map((o) => { const g = (o as THREE.Mesh).geometry; return Object.fromEntries(Object.entries(g.attributes).map(([n, a]) => [n, Array.from((a as THREE.BufferAttribute).array.slice(0, 64))])); });
  const counts = objs.map((o) => (o as THREE.Mesh).geometry.attributes.position.count);
  const s = serializeObjects(objs, [], new WeakMap(), new Set(), { id: 1 });
  const back = deserializeObjects(structuredClone(s), { shared: (k) => new THREE.MeshBasicMaterial({ name: k }), terrain: () => new THREE.MeshBasicMaterial(), labels: () => new THREE.MeshBasicMaterial() });
  assert.ok(objs.length >= 2, `${objs.length} meshes`);
  assert.deepEqual(back.map((o) => (o as THREE.Mesh).geometry.attributes.position.count), counts);
  assert.deepEqual(back.map((o) => { const g = (o as THREE.Mesh).geometry; return Object.fromEntries(Object.entries(g.attributes).map(([n, a]) => [n, Array.from((a as THREE.BufferAttribute).array.slice(0, 64))])); }), before);
});

/** A flat open world for the car. */
const flat: VehicleEnv = {
  ground: () => ({ h: 0, deck: false }), loaded: () => true, hasData: () => true, water: () => false, boxContact: () => null,
  road: (x, z) => ({ id: 1, name: 'Test Road', type: 'residential', width: 6, dist: Math.abs(x), x: 0, z, dx: 0, dz: 1, oneWay: false, bridge: false }),
};

test('physics: a parked car with no input takes one sub-step a frame, a long frame at most six', () => {
  const car = new VehicleBody(flat);
  car.place(0, 0, 0);
  // count the sub-steps (VehicleBody.step) of each update
  const proto = car as unknown as { step(dt: number, c: unknown): void };
  const step = proto.step.bind(car);
  let steps = 0;
  proto.step = (dt, c) => { steps++; step(dt, c); };
  for (let i = 0; i < 30; i++) car.update(1 / 60, NEUTRAL); // settle
  steps = 0;
  car.update(0.1, NEUTRAL);
  assert.equal(steps, 1, 'parked, 100 ms frame');
  steps = 0;
  car.update(0.1, { ...NEUTRAL, throttle: 1 });
  assert.equal(steps, 6, 'driving, 100 ms frame: six stretched steps instead of twelve');
  steps = 0;
  car.update(1 / 30, { ...NEUTRAL, throttle: 1 });
  assert.equal(steps, 4, '33 ms frame keeps its four 1/120 s steps');
  steps = 0;
  car.update(0.05, { ...NEUTRAL, throttle: 1 });
  assert.equal(steps, 6, '50 ms frame keeps its six 1/120 s steps');
  // at 40 m/s a 100 ms hitch is covered in steps of at most 0.4 m (10), not six of 0.67 m
  car.vf = 40;
  steps = 0;
  car.update(0.1, { ...NEUTRAL, throttle: 1 });
  assert.equal(steps, 10, 'fast, 100 ms frame');
  assert.ok(car.vf > 0 && CAR.maxSubstep === 1 / 120);
});

test('worker: the chunk-data fingerprint changes with any correction (a correction missing in the worker is caught)', () => {
  const raw = readFileSync('public/data/kuching/chunks/0_0.json', 'utf8');
  const a = JSON.parse(raw) as ChunkData, b = JSON.parse(raw) as ChunkData;
  patchChunkData(a); patchChunkData(b);
  assert.equal(fingerprint(a), fingerprint(b), 'same data, same corrections');
  b.buildings.pop();
  assert.notEqual(fingerprint(a), fingerprint(b), 'a dropped building');
  const c = JSON.parse(raw) as ChunkData;
  patchChunkData(c);
  c.roads[0].w = (c.roads[0].w ?? 0) + 50;
  assert.notEqual(fingerprint(a), fingerprint(c), 'a changed road width');
});
