// N1-M6 part B: the living city. Ambient traffic (src/life/traffic.ts) and walkers (src/life/walkers.ts) round the
// player, drawn instanced (src/life/LifeRender.ts). Started after the game is ready, so start-up is not delayed; the
// drive graph is the one the GPS already uses, the walker model the character that is already shipped.
// Flag `life` (on by default; `?life=0` = no traffic and no walkers, the N1-M6a city).
import * as THREE from 'three';
import type { WorldManager } from '../world/WorldManager.ts';
import type { Quality, QualityName } from '../ui/GraphicsSettings.ts';
import { loadRouteGraph } from '../ui/Router.ts';
import { CHUNK_SIZE, DATA_ROOT, QUANT } from '../world/config.ts';
import { withDataVersion } from '../version.ts';
import { FURN } from '../world/types.ts';
import { ENV } from '../world/env.ts';
import { SIGNAL_TIMING, inferredSignalsEnabled, signalsEnabled } from '../world/signalsFlag.ts';
import type { SignalsFile } from '../world/signalsFlag.ts';
import { nearestDrivable } from '../vehicle/RoadQuery.ts';
import { Traffic, bodyCircles, rng, SIZE } from './traffic.ts';
import type { FillOptions, Obstacle } from './traffic.ts';
import { Walkers } from './walkers.ts';
import { JobPeople } from './jobPeople.ts';
import type { WalkOptions, Walker } from './walkers.ts';
import type { Threat } from './dodge.ts';
import { getFlags } from '../flags.ts';
import { fritterOpen, fritterPeople, fritterState } from '../world/icons/places.ts';
import { airportEnabled, frontXZ, kerbTravellers } from '../world/district/airport.ts';
import { ehLaneWidth } from '../world/district/eweHai.ts';
import { bazaarRow } from '../world/district/props.ts';

/** S3c: the middle of the airport's arrival kerb. */
const KERB_MID = frontXZ(100, 0);
import { LifeRender, PAINTS, bakeStandInWalker } from './LifeRender.ts';
import type { ParkedDraw } from './LifeRender.ts';

interface Budget {
  vehicles: number; walkers: number;
  /** Share of hatchback, saloon, SUV, kapcai, taxi, pickup. A kind with 0 is not built (one draw call less). */
  kinds: readonly number[];
  /** N1-M7: parked vehicles drawn (the nearest ones), in the same meshes. */
  parked: number;
  /** Vehicles appear between these distances and are removed beyond `far`. */
  vMin: number; vMax: number; vFar: number;
  wMin: number; wMax: number; wFar: number;
  /** Vertex clustering of the walker model, metres (0 = the model as it is). */
  cell: number;
}

/** What each preset can afford. Low is the phone: two vehicle kinds, a coarse walker, a short ring. */
export const LIFE_BUDGET: Record<QualityName, Budget> = {
  low: { vehicles: 8, walkers: 9, kinds: [3, 0, 0, 2, 0, 0], parked: 6, vMin: 45, vMax: 130, vFar: 175, wMin: 12, wMax: 55, wFar: 72, cell: 0.05 },
  medium: { vehicles: 18, walkers: 22, kinds: [6, 6, 4, 8, 1, 3], parked: 12, vMin: 55, vMax: 190, vFar: 245, wMin: 14, wMax: 75, wFar: 95, cell: 0.03 },
  high: { vehicles: 26, walkers: 34, kinds: [6, 6, 4, 8, 1, 3], parked: 16, vMin: 55, vMax: 230, vFar: 290, wMin: 14, wMax: 90, wFar: 112, cell: 0 },
};

export interface LifeHost {
  world: WorldManager;
  baseUrl: string;
  /** Upload the textures and compile the programs of `o` for the render path in use; resolves when they are ready. */
  prepare(o: THREE.Object3D): Promise<void>;
}

/** What the traffic gives way to besides itself. */
export interface PlayerState {
  x: number; z: number; vx: number; vz: number; driving: boolean;
  /** The player's car, wherever it stands (null until it has been placed). */
  car: { x: number; z: number; heading: number; spec: { halfLen: number; halfWid: number } } | null;
}

const WALLS = 3;

