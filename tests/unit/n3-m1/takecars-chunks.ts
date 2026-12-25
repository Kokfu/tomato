// For n3-m1-takecars.test.ts: every parked car of the chunks' lists cut out of the real chunk meshes, as JSON after "CARS ".
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { Mesh } from 'three';
import type { StreetCar } from '../../../src/world/streetCars.ts';
import type { ChunkData } from '../../../src/world/types.ts';
(globalThis as { location?: { search: string } }).location = { search: '' };
const { HeightMap } = await import('../../../src/world/HeightMap.ts');
const { CollisionWorld } = await import('../../../src/world/CollisionWorld.ts');
const { GeoBuf } = await import('../../../src/world/Materials.ts');
const { buildRoads } = await import('../../../src/world/RoadBuilder.ts');
const { buildDressing } = await import('../../../src/world/district/Dressing.ts');
const { patchChunkData } = await import('../../../src/world/worker/chunkData.ts');
const { chunkCars, cutCars } = await import('../../../src/world/streetCars.ts');
const D = 'public/data/kuching/';
const man = JSON.parse(readFileSync(D + 'manifest.json', 'utf8')), hb = readFileSync(D + man.height.file);
const height = new HeightMap(man.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
const h = (x: number, z: number) => height.sample(x, z);
const cw = new CollisionWorld(height), low = process.argv[2] === 'low';
const data = ['-1_-1', '0_-1', '1_-1', '0_0', '1_0'].map((k) => { const d = JSON.parse(readFileSync(`${D}chunks/${k}.json`, 'utf8')) as ChunkData; patchChunkData(d); cw.addChunk(d); return d; });
const mats: any = new Proxy({}, { get: (t: any, k) => (typeof k === 'string' ? (t[k] ??= Object.assign(new THREE.Material(), { name: k })) : undefined) });
const ctx = (low: boolean): any => ({ height, collision: cw, mats, landmarks: { replacesBuilding: () => false, replacesRoadStructure: () => false }, places: { inChunk: () => [] }, quality: { name: low ? 'low' : 'high', treeDensity: 1 }, detail: 'high' });
/** The chunk's meshes that hold parked cars, placed as the game places them. */
function chunkMeshes(d: ChunkData, low: boolean): Mesh[] {
  const out: Mesh[] = [];
  const it = buildRoads(d, ctx(low), new GeoBuf());
  let r = it.next(); while (!r.done) r = it.next();
  if (r.value.near) { const m = new THREE.Mesh(r.value.near.geo, mats.structure); m.name = 'hero-near-props'; out.push(m); }
  for (const o of buildDressing(d, ctx(low))) if ((o as Mesh).isMesh && (o as Mesh).material === mats.furniture) out.push(o as Mesh);
  for (const m of out) { m.position.set(d.cx * 256, 0, d.cz * 256); m.updateMatrixWorld(true); }
  return out;
}
/** The triangles a cut emptied: how many, and in how many separate runs of the index. */
function cutRuns(m: Mesh, car: StreetCar): { n: number; runs: number } {
  const i = m.geometry.index!, before = Array.from(i.array), n = cutCars(m, [car]);
  let runs = 0, last = -2;
  for (let t = 0; t < before.length; t += 3) if (before[t + 1] !== i.getX(t + 1) || before[t + 2] !== i.getX(t + 2)) { if (t / 3 !== last + 1) runs++; last = t / 3; }
  return { n, runs };
}
const cars = data.flatMap((d) => { const meshes = chunkMeshes(d, low); return chunkCars(d, h).map((c) => ({ key: c.key, street: c.street, drive: c.drive, cuts: meshes.map((m) => cutRuns(m, c)).filter((r) => r.n) })); });
console.log('CARS ' + JSON.stringify(cars));
