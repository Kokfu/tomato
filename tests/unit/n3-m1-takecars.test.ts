// PLAN_N3.md N3-M1 (flag `takecars`): the parked cars of the hand-built streets as one shared list, on the real builders and
// chunk data: every car drawn is in the list and has its wall; taking one takes out its own triangles and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
(globalThis as any).location = { search: '' };
const ctx2d: any = new Proxy({}, {
  get: (t: any, k) => (k in t ? t[k] : k === 'measureText' ? (s: string) => ({ width: 10 * String(s).length, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }) : () => ctx2d),
  set: (t: any, k, v) => ((t[k] = v), true),
});
(globalThis as any).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d }) };
(globalThis as any).fetch = async () => ({ ok: false, status: 404, headers: { get: () => '' }, json: async () => { throw new Error('404'); } });
const THREE = await import('three');
const geo = await import('../../src/v5/geo.ts');
const { V5Scene } = await import('../../src/v5/V5Scene.ts');
const { V5LowTier } = await import('../../src/v5/lowTier.ts');
const { Kit, hex } = await import('../../src/v5/kit.ts');
const { plateFor, vehicle } = await import('../../src/v5/vehicles.ts');
const { HeightMap } = await import('../../src/world/HeightMap.ts');
const { CollisionWorld } = await import('../../src/world/CollisionWorld.ts');
const { patchChunkData } = await import('../../src/world/worker/chunkData.ts');
const { StreetCars } = await import('../../src/world/streetCars.ts');
const { boxOverlap } = await import('../../src/play/crash.ts');
const { CAR_START } = await import('../../src/vehicle/VehiclePhysics.ts');
const { parseFlags } = await import('../../src/flags.ts');
import type { Mesh, Object3D } from 'three';
import type { StreetCar } from '../../src/world/streetCars.ts';
import type { ChunkData } from '../../src/world/types.ts';

