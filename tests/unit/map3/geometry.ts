// MAP-REALISM-03 test helper (not a test file): builds the buildings of two chunks with ?realmap off and on and prints
// whether anything but colours changed. Spawned by map3-realmap.test.ts (the builders need --experimental-transform-types).
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { ChunkData } from '../../../src/world/types.ts';
import { setRealMap } from '../../../src/world/landcover.ts';
import { HeightMap } from '../../../src/world/HeightMap.ts';
import { CollisionWorld } from '../../../src/world/CollisionWorld.ts';
import { LandmarkManager } from '../../../src/world/LandmarkManager.ts';
import { buildBuildings } from '../../../src/world/BuildingBuilder.ts';

const D = 'public/data/kuching/';
const chunk = (k: string): ChunkData => JSON.parse(readFileSync(`${D}chunks/${k}.json`, 'utf8'));
const manifest = JSON.parse(readFileSync(`${D}manifest.json`, 'utf8'));
const hb = readFileSync(D + manifest.height.file);
const height = new HeightMap(manifest.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
const M = new THREE.MeshBasicMaterial();
const mats: any = new Proxy({}, { get: (_t, k) => (k === 'roads' ? new Proxy([], { get: () => M }) : M) });

function build(k: string, on: boolean) {
  setRealMap(on);
  const data = chunk(k);
  const ctx: any = { height, collision: new CollisionWorld(height), mats, landmarks: new LandmarkManager(), places: null, quality: { name: 'high' }, detail: 'high' };
  const g = buildBuildings(data, ctx);
  let r; while (!(r = g.next()).done);
  setRealMap(null);
  const pos: number[] = [], idx: number[] = [], col: number[] = [];
  for (const o of r.value as THREE.Object3D[]) o.traverse((m: any) => {
    if (!m.isMesh) return;
    for (const v of m.geometry.attributes.position.array) pos.push(v);
    if (m.geometry.index) for (const v of m.geometry.index.array) idx.push(v);
    if (m.geometry.attributes.color) for (const v of m.geometry.attributes.color.array) col.push(v);
  });
  return { pos, idx, col };
}
const out = [];
for (const k of ['-1_-3', '0_10']) {
  const off = build(k, false), on = build(k, true);
  let maxMove = on.pos.length === off.pos.length ? 0 : Infinity;
  if (maxMove === 0) for (let i = 0; i < on.pos.length; i++) maxMove = Math.max(maxMove, Math.abs(on.pos[i] - off.pos[i]));
  out.push({ k, verts: { on: on.pos.length / 3, off: off.pos.length / 3 }, idxSame: on.idx.length === off.idx.length && on.idx.every((v, i) => v === off.idx[i]), maxMove, colSame: on.col.length === off.col.length && on.col.every((v, i) => v === off.col[i]) });
}
console.log('MAP3GEOM ' + JSON.stringify(out));
