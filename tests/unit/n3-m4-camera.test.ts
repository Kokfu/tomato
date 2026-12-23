// PLAN_N3.md N3-M4: the camera behind the player pulls in before walls, columns and upper floors, and never shows the
// inside of the character's head (node --test). On a stub world, then along real five-foot ways.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { PULL, ThirdPersonCamera } from '../../src/player/ThirdPersonCamera.ts';
import type { CameraTarget, WalkCameraWorld } from '../../src/player/ThirdPersonCamera.ts';
import type { Input } from '../../src/player/Input.ts';
import { COLUMN_ROOM, CameraSolids, ROW, enterOverhang, pastColumn, rowSolids } from '../../src/player/cameraSolids.ts';
import type { Overhang } from '../../src/player/cameraSolids.ts';
import { bodyVisible } from '../../src/player/character/visibility.ts';
import { HeightMap } from '../../src/world/HeightMap.ts';
import { CollisionWorld } from '../../src/world/CollisionWorld.ts';
import type { ChunkData } from '../../src/world/types.ts';
import { parseFlags } from '../../src/flags.ts';

const still = { lookYaw: 0, lookPitch: 0, zoom: 0 } as Input;
const empty = () => new CameraSolids(() => undefined, () => 0);
/** Walls as [axis, at]: planes x = at or z = at, any height. */
const walls = (...list: ['x' | 'z', number][]): WalkCameraWorld => ({
  rayWalls: (ox, _oy, oz, dx, _dy, dz) => {
    let best = 1;
    for (const [axis, at] of list) { const d = axis === 'x' ? dx : dz, t = (at - (axis === 'x' ? ox : oz)) / d; if (Math.abs(d) > 1e-9 && t > 0 && t < best) best = t; }
    return best;
  },
  groundAt: () => ({ h: 0, deck: false }),
});
const target = (x: number, z: number, vx = 0, vz = 0): CameraTarget => ({ position: new THREE.Vector3(x, 0, z), heading: 0, speed: Math.hypot(vx, vz), velocity: new THREE.Vector3(vx, 0, vz) });
const rig = (world: WalkCameraWorld, solids: CameraSolids | null = empty()) => {
  const cam = new ThirdPersonCamera(new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 2000), world);
  cam.solids = solids; cam.autoFollow = false;
  return cam;
};

test('open ground: the view is the one of before', () => {
  const a = rig(walls()), b = rig(walls(), null);
  for (let i = 0; i < 90; i++) { const t = target(i * 0.02, i * 0.05, 1, 3); a.update(1 / 60, t, still); b.update(1 / 60, t, still); }
  assert.ok(a.camera.position.distanceTo(b.camera.position) < 1e-6);
  assert.ok(a.camera.quaternion.angleTo(b.camera.quaternion) < 1e-6);
  assert.equal(a.close, false);
});

test('swung against a wall at any speed the camera is never in it (it used to be up to 0.6 m past)', () => {
  let past = 0;
  for (const solids of [empty(), null]) {
    // the camera looks along -z from +z; the wall z = 6 stands behind the character walking backwards into it
    const cam = rig(walls(['z', 6]), solids);
    for (let i = 0; i < 200; i++) {
      const z = Math.min(5.6, i * 0.09);
      cam.update(1 / 60, target(0, z, 0, 5), still);
      if (solids) assert.ok(cam.camera.position.z < 6 - 0.1, `at ${cam.camera.position.z.toFixed(2)}`);
      else past = Math.max(past, cam.camera.position.z - 6);
    }
    if (solids) {
      assert.equal(cam.close, true, 'back against the wall: the body is hidden');
      assert.ok(cam.camera.position.y > 1.75, 'and the camera looks over the head');
    }
  }
  assert.ok(past > 0, `without the flag it goes ${past.toFixed(2)} m into the wall`);
});

test('a wall close beside keeps the whole near plane out of it', () => {
  const cam = rig(walls(['x', 0.4])); // to the right of the character, the shoulder's side
  for (let i = 0; i < 120; i++) { cam.update(1 / 60, target(0, 0), still); assert.ok(cam.camera.position.x < 0.4 - 0.2, `camera x ${cam.camera.position.x.toFixed(2)}`); }
});

test('the body: hidden only while the camera is right at the head, without flicker, and as before everywhere else', () => {
  assert.equal(bodyVisible({ firstPerson: false, driving: false, flying: false, close: true }), false);
  assert.equal(bodyVisible({ firstPerson: false, driving: false, flying: true, close: true }), true);
  assert.equal(bodyVisible({ firstPerson: false, driving: false, flying: false }), true);
  assert.equal(bodyVisible({ firstPerson: false, driving: true, flying: false, close: false }), false);
  assert.ok(PULL.show > PULL.hide);
  const cam = rig(walls(['z', 0.95]));
  let turns = 0, was = false;
  for (let i = 0; i < 240; i++) { cam.update(1 / 60, target(0, Math.sin(i / 9) * 0.01), still); if (cam.close !== was) { turns++; was = cam.close; } }
  assert.ok(turns <= 1, `${turns} changes while standing`);
});

