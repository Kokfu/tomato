// Street fix 5 test helper (not a test file): builds the buildings of three chunks with `shoprows` off and on, near
// and far, and prints the sizes. Spawned by streetfix-generators.test.ts (the builders need --experimental-transform-types).
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { ChunkData } from '../../../src/world/types.ts';
import { setShopRows } from '../../../src/world/district/streetfix.ts';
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

function build(k: string, on: boolean, detail: 'high' | 'low') {
  setShopRows(on);
  const data = chunk(k);
  const ctx: any = { height, collision: new CollisionWorld(height), mats, landmarks: new LandmarkManager(), places: null, quality: { name: 'high' }, detail };
  const g = buildBuildings(data, ctx);
  let r; while (!(r = g.next()).done);
  setShopRows(null);
  let tris = 0, verts = 0, bad = 0, sum = 0;
  for (const o of r.value as THREE.Object3D[]) o.traverse((m: any) => {
    if (!m.isMesh) return;
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
    verts += p.count;
    tris += (m.geometry.index ? m.geometry.index.count : p.count) / 3;
    for (let i = 0; i < p.count; i++) { sum += p.getX(i) + p.getY(i) * 3 + p.getZ(i) * 7; if (!n || !(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3)) bad++; }
  });
  return { tris, verts, bad, sum: Math.round(sum) };
}
const out = [];
for (const k of ['-4_2', '-5_21', '-4_3']) out.push({ k, nearOff: build(k, false, 'high'), nearOn: build(k, true, 'high'), farOff: build(k, false, 'low'), farOn: build(k, true, 'low') });
console.log('ROWSGEOM ' + JSON.stringify(out));
