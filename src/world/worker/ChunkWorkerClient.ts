// P1 (PLAN_SOUTH.md, "No hitches"): the main thread's side of the chunk worker. ChunkManager hands it every chunk it
// downloads and drops, asks it for a chunk's meshes and decorations, and picks the results up from its job runner.
// `?worker=0` turns the worker off (chunks are then built on the main thread as before, in slices).
import type * as THREE from 'three';
import type { HeightMap } from '../HeightMap.ts';
import type { CollisionWorld } from '../CollisionWorld.ts';
import type { LandmarkManager } from '../LandmarkManager.ts';
import type { Materials } from '../Materials.ts';
import type { LandmarkSite } from '../landmarks/LandmarkModels.ts';
import type { Quality } from '../../ui/GraphicsSettings.ts';
import { v5Exclusion } from '../../v5/geo.ts';
import { gold as dunGold } from '../landmarks/dun.ts';
import { labelMaterial } from '../places/Labels.ts';
import type { Place } from '../places/types.ts';
import type { Built, Detail, FromWorker, ToWorker } from './protocol.ts';
import type { MaterialSource } from './serialize.ts';
import { closeBitmaps, registerShared } from './serialize.ts';
import { fingerprint } from './chunkData.ts';
import type { ChunkData } from '../types.ts';

/** `?worker=0` builds chunks on the main thread (the P0 game). On by default wherever a Worker exists. */
export function workerEnabled(): boolean {
  try {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return false;
    return new URLSearchParams(globalThis.location?.search ?? '').get('worker') !== '0';
  } catch { return false; }
}

export class ChunkWorkerClient {
  /** False once the worker failed to start or crashed: ChunkManager then builds on the main thread. */
  ok = true;
  /** True once the worker said it builds the landmark models as well. */
  landmarks = false;
  /** Worker milliseconds by stage, summed over all builds (profiling aid, like ChunkManager.buildProfile). */
  readonly profile: Record<string, number> = {};
  /**
   * The workers (two where the device has four cores or more: on the test phone a worker runs on a little core, about
   * half the speed of the main thread's). Every worker gets every chunk's data; each build goes to the least busy one.
   */
  private ws: Worker[] = [];
  /** Builds and decorations each worker has been asked for and not answered yet. */
  private busy: number[] = [];
  /** Which worker a chunk's build (and the decorations that come with it) was sent to. */
  private route = new Map<number, number>();
  private nextId = 1;
  /** Builds asked for, by chunk (at most one per chunk: asking again at another detail level replaces it). */
  private builds = new Map<string, { id: number; detail: Detail; result?: Built | 'failed' }>();
  private decor = new Map<string, { id: number; result?: Built | 'failed' }>();
  private lastWalls: unknown = null;
  private lastV5 = '';
  private started = false;
  private readonly height: HeightMap;
  private readonly collision: CollisionWorld;
  private readonly lmManager: LandmarkManager;
  private readonly sites: () => LandmarkSite[];
  readonly materials: MaterialSource;

  constructor(height: HeightMap, collision: CollisionWorld, landmarks: LandmarkManager, mats: Materials) {
    this.height = height;
    this.collision = collision;
    this.lmManager = landmarks;
    this.sites = () => (collision as unknown as { landmarkSites: LandmarkSite[] }).landmarkSites;
    this.materials = {
      shared: (key) => {
        if (key.startsWith('roads.')) return mats.roads[+key.slice(6)];
        if (key === 'module:dun-gold') return dunGold();
        const m = (mats as unknown as Record<string, THREE.Material>)[key];
        if (!m) throw new Error(`chunk worker: no material ${key}`);
        return m;
      },
      terrain: (tex) => mats.terrain(tex),
      labels: (tex) => labelMaterial(tex),
    };
    this.spawn();
  }

