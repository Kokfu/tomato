// The driving feature as one unit: the car's physics, model, chase camera and HUD, and the rules for
// getting in and out. main.ts owns the game loop and decides which controllable is active; walking
// (PlayerController) and OP fly mode are not changed by anything in here.
import * as THREE from 'three';
import type { WorldManager } from '../world/WorldManager.ts';
import type { Input } from '../player/Input.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import { CAR_START, NEUTRAL, VehicleBody } from './VehiclePhysics.ts';
import type { DriveKind, Pose, VehicleEnv, ResetResult } from './VehiclePhysics.ts';
import { nearestDrivable } from './RoadQuery.ts';
import { KerbField } from './kerbs.ts';
import { getFlags } from '../flags.ts';
import { CarModel, START_PAINT } from './CarModel.ts';
import { powerAt } from '../play/crash.ts';
import { enginePull, fuelLevel, fuelText } from '../play/fuel.ts';
import { STOCK, upgradedSpec } from '../play/workshop.ts';
import { loadedSpec } from '../play/cargo.ts';
import { lorryLoadedSpec } from '../play/freight.ts';
import type { Upgrades } from '../play/workshop.ts';
import { ChaseCamera } from './ChaseCamera.ts';

/** Walking distance from the car body within which E gets in (metres). */
export const ENTER_RANGE = 2.6;
/** N1-M7: what each kind is called in the prompts. */
export const KIND_NAME: Record<DriveKind, string> = { hatch: 'Car', kapcai: 'Kapcai', taxi: 'Taxi', pickup: 'Pickup', saloon: 'Saloon', suv: 'SUV', lorry: 'Lorry' };
/** Street cars: the same names inside a sentence ("your car", "this SUV"). */
export const KIND_WORD: Record<DriveKind, string> = { hatch: 'car', kapcai: 'kapcai', taxi: 'taxi', pickup: 'pickup', saloon: 'saloon', suv: 'SUV', lorry: 'lorry' };
/** E14: the chase camera's boom and pivot for the lorry: further back and higher, to see over its cab. */
const LORRY_VIEW = { boom: 1.5, lift: 1.0 };
/** The car must be slower than this to get out (m/s). */
const EXIT_SPEED = 1.5;
const WALL_ID = 'drivable-car';
const PLAYER_RADIUS = 0.35;

export interface DrivingHost {
  toast(text: string): void;
}