test('a column: the boom stops short of it, glides as it nears, and is left alone beside or behind it', () => {
  const c = { x: 0, z: 3, y0: -0.5, y1: 3, of: 1 };
  assert.ok(Math.abs(pastColumn(c, 0, 1.5, 0, 0, 0, 1, 3.2, 3.2) - (3 - COLUMN_ROOM.near)) < 1e-9);
  assert.equal(pastColumn(c, 1, 1.5, 0, 0, 0, 1, 3.2, 3.2), 3.2, 'a metre beside it');
  assert.equal(pastColumn(c, 0, 1.5, 0, 0, 0, 1, 4.4, 4.4), 4.4, 'already past it: it only comes between');
  assert.equal(pastColumn(c, 0, 1.5, 0, 0, 0, 1, 4.4, 2.5), 3 - COLUMN_ROOM.near, 'on this side: it waits, never through it');
  assert.equal(pastColumn(c, 0, 1.5, 6, 0, 0, 1, 4.4, 4.4), 4.4, 'behind the player');
  let prev = 3.2;
  for (let x = 1; x >= 0; x -= 0.01) { const l = pastColumn(c, x, 1.5, 0, 0, 0, 1, 3.2, 3.2); assert.ok(prev - l < 0.05, 'no jump'); prev = l; }
});

test('an upper floor over a five-foot way: entered from below and from the street, not from under it', () => {
  const o: Overhang = { ax: 0, az: 0, bx: 20, bz: 0, nx: 0, nz: 1, y0: 3, y1: 9, of: 1 };
  assert.equal(enterOverhang(o, 10, 1.5, 1, 4, 0.5, 0), 1, 'along the walk');
  const up = enterOverhang(o, 10, 1.5, 1, 2, 3, 0);
  assert.ok(Math.abs(up - 1.25 / 3) < 1e-9, 'up through the ceiling');
  assert.ok(enterOverhang(o, 10, 5, -4, 0, 0, 6) < 1, 'in from over the street');
  assert.equal(enterOverhang(o, 10, 5, -4, 6, 0, 0), 1, 'along the street');
});

// ---- the real rows of Jalan Padungan
const D = 'public/data/kuching/', man = JSON.parse(readFileSync(D + 'manifest.json', 'utf8')), hb = readFileSync(D + man.height.file);
const height = new HeightMap(man.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2)), cw = new CollisionWorld(height);
const chunks = new Map<string, ChunkData>();
for (const k of ['3_0', '4_0', '3_1', '4_1', '5_1']) { const d = JSON.parse(readFileSync(`${D}chunks/${k}.json`, 'utf8')) as ChunkData; chunks.set(k, d); cw.addChunk(d); }
const dataAt = (cx: number, cz: number) => chunks.get(`${cx}_${cz}`), sample = (x: number, z: number) => height.sample(x, z);

test('walking the five-foot ways of Jalan Padungan and out between the columns, the camera stays out of everything', () => {
  let frames = 0, inColumn = 0, inFloor = 0, inWall = 0, oldColumn = 0, oldFloor = 0, walks = 0;
  for (const d of chunks.values()) {
    const s = rowSolids(d, sample);
    for (const o of s.overhangs) {
      const len = Math.hypot(o.bx - o.ax, o.bz - o.az);
      if (len < 25 || walks >= 14) continue;
      walks++;
      const ux = (o.bx - o.ax) / len, uz = (o.bz - o.az) / len;
      for (const solids of [new CameraSolids(dataAt, sample), null]) {
        const cam = rig(cw, solids);
        for (let i = 0; i < 700; i++) {
          // along the walk, weaving out to the street and back, the view turning all the time
          const a = 3 + ((len - 6) * i) / 700, w = 0.6 + 1.6 * Math.sin(i / 60), x = o.ax + ux * a + o.nx * w, z = o.az + uz * a + o.nz * w;
          if (cw.insideBuilding(x, z, 1e-3 + sample(x, z))) continue;
          const y = cw.groundAt(x, z, sample(x, z) + 0.5).h, t = target(x, z, ux * 2, uz * 2);
          t.position.y = y;
          cam.yaw = i / 45; cam.pitch = 0.2 + 0.35 * Math.sin(i / 37);
          cam.update(1 / 60, t, still);
          const p = cam.camera.position;
          const col = s.columns.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < ROW.column / 2 && p.y < c.y1);
          const fl = s.overhangs.some((q) => { const l = Math.hypot(q.bx - q.ax, q.bz - q.az), qx = p.x - q.ax, qz = p.z - q.az, u = (qx * (q.bx - q.ax) + qz * (q.bz - q.az)) / l, v = qx * q.nx + qz * q.nz; return u > 0.05 && u < l - 0.05 && v > 0.02 && v < 2.25 && p.y > q.y0 && p.y < q.y1; });
          if (solids) { frames++; if (col) inColumn++; if (fl) inFloor++; if (cw.insideBuilding(p.x, p.z, p.y)) inWall++; } else { if (col) oldColumn++; if (fl) oldFloor++; }
        }
      }
    }
  }
  assert.ok(walks >= 5 && frames > 2000, `${walks} walks, ${frames} frames`);
  assert.ok(oldColumn > 0 && oldFloor > 0, `before: ${oldColumn} frames in a column, ${oldFloor} in an upper floor`);
  assert.deepEqual({ inColumn, inFloor, inWall }, { inColumn: 0, inFloor: 0, inWall: 0 }, `of ${frames} frames`);
});

test('flag `campull`', () => {
  assert.equal(parseFlags('').campull, true);
  assert.equal(parseFlags('?campull=0').campull, false);
});
