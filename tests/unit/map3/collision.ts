// MAP-REALISM-03 test helper (not a test file): the collision world of the pilot and experiment chunks with ?realmap
// off and on, sampled on a 1.5 m grid (insideBuilding at 1 m and 4 m, ground height): it must not change. Spawned by
// map3-realmap.test.ts (CollisionWorld needs --experimental-transform-types).
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import type { ChunkData } from '../../../src/world/types.ts';
import { setRealMap } from '../../../src/world/landcover.ts';
import { HeightMap } from '../../../src/world/HeightMap.ts';
import { CollisionWorld } from '../../../src/world/CollisionWorld.ts';

const D = 'public/data/kuching/';
const manifest = JSON.parse(readFileSync(`${D}manifest.json`, 'utf8'));
const hb = readFileSync(D + manifest.height.file);
const height = new HeightMap(manifest.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
const KEYS = ['-1_-3', '0_-1', '0_0', '1_-2', '4_2', '4_3', '5_2', '5_3'];
function sample(on: boolean): string {
  setRealMap(on);
  const cw = new CollisionWorld(height);
  for (const k of KEYS) cw.addChunk(JSON.parse(readFileSync(`${D}chunks/${k}.json`, 'utf8')) as ChunkData);
  const h = createHash('sha256');
  for (const k of KEYS) {
    const [cx, cz] = k.split('_').map(Number);
    for (let z = cz * 256 + 0.75; z < cz * 256 + 256; z += 1.5) for (let x = cx * 256 + 0.75; x < cx * 256 + 256; x += 1.5) {
      const g = height.sample(x, z);
      h.update(`${cw.insideBuilding(x, z, g + 1) ? 1 : 0}${cw.insideBuilding(x, z, g + 4) ? 1 : 0}${cw.inWater(x, z) ? 1 : 0}`);
    }
  }
  setRealMap(null);
  return h.digest('hex');
}
console.log('MAP3COLL ' + JSON.stringify({ off: sample(false), on: sample(true) }));