export class Driving {
  readonly car: VehicleBody;
  /** The model of the vehicle in use (N1-M7: it changes when the player takes another vehicle). */
  model: CarModel;
  /** Holds the model; added to the scene once. */
  readonly mount = new THREE.Group();
  readonly camera: ChaseCamera;
  /** N1-M7: what the player's vehicle is, its paint (sRGB hex) and how wrecked it is (0..1). */
  kind: DriveKind = 'hatch';
  paint = START_PAINT;
  damage = 0;
  /** E2a: the tank of the vehicle in use, 0 (empty: it limps) to 1. Only counts with `fuelOn` (Play sets it with the flag). */
  fuel = 1;
  /** E2b: the upgrades fitted to the vehicle in use (a hired or borrowed one, and any without: none). */
  upgrades: Readonly<Upgrades> = STOCK;
  /** E4b: units of cargo in the pickup's bed (0: none; only a pickup carries a load). */
  load = 0;
  /** E2a: the `fuel` flag: the tank limits the engine and the speedometer shows a gauge. */
  private fuelOn = false;
  private fuelEl: HTMLElement | null = null;
  private shownFuel = -1;
  /** Where the vehicle stands when the game starts (N1-M7: a saved game puts it where it was left). */
  start: Pose = { ...CAR_START };
  private models = new Map<DriveKind, CarModel>();
  /** Objects that ride on whichever model is in use (the headlight patch). */
  private riders: THREE.Object3D[] = [];
  /** N1-M7 (set by Play): true where a parked vehicle stands, so nobody gets out into one. */
  spotTaken: ((x: number, z: number) => boolean) | null = null;
  /** What E would get into, for the prompt: the player's own vehicle or a parked one within reach (set by Play). */
  nearKind: DriveKind | null = null;
  /** E1b: the hire price of that parked vehicle, shown under the prompt ("RM 2.00 + RM 0.30 a minute"); null when it costs nothing. */
  nearPrice: string | null = null;
  /** Street cars: what the prompt says for that vehicle ("Hire this saloon", "Ask to borrow this SUV"); null: the usual words. */
  nearLabel: string | null = null;
  /**
   * E9 (set by the ferry desk): on foot by a moored tambang, the prompt's words and the line under them, shown when no
   * vehicle is in reach (a vehicle in reach comes first); null: none. E then boards it (main.ts).
   */
  boardLabel: { text: string; price: string | null } | null = null;
  /** True while the player is in the car. */
  active = false;
  /** True once the car stands on loaded ground at its starting place. */
  placed = false;
  /** N3-M4: the kerbs and drains round the vehicle (null: `?kerbbump=0`), and the seconds since they were looked up afresh. */
  private kerbs: KerbField | null = null;
  private kerbAge = 0;
  /** World velocity of the car (for chunk streaming and the minimap). */
  readonly velocity = new THREE.Vector3();
  readonly position = new THREE.Vector3();
  private world: WorldManager;
  private host: DrivingHost;
  private hud = document.getElementById('hud')!;
  private speedo = document.getElementById('speedo')!;
  private speedEl = document.getElementById('speedo-kmh')!;
  private gearEl = document.getElementById('speedo-gear')!;
  private noteEl = document.getElementById('speedo-note')!;
  private prompt = document.getElementById('car-prompt')!;
  /** The E prompt shown for the car: "Enter Car" on foot within reach, "Exit Car" at the wheel when nearly stopped. */
  private promptKind: 'enter' | 'exit' | null = null;
  private shownKmh = -1;
  private shownGear = '';
  private shownNote = '';
  private toastWait = 0;
  /**
   * Readies the programs of objects not drawn yet for the current render path (main.ts: src/world/prepareDraw.ts), so
   * that the lamps do not compile on the frame they first light up.
   */
  prepare: ((o: THREE.Object3D) => void) | null = null;

  constructor(world: WorldManager, camera: THREE.PerspectiveCamera, host: DrivingHost) {
    this.world = world;
    this.host = host;
    const c = world.collision, chunks = world.chunks;
    const kerbs = (this.kerbs = getFlags().kerbbump ? new KerbField((cx, cz) => chunks.dataAt(cx, cz), () => chunks.quality.name === 'low') : null);
    const env: VehicleEnv = {
      ...(kerbs ? { kerb: (x: number, z: number) => kerbs.height(x, z) } : {}),
      // A deck lying on dry land at ground level (a footway "bridge" over a drain, crossing the carriageway at
      // grade) is ordinary ground for a car. Only raised decks and decks over water are bridges.
      ground: (x, z, y) => {
        const g = c.groundAt(x, z, y);
        return g.deck && g.h - world.height.sample(x, z) < 0.35 && !c.inWater(x, z) ? { h: g.h, deck: false } : g;
      },
      // V8.2: ground the car may enter has its collision registered and its road surface drawn (chunk mesh built).
      loaded: (x, z) => c.isLoaded(x, z) && chunks.isReady(x, z),
      hasData: (x, z) => chunks.hasData(x, z),
      water: (x, z) => c.inWater(x, z),
      boxContact: (x, z, fx, fz, a, b, y) => c.boxContact(x, z, fx, fz, a, b, y),
      road: (x, z) => nearestDrivable((cx, cz) => chunks.dataAt(cx, cz), x, z, this.car.spec.halfWid * 2),
      // Reset key only: the road must be drawn, and the body must not stand wholly inside a building or parked car.
      ready: (x, z) => chunks.isReady(x, z),
      solid: (x, z, y) => c.insideBuilding(x, z, y, false),
    };
    this.car = new VehicleBody(env);
    this.model = new CarModel('hatch', this.paint);
    this.models.set('hatch', this.model);
    this.mount.add(this.model.root);
    this.model.root.visible = false;
    this.camera = new ChaseCamera(camera, c);
  }