const D = 'public/data/kuching/';
const man = JSON.parse(readFileSync(D + 'manifest.json', 'utf8')), hb = readFileSync(D + man.height.file);
const height = new HeightMap(man.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
const h = (x: number, z: number) => height.sample(x, z);
const load = (k: string) => { const d = JSON.parse(readFileSync(`${D}chunks/${k}.json`, 'utf8')) as ChunkData; patchChunkData(d); return d; };
const data = new Map(['-1_-1', '0_-1', '1_-1', '0_0', '1_0', '-1_0'].map((k) => [k, load(k)]));
const cw = new CollisionWorld(height);
for (const d of data.values()) cw.addChunk(d);
geo.v5Exclusion.active = true; geo.v5Exclusion.setChina(true);

const live = (m: Mesh): number => { const i = m.geometry.index!; let n = 0; for (let t = 0; t < i.count; t += 3) if (i.getX(t) !== i.getX(t + 1) || i.getX(t) !== i.getX(t + 2)) n++; return n; };
async function section(low: boolean) {
  let walls: { ring: number[]; top: number }[] = [], cars: any[] = [];
  const sites = JSON.parse(readFileSync(D + 'landmark-sites.json', 'utf8')).sites;
  const s: any = new V5Scene({ height: h, sites, baseUrl: '/', low, renderer: null as any, setFloors: () => {}, setWalls: (w) => { walls = w; }, setCars: (c) => { cars = c; } });
  s.realAssets = false;
  await s.build('c');
  return { s, walls, cars };
}
const world = (chunks: Object3D, walls = false) => new StreetCars({ height: h, clearWall: (x, z) => { if (walls) cw.clearCar(x, z); }, chunks, holds: (m) => m.name === 'hero-near-props' });

test('flag: on by default, `?takecars=0` is off', () => {
  assert.equal(parseFlags('').takecars, true);
  assert.equal(parseFlags('?takecars=0').takecars, false);
});

for (const low of [false, true]) test(`Jalan China and Carpenter Street, ${low ? 'Low' : 'High'}: each car's own triangles go, in every material, and nothing else`, async () => {
  const { s, cars } = await section(low);
  assert.equal(cars.length, 19 + 6 + 4);
  const tier = new V5LowTier(s.materials);
  if (low) tier.apply(s.group, true);
  const list = world(new THREE.Group());
  list.setSection(cars, s.group);
  assert.equal(list.list.length, 29);
  assert.equal(new Set(list.list.map((c) => c.key)).size, 29);
  const meshes = s.group.children.filter((o: any) => o.isMesh && o.userData.cars) as Mesh[];
  const byMat = () => { const m = new Map<string, number>(); for (const q of meshes) if (q.visible) { const k = (q.material as any).name || (q.material as any).uuid; m.set(k, (m.get(k) ?? 0) + live(q)); } return m; };
  for (const [n, car] of list.list.slice().entries()) {
    const k = new Kit(0);
    vehicle(k, car.drive as any, hex(car.paint), s.signs, plateFor(1));
    const want = [...k.bufs.values()].map((b: any) => b.idx.length / 3).filter((x: number) => x > 0).sort((a: number, b: number) => a - b);
    const a = byMat();
    list.take(car);
    const b = byMat(), got = [...a].map(([m, v]) => v - b.get(m)!).filter((x) => x > 0).sort((p, q) => p - q);
    assert.deepEqual(got, want, `${car.key} (${n})`);
  }
  assert.equal(list.list.length, 0);
  // the street is built again (another preset): they stay away
  await s.build('c');
  const again = s.group.children.filter((o: any) => o.isMesh && o.userData.cars) as Mesh[], full = again.reduce((n, m) => n + live(m), 0);
  list.setSection(cars, s.group);
  assert.ok(again.reduce((n, m) => n + live(m), 0) < full - 29 * 500);
  assert.equal(list.list.length, 0);
});

for (const low of [false, true]) test(`Jalan Main Bazaar and Jalan Gambier, ${low ? 'Low' : 'High'}: each car is one run of triangles in its chunk's mesh`, () => {
  // (its own process: Dressing.ts needs node's transform mode)
  const out = execFileSync(process.execPath, ['--experimental-transform-types', '--no-warnings', 'tests/unit/n3-m1/takecars-chunks.ts', low ? 'low' : 'high'], { encoding: 'utf8' });
  const cars = JSON.parse(out.slice(out.indexOf('CARS ') + 5)) as { key: string; street: string; drive: string; cuts: { n: number; runs: number }[] }[], size = new Map<string, number>();
  for (const c of cars) {
    assert.equal(c.cuts.length, 1, `${c.key} is drawn in one mesh`);
    assert.equal(c.cuts[0].runs, 1, `${c.key}: one run`);
    const kind = `${c.street} ${c.drive}`;
    if (!size.has(kind)) size.set(kind, c.cuts[0].n);
    assert.equal(c.cuts[0].n, size.get(kind), `${c.key}: as many as the others of its kind`);
    assert.ok(c.cuts[0].n > 60);
  }
  assert.ok(cars.filter((c) => c.street === 'bazaar').length >= 10 && cars.filter((c) => c.street === 'gambier').length >= 25, `${cars.length} cars`);
});

test('walls: each car of the list blocks a vehicle until it is taken; the builders still see it; its neighbours stay', async () => {
  const { s, walls, cars } = await section(false);
  cw.setExtraWalls(walls);
  const list = world(new THREE.Group(), true);
  for (const d of data.values()) list.addChunk(d);
  list.setSection(cars, s.group);
  const all = list.list.slice(), hit = (c: StreetCar) => cw.insideBuilding(c.x, c.z, h(c.x, c.z) + 0.3);
  // (the four by the temple have never had a wall)
  const walled = all.filter((c) => !c.key.startsWith('street:temple'));
  for (const c of walled) assert.ok(hit(c), `${c.key} has a wall`);
  for (const c of walled) {
    const others = walled.filter((o) => o !== c && !list.taken.has(o.key));
    list.take(c);
    assert.equal(hit(c), false, `${c.key}: its wall is gone`);
    assert.ok(cw.insideStructure(c.x, c.z, h(c.x, c.z) + 0.3), `${c.key}: the chunk builders see the street as it was`);
    assert.ok(others.every(hit), `${c.key}: the others stand`);
  }
  // the chunk and the section come back: no wall returns
  for (const [k, d] of data) { const [cx, cz] = k.split('_').map(Number); cw.removeChunk(cx, cz); cw.addChunk(d); list.removeChunk(cx, cz); list.addChunk(d); }
  cw.setExtraWalls(walls);
  assert.ok(walled.every((c) => !hit(c)));
  assert.equal(list.list.length, 4);
});

test('no car stands in another one or in the start bay, and a saved vehicle in a car\'s place leaves that car out', async () => {
  const { s, cars } = await section(false);
  const list = world(new THREE.Group());
  for (const d of data.values()) list.addChunk(d);
  list.setSection(cars, s.group);
  const all = list.list;
  for (const a of all) for (const b of all) if (a !== b) assert.equal(boxOverlap({ ...a, half: a.half - 0.1, hw: a.hw - 0.05 }, b), null, `${a.key} in ${b.key}`);
  const at = (v: { x: number; z: number; heading: number }) => (c: StreetCar) => !!boxOverlap({ ...v, half: 1.8, hw: 0.7 }, c);
  list.makeWay(at(CAR_START));
  assert.equal(list.taken.size, 0);
  const c = all[3];
  list.makeWay(at(c));
  assert.deepEqual([...list.taken.keys()], [c.key]);
});
