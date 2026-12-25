// N3-M1 (flag `takecars`): the parked cars of the hand-built streets as one shared list of spots, so that the player can
// take one. Jalan China and Carpenter Street: the V5 section says what it has drawn (`setSection`). Jalan Main Bazaar
// and Jalan Gambier with its riverside car park: read from the chunk data, by the rules the chunk builders use.
// (India Street is a pedestrian mall: it has no parked car.)
//
// A car stays in the mesh its street is drawn with until it is taken: no draw call, no triangle and no pixel more than
// before. Once taken, its triangles are cut out of that mesh (`cutCars`: they become empty) and its wall no longer
// blocks (CollisionWorld.clearCar), now and whenever the street is built again. `taken` lives as long as the page, like
// that of the vehicles placed by rule (Play.ts); nothing here is saved.
import * as THREE from 'three';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';
import type { DrawnCar } from '../v5/vehicles.ts';
import { vehicleSize } from '../v5/vehicles.ts';
import type { ChunkData } from './types.ts';
import { CAR_PAINT as BAZAAR_PAINT, PROP, chunkProps, propSize, stationOfChunk } from './district/props.ts';
import { gambierParked } from './district/indiaStreet.ts';
import { CAR_PAINT, CAR_SHAPE_PICK } from './district/parkedCar.ts';

/** A parked car of a hand-built street: it stands at (x, z), faces (sin, cos) of `heading`, and is this big. */
export interface StreetCar {
  key: string;
  street: 'china' | 'carpenter' | 'bazaar' | 'gambier';
  x: number; y: number; z: number; heading: number;
  drive: DriveKind; paint: number;
  half: number; hw: number;
}

/** The parked cars drawn with a chunk (`height`: the terrain). Not the rows of kapcai. */
export function chunkCars(data: ChunkData, height: (x: number, z: number) => number): StreetCar[] {
  const out: StreetCar[] = [];
  const put = (street: 'bazaar' | 'gambier', p: { x: number; z: number; tx: number; tz: number }, drive: DriveKind, paint: number, half: number, hw: number) =>
    out.push({ key: `street:${street}:${Math.round(p.x * 10)}:${Math.round(p.z * 10)}`, street, x: p.x, y: height(p.x, p.z), z: p.z, heading: Math.atan2(p.tx, p.tz), drive, paint, half, hw });
  if (stationOfChunk(data)) for (const p of chunkProps(data)) {
    if (p.kind !== PROP.car) continue;
    const s = propSize(p)!, type = p.v % 5;
    put('bazaar', p, type === 4 ? 'pickup' : type === 3 ? 'saloon' : 'hatch', BAZAAR_PAINT[(p.v >>> 4) % BAZAAR_PAINT.length], Math.max(s.ha, type === 3 ? 2.2 : 0), s.hb);
  }
  for (const p of gambierParked(data)) {
    if (p.kind !== 'car') continue;
    const drive = (['hatch', 'saloon', 'suv'] as const)[CAR_SHAPE_PICK[(p.h >>> 4) % CAR_SHAPE_PICK.length]];
    put('gambier', p, drive, CAR_PAINT[p.h % CAR_PAINT.length], 2.27, 0.88);
  }
  return out;
}

/** Room round a car's outline for its bumpers, mirrors and the soft shadow under it (metres). */
const PAD_LONG = 0.34, PAD_SIDE = 0.3, DOWN = 0.5, UP = 2.3;

/**
 * Empty the triangles of `mesh` that belong to one of `cars` (all three corners within its box). The mesh may be moved,
 * not turned or scaled, as chunk meshes and the V5 section are. Returns how many triangles went.
 */