  /** Where the car is, or will stand once its area has loaded. */
  get whereabouts(): { x: number; z: number } {
    return this.placed ? { x: this.car.x, z: this.car.z } : { x: this.start.x, z: this.start.z };
  }

  /** Something that rides on the vehicle whichever model is shown (main.ts: the headlight patch). */
  attach(o: THREE.Object3D): void {
    this.riders.push(o);
    this.model.root.add(o);
  }

  /**
   * N1-M7: the player's vehicle becomes one of another kind, paint and state (it takes a parked vehicle, or a saved game
   * is loaded). The pose is not changed here: see `adopt`. E2b: `upgrades` are the owned vehicle's (left out: none, as a
   * hired or borrowed vehicle has), and set its handling (workshop.ts `upgradedSpec`).
   */
  setVehicle(kind: DriveKind, paint: number, damage = 0, fuel = this.fuel, upgrades: Readonly<Upgrades> = STOCK): void {
    if (kind !== this.kind) {
      const old = this.model;
      let next = this.models.get(kind);
      if (!next) { next = new CarModel(kind, paint); this.models.set(kind, next); }
      next.root.visible = old.root.visible;
      next.marker.visible = old.marker.visible;
      next.lightsOn = old.lightsOn;
      old.lightsOn = false;
      this.mount.remove(old.root);
      this.mount.add(next.root);
      for (const o of this.riders) next.root.add(o);
      this.model = next;
      this.kind = kind;
      this.camera.fit(kind === 'lorry' ? LORRY_VIEW : null);
      this.prepare?.(next.root);
    }
    this.upgrades = upgrades;
    this.applyLoad();
    this.paint = paint;
    this.damage = Math.min(1, Math.max(0, damage));
    this.fuel = Math.min(1, Math.max(0, Number.isFinite(fuel) ? fuel : 1));
    this.pull();
    this.model.setPaint(paint, this.damage);
    this.model.setRidden(this.active);
    this.shownNote = '?';
    this.shownFuel = -1;
  }

  /**
   * E4b: `units` of cargo go into the pickup's bed (0: it is empty again): the load is drawn in the bed and the engine
   * and the brakes are scaled by it (cargo.ts `loadedSpec`, on top of the upgrades). E14: on a lorry `units` are pallets
   * of freight on its deck (freight.ts `lorryLoadedSpec`). Another kind carries none.
   */
  setLoad(units: number): void {
    const n = this.kind === 'pickup' || this.kind === 'lorry' ? Math.max(0, Math.round(units)) : 0;
    if (n === this.load) return;
    this.load = n;
    this.applyLoad();
  }

  private applyLoad(): void {
    if (this.kind !== 'pickup' && this.kind !== 'lorry') this.load = 0;
    const spec = upgradedSpec(this.kind, this.upgrades);
    this.car.setSpec(this.kind === 'lorry' ? lorryLoadedSpec(spec, this.load) : loadedSpec(spec, this.load));
    this.model.setLoad(this.load);
  }

  /** E2a: switch the tank on (the `fuel` flag): it then limits the engine, and the speedometer shows a gauge. */
  useFuel(): void {
    if (this.fuelOn) return;
    this.fuelOn = true;
    const gauge = document.createElement('div');
    gauge.id = 'speedo-fuel';
    gauge.setAttribute('role', 'meter');
    gauge.setAttribute('aria-valuemin', '0');
    gauge.setAttribute('aria-valuemax', '100');
    gauge.append(document.createElement('i'));
    this.fuelEl = gauge;
    // (before the touch EXIT button, which is the last row)
    this.speedo.insertBefore(gauge, document.getElementById('speedo-exit'));
    this.pull();
  }

  /** E2a: the tank of the vehicle in use is now `fuel` (driven, filled, a can poured). */
  setFuel(fuel: number): void {
    const f = Math.min(1, Math.max(0, fuel));
    if (f === this.fuel) return;
    const crossed = (f <= 0) !== (this.fuel <= 0);
    this.fuel = f;
    if (crossed) this.pull();
  }

