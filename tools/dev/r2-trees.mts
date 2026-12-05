// R2 report: what the game plants with ?canopy=0 and with it on, from the game's own treeSites() over every chunk
// (collision as the game builds it; landmark-site collision is not added): trees per preset, near and far, their
// forms, drawn heights and triangles.
//   node tools/dev/r2-trees.mts [--out=docs/realism/r2/trees.json] [--keys=0_0,3_0]
import { readFileSync, writeFileSync } from 'node:fs';
import type { ChunkData, Manifest } from '../../src/world/types.ts';
import type { BuildContext } from '../../src/world/ChunkManager.ts';

(globalThis as { location?: { search: string } }).location = { search: '' };
const { HeightMap } = await import('../../src/world/HeightMap.ts');
const { CollisionWorld } = await import('../../src/world/CollisionWorld.ts');
const { patchChunkData } = await import('../../src/world/worker/chunkData.ts');
const { treeSites, treeTop, treeTriangles } = await import('../../src/world/VegetationBuilder.ts');
const { setCanopy } = await import('../../src/world/canopy.ts');
const { QUALITY } = await import('../../src/ui/GraphicsSettings.ts');

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const DATA = 'public/data/kuching';
const man = JSON.parse(readFileSync(`${DATA}/manifest.json`, 'utf8')) as Manifest;
const hb = readFileSync(`${DATA}/${man.height.file}`);
const height = new HeightMap(man.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
const collision = new CollisionWorld(height);
const chunks = man.chunks.map((k) => { const d = JSON.parse(readFileSync(`${DATA}/chunks/${k}.json`, 'utf8')) as ChunkData; patchChunkData(d); collision.addChunk(d); return d; });
const want = arg('keys')?.split(',');

const BINS = [0, 3, 6, 9, 12, 15, 20, 30, 64];
const TRIS = [0, 1, 2, 3].map((k) => treeTriangles(k));
const out: Record<string, unknown> = { trianglesPerTree: { rain: TRIS[0], palm: TRIS[1], round: TRIS[2], far: 8 }, heightBinsM: BINS };
const perChunk: Record<string, Record<string, number[]>> = {};
for (const preset of ['high', 'medium', 'low'] as const) {
  for (const on of [false, true]) {
    setCanopy(on);
    const s = { near: 0, far: 0, nearTris: 0, farTris: 0, forms: [0, 0, 0, 0], heights: new Array(BINS.length - 1).fill(0) as number[], maxNearTrisChunk: 0, maxTreesChunk: 0 };
    const counts: number[] = [];
    for (const d of chunks) {
      const key = `${d.cx}_${d.cz}`;
      if (want && !want.includes(key)) continue;
      const ctx = { height, collision, quality: QUALITY[preset], detail: 'high' } as unknown as BuildContext;
      const near = treeSites(d, ctx), far = treeSites(d, ctx, true);
      let tris = 0;
      for (const t of near) {
        tris += TRIS[t.kind]; s.forms[t.kind]++;
        const top = treeTop(t), b = BINS.findIndex((v, i) => top >= v && top < BINS[i + 1]);
        s.heights[Math.max(0, b)]++;
      }
      s.near += near.length; s.far += far.length; s.nearTris += tris; s.farTris += far.length * 8;
      s.maxNearTrisChunk = Math.max(s.maxNearTrisChunk, tris); s.maxTreesChunk = Math.max(s.maxTreesChunk, near.length);
      counts.push(near.length);
      (perChunk[key] ??= {})[`${preset}-${on ? 'on' : 'off'}`] = [near.length, tris, far.length];
    }
    counts.sort((a, b) => a - b);
    const q = (f: number) => counts[Math.floor(f * (counts.length - 1))];
    const row = { ...s, perChunk: { mean: +(s.near / counts.length).toFixed(1), median: q(0.5), p90: q(0.9), p99: q(0.99) }, meanNearTrisPerChunk: Math.round(s.nearTris / counts.length), forms: { rain: s.forms[0], palm: s.forms[1], small: s.forms[2], forest: s.forms[3] } };
    out[`${preset}-${on ? 'on' : 'off'}`] = row;
    console.log(`${preset.padEnd(6)} canopy ${on ? 'on ' : 'off'}  near ${String(s.near).padStart(7)}  far ${String(s.far).padStart(7)}  near tris/chunk mean ${row.meanNearTrisPerChunk} max ${s.maxNearTrisChunk}  trees/chunk median ${q(0.5)} p90 ${q(0.9)} max ${s.maxTreesChunk}  heights ${s.heights.join('/')}  forms ${s.forms.join('/')}`);
  }
}
out.chunks = perChunk;
const file = arg('out');
if (file) writeFileSync(file, JSON.stringify(out));