export class Life {
  traffic: Traffic | null = null;
  walkers: Walkers | null = null;
  render: LifeRender | null = null;
  private host: LifeHost;
  private quality: QualityName;
  private token = 0;
  /** Seconds left of filling the ring from close by (the first fill, and after the player was moved somewhere else). */
  private fresh = 4;
  private last = new THREE.Vector2(Infinity, Infinity);
  private obstacles: Obstacle[] = [];
  private walled = 0;
  /** Seconds not simulated yet, seconds since the simulation last ran, and a frame counter. */
  private owed = 0;
  private age = 0;
  private tick = 0;
  /**
   * Measuring only (tools/dev/life-probe.ts --ab): while true nothing is simulated or drawn, as with `?life=0`, so the
   * cost of the traffic and the walkers can be read from one page by switching it to and fro.
   */
  suspended = false;
  /** Milliseconds of one update: a running mean and a slowly fading maximum (debug hook, life-probe). */
  cost = 0;
  costMax = 0;
  /** Frames left of drawing the vehicle meshes once, out of sight (LifeRender.warm). */
  private warm = 0;
  /** N1-M7 (set by src/play/Play.ts each frame): the parked vehicles to draw, and what else stands in the traffic's way. */
  parked: readonly ParkedDraw[] = [];
  extraObstacles: readonly Obstacle[] = [];
  /** N1-M7: no parked vehicles are drawn (`?m7=0`). */
  noParked = false;
  /** N3-M1 (flag `jobpeople`): the person at a job's pick-up and drop-off (Play says where and when). */
  jobPeople: JobPeople | null = null;
  /**
   * P3 (adaptive quality): the share of the preset's vehicles and walkers the streets are filled up to. Those already
   * there are not removed: they thin out as they drive and walk away.
   */
  crowd = 1;

  constructor(host: LifeHost, quality: Quality) { this.host = host; this.quality = quality.name; }

  /** What the preset can afford. With `noParked` (`?m7=0`) it is the N1-M6 city: no parked vehicles, no taxi or pickup in the traffic. */
  get budget(): Budget {
    if (!this.noParked) return LIFE_BUDGET[this.quality];
    if (!this.m6) {
      const o = {} as Record<QualityName, Budget>;
      for (const q of Object.keys(LIFE_BUDGET) as QualityName[]) o[q] = { ...LIFE_BUDGET[q], parked: 0, kinds: LIFE_BUDGET[q].kinds.map((w, i) => (i < 4 ? w : 0)) };
      this.m6 = o;
    }
    return this.m6[this.quality];
  }
  private m6: Record<QualityName, Budget> | null = null;
  /** True once vehicles can be drawn. */
  get active(): boolean { return !!this.render && !!this.traffic; }