  /** The engine's pull: what damage leaves of it, and with the tank on, the empty-tank crawl. */
  private pull(): void {
    const p = enginePull(this.fuelOn ? this.fuel : 1, powerAt(this.damage));
    this.car.power = p.power;
    this.car.cap = p.cap;
  }

  /** N1-M7: stand the player's vehicle at a pose, at rest (the place of the parked vehicle it has just become). */
  adopt(x: number, z: number, heading: number): void {
    this.car.place(x, z, heading);
    // (the poses remembered for the reset key belong to the vehicle that was left: it stands on one of them now)
    this.car.recent.length = 0;
    this.placed = true;
    this.model.root.visible = true;
    this.model.sync(this.car, 0);
    this.position.set(this.car.x, this.car.y, this.car.z);
    this.velocity.set(0, 0, 0);
    if (!this.active) this.setParked(true);
  }

  /**
   * E5b: the player's vehicle, not being driven, taken off the street to stand at `pose` (brought home): it is placed
   * there, as at the start, once that ground has loaded (`tryPlace`).
   */
  stow(pose: Pose): void {
    if (this.active) return;
    this.hidePrompt();
    this.setParked(false);
    this.placed = false;
    this.model.root.visible = false;
    this.start = { x: pose.x, z: pose.z, heading: pose.heading };
  }

  /** N1-M7: a blow (0..1 of a whole vehicle). Returns the new damage. */
  hurt(amount: number): number {
    if (amount <= 0) return this.damage;
    this.damage = Math.min(1, this.damage + amount);
    this.pull();
    this.model.setPaint(this.paint, this.damage);
    return this.damage;
  }

  /** N1-M7: repaired (the phone's garage). */
  repair(): void {
    this.damage = 0;
    this.pull();
    this.model.setPaint(this.paint, 0);
  }

  /** True on foot within reach of the car (the "Enter Car" prompt is up; E gets in, ahead of shop inspection). */
  get near(): boolean { return this.promptKind === 'enter'; }

  /** True at the wheel when the car is slow enough to get out. */
  get canExit(): boolean { return this.active && this.car.speed <= EXIT_SPEED; }

  /** Stand the car at its starting place as soon as the ground there is loaded. Cheap to call every frame. */
  tryPlace(): void {
    if (this.placed) return;
    const s = this.start;
    if (!this.world.collision.isLoaded(s.x, s.z) || !this.world.chunks.isReady(s.x, s.z)) return;
    this.car.place(s.x, s.z, s.heading);
    // If something stands in the bay (data changed), slide along the kerb to the nearest free spot.
    if (!this.car.canOccupy(s.x, s.z, s.heading)) {
      const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
      for (const d of [3, -3, 6, -6, 9, -9, 12, -12]) {
        if (this.car.canOccupy(s.x + fx * d, s.z + fz * d, s.heading)) { this.car.place(s.x + fx * d, s.z + fz * d, s.heading); break; }
      }
    }
    this.placed = true;
    this.model.root.visible = true;
    this.model.sync(this.car, 0);
    this.position.set(this.car.x, this.car.y, this.car.z);
    this.setParked(true);
  }

  /** The parked car is an obstacle for the walking character (and its camera); a driven car is not. */
  private setParked(parked: boolean): void {
    this.world.collision.setDynamicWall(WALL_ID, parked ? this.car.footprint(0.02) : null, this.car.y + Math.min(1.5, this.car.spec.height));
  }

  /** Distance from a point to the car body outline (0 inside). */
  private distanceTo(x: number, z: number): number {
    const s = Math.sin(this.car.heading), c = Math.cos(this.car.heading);
    const dx = x - this.car.x, dz = z - this.car.z;
    const u = Math.abs(dx * s + dz * c) - this.car.spec.halfLen, v = Math.abs(dx * c - dz * s) - this.car.spec.halfWid;
    return Math.hypot(Math.max(0, u), Math.max(0, v));
  }

  canEnter(player: PlayerController): boolean {
    return this.placed && !this.active && Math.abs(player.position.y - this.car.y) < 2 && this.distanceTo(player.position.x, player.position.z) <= ENTER_RANGE;
  }

