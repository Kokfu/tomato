// P1: messages between the main thread (ChunkWorkerClient) and the chunk worker (chunkWorker.ts). One channel, so
// messages arrive in the order they were sent: the worker's chunk data and collision always match what the main thread
// had when it asked for a build.
import type { Manifest } from '../types.ts';
import type { Quality } from '../../ui/GraphicsSettings.ts';
import type { LandmarkSite } from '../landmarks/LandmarkModels.ts';
import type { Landmark } from '../types.ts';
import type { SBuild } from './serialize.ts';
import type { Place } from '../places/types.ts';

export type Detail = 'high' | 'low';

export type ToWorker =
  /** `replaced`, `roads`, `overrides`: the main thread's registered landmark models, which the worker's own must match. */
  /** `idBase`: where this worker's numbers for shared templates start (each worker has its own range). */
  | { t: 'init'; height: { meta: Manifest['height']; data: Int16Array }; sites: LandmarkSite[]; replaced: number[]; roads: number[]; overrides: number; landmarks: Landmark[]; idBase: number }
  /** Chunk data as downloaded: the worker parses and patches it as ChunkManager does and registers its collision. */
  /** `print`: the main thread's fingerprint of the patched data (worker/chunkData.ts); a chunk whose own differs is not built here. */
  | { t: 'add'; key: string; text: string; print: string }
  | { t: 'remove'; cx: number; cz: number }
  /** State the builders read that changes at run time: the V5 section's walls and which section is shown. */
  | { t: 'state'; walls: unknown[]; v5: { active: boolean; china: boolean } }
  /** Build a chunk's meshes (and, with `decor`, its trees, furniture and dressing as a second reply). */
  /** `places`: the chunk's places with local edits (PlaceIndex.inChunk), for its sign boards (decorations only). */
  | { t: 'build'; id: number; key: string; detail: Detail; quality: Quality; decor: boolean; places?: Place[] }
  | { t: 'decor'; id: number; key: string; quality: Quality; places: Place[] };

export interface Built {
  t: 'built';
  id: number;
  kind: 'build' | 'decor';
  key: string;
  build: SBuild;
  /** Near-detail props (India Street stalls, City Mosque graves): the mesh named 'hero-near-props' and where it shows. */
  near?: { x: number; z: number; maxDist: number };
  /** Worker milliseconds by stage. */
  prof: Record<string, number>;
  /** True when the landmark models are in `build` (the main thread then does not build them). */
  landmarks?: boolean;
  /** True when the decorations include the sign boards (drawn on an OffscreenCanvas in the worker). */
  labels?: boolean;
}

export type FromWorker =
  /** `landmarks`: the worker builds the landmark models too (its registered overrides match the main thread's). */
  | { t: 'ready'; landmarks: boolean }
  | Built
  | { t: 'failed'; id: number; key: string; kind: 'build' | 'decor'; error: string }
  | { t: 'error'; error: string };
