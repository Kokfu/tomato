// E9: the game's collision world round the river, built under node from the shipped chunks (the same CollisionWorld,
// landmark sites included), with a tambang's BoatBody on it. Used by build-jetties.ts, the E9 unit tests and the E9
// e2e spec's helmsman (its water routes).
import { existsSync, readFileSync } from 'node:fs';
import { CHUNK_SIZE, DATA_ROOT, WATER_LEVEL } from '../../src/world/config.ts';
import { CollisionWorld } from '../../src/world/CollisionWorld.ts';
import { HeightMap } from '../../src/world/HeightMap.ts';
import { BoatBody, TAMBANG } from '../../src/vehicle/BoatPhysics.ts';
import type { ChunkData } from '../../src/world/types.ts';
import type { LandmarkSite } from '../../src/world/landmarks/LandmarkModels.ts';

export interface RiverWorld { world: CollisionWorld; boat: BoatBody; manifest: { spawn?: { x: number; z: number } } & Record<string, unknown>; open(x: number, z: number, r?: number): boolean }

/** The collision of every shipped chunk overlapping the box x0..x1, z0..z1 (metres). */
export function riverWorld(x0: number, z0: number, x1: number, z1: number, data = `public/${DATA_ROOT}`): RiverWorld {
  const manifest = JSON.parse(readFileSync(`${data}/manifest.json`, 'utf8'));
  const bin = readFileSync(`${data}/height.bin`);
  const world = new CollisionWorld(new HeightMap(manifest.height, new Int16Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength))));
  if (existsSync(`${data}/landmark-sites.json`)) world.setLandmarkSites((JSON.parse(readFileSync(`${data}/landmark-sites.json`, 'utf8')) as { sites: LandmarkSite[] }).sites);
  for (let cx = Math.floor(x0 / CHUNK_SIZE); cx <= Math.floor(x1 / CHUNK_SIZE); cx++) {
    for (let cz = Math.floor(z0 / CHUNK_SIZE); cz <= Math.floor(z1 / CHUNK_SIZE); cz++) {
      const f = `${data}/chunks/${cx}_${cz}.json`;
      if (existsSync(f)) world.addChunk(JSON.parse(readFileSync(f, 'utf8')) as ChunkData);
    }
  }
  const boat = new BoatBody({
    loaded: (x, z) => world.isLoaded(x, z), hasData: (x, z) => world.isLoaded(x, z),
    water: (x, z) => world.inWater(x, z), overhead: (x, z) => world.overhead(x, z),
    boxContact: (x, z, fx, fz, a, b, y) => world.boxContact(x, z, fx, fz, a, b, y),
  });
  /** Open water round (x, z) within `r` m: water, no low deck overhead, nothing standing in it. */
  const open = (x: number, z: number, r = 2.6): boolean => {
    for (let k = -1; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, px = k < 0 ? x : x + Math.sin(a) * r, pz = k < 0 ? z : z + Math.cos(a) * r;
      if (!world.isLoaded(px, pz) || !world.inWater(px, pz) || world.overhead(px, pz) < WATER_LEVEL + TAMBANG.headroom) return false;
    }
    return !world.boxContact(x, z, 0, 1, r, r, WATER_LEVEL);
  };
  return { world, boat, manifest, open };
}