  enter(player: PlayerController): boolean {
    if (!this.canEnter(player)) return false;
    this.active = true;
    this.setParked(false);
    player.velocity.set(0, 0, 0);
    player.visual.root.visible = false;
    this.camera.snap(this.car);
    this.model.marker.visible = false;
    this.model.lightsOn = true;
    this.model.setRidden(true);
    this.prepare?.(this.model.lamps);
    this.setPrompt(null);
    this.hud.classList.add('driving');
    this.speedo.classList.remove('hidden');
    this.refreshHud(true);
    return true;
  }

  /**
   * Get out next to the driver's door (right-hand drive: the right side), or wherever there is room.
   * `force` (teleports, "return to waterfront") skips the speed check and leaves the character where it is.
   */
  exit(player: PlayerController, force = false): boolean {
    if (!this.active) return false;
    if (!force) {
      if (this.car.speed > EXIT_SPEED) { this.host.toast('Stop the car before getting out'); return false; }
      const spot = this.exitSpot();
      if (!spot) { this.host.toast('No room to get out here'); return false; }
      this.car.vf = this.car.vl = 0;
      this.setParked(true);
      player.teleport(spot[0], spot[1]);
      player.heading = this.car.heading;
    } else {
      this.car.vf = this.car.vl = 0;
      this.setParked(true);
    }
    this.active = false;
    this.velocity.set(0, 0, 0);
    player.velocity.set(0, 0, 0);
    this.model.marker.visible = true;
    this.model.lightsOn = false;
    this.model.setRidden(false);
    this.model.sync(this.car, 0);
    this.hud.classList.remove('driving');
    this.speedo.classList.add('hidden');
    this.setPrompt(null);
    return true;
  }

  /**
   * Pause menu "Drive Car": a free place for the walking character beside the parked car (the same search as
   * getting out), or null while the car or the ground round it is not loaded, or when there is no room.
   */
  standSpot(): [number, number] | null {
    if (!this.placed || this.active) return null;
    const c = this.world.collision;
    if (!c.isLoaded(this.car.x, this.car.z) || !this.world.chunks.isReady(this.car.x, this.car.z)) return null;
    return this.exitSpot();
  }

  /** E0: a free standing place beside the car, also while it is driven (where a saved game stands the player). */
  besideSpot(): [number, number] | null {
    return this.placed ? this.exitSpot() : null;
  }

  /** A free standing place beside the car: right door first, then left, then behind and in front. */
  private exitSpot(): [number, number] | null {
    const car = this.car, c = this.world.collision;
    const s = Math.sin(car.heading), co = Math.cos(car.heading);
    const side = car.spec.halfWid + PLAYER_RADIUS + 0.3, end = car.spec.halfLen + PLAYER_RADIUS + 0.3;
    // (u along forward, v toward the left)
    for (const [u, v] of [[0.2, -side], [0.2, side], [-0.8, -side], [-0.8, side], [-end, 0], [end, 0]]) {
      const x = car.x + s * u + co * v, z = car.z + co * u - s * v;
      if (!c.isLoaded(x, z)) continue;
      const g = c.groundAt(x, z, car.y);
      if (Math.abs(g.h - car.y) > 0.8) continue;
      if (!g.deck && c.inWater(x, z)) continue;
      if (c.insideBuilding(x, z, g.h)) continue;
      // The spot must not need pushing out of a wall, pier or parked car (the driven car itself is checked by distance).
      const [rx, rz] = c.resolve(x, z, PLAYER_RADIUS, g.h);
      if (Math.hypot(rx - x, rz - z) > 0.02) continue;
      if (this.spotTaken?.(x, z)) continue;
      return [x, z];
    }
    return null;
  }

  /** Outcome of the last R press (tests and diagnostics). */
  lastReset: ResetResult | null = null;

