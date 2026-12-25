// Street fix round 4, trees 3 (flag `citytrees`, docs/FLAGS.md; notes: docs/realism/street-fix/trees4/NOTES.md).
// The rain trees and promenade palms of the hand-built old town (Main Bazaar, the waterfront and the streets behind it)
// were drawn by Dressing.ts as smooth lumps on five straight limbs. Here they are handed to the city's trees
// (VegetationBuilder.ts), which draw them with leaf cards, varied shapes, wind and leafy shadows. Each keeps its place and its
// height; the footings to walk into (props.ts) are untouched. Near chunks only, as before.
import { getFlags } from '../../flags.ts';
import { CHUNK_SIZE, QUANT } from '../config.ts';
import type { ChunkData } from '../types.ts';
import { leavesEnabled } from '../leaves.ts';
import { inDistrict } from './mainBazaar.ts';
import { PROP, chunkProps, stationOfChunk } from './props.ts';

let override: boolean | null = null;
/** Explicit override (tests, tools). Pass null to follow the URL again. */
export function setCityTrees(v: boolean | null): void { override = v; }
/**
 * On for a preset: not on Low, where they took 12 % more graphics time in the old town (the leaf cards overlap close to the
 * street; 7 % with half of them), and nothing without `leaves` (the lumps were made for a city of lumps).
 */
export function cityTreesFor(quality: string): boolean { return quality !== 'low' && cityTreesEnabled(); }
/** The flag itself, with what it needs. */
export function cityTreesEnabled(): boolean { return (override !== null ? override : getFlags().citytrees) && leavesEnabled(); }

/** Metres the foot is set into the ground, as before (the paving steps down beside some trunks); the top stays where it was. */
export const CITY_DIP = 0.2;
/** One tree in chunk-local metres: `top` its height above the ground, `r` its crown's radius (a palm: its fronds' length), `k` a number of its own. */
export interface CityTree { x: number; z: number; palm: boolean; top: number; r: number; k: number }
/** The trees Dressing.ts draws in a chunk, with the sizes it gives them (rainTree and palm there). */
export function cityTrees(data: ChunkData): CityTree[] {
  if (!cityTreesEnabled() || !stationOfChunk(data)) return [];
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, out: CityTree[] = [];
  const rain = (x: number, z: number, v: number): void => { const s = 0.85 + (v % 7) * 0.05; out.push({ x, z, palm: false, top: 10 * s, r: 7.8 * s, k: v }); };
  for (const p of chunkProps(data)) {
    if (p.kind === PROP.rainTree) rain(p.x - ox, p.z - oz, p.v);
    else if (p.kind === PROP.palm) out.push({ x: p.x - ox, z: p.z - oz, palm: true, top: 5.6 + (p.v % 5) * 0.4, r: 3.3, k: p.v });
  }
  for (let i = 0; i < data.trees.length; i += 2) {
    const x = data.trees[i] / QUANT, z = data.trees[i + 1] / QUANT;
    if (inDistrict(ox + x, oz + z)) rain(x, z, (data.trees[i] * 31 + data.trees[i + 1]) >>> 0);
  }
  return out;
}