  /** Load the worker's script now (it is evaluated while the rest of the game loads); `start` sends it the world. */
  private spawn(): void {
    try {
      // (the name carries the page's address parameters and, as '!', an automated browser: see workerEnv.ts)
      const wd = (globalThis.navigator as { webdriver?: boolean } | undefined)?.webdriver ? '!' : '';
      const n = (globalThis.navigator?.hardwareConcurrency ?? 2) >= 4 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const w = new Worker(new URL('./chunkWorker.ts', import.meta.url), { type: 'module', name: `k3d-chunks${wd}${globalThis.location?.search ?? ''}` });
        w.onmessage = (e: MessageEvent<FromWorker>) => this.receive(e.data, i);
        w.onerror = (e) => { console.warn('Chunk worker failed, building on the main thread:', e.message); this.fail(); };
        this.ws.push(w);
        this.busy.push(0);
      }
    } catch (e) {
      console.warn('Chunk worker unavailable, building on the main thread', e);
      for (const w of this.ws) w.terminate();
      this.ws = [];
      this.ok = false;
    }
  }

  /** Hand the worker the world (on the first chunk, when the landmark overrides are registered). */
  private start(): void {
    if (this.started) return;
    this.started = true;
    if (!this.ws.length) return;
    const lm = this.lmManager as unknown as { replaced: Set<number>; customRoads: Set<number>; overrides: unknown[] };
    this.ws.forEach((_, i) => this.send({ t: 'init', idBase: 1 + i * 1_000_000, height: { meta: { x0: this.height.x0, z0: this.height.z0, nx: this.height.nx, nz: this.height.nz, cell: this.height.cell } as never, data: this.height.data.slice() }, sites: this.sites(), replaced: [...lm.replaced], roads: [...lm.customRoads], overrides: lm.overrides.length, landmarks: this.lmManager.landmarks }, i));
  }

  private fail(): void {
    this.ok = false;
    for (const w of this.ws) w.terminate();
    this.ws = [];
    for (const b of this.builds.values()) if (!b.result) b.result = 'failed';
    for (const d of this.decor.values()) if (!d.result) d.result = 'failed';
  }

  /** To one worker, or (no index) to every worker. */
  private send(m: ToWorker, to?: number): void {
    try {
      if (to !== undefined) this.ws[to]?.postMessage(m);
      else for (const w of this.ws) w.postMessage(m);
    } catch (e) { console.warn('Chunk worker message failed', e); this.fail(); }
  }

  /** The least busy worker (counting it busy with one more request). */
  private pick(id: number): number {
    let best = 0;
    for (let i = 1; i < this.busy.length; i++) if (this.busy[i] < this.busy[best]) best = i;
    this.busy[best]++;
    this.route.set(id, best);
    return best;
  }

  private receive(m: FromWorker, from: number): void {
    if (m.t === 'error') { console.warn('Chunk worker error:', m.error); return; }
    if (m.t === 'ready') { this.landmarks = m.landmarks; return; }
    // (a high-detail build answers twice, the build and its decorations; a failed build sends no decorations)
    if (m.kind === 'decor' || m.t === 'failed' || !this.decor.has(m.key) || this.decor.get(m.key)!.id !== m.id) {
      if (this.route.get(m.id) === from) { this.busy[from] = Math.max(0, this.busy[from] - 1); this.route.delete(m.id); }
    }
    if (m.t === 'built') for (const [k, v] of Object.entries(m.prof)) this.profile[k] = (this.profile[k] ?? 0) + v;
    if (m.t === 'failed') console.warn(`Chunk worker could not build ${m.key} (${m.kind}), building it on the main thread:`, m.error);
    if (m.t === 'built') registerShared(m.build);
    const result = m.t === 'built' ? m : 'failed';
    let used = false;
    if (m.kind === 'build') {
      const b = this.builds.get(m.key);
      if (b?.id === m.id) { b.result = result; used = true; }
      // a build that failed sends no decorations: its decorations are built on the main thread too
      const d = this.decor.get(m.key);
      if (result === 'failed' && d?.id === m.id && !d.result) d.result = 'failed';
    } else {
      const d = this.decor.get(m.key);
      if (d?.id === m.id) { d.result = result; used = true; }
    }
    if (!used && m.t === 'built') closeBitmaps(m.build);
  }

  /** Drop a finished result that will not be used. */
  private discard(r: Built | 'failed' | undefined): void {
    if (r && r !== 'failed') closeBitmaps(r.build);
  }

  /** A chunk's data arrived (as text, before parsing): the worker parses it and registers its collision too. */
  add(key: string, text: string, data: ChunkData): void {
    this.start();
    if (this.ok) this.send({ t: 'add', key, text, print: fingerprint(data) });
  }

  remove(cx: number, cz: number): void {
    this.dropChunk(`${cx}_${cz}`);
    if (this.ok && this.started) this.send({ t: 'remove', cx, cz });
  }

  /** Forget a chunk's builds and decorations asked for or waiting (its mesh was dropped, its settings are stale). */
  dropChunk(key: string): void {
    this.discard(this.builds.get(key)?.result);
    this.discard(this.decor.get(key)?.result);
    this.builds.delete(key);
    this.decor.delete(key);
  }

  /** Drop the builds (and their decorations) that `keep` says are no longer wanted at their detail level. */
  prune(keep: (key: string, detail: Detail) => boolean): void {
    for (const [key, b] of this.builds) if (!keep(key, b.detail)) this.dropChunk(key);
  }

  /** True when a build of this chunk at this detail level is asked for or waiting to be taken. */
  has(key: string, detail: Detail): boolean {
    return this.builds.get(key)?.detail === detail;
  }

  /** Builds asked for and not taken yet (the worker works through them in order). */
  get queued(): number {
    return this.builds.size;
  }

  /** Run-time state the builders read: the V5 section's walls (collision) and which section is drawn. */
  private syncState(): void {
    const walls = (this.collision as unknown as { extraWalls: unknown }).extraWalls;
    const v5 = `${v5Exclusion.active}/${v5Exclusion.china}`;
    if (walls === this.lastWalls && v5 === this.lastV5) return;
    this.lastWalls = walls;
    this.lastV5 = v5;
    this.send({ t: 'state', walls: walls as unknown[], v5: { active: v5Exclusion.active, china: v5Exclusion.china } });
  }

  /**
   * Ask for a chunk's meshes (and its decorations, for high detail), unless they are asked for already. ChunkManager asks
   * for the next few chunks ahead of the one it is wrapping, so the worker is never idle while the main thread works.
   */
  requestBuild(key: string, detail: Detail, quality: Quality, places: () => Place[]): void {
    if (!this.ok || this.has(key, detail)) return;
    this.syncState();
    const id = this.nextId++;
    this.discard(this.builds.get(key)?.result);
    this.discard(this.decor.get(key)?.result);
    this.builds.set(key, { id, detail });
    const decor = detail === 'high';
    if (decor) this.decor.set(key, { id });
    else this.decor.delete(key);
    this.send({ t: 'build', id, key, detail, quality, decor, places: decor ? places() : undefined }, this.pick(id));
  }

  /** A chunk's build: undefined while the worker is still on it, 'failed' if it could not build it (or was not asked). */
  takeBuild(key: string, detail: Detail): Built | 'failed' | undefined {
    const b = this.builds.get(key);
    if (b?.detail !== detail) return 'failed';
    if (b.result) this.builds.delete(key);
    return b.result;
  }

  /** The decorations of a chunk: asked for together with its high-detail build, or now if they were not. */
  takeDecor(key: string, quality: Quality, places: () => Place[]): Built | 'failed' | undefined {
    let d = this.decor.get(key);
    if (!d) {
      if (!this.ok) return 'failed';
      this.syncState();
      d = { id: this.nextId++ };
      this.decor.set(key, d);
      this.send({ t: 'decor', id: d.id, key, quality, places: places() }, this.pick(d.id));
    }
    if (d.result) this.decor.delete(key);
    return d.result;
  }
}