  /** R: back to a verified safe place on the road (VehicleBody.resetToRoad), or a message saying why not. */
  resetToRoad(): void {
    if (!this.active) return;
    const res = (this.lastReset = this.car.resetToRoad());
    if (res.ok) {
      this.after(0);
      this.camera.snap(this.car);
      this.host.toast('Back on the road');
    } else this.host.toast(res.reason === 'loading' ? 'Cannot reset yet: the road here is still loading' : 'No safe place on the road nearby: the car stays here');
  }

  /** One simulation step with the player at the wheel. */
  drive(dt: number, input: Input): void {
    if ((this.kerbAge += dt) > 1) { this.kerbAge = 0; this.kerbs?.stale(); }
    this.car.update(dt, { throttle: input.moveY, steer: input.moveX, handbrake: input.handbrake });
    this.after(dt);
    this.toastWait -= dt;
    if (this.car.blocked && this.toastWait <= 0) {
      this.toastWait = 1.5;
      const b = this.car.blocked;
      this.host.toast(b === 'water' ? 'The river blocks the way' : b === 'edge' ? 'Edge of the mapped area' : b === 'loading' ? 'Loading the next area…' : 'Cars cannot drive there');
    }
  }

  /** The car while nobody steers it (OP fly mode switched on mid-drive): it brakes to a stop. */
  coast(dt: number): void {
    if (!this.placed || (this.car.vf === 0 && this.car.vl === 0)) return;
    this.car.update(dt, { ...NEUTRAL, throttle: 0, handbrake: true });
    this.after(dt);
  }

  private after(dt: number): void {
    const car = this.car;
    this.velocity.set(car.vx, 0, car.vz);
    this.position.set(car.x, car.y, car.z);
    this.model.sync(car, dt);
  }

  /** On foot: marker animation and the "get in" prompt. */
  idle(dt: number, player: PlayerController, promptAllowed: boolean): void {
    // (E9: the tambang's prompt does not wait for the car to be placed)
    if (!this.placed) { if (this.boardLabel || this.promptKind) this.setPrompt(promptAllowed && this.boardLabel ? 'enter' : null, this.kind, this.boardLabel?.price ?? null, this.boardLabel?.text ?? null); return; }
    this.standing(dt, player);
    // (the player's own vehicle comes first; `nearKind` is a parked one within reach, set by Play)
    const own = this.canEnter(player), what = own ? this.kind : this.nearKind;
    const boat = !what ? this.boardLabel : null;
    if (boat) this.setPrompt(promptAllowed ? 'enter' : null, this.kind, boat.price, boat.text);
    else this.setPrompt(promptAllowed && what ? 'enter' : null, what ?? this.kind, own ? null : this.nearPrice, own ? null : this.nearLabel);
  }

  /** E9: the car left standing while the player is elsewhere (at a tambang's helm): drawn when in view, no prompt. */
  standing(dt: number, player: PlayerController): void {
    if (!this.placed) return;
    this.model.sync(this.car, dt);
    const p = player.position;
    const far = Math.hypot(p.x - this.car.x, p.z - this.car.z);
    this.model.root.visible = far < this.world.viewDistance;
    this.model.marker.visible = far < 260;
  }

  /**
   * E9: at the tambang's helm the car is not driven, but the player steers through the same HUD: `on` shows the
   * speedometer (without the car's fuel gauge) and the touch layout of driving; off hides them again.
   */
  helm(on: boolean): void {
    this.hud.classList.toggle('driving', on);
    this.speedo.classList.toggle('hidden', !on);
    this.hud.classList.toggle('at-helm', on);
    if (this.fuelEl) this.fuelEl.hidden = on;
    this.shownKmh = -1; this.shownGear = ''; this.shownNote = '?';
    if (!on) this.setPrompt(null);
  }

  /** E9: the speedometer's three read-outs at the helm (written only when they change). */
  gauge(kmh: number, gear: 'D' | 'R' | 'N', note: string): void {
    const k = Math.round(kmh);
    if (k !== this.shownKmh) { this.shownKmh = k; this.speedEl.textContent = String(k); }
    if (gear !== this.shownGear) { this.shownGear = gear; this.gearEl.textContent = gear; this.gearEl.dataset.gear = gear; }
    if (note !== this.shownNote) { this.shownNote = note; this.noteEl.textContent = note; }
  }

