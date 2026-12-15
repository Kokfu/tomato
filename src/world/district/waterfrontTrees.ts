// Rendering only. Leave authored prop/collision data in props.ts and all inferred planting untouched.
import { CHUNK_SIZE, QUANT } from '../config.ts';
import { leavesEnabled } from '../leaves.ts';
import type { ChunkData } from '../types.ts';
import { m5Enabled } from './m5.ts';
import { MB_NORTH, inDistrict, stationOf } from './mainBazaar.ts';
import { PROP, chunkProps, stationOfChunk } from './props.ts';

/** ?m5=0, ?trees=0 and ?leaves=0 all keep Dressing's original solid trees. */
export const waterfrontTreesEnabled = (): boolean => m5Enabled() && leavesEnabled();
export const promenadeSide = (x: number, z: number): boolean => stationOf(x, z, MB_NORTH).side < 0;

interface WaterfrontTree {
  x: number; z: number; form: 'rain' | 'palm'; a: number; b: number; size: { h: number; r: number };
}

/** Same bases and approximate envelopes as Dressing, but a broken umbrella canopy and two tiers of fronds. */
export function waterfrontTrees(data: ChunkData): WaterfrontTree[] {
  const sites: WaterfrontTree[] = [];
  if (!stationOfChunk(data) || !waterfrontTreesEnabled()) return sites;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  const add = (x: number, z: number, v: number, form: WaterfrontTree['form']) => {
    // The kit's rain lobes reach ~1.15 radii. Preserve the former 8-9 m spread, fork clearance and size variation.
    const s = 0.85 + (v % 7) * 0.05, a = (v & 65535) / 65536, b = (v >>> 16) / 65536;
    const size = form === 'rain' ? { h: 10 * s, r: 7.5 * s } : { h: 5.6 + (v % 5) * 0.4, r: 3.2 + b * 0.4 };
    sites.push({ x, z, form, a, b, size });
  };
  for (const p of chunkProps(data)) {
    if (p.kind === PROP.rainTree || p.kind === PROP.palm) add(p.x - ox, p.z - oz, p.v, p.kind === PROP.palm ? 'palm' : 'rain');
  }
  // Only the river side of the north carriageway. Leave the shophouse side's mapped trees with Dressing.
  for (let i = 0; i < data.trees.length; i += 2) {
    const x = data.trees[i] / QUANT, z = data.trees[i + 1] / QUANT;
    if (inDistrict(ox + x, oz + z) && promenadeSide(ox + x, oz + z)) add(x, z, (data.trees[i] * 31 + data.trees[i + 1]) >>> 0, 'rain');
  }
  return sites;
}