  /** Load the drive graph, build the meshes, compile their programs; then the walker VAT. Safe to call again. */
  async start(): Promise<void> {
    const token = ++this.token, { world } = this.host, c = world.collision;
    try {
      const ver = world.manifest.hash || undefined;
      const [graph, sigFile] = await Promise.all([
        loadRouteGraph(withDataVersion(`${this.host.baseUrl}${DATA_ROOT}/drive-graph.json`, ver)),
        fetch(withDataVersion(`${this.host.baseUrl}${DATA_ROOT}/signals.json`, ver))
          .then((r) => (r.ok ? (r.json() as Promise<SignalsFile>) : null))
          .catch(() => null),
      ]);
      if (token !== this.token) return;
      if (!sigFile && signalsEnabled()) console.warn('signals.json did not load: the traffic ignores the signals this session');
      const dataAt = (cx: number, cz: number) => world.chunks.dataAt(cx, cz);
      this.traffic ??= new Traffic(graph, {
        ground: (x, z, y) => c.groundAt(x, z, y).h,
        loaded: (x, z) => c.isLoaded(x, z),
        // (street fix: on Jalan Ewe Hai the traffic has the one lane between the parking bays, not the kerb-to-kerb width)
        width: (x, z) => ehLaneWidth(x, z) ?? nearestDrivable(dataAt, x, z, 0, 12)?.width ?? null,
        rowLeft: world.streetCars ? bazaarRow : undefined,
        // Jalan China is the hand-built street where the player's car waits in the only free lane between parked cars
        closed: (name) => name === 'Jalan China',
        roadRules: signalsEnabled(),
        // (without signals.json the traffic obeys no signal rather than night 1's per-node phases, which the N2-M3
        // poles do not show)
        signalSpec: signalsEnabled() ? (x, z) => {
          if (!sigFile) return false;
          const allowInf = inferredSignalsEnabled();
          for (const j of sigFile.junctions) {
            if (j.inferred && !allowInf) continue;
            for (const [nx, nz] of j.nodes) {
              if (Math.hypot(nx - x, nz - z) < 2.8) {
                return { jctId: j.id, refAngle: (j.refDeg * Math.PI) / 180, crossAngle: j.crossDeg === undefined ? undefined : (j.crossDeg * Math.PI) / 180 };
              }
            }
          }
          return false;
        } : undefined,
        signal: (x, z) => {
          // (no answer until every chunk within reach is loaded: a "no" would be remembered for the whole session)
          let known = true;
          for (let cz = Math.floor((z - 18) / CHUNK_SIZE); cz <= Math.floor((z + 18) / CHUNK_SIZE); cz++)
            for (let cx = Math.floor((x - 18) / CHUNK_SIZE); cx <= Math.floor((x + 18) / CHUNK_SIZE); cx++) {
              const d = dataAt(cx, cz);
              if (!d) { if (world.manifest.chunks.includes(`${cx}_${cz}`)) known = false; continue; }
              const f = d.furn;
              if (!f) continue;
              for (let i = 0; i < f.length; i += 5) if (f[i] === FURN.signal && f[i + 4] === 0 && Math.hypot(cx * CHUNK_SIZE + f[i + 1] / QUANT - x, cz * CHUNK_SIZE + f[i + 2] / QUANT - z) < 18) return true;
            }
          return known ? false : null;
        },
      });
      this.walkers ??= new Walkers({
        chunk: dataAt,
        ground: (x, z, y) => c.groundAt(x, z, y).h,
        clear: (x, z, y) => {
          if (!c.isLoaded(x, z) || c.inWater(x, z) || c.insideBuilding(x, z, y)) return false;
          const [rx, rz] = c.resolve(x, z, 0.32, y);
          return Math.abs(rx - x) + Math.abs(rz - z) < 0.02;
        },
        view: (fx, fz, x, z, y) => {
          const eye = c.groundAt(fx, fz, y + 2).h + 1.6;
          return { open: c.rayWalls(fx, eye, fz, (x - fx) * 0.98, y + 1.4 - eye, (z - fz) * 0.98) >= 1, onScreen: this.render?.inView(x, y, z) ?? true };
        },
      }, rng(20261127));
      this.walkers.dodging = getFlags().dodge;
      this.walkers.peopled = getFlags().people;
      if (getFlags().jobpeople) this.jobPeople ??= new JobPeople({ ground: this.walkers.host.ground, clear: this.walkers.host.clear, road: (x, z) => nearestDrivable(dataAt, x, z, 0, 14) }, getFlags().dodge);
      const b = this.budget, render = new LifeRender({ vehicles: b.vehicles, walkers: b.walkers, kinds: b.kinds, shadows: this.quality !== 'low', parked: b.parked }, world.materials.pools);
      this.traffic.pitch = this.quality !== 'low';
      // (whatever the new preset does not draw must not stay in the simulation, unseen)
      this.traffic.trim(b.kinds, b.vehicles);
      this.walkers.trim(b.walkers);
      try { await this.host.prepare(render.group); } catch (e) { render.dispose(); throw e; }
      if (token !== this.token) { render.dispose(); return; }
      this.render = render;
      world.scene.add(render.group);
      this.fresh = 4; this.warm = this.traffic.vehicles.length ? 0 : 3;
      // N2-M0a: bake the procedural stand-in figure so `casual-character.glb` is never downloaded while the picker is
      // open or when another character is chosen.
      const bake = bakeStandInWalker(b.cell);
      if (token !== this.token) { bake.geometry.dispose(); bake.texture.dispose(); return; }
      const mesh = render.setWalkers(bake);
      await this.host.prepare(mesh);
      mesh.visible = true;
    } catch (e) {
      console.warn('Ambient traffic and walkers unavailable:', e);
    }
  }

  /** A new preset: other meshes, another ring. The simulation carries on. */
  setQuality(q: Quality): void {
    if (q.name === this.quality) return;
    this.quality = q.name;
    if (!this.traffic) return; // not started (or switched off)
    this.stopRender();
    void this.start();
  }

  private stopRender(): void {
    this.token++;
    this.render?.dispose();
    this.render = null;
    this.warm = 0;
    this.clearWalls();
  }

  /** N3-M4: the player's vehicle as the walkers see it: driven, or standing where it was left. */
  private readonly threat: Threat = { x: 0, z: 0, hx: 0, hz: 1, vx: 0, vz: 0, halfLen: 0, halfWid: 0 };
  private threatOf(player: PlayerState): Threat | null {
    const car = player.car, t = this.threat;
    if (!car) return null;
    t.x = car.x; t.z = car.z; t.hx = Math.sin(car.heading); t.hz = Math.cos(car.heading);
    t.vx = player.driving ? player.vx : 0; t.vz = player.driving ? player.vz : 0;
    t.halfLen = car.spec.halfLen; t.halfWid = car.spec.halfWid;
    return t;
  }