  /** E9: at the helm, the prompt to step ashore ("Step ashore at Batu Jetty"), or none. */
  ashorePrompt(label: string | null): void {
    this.setPrompt(label ? 'exit' : null, this.kind, null, label);
  }

  /** At the wheel, once per frame: "Exit Car" while the car is nearly stopped. */
  drivingPrompt(promptAllowed: boolean): void {
    this.setPrompt(promptAllowed && this.canExit ? 'exit' : null);
  }

  private promptWhat: DriveKind = 'hatch';
  private promptPrice: string | null = null;
  private promptLabel: string | null = null;
  private setPrompt(kind: 'enter' | 'exit' | null, what: DriveKind = this.kind, price: string | null = null, label: string | null = null): void {
    if (kind === this.promptKind && (!kind || (what === this.promptWhat && price === this.promptPrice && label === this.promptLabel))) return;
    this.promptKind = kind;
    this.promptWhat = what;
    this.promptPrice = price;
    this.promptLabel = label;
    this.prompt.classList.toggle('hidden', !kind);
    if (kind) {
      // (the car keeps its V8 wording; the other kinds are named; E1b: a vehicle for hire says so, with its price;
      // street cars: Play may word it itself, "Hire this saloon")
      const bike = what === 'kapcai', name = KIND_NAME[what];
      // (E9: the tambang's prompts are worded by the ferry desk, getting out of it too)
      const text = kind === 'exit' ? label ?? (bike ? 'Get off' : `Exit ${name}`) : label ?? (price ? `Hire ${name}` : bike ? 'Ride Kapcai' : `Enter ${name}`);
      this.prompt.innerHTML = `<kbd>E</kbd>${text}`;
      if (price && kind === 'enter') {
        const small = document.createElement('small');
        small.className = 'price';
        small.textContent = price;
        this.prompt.append(small);
      }
      this.prompt.setAttribute('aria-label', price && kind === 'enter' ? `${text}, ${price}` : text);
    }
    this.hud.classList.toggle('near-car', kind === 'enter');
  }

  /** Hide the prompt (menus, map, OP mode). */
  hidePrompt(): void {
    this.setPrompt(null);
  }

  /** Speedometer: km/h, gear and surface note. Only touches the DOM when a value changes. */
  refreshHud(force = false): void {
    if (!this.active) return;
    const car = this.car;
    const kmh = Math.round(car.kmh);
    if (force || kmh !== this.shownKmh) { this.shownKmh = kmh; this.speedEl.textContent = String(kmh); }
    const gear = car.vf < -0.3 ? 'R' : car.vf > 0.3 ? 'D' : 'N';
    if (force || gear !== this.shownGear) { this.shownGear = gear; this.gearEl.textContent = gear; this.gearEl.dataset.gear = gear; }
    // (one short note at a time: off the road, the tank low or empty, and damaged take turns)
    const off = !(car.onRoad || car.onDeck), hurt = this.damage >= 0.08 ? `DAMAGE ${Math.round(this.damage * 100)}%` : '';
    const level = this.fuelOn ? fuelLevel(this.fuel) : 'ok', tank = level === 'empty' ? 'OUT OF FUEL' : level === 'low' ? 'FUEL LOW' : '';
    const notes = [off ? 'OFF ROAD' : '', tank, hurt].filter(Boolean);
    const note = notes.length > 1 ? notes[Math.floor(performance.now() / 1500) % notes.length] : notes[0] ?? '';
    if (force || note !== this.shownNote) { this.shownNote = note; this.noteEl.textContent = note; }
    const gauge = this.fuelEl;
    if (gauge) {
      const pc = Math.round(this.fuel * 100);
      if (force || pc !== this.shownFuel) {
        this.shownFuel = pc;
        (gauge.firstChild as HTMLElement).style.width = `${pc}%`;
        gauge.dataset.level = level;
        gauge.setAttribute('aria-valuenow', String(pc));
        gauge.setAttribute('aria-label', fuelText(this.fuel));
        gauge.title = fuelText(this.fuel);
      }
    }
  }
}