export function cutCars(mesh: THREE.Mesh, cars: readonly StreetCar[]): number {
  const g = mesh.geometry, idx = g.index, pos = g.getAttribute('position');
  if (!idx || !pos || !cars.length) return 0;
  const e = mesh.matrixWorld.elements, ox = e[12], oy = e[13], oz = e[14], bb = g.boundingBox;
  const near = bb ? cars.filter((c) => c.x > bb.min.x + ox - 3 && c.x < bb.max.x + ox + 3 && c.z > bb.min.z + oz - 3 && c.z < bb.max.z + oz + 3) : cars;
  if (!near.length) return 0;
  const boxes = near.map((c) => ({ x: c.x - ox, y: c.y - oy, z: c.z - oz, s: Math.sin(c.heading), c: Math.cos(c.heading), a: c.half + PAD_LONG, b: c.hw + PAD_SIDE }));
  const inside = (b: (typeof boxes)[number], i: number) => {
    const dx = pos.getX(i) - b.x, dz = pos.getZ(i) - b.z, dy = pos.getY(i) - b.y;
    return Math.abs(dx * b.s + dz * b.c) <= b.a && Math.abs(dx * b.c - dz * b.s) <= b.b && dy > -DOWN && dy < UP;
  };
  let n = 0;
  for (let t = 0; t < idx.count; t += 3) {
    const i = idx.getX(t), j = idx.getX(t + 1), k = idx.getX(t + 2);
    if (i === j && j === k) continue;
    for (const b of boxes) if (inside(b, i) && inside(b, j) && inside(b, k)) { idx.setX(t + 1, i); idx.setX(t + 2, i); n++; break; }
  }
  if (n) idx.needsUpdate = true;
  return n;
}

/** What the list needs of the world (WorldManager). */
export interface StreetCarHost {
  height(x: number, z: number): number;
  /** The wall that stands at a car's place no longer blocks, from now on. */
  clearWall(x: number, z: number): void;
  /** What the chunks are drawn in. */
  chunks: THREE.Object3D;
  /** True for a chunk mesh that may hold parked cars. */
  holds(mesh: THREE.Mesh): boolean;
}

export class StreetCars {
  /** Every parked car of the hand-built streets that are loaded now and that nobody has taken. */
  list: StreetCar[] = [];
  /** Goes up whenever `list` changes. */
  version = 0;
  /** The cars taken since the page was loaded, by key. */
  readonly taken = new Map<string, StreetCar>();
  private readonly host: StreetCarHost;
  private section: StreetCar[] = [];
  private sectionRoot: THREE.Object3D | null = null;
  private readonly chunks = new Map<string, StreetCar[]>();
  private occupied: ((c: StreetCar) => boolean) | null = null;

  constructor(host: StreetCarHost) { this.host = host; }

  /** The cars the V5 section has just drawn under `root` (none: it is not shown). */
  setSection(cars: readonly DrawnCar[], root: THREE.Object3D): void {
    this.section = cars.map((c) => {
      const s = vehicleSize(c.kind);
      return { key: c.key, street: c.key.startsWith('street:china') ? 'china' : 'carpenter', x: c.x, y: c.y, z: c.z, heading: c.ry + Math.PI / 2, drive: c.kind, paint: c.paint, half: s.half, hw: s.hw };
    });
    this.sectionRoot = root;
    this.built(root);
    this.refresh();
  }

  addChunk(data: ChunkData): void {
    const cars = chunkCars(data, this.host.height);
    if (!cars.length) return;
    this.chunks.set(data.cx + '_' + data.cz, cars);
    this.refresh();
  }
  removeChunk(cx: number, cz: number): void { if (this.chunks.delete(cx + '_' + cz)) this.refresh(); }

  /** A car is left out where `occupied` says so: a saved vehicle of the player's stands in its place. */
  makeWay(occupied: (c: StreetCar) => boolean): void { this.occupied = occupied; this.refresh(); }

  private refresh(): void {
    const here = [this.section, ...this.chunks.values()].flat().filter((c) => !this.taken.has(c.key));
    if (this.occupied) for (const c of here) if (this.occupied(c)) this.remove(c);
    this.list = here.filter((c) => !this.taken.has(c.key));
    this.version++;
  }

  /** The player takes a car: its picture and its wall go at once. */
  take(car: StreetCar): void {
    if (this.taken.has(car.key)) return;
    this.remove(car);
    this.refresh();
  }

  private remove(car: StreetCar): void {
    this.taken.set(car.key, car);
    this.host.clearWall(car.x, car.z);
    this.cut(this.host.chunks, [car]);
    if (this.sectionRoot) this.cut(this.sectionRoot, [car]);
  }

  /** A street was built (again): take out the cars that are gone. */
  built(o: THREE.Object3D): void { if (this.taken.size) this.cut(o, [...this.taken.values()]); }

  private cut(root: THREE.Object3D, cars: StreetCar[]): void {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.userData.cars || this.host.holds(m))) cutCars(m, cars);
    });
  }
}