  private clearWalls(): void {
    for (let i = 0; i < this.walled; i++) this.host.world.collision.setDynamicWall(`life${i}`, null);
    this.walled = 0;
  }

  /**
   * One frame. `running` is false behind the start screen and the pause menu (everything stands still but stays drawn).
   * Night and `rain` (0..1) thin the streets out.
   */
  update(dt: number, fx: number, fz: number, player: PlayerState, running: boolean, rain: number): void {
    const t = this.traffic, w = this.walkers, r = this.render;
    if (!t || !w || !r) return;
    // The signal heads follow the traffic's own clock, also on the frames below that return early (warm-up,
    // suspended), where WorldManager would otherwise run them on alone; wrapped to one cycle for mediump GPUs.
    ENV.uSignalTime.value = t.time % SIGNAL_TIMING.cycle;
    r.group.visible = !this.suspended;
    if (this.suspended) return;
    const t0 = performance.now();
    if (this.warm > 0 && !t.vehicles.length) { this.warm--; r.warm(fx, this.host.world.collision.groundAt(fx, fz, 1e6).h, fz); return; }
    // The Low preset (the phone) simulates every second frame and lets everything glide on in between.
    this.owed += running ? Math.min(dt, 0.1) : 0;
    const glide = running && this.quality === 'low' && (this.tick++ & 1) === 1;
    if (glide) this.age = this.owed;
    else if (running) {
      dt = Math.min(this.owed, 0.2);
      this.owed = 0; this.age = 0;
      const night = ENV.uNight.value;
      const b = this.budget, c = this.host.world.collision;
      if (Math.hypot(fx - this.last.x, fz - this.last.y) > 60) this.fresh = 4; // moved somewhere else: fill from close by
      this.fresh = Math.max(0, this.fresh - dt);
      this.last.set(fx, fz);
      // icons Q3 (round 2): smoke haze keeps people indoors (fewer walkers) and thins the traffic a little
      const smoke = this.host.world.smoke;
      const fill: FillOptions = { want: Math.round(b.vehicles * (1 - 0.45 * night) * (1 - 0.25 * smoke) * this.crowd), rMin: b.vMin, rMax: b.vMax, far: b.vFar, kinds: b.kinds, tints: PAINTS.length, busy: getFlags().busyroads ? (this.quality === 'low' ? 0.8 : 0.7) : undefined };
      const walk: WalkOptions = { want: Math.round(b.walkers * (1 - 0.5 * night) * (1 - 0.6 * rain) * (1 - 0.55 * smoke) * this.crowd), rMin: b.wMin, rMax: b.wMax, far: b.wFar };
      // what the traffic brakes for: the player (the car as circles along it) and every walker
      const obs = this.obstacles;
      let n = 0;
      const put = (x: number, z: number, rad: number, vx: number, vz: number) => {
        const o = obs[n] ?? (obs[n] = { x: 0, z: 0, r: 0, vx: 0, vz: 0 });
        o.x = x; o.z = z; o.r = rad; o.vx = vx; o.vz = vz; n++;
      };
      if (!player.driving) put(player.x, player.z, 0.5, player.vx, player.vz);
      if (player.car) {
        const car = player.car, hx = Math.sin(car.heading), hz = Math.cos(car.heading), vx = player.driving ? player.vx : 0, vz = player.driving ? player.vz : 0;
        for (const a of bodyCircles(car.spec.halfLen)) put(car.x + hx * a, car.z + hz * a, 1.0, vx, vz);
      }
      for (const p of w.list) put(p.x, p.z, 0.3, Math.sin(p.heading) * p.v, Math.cos(p.heading) * p.v);
      for (const p of this.queue) put(p.x, p.z, 0.3, 0, 0);
      if (this.jobPeople) for (const p of this.jobPeople.list) put(p.x, p.z, 0.3, Math.sin(p.heading) * p.v, Math.cos(p.heading) * p.v);
      for (const o of this.extraObstacles) put(o.x, o.z, o.r, 0, 0);
      obs.length = n;
      t.update(dt, fx, fz, fill, obs, this.fresh > 0 && t.vehicles.length < fill.want * 0.7);
      w.update(dt, fx, fz, walk, player.x, player.z, this.fresh > 0 && w.list.length < walk.want * 0.7, this.threatOf(player));
      this.jobPeople?.update(dt, { x: player.x, z: player.z, driving: player.driving, car: this.threatOf(player) });
      // the nearest vehicles block the walking player (and the walking camera), like the parked car does
      let k = 0;
      if (!player.driving) for (const v of t.vehicles) {
        if (k >= WALLS) break;
        if (Math.abs(v.x - player.x) > 9 || Math.abs(v.z - player.z) > 9) continue;
        const s = SIZE[v.kind], hx = Math.sin(v.heading), hz = Math.cos(v.heading), a = s.half, e = s.hw;
        c.setDynamicWall(`life${k++}`, [
          v.x + hx * a + hz * e, v.z + hz * a - hx * e, v.x + hx * a - hz * e, v.z + hz * a + hx * e,
          v.x - hx * a - hz * e, v.z - hz * a + hx * e, v.x - hx * a + hz * e, v.z - hz * a - hx * e,
        ], v.y + 1.3);
      }
      for (let i = k; i < this.walled; i++) c.setDynamicWall(`life${i}`, null);
      this.walled = k;
    }
    ENV.uSignalTime.value = t.time % SIGNAL_TIMING.cycle;
    this.fritterQueue(rain);
    this.kerbQueue(fx, fz);
    let list = w.list;
    const folk = this.jobPeople?.list ?? [];
    if (this.queue.length || this.travellers.length || folk.length) {
      // (one array kept from frame to frame: the standing people first, so the walker budget never drops them)
      list = this.merged; list.length = 0;
      for (const p of folk) list.push(p);
      for (const p of this.queue) list.push(p);
      for (const p of this.travellers) list.push(p);
      for (const p of w.list) list.push(p);
    }
    r.sync(t.vehicles, list, this.age, this.parked);
    const ms = performance.now() - t0;
    this.cost += (ms - this.cost) * 0.02; this.costMax = Math.max(this.costMax * 0.999, ms);
  }

