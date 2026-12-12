// Street fix round 4 (`springfix`): The Spring's main entrance (district/springFront.ts). The flag is off under node;
// each test switches it with setSpringFix (and `places` with setPlaces, which the entrance belongs to).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ChunkData } from '../../src/world/types.ts';
import { CHUNK_SIZE, QUANT } from '../../src/world/config.ts';
import { parseFlags } from '../../src/flags.ts';
import { setPlaces } from '../../src/world/district/places3.ts';
import { SPRING_PORTAL, springFace } from '../../src/world/district/theSpring.ts';
import {
  SPRING_ENTRANCE, SPRING_FRONT, SPRING_FRONT_TREE, frontPoint, setSpringFix, springFixEnabled, springFrontItems, springFrontObstacles, springFrontTrees,
} from '../../src/world/district/springFront.ts';

const DIR = new URL('../../public/data/kuching/chunks/', import.meta.url);
const chunk = (key: string): ChunkData => JSON.parse(readFileSync(new URL(`${key}.json`, DIR), 'utf8'));
/** Tour camera of view 10 (tools/dev/city-tour.json, frozen). */
const CAM = [1622.9, 2536.8];
const both = (v: boolean | null) => { setPlaces(v); setSpringFix(v); };

test('flag: on by default with a location, ?springfix=0 turns it off, off under node, and it needs places', () => {
  assert.equal(parseFlags('').springfix, true);
  assert.equal(parseFlags('?springfix=0').springfix, false);
  assert.equal(parseFlags('', false).springfix, false);
  assert.equal(springFixEnabled(), false, 'off under node');
  setSpringFix(true); setPlaces(false);
  assert.equal(springFixEnabled(), false, 'no entrance without places');
  setPlaces(true);
  assert.equal(springFixEnabled(), true);
  both(null);
});

test('the frame written out in springFront.ts is face 5 of the mapped outline in chunk 5_9', () => {
  setPlaces(true);
  const f = springFace(chunk('5_9'))!;
  for (const k of ['x', 'z'] as const) assert.ok(Math.abs(f[k] - SPRING_FRONT[k]) < 0.01, `${k}: ${f[k]} against ${SPRING_FRONT[k]}`);
  for (const k of ['ex', 'ez', 'nx', 'nz'] as const) assert.ok(Math.abs(f[k] - SPRING_FRONT[k]) < 1e-5, `${k}: ${f[k]} against ${SPRING_FRONT[k]}`);
  // the camera of tour view 10 stands in front of it, beyond the forecourt, on the drop-off lane
  const o = (CAM[0] - SPRING_FRONT.x) * SPRING_FRONT.nx + (CAM[1] - SPRING_FRONT.z) * SPRING_FRONT.nz;
  assert.ok(o > SPRING_ENTRANCE.forecourt + 1 && o < 16, `camera ${o.toFixed(1)} m out`);
  // the middle of the portal lies in chunk 6_9, whose data does not hold the building: hence the written frame
  assert.equal(Math.floor(SPRING_FRONT.x / CHUNK_SIZE), 6);
  assert.equal(Math.floor(SPRING_FRONT.z / CHUNK_SIZE), 9);
  assert.equal(springFace(chunk('6_9')), null);
  setPlaces(null);
});

test('the paving stops short of the drop-off lane (chunk 6_9\'s roads), wider than N3-M2\'s forecourt', () => {
  const E = SPRING_ENTRANCE, d = chunk('6_9');
  assert.ok(E.forecourt > SPRING_PORTAL.forecourt && E.forecourtHalf >= SPRING_PORTAL.forecourtHalf);
  assert.ok(E.forecourtHalf > SPRING_PORTAL.half + 0.6, 'wider than the canopy');
  assert.ok(E.hole < SPRING_PORTAL.half - 0.5, 'the opening in the mall\'s wall hides behind the portal\'s piers');
  for (let a = -E.forecourtHalf; a <= E.forecourtHalf + 0.01; a += 0.3) {
    const [x, z] = frontPoint(a, E.forecourt), lx = x - d.cx * CHUNK_SIZE, lz = z - d.cz * CHUNK_SIZE;
    for (const r of d.roads) {
      if (r.f & 2) continue;
      for (let i = 2; i < r.p.length; i += 2) {
        const ax = r.p[i - 2] / QUANT, az = r.p[i - 1] / QUANT, dx = r.p[i] / QUANT - ax, dz = r.p[i + 1] / QUANT - az, l2 = dx * dx + dz * dz;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((lx - ax) * dx + (lz - az) * dz) / l2)) : 0;
        assert.ok(Math.hypot(lx - ax - dx * t, lz - az - dz * t) > r.w / (2 * QUANT) + 0.15, `a ${a.toFixed(1)}: the paving's edge is on a road`);
      }
    }
  }
});

