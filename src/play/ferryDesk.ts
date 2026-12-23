// E9 (PLAN_ECONOMY.md): the tambang river ferry in the game. A tambang lies moored at each of the nine mapped jetties
// (src/play/jetties.json); on foot beside one, E takes the helm. Passengers board there for a jetty across the river
// (ferry.ts); brought alongside it they pay, and the next passengers board for the way back. E (or the touch EXIT button)
// steps ashore, at a jetty only. The boat is steered through the same input as a car (the keys, or the touch pedals and
// steering pad), with its own physics (BoatPhysics.ts: it cannot leave the water) and its own chase camera; the car stays
// parked where it was left. Every tambang is one instance of one InstancedMesh drawn with the traffic's vehicle material
// (TambangModel.ts): one draw call when any is in view, no new shader program. The flag is `ferry` (`?ferry=0`: none).
import * as THREE from 'three';
import type { WorldManager } from '../world/WorldManager.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import type { Input } from '../player/Input.ts';
import type { Driving } from '../vehicle/Driving.ts';
import { ChaseCamera } from '../vehicle/ChaseCamera.ts';
import { BoatBody, TAMBANG } from '../vehicle/BoatPhysics.ts';
import type { BoatEnv } from '../vehicle/BoatPhysics.ts';
import { NEUTRAL } from '../vehicle/VehiclePhysics.ts';
import { TAMBANG_PAINTS, tambangGeometry } from '../vehicle/TambangModel.ts';
import { vehicleMaterial } from '../life/LifeRender.ts';
import { boxOverlap } from './crash.ts';
import type { Box } from './crash.ts';
import { tuning } from './economy.ts';
import { formatRM } from './missions.ts';
import { BOARD_RANGE, VISIT_RANGE, alongside, board, crossingLine, hullGap, nearestJetty, parseJetties } from './ferry.ts';
import type { Crossing, Jetty } from './ferry.ts';
import file from './jetties.json' with { type: 'json' };

export interface FerryHost {
  world: WorldManager;
  player: PlayerController;
  driving: Driving;
  camera: THREE.PerspectiveCamera;
  rand(): number;
  /** The passengers paid: the money in (the ledger's River ferry), the crossing counted, the game saved. */
  paid(amount: number): void;
  toast(text: string, seconds?: number): void;
  /** The marker over the jetty the passengers are going to (null: none). */
  mark(at: { x: number; z: number } | null): void;
  /** The HUD's job line has changed. */
  changed(): void;
  /** Why a tambang cannot be taken now ('' = it can): a job in hand, a time trial. */
  busy(): string;
  /** Readies a new object's programs before it is first drawn. */
  prepare(o: THREE.Object3D): void;
}

/** A tambang: the jetty it belongs to and where it lies now. */
interface Boat { home: number; x: number; z: number; heading: number; paint: THREE.Color; phase: number }

/** Boats further than this from the player are not drawn (m). */
const DRAW_RANGE = 700;
/** A boat left at another jetty goes home once both it and its jetty are this far from the player (m). */
const HOME_RANGE = 260;

export class FerryDesk {
  readonly jetties: Jetty[];
  readonly boats: Boat[];
  /** The tambang at the helm (its physics), while `active`. */
  readonly boat: BoatBody;
  readonly camera: ChaseCamera;
  /** Where the helm is and how it moves (the world streams round it; the walker rides along, hidden). */
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  /** The passengers aboard, or null. */
  crossing: Crossing | null = null;
  /** The passengers waiting at each jetty (by id): they wait until carried, so stepping ashore and back does not choose others. */
  private readonly waiting = new Map<number, Crossing | null>();
  /** Crossings paid this session (tests and diagnostics). */
  readonly done: { from: string; to: string; passengers: number; fare: number }[] = [];
  /** Index of the boat at the helm, -1 on foot. */
  private helmIdx = -1;
  /** The moored boat within reach of the walker (E boards it), -1 none. */
  private reach = -1;
  /** The jetty the boat at the helm lies alongside now, or null. */
  private at: Jetty | null = null;
  private host: FerryHost;
  readonly mesh: THREE.InstancedMesh;
  private paintAttr: THREE.InstancedBufferAttribute;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private p = new THREE.Vector3();
  private s = new THREE.Vector3(1, 1, 1);
  private time = 0;
  private homeAcc = 0;
  private lookAcc = 1;
  private toastWait = 0;
  private visited = false;
  /** The visit hint is armed once the walker has been out of every jetty's range (the start point is 14 m from Batu Jetty). */
  private armed = false;
  private prepared = false;
  private boardText: { text: string; price: string | null };