  /**
   * Icons Q2: while the banana fritter cart trades (13:00-15:00, not in heavy rain, and only where the street section
   * draws it) its vendor and a short queue stand at it: standing walkers, drawn with the others (no extra draw call).
   */
  readonly queue: Walker[] = [];
  private fritterQueue(rain: number): void {
    const a = fritterState.anchor, want = !!a && fritterOpen(this.host.world.hour, rain);
    if (!want) { this.queue.length = 0; return; }
    if (this.queue.length) return;
    const c = this.host.world.collision, h = this.host.world.height;
    fritterPeople(a!).forEach((p, i) => {
      const y = c.groundAt(p.x, p.z, h.sample(p.x, p.z) + 1.5).h;
      this.queue.push({
        id: -1 - i, pts: new Float32Array([p.x, p.z]), cum: new Float32Array([0]), len: 0, s: 0, dir: 1, pace: 0, v: 0, wait: 0,
        stand: true, arcade: false, x: p.x, y, z: p.z, gy: y, heading: p.heading, phase: 0, look: 7919 * (i + 3), height: i === 0 ? 1.58 : 1.6 + 0.07 * (i % 3), dead: false,
      });
    });
  }

  /**
   * S3c: travellers waiting with their suitcases at the airport's arrival kerb (district/airport.ts kerbTravellers; the
   * suitcases are in the terminal's mesh) while the player is within 180 m: standing walkers, drawn with the others.
   */
  readonly travellers: Walker[] = [];
  private readonly merged: Walker[] = [];
  private kerbQueue(fx: number, fz: number): void {
    const [kx, kz] = KERB_MID;
    if (!airportEnabled() || Math.hypot(fx - kx, fz - kz) > 180) { this.travellers.length = 0; return; }
    const c = this.host.world.collision, h = this.host.world.height;
    if (this.travellers.length || !c.isLoaded(kx, kz)) return;
    kerbTravellers().forEach((p, i) => {
      const y = c.groundAt(p.x, p.z, h.sample(p.x, p.z) + 1.5).h;
      this.travellers.push({
        id: -100 - i, pts: new Float32Array([p.x, p.z]), cum: new Float32Array([0]), len: 0, s: 0, dir: 1, pace: 0, v: 0, wait: 0,
        stand: true, arcade: false, x: p.x, y, z: p.z, gy: y, heading: p.heading, phase: 0, look: 104729 * (i + 5), height: 1.55 + 0.05 * (i % 4), dead: false,
      });
    });
  }

  /** Numbers for the debug hook and the tests. */
  get stats(): { vehicles: number; walkers: number; walkerTriangles: number } {
    return { vehicles: this.traffic?.vehicles.length ?? 0, walkers: this.walkers?.list.length ?? 0, walkerTriangles: this.render?.walkerTriangles ?? 0 };
  }
}
