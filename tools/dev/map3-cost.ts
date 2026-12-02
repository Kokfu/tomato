// MAP-REALISM-03: deterministic cost of ?realmap per chunk, in Node (no GPU, no frame noise): building triangles,
// vertices and build time with the flag off and on, for the pilot and experiment chunks and a sample elsewhere.
// node --experimental-transform-types --no-warnings tools/dev/map3-cost.ts [keys...]
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { ChunkData } from '../../src/world/types.ts';
import { setRealMap } from '../../src/world/landcover.ts';
import { setRoads } from '../../src/world/roadsFlag.ts';
import { HeightMap } from '../../src/world/HeightMap.ts';
import { CollisionWorld } from '../../src/world/CollisionWorld.ts';
import { LandmarkManager } from '../../src/world/LandmarkManager.ts';
import { buildBuildings } from '../../src/world/BuildingBuilder.ts';

const D = 'public/data/kuching/';
const keys = process.argv.slice(2).length ? process.argv.slice(2) : ['-1_-3', '0_-2', '1_-2', '2_-2', '0_0', '1_0', '4_2', '4_3', '5_2', '5_3', '0_10', '3_12'];
const manifest = JSON.parse(readFileSync(`${D}manifest.json`, 'utf8'));
const hb = readFileSync(D + manifest.height.file);
const height = new HeightMap(manifest.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
const M = new THREE.MeshBasicMaterial();
const mats: any = new Proxy({}, { get: (_t, k) => (k === 'roads' ? new Proxy([], { get: () => M }) : M) });
setRoads(true);
function run(k: string, on: boolean, detail: 'high' | 'low', quality: string) {
  setRealMap(on);
  const data = JSON.parse(readFileSync(`${D}chunks/${k}.json`, 'utf8')) as ChunkData;
  const ctx: any = { height, collision: new CollisionWorld(height), mats, landmarks: new LandmarkManager(), places: null, quality: { name: quality }, detail };
  const t0 = performance.now();
  const g = buildBuildings(data, ctx); let r; while (!(r = g.next()).done);
  const ms = performance.now() - t0;
  let tris = 0, verts = 0;
  for (const o of r.value as THREE.Object3D[]) o.traverse((m: any) => { if (m.isMesh) { const gg = m.geometry; tris += (gg.index ? gg.index.count : gg.attributes.position.count) / 3; verts += gg.attributes.position.count; } });
  setRealMap(null);
  return { tris, verts, ms };
}
const rows: unknown[] = [];
for (const k of keys) {
  for (const [detail, q] of [['high', 'high'], ['high', 'low'], ['low', 'low']] as const) {
    // warm up both, then take the best of 5 (the JIT and the classifier cache make the first build slow)
    run(k, false, detail, q); run(k, true, detail, q);
    let off = run(k, false, detail, q), on = run(k, true, detail, q);
    for (let i = 0; i < 4; i++) { const a = run(k, false, detail, q), b = run(k, true, detail, q); if (a.ms < off.ms) off = a; if (b.ms < on.ms) on = b; }
    rows.push({ k, detail, quality: q, trisOff: off.tris, trisOn: on.tris, dTris: on.tris - off.tris, msOff: +off.ms.toFixed(2), msOn: +on.ms.toFixed(2) });
  }
}
console.table(rows);
console.log('MAP3COST ' + JSON.stringify(rows));