  constructor(host: FerryHost) {
    this.host = host;
    this.jetties = parseJetties(file);
    this.boats = this.jetties.map((j, i) => ({ home: i, x: j.dock[0], z: j.dock[1], heading: j.dock[2], paint: new THREE.Color(TAMBANG_PAINTS[i % TAMBANG_PAINTS.length]), phase: i * 1.7 }));
    const c = host.world.collision, chunks = host.world.chunks;
    const me: Box = { x: 0, z: 0, heading: 0, half: TAMBANG.halfLen, hw: TAMBANG.halfWid }, other: Box = { x: 0, z: 0, heading: 0, half: TAMBANG.halfLen, hw: TAMBANG.halfWid };
    const env: BoatEnv = {
      loaded: (x, z) => c.isLoaded(x, z) && chunks.isReady(x, z),
      hasData: (x, z) => chunks.hasData(x, z),
      water: (x, z) => c.inWater(x, z),
      overhead: (x, z) => c.overhead(x, z),
      // (the other tambang are in the way as the walls are)
      boxContact: (x, z, fx, fz, a, b, y) => {
        const hit = c.boxContact(x, z, fx, fz, a, b, y);
        if (hit) return hit;
        me.x = x; me.z = z; me.heading = Math.atan2(fx, fz); me.half = a; me.hw = b;
        for (let i = 0; i < this.boats.length; i++) {
          if (i === this.helmIdx) continue;
          const o = this.boats[i];
          if (Math.abs(o.x - x) > 10 || Math.abs(o.z - z) > 10) continue;
          other.x = o.x; other.z = o.z; other.heading = o.heading;
          const ov = boxOverlap(me, other);
          if (ov) return { px: ov.px, pz: ov.pz, cx: o.x, cz: o.z };
        }
        return null;
      },
    };
    this.boat = new BoatBody(env);
    this.camera = new ChaseCamera(host.camera, c);
    const t = tuning('ferry');
    this.boardText = { text: 'Take the tambang', price: `Passengers pay ${formatRM(t.perPassenger)} each` };

    const g = tambangGeometry();
    this.paintAttr = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, this.boats.length) * 4), 4);
    this.paintAttr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPaint', this.paintAttr);
    this.mesh = new THREE.InstancedMesh(g, vehicleMaterial(), Math.max(1, this.boats.length));
    this.mesh.name = 'tambang';
    this.mesh.count = 0;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.userData.noAO = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    host.world.scene.add(this.mesh);
  }

  /** True while the player is at a tambang's helm. */
  get active(): boolean { return this.helmIdx >= 0; }

  /** True on foot with a moored tambang within reach (E boards it). */
  get canBoard(): boolean { return this.helmIdx < 0 && this.reach >= 0; }

  /** True at the helm alongside a jetty (E steps ashore). */
  get canLeave(): boolean { return this.helmIdx >= 0 && !!this.at; }

  /** The jetty the boat at the helm lies alongside, or null. */
  get alongside(): Jetty | null { return this.at; }

  /** The HUD's job line while at the helm (null on foot). */
  hud(): string | null {
    return this.active ? crossingLine(this.crossing) : null;
  }

  /** Once a frame (Play.update), on foot or at the helm: the board prompt, the jetty visit, the boats going home, drawing. */
  update(dt: number, inputOn: boolean): void {
    this.time += dt;
    this.toastWait -= dt;
    const p = this.host.player.position, d = this.host.driving;
    if (!this.active) {
      // the moored boat within reach of the walker (a handful of boats: every frame)
      let best = -1, bd = BOARD_RANGE;
      if (!d.active) for (let i = 0; i < this.boats.length; i++) {
        const b = this.boats[i];
        if (Math.abs(b.x - p.x) > 12 || Math.abs(b.z - p.z) > 12 || p.y > 4.5) continue;
        const gap = hullGap(b.x, b.z, b.heading, p.x, p.z);
        if (gap <= bd) { bd = gap; best = i; }
      }
      this.reach = best;
      d.boardLabel = inputOn && best >= 0 ? this.boardText : null;
      // the plan's unlock, "visit a jetty": the first jetty walked up to says what the tambang is for (not the one a new
      // game starts beside: its toast would take the place of the start's own)
      if (!this.visited && (this.lookAcc += dt) >= 0.25) {
        this.lookAcc = 0;
        const n = nearestJetty(p.x, p.z, this.jetties);
        if (n && n.d > VISIT_RANGE) this.armed = true;
        else if (n && this.armed && !d.active) {
          this.visited = true;
          const t = tuning('ferry');
          this.host.toast(`${n.jetty.name}: a tambang waits at the jetty. Take the helm (${this.touchKey()}) and carry passengers across the river, ${formatRM(t.perPassenger)} each.`, 5);
        }
      }
    }
    // a boat left at another jetty goes home once nobody is near to see it go
    if ((this.homeAcc += dt) >= 1) {
      this.homeAcc = 0;
      this.boats.forEach((b, i) => {
        const j = this.jetties[b.home];
        if (i === this.helmIdx || (b.x === j.dock[0] && b.z === j.dock[1])) return;
        if (Math.hypot(b.x - p.x, b.z - p.z) > HOME_RANGE && Math.hypot(j.dock[0] - p.x, j.dock[1] - p.z) > HOME_RANGE) { b.x = j.dock[0]; b.z = j.dock[1]; b.heading = j.dock[2]; }
      });
    }
    // (at the helm main.ts draws them after the boat has moved, so that it and the chase camera agree)
    if (!this.active) this.sync();
  }

  private touchKey(): string { return document.body.classList.contains('touch') ? 'tap the prompt' : 'E'; }

  /** E on foot beside a moored tambang: take the helm. Returns false (with a toast saying why) when it cannot. */
  board(): boolean {
    const i = this.reach;
    if (this.active || i < 0) return false;
    const why = this.host.busy();
    if (why) { this.host.toast(why, 3); return false; }
    const b = this.boats[i], { player, driving } = this.host;
    this.helmIdx = i;
    this.reach = -1;
    driving.boardLabel = null;
    this.boat.place(b.x, b.z, b.heading);
    this.position.set(b.x, this.boat.y, b.z);
    this.velocity.set(0, 0, 0);
    player.velocity.set(0, 0, 0);
    player.visual.root.visible = false;
    driving.hidePrompt();
    driving.helm(true);
    this.camera.snap(this.boat);
    this.at = alongside(b.x, b.z, 0, this.jetties);
    this.crossing = null;
    if (this.at) this.passengers(this.at);
    else this.host.toast('Steer to a jetty for passengers.', 3);
    this.host.changed();
    return true;
  }

  /** New passengers board at `j` (none when no jetty across is within reach); `paid`: the fare just paid there, said first. */
  private passengers(j: Jetty, paid = ''): void {
    const host = this.host;
    if (!this.waiting.has(j.id)) this.waiting.set(j.id, board(j, this.jetties, tuning('ferry'), host.rand(), host.rand()));
    this.crossing = this.waiting.get(j.id) ?? null;
    const c = this.crossing;
    if (c) {
      host.mark({ x: c.to.stand[0], z: c.to.stand[2] });
      host.toast(`${paid ? `${paid} Next: ` : ''}${c.passengers} passenger${c.passengers === 1 ? '' : 's'} board${c.passengers === 1 ? 's' : ''} for ${c.to.name} across the river: ${formatRM(c.fare)} when you bring them alongside.`, paid ? 5 : 4);
    } else {
      host.mark(null);
      host.toast(`${paid ? `${paid} ` : ''}No passengers at ${j.name} just now.`, 3);
    }
    host.changed();
  }

  /** One step at the helm (the keys, or the touch pedals and steering pad, through Input). */
  drive(dt: number, input: Input): void {
    if (!this.active) return;
    const b = this.boat;
    b.update(dt, { throttle: input.moveY, steer: input.moveX, handbrake: input.handbrake });
    this.after();
    if (b.blocked && b.impact > 0.25 && this.toastWait <= 0) {
      this.toastWait = 2;
      this.host.toast(b.blocked === 'bank' ? 'The bank: steer the tambang back into open water.' : b.blocked === 'deck' ? 'Too low to pass under: go round the pier.' : b.blocked === 'loading' ? 'Loading the next stretch of river…' : b.blocked === 'edge' ? 'Edge of the mapped area' : 'Something is in the way.', 2);
    }
    // alongside a jetty: the passengers bound for it pay, and the next board for the way back
    const j = alongside(b.x, b.z, b.speed, this.jetties), was = this.at;
    this.at = j;
    const c = this.crossing;
    if (j && c && j === c.to) {
      this.crossing = null;
      this.waiting.delete(c.from.id);
      this.host.paid(c.fare);
      this.done.push({ from: c.from.name, to: c.to.name, passengers: c.passengers, fare: c.fare });
      this.passengers(j, `${c.passengers} passenger${c.passengers === 1 ? '' : 's'} paid ${formatRM(c.fare)} at ${j.name}.`);
    } else if (j && !c && j !== was) this.passengers(j);
  }

  /** The tambang while nobody steers it (OP fly mode): it drifts to a stop. */
  coast(dt: number): void {
    if (!this.active) return;
    this.boat.update(dt, { ...NEUTRAL, handbrake: true });
    this.after();
  }

  private after(): void {
    const b = this.boat, s = this.boats[this.helmIdx];
    s.x = b.x; s.z = b.z; s.heading = b.heading;
    this.position.set(b.x, b.y, b.z);
    this.velocity.set(b.vx, 0, b.vz);
  }

  /** At the helm, once a frame: the prompt to step ashore and the speedometer. */
  helmHud(promptAllowed: boolean): void {
    if (!this.active) return;
    const b = this.boat, d = this.host.driving;
    d.ashorePrompt(promptAllowed && this.at ? `Step ashore at ${this.at.name}` : null);
    d.gauge(b.kmh, b.vf < -0.2 ? 'R' : b.vf > 0.2 ? 'D' : 'N', this.at ? 'AT THE JETTY' : '');
  }

  /**
   * Step ashore at the jetty alongside (E, the touch EXIT button). `force` (teleports, the pause menu's resets): at once,
   * wherever the boat is; the walker is put at the nearest jetty and the caller may move them on. False (and a toast)
   * when not alongside a jetty.
   */
  leave(force = false): boolean {
    if (!this.active) return false;
    const b = this.boat, { player, driving } = this.host;
    let j = alongside(b.x, b.z, b.speed, this.jetties);
    if (!j && !force) {
      const n = nearestJetty(b.x, b.z, this.jetties);
      this.host.toast(b.speed > 1.3 && n && Math.hypot(n.jetty.dock[0] - b.x, n.jetty.dock[1] - b.z) < 12 ? 'Slow down to come alongside.' : `Bring the tambang alongside a jetty to step ashore${n ? ` (nearest: ${n.jetty.name}, ${Math.round(n.d)} m)` : ''}.`, 3);
      return false;
    }
    j ??= nearestJetty(b.x, b.z, this.jetties)!.jetty;
    const c = this.crossing;
    if (c && c.from !== j && !force) this.host.toast(`Your ${c.passengers} passenger${c.passengers === 1 ? '' : 's'} for ${c.to.name} stay${c.passengers === 1 ? 's' : ''} aboard for the next boat: no fare.`, 3.5);
    b.vf = b.vl = b.yawRate = 0;
    this.after();
    this.helmIdx = -1;
    this.crossing = null;
    this.at = null;
    this.host.mark(null);
    const [sx, , sz] = j.stand;
    player.teleport(sx, sz);
    player.heading = Math.atan2(sx - b.x, sz - b.z);
    player.velocity.set(0, 0, 0);
    this.velocity.set(0, 0, 0);
    driving.helm(false);
    this.host.changed();
    return true;
  }

  /** Where a saved game should stand the walker while at the helm: the boarding place of the nearest jetty. */
  ashore(): { x: number; y: number; z: number; heading: number } | null {
    if (!this.active) return null;
    const n = nearestJetty(this.boat.x, this.boat.z, this.jetties);
    return n ? { x: n.jetty.stand[0], y: n.jetty.stand[1], z: n.jetty.stand[2], heading: 0 } : null;
  }

  /** Copy the boats onto the instances: those within DRAW_RANGE of the player, bobbing on the swell. */
  sync(): void {
    const { m, q, e, p, s, paintAttr } = this, px = this.host.player.position.x, pz = this.host.player.position.z;
    let n = 0;
    for (let i = 0; i < this.boats.length; i++) {
      const b = this.boats[i];
      if (Math.abs(b.x - px) > DRAW_RANGE || Math.abs(b.z - pz) > DRAW_RANGE) continue;
      const helm = i === this.helmIdx, t = this.time + b.phase;
      const y = helm ? this.boat.y : 0.03 * Math.sin(t * 1.6) + 0.015 * Math.sin(t * 2.7);
      e.set(helm ? -this.boat.pitch : 0.012 * Math.sin(t * 1.2), b.heading, helm ? this.boat.roll : 0.02 * Math.sin(t * 1.05 + 1));
      q.setFromEuler(e);
      m.compose(p.set(b.x, y, b.z), q, s);
      this.mesh.setMatrixAt(n, m);
      // (w: 0 under way with passengers, the bow lamp lit at night; 2 moored or empty, the passengers folded away)
      paintAttr.setXYZW(n, b.paint.r, b.paint.g, b.paint.b, helm && this.crossing ? 0 : 2);
      n++;
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    paintAttr.needsUpdate = true;
    if (n) {
      this.mesh.computeBoundingSphere();
      // (the traffic's program, so normally ready already; the first time a tambang is in range it is made sure of)
      if (!this.prepared) { this.prepared = true; this.host.prepare(this.mesh); }
    }
  }
}
