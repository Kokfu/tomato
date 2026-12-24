// Street fix round 4 (`signs2`): triangles per chunk with the flag off and on, built by the game's own builders in Node
// (no browser, no lock). Usage: node --experimental-transform-types tools/dev/street-fix/signs2-tris.mts <low|high> [shard/shards] [parts]
//   The buildings stage of every chunk with a sign gives the difference; the whole chunk is built for the 60 that grow
//   most, for the share. Landmark models and labels are left out of the total, so the shares are upper bounds.
import { readFileSync, readdirSync } from 'node:fs';
const [quality = 'low', shard = '0/1', parts] = process.argv.slice(2), [si, sn] = shard.split('/').map(Number);
(globalThis as any).location = { search: parts === undefined ? '' : `?signs2parts=${parts}` };
const THREE = await import('three');
const { HeightMap } = await import('../../../src/world/HeightMap.ts');
const { CollisionWorld } = await import('../../../src/world/CollisionWorld.ts');
const { LandmarkManager } = await import('../../../src/world/LandmarkManager.ts');
const { registerLandmarks } = await import('../../../src/world/landmarks/index.ts');
const { GeoBuf } = await import('../../../src/world/Materials.ts');
const { buildRoads, buildShore } = await import('../../../src/world/RoadBuilder.ts');
const { buildBuildings } = await import('../../../src/world/BuildingBuilder.ts');
const { buildVegetation } = await import('../../../src/world/VegetationBuilder.ts');
const { buildFurniture } = await import('../../../src/world/StreetFurniture.ts');
const { setGenFlag } = await import('../../../src/world/district/streetfix.ts');
const D = 'public/data/kuching/', manifest = JSON.parse(readFileSync(D + 'manifest.json', 'utf8')), hb = readFileSync(D + manifest.height.file);
const height = new HeightMap(manifest.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
const M = new THREE.MeshBasicMaterial();
const mats: any = new Proxy({}, { get: (_t, k) => (k === 'roads' ? new Proxy([], { get: () => M }) : M) });
const landmarks = new LandmarkManager();
registerLandmarks(landmarks);
const ctx: any = { height, collision: new CollisionWorld(height), mats, landmarks, places: null, quality: { name: quality }, detail: 'high' };
const run = (g: any): any => { let r; while (!(r = g.next()).done); return r.value; };
const count = (objs: any[]): number => { let t = 0; for (const o of objs) o?.traverse((m: any) => { if (m.isMesh) t += ((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3) * (m.isInstancedMesh ? m.count : 1); }); return t; };
const rows: { key: string; add: number; data: any; base: number }[] = [];
let failed = 0;
readdirSync(D + 'chunks').filter((f) => /^-?\d+_-?\d+\.json$/.test(f)).forEach((f, i) => {
  if (i % sn !== si) return;
  const data = JSON.parse(readFileSync(D + 'chunks/' + f, 'utf8'));
  if (!data.buildings.length) return;
  try {
    setGenFlag('signs2', false); const off = count(run(buildBuildings(data, ctx)));
    setGenFlag('signs2', true); const on = count(run(buildBuildings(data, ctx)));
    if (on !== off) rows.push({ key: f.slice(0, -5), add: on - off, data, base: off });
  } catch (e) { if (!failed++) console.error(f, String(e).slice(0, 200)); }
});
setGenFlag('signs2', false);
const full = rows.sort((a, b) => b.add / b.base - a.add / a.base).slice(0, Math.ceil(60 / sn)).map((r) => {
  let total = r.base + (r.data.terrain ? r.data.terrain.i.length / 3 : 512);
  const s = new GeoBuf(), rd = run(buildRoads(r.data, ctx, s));
  buildShore(r.data, ctx, s);
  for (const g of [...rd.groups, rd.marks, s.build()]) if (g) total += (g.index ? g.index.count : g.attributes.position.count) / 3;
  total += count(buildVegetation(r.data, ctx)) + count(buildFurniture(r.data, ctx));
  return { key: r.key, add: Math.round(r.add), total: Math.round(total), pct: +((100 * r.add) / total).toFixed(1) };
}).sort((a, b) => b.pct - a.pct);
console.log(JSON.stringify({ quality, shard, chunks: rows.length, failed, meanAdd: Math.round(rows.reduce((a, r) => a + r.add, 0) / rows.length), maxAdd: Math.max(...rows.map((r) => r.add)), top: full.slice(0, 6) }));
