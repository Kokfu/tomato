import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Object3D } from 'three';
import { ARRIVAL, VIEW, DUN, bearing, lookCue, stepWalk } from '../../src/play/firstWalkRoute.ts';
import type { WalkState } from '../../src/play/firstWalkRoute.ts';
import type { Input } from '../../src/player/Input.ts';
import { PlayerController } from '../../src/player/PlayerController.ts';
import { HeightMap } from '../../src/world/HeightMap.ts';

// Match the unmodified browser flags before building real Waterfront collision data.
Object.assign(globalThis, { location: { search: '' } });
const { CollisionWorld } = await import('../../src/world/CollisionWorld.ts');
const dir = new URL('../../public/data/kuching/', import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(new URL(name + '.json', dir), 'utf8'));
const manifest = read('manifest');
const heights = readFileSync(new URL(manifest.height.file, dir));
const map = new CollisionWorld(new HeightMap(manifest.height, new Int16Array(heights.buffer, heights.byteOffset, heights.byteLength / 2)));
map.setLandmarkSites(read('landmark-sites').sites);
map.addChunk(read('chunks/0_-1'));
const view = (yaw: number, pitch = 0.045) => lookCue(VIEW.x, VIEW.z, yaw, pitch);

test('the guide ends on dry paving and the second target matches the real DUN landmark', () => {
  const dun = read('landmarks').find((l: { id: string }) => l.id === 'dun');
  assert.deepEqual({ x: dun.x, z: dun.z }, DUN);
  for (let i = 0; i < 36; ++i) {
    const a = i * Math.PI / 18;
    const x = VIEW.x + ARRIVAL * Math.cos(a), z = VIEW.z + ARRIVAL * Math.sin(a);
    assert.equal(map.inWater(x, z), false);
    assert.equal(map.insideBuilding(x, z, map.groundAt(x, z, 10).h), false);
  }
});

for (const [fps, speed, run] of [[60, 1, false], [30, 54 / 62, false], [15, 1, true]] as const) {
  test(`normal walk along the opening bearing with real collision: ${fps} fps, axis ${speed}, run ${run}`, () => {
    const player = new PlayerController(map, { root: new Object3D(), update() {}, dispose() {} });
    player.teleport(manifest.spawn.x, manifest.spawn.z);
    const input = { moveX: 0, moveY: speed, run, jump: false } as Input;
    const yaw = -0.38;
    player.heading = Math.PI + yaw;
    // Even a saved stop 1 m either side of the opening mark can initially hold straight.
    const { x: startX, z: startZ } = player.position;
    const offset = Math.sin(bearing(startX, startZ, yaw, VIEW)) * Math.hypot(VIEW.x - startX, VIEW.z - startZ);
    assert.ok(Math.abs(offset) + 1 < ARRIVAL * 0.94);
    let state: WalkState = { step: 'walk', seconds: 0 };
    for (let frame = 0; frame < fps * 8 && state.step === 'walk'; ++frame) {
      player.update(1 / fps, input, yaw);
      const { x, z } = player.position;
      assert.equal(player.blocked, '');
      assert.equal(map.inWater(x, z), false);
      state = stepWalk(state, x, z, yaw, 0.045, 1 / fps);
    }
    assert.equal(state.step, 'look');
    input.moveY = 0;
    for (let frame = 0; frame < fps; ++frame) {
      player.update(1 / fps, input, yaw);
      const { x, z } = player.position;
      assert.equal(player.blocked, '');
      state = stepWalk(state, x, z, yaw, 0.045, 1 / fps);
    }
    assert.equal(state.step, 'look');
    const { x, z } = player.position;
    assert.equal(lookCue(x, z, yaw, 0.045), 'right');
    for (let frame = 0; frame < fps; ++frame) state = stepWalk(state, x, z, -0.81, 0.045, 1 / fps);
    assert.equal(state.step, 'done');
    for (let frame = 0; frame < fps * 5; ++frame) state = stepWalk(state, x, z, -0.81, 0.045, 1 / fps);
    assert.equal(state.step, 'off');
  });
}

test('orientation, pitch and continuous hold all matter; leaving the area gives control back', () => {
  assert.equal(view(-1.4), 'left');
  assert.equal(view(-0.81 + 4 * Math.PI), 'hold');
  assert.equal(view(-0.81, 0.8), 'up');
  assert.equal(view(-0.81, -0.33), 'down');
  assert.ok(Math.abs(bearing(0, 0, -Math.PI / 2, { x: 2, z: 0 })) < 1e-8);
  const started: WalkState = { step: 'look', seconds: 0.5 };
  assert.deepEqual(stepWalk(started, VIEW.x, VIEW.z, 0, 0, 0.1), { step: 'look', seconds: 0 });
  assert.equal(stepWalk(started, VIEW.x, VIEW.z + 8, -0.81, 0, 0.1).step, 'walk');
  assert.equal(stepWalk(started, VIEW.x, VIEW.z + 50, -0.81, 0, 0.1).step, 'off');
});