test('furniture: on the paving, clear of the doors\' path and of each other; a walker passes the bollards, a car does not', () => {
  const P = SPRING_PORTAL, E = SPRING_ENTRANCE, items = springFrontItems();
  const count = (k: string) => items.filter((it) => it.kind === k).length;
  assert.deepEqual([count('bollard'), count('planter'), count('bench'), count('bin'), count('pot')], [13, 2, 2, 1, 2]);
  for (const it of items) {
    assert.ok(Math.abs(it.a) + it.ha <= E.forecourtHalf && it.o - it.ho >= P.out && it.o + it.ho <= E.forecourt, `${it.kind} at ${it.a} on the paving`);
    if (it.kind !== 'bollard') assert.ok(Math.abs(it.a) - it.ha >= 2.0, `${it.kind} at ${it.a} clear of the path to the doors`);
  }
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const p = items[i], q = items[j];
    assert.ok(Math.abs(p.a - q.a) >= p.ha + q.ha || Math.abs(p.o - q.o) >= p.ho + q.ho, `${p.kind} ${p.a} and ${q.kind} ${q.a} overlap`);
  }
  const bollards = items.filter((it) => it.kind === 'bollard').map((it) => it.a).sort((a, b) => a - b);
  for (let i = 1; i < bollards.length; i++) {
    const gap = bollards[i] - bollards[i - 1] - 0.2;
    assert.ok(gap > 0.9 && gap < 1.6, `gap ${gap.toFixed(2)} m between bollards`);
  }
  assert.ok(bollards[0] < -P.half && bollards[bollards.length - 1] > P.half, 'the line spans the portal');
  // the benches stand across the face, their seats toward the path, their backs to the planters
  for (const b of items.filter((it) => it.kind === 'bench')) {
    assert.ok(b.ho > b.ha && b.faces === (b.a > 0 ? -1 : 1));
    const planter = items.find((it) => it.kind === 'planter' && Math.sign(it.a) === Math.sign(b.a))!;
    assert.ok(Math.abs(planter.a) > Math.abs(b.a));
  }
});

test('collision: the glazed portal and every piece of furniture block, each in the chunk it stands in; nothing without the flag', () => {
  const chunks = [chunk('5_9'), chunk('6_9')];
  assert.deepEqual(chunks.flatMap((d) => springFrontObstacles(d)), [], 'off under node');
  both(true);
  const obs = chunks.map((d) => springFrontObstacles(d));
  assert.equal(obs[0].length + obs[1].length, springFrontItems().length + 1);
  chunks.forEach((d, k) => {
    for (const o of obs[k]) {
      assert.equal(o.ring.length, 8);
      assert.ok(o.h >= 0.45 && o.h <= SPRING_PORTAL.canopyY);
      let x = 0, z = 0;
      for (let i = 0; i < 8; i += 2) { x += o.ring[i] / 4; z += o.ring[i + 1] / 4; }
      assert.ok(Math.floor(x / CHUNK_SIZE) === d.cx && Math.floor(z / CHUNK_SIZE) === d.cz, 'in its own chunk');
      // in the entrance frame every box lies between the wall line and the paving's edge
      const o2 = (x - SPRING_FRONT.x) * SPRING_FRONT.nx + (z - SPRING_FRONT.z) * SPRING_FRONT.nz;
      assert.ok(o2 > 0 && o2 < SPRING_ENTRANCE.forecourt);
    }
  });
  // the doors do not open: the portal's box spans its whole width, 1.2 m proud of the mapped wall
  const glass = obs.flat().find((o) => o.h === SPRING_PORTAL.canopyY)!;
  const wide = Math.hypot(glass.ring[2] - glass.ring[0], glass.ring[3] - glass.ring[1]);
  assert.ok(Math.abs(wide - 2 * SPRING_PORTAL.half) < 0.01, `portal box ${wide} m wide`);
  setPlaces(false);
  assert.deepEqual(chunks.flatMap((d) => springFrontObstacles(d)), [], 'no entrance without places');
  both(null);
});

test('trees: one small tree in each planter, and only with the flag', () => {
  const all = () => [...springFrontTrees(5, 9), ...springFrontTrees(6, 9), ...springFrontTrees(6, 10), ...springFrontTrees(5, 10)];
  assert.deepEqual(all(), []);
  both(true);
  const trees = all(), planters = springFrontItems().filter((it) => it.kind === 'planter');
  assert.equal(trees.length, 2);
  for (const t of trees) assert.ok(planters.some((p) => { const [x, z] = frontPoint(p.a, p.o); return Math.hypot(x - t.x, z - t.z) < 0.01; }));
  // small enough to leave the canopy's corner and the tenants' boards in view
  assert.ok(SPRING_FRONT_TREE.top + 0.5 < 6 && SPRING_FRONT_TREE.wide < 0.8);
  both(null);
});
