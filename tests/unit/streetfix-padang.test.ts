// Street fix round 2, place 10: the edge of Padang Merdeka (src/world/district/padang.ts): the switch, the rule that
// turns the measured crown tops into a ring of very large rain trees, the planting on every preset, and which kerbs
// and lamps are the Padang's own (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { decodeCanopy } from '../../src/world/canopy.ts';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import {
  PADANG, PADANG_RAIN, PADANG_VERGE_REACH, inPadang, lawnDistance, padangLamp, padangRainTrees, padangVerge, padangVergeWidth,
  pmEnabled, setPadangFixOff,
} from '../../src/world/district/padang.ts';
import { TREE, canopySites, measure } from '../../src/world/VegetationBuilder.ts';
import type { ChunkData } from '../../src/world/types.ts';

const chunkFile = (cx: number, cz: number): ChunkData => JSON.parse(fs.readFileSync(`public/data/kuching/chunks/${cx}_${cz}.json`, 'utf8'));
const on = <T>(f: () => T): T => { try { setStreetFix(true); setPadangFixOff(false); return f(); } finally { setStreetFix(null); setPadangFixOff(null); } };

test('switch: part of the street fix, off under node, and ?pmfix=0 leaves this place out alone', () => {
  assert.equal(pmEnabled(), false, 'no location under node: the street fix is off');
  try {
    setStreetFix(true);
    assert.equal(pmEnabled(), true);
    setPadangFixOff(true);
    assert.equal(pmEnabled(), false);
    assert.equal(padangVerge(-177.9, 231), false);
    assert.equal(padangLamp(-177.9, 231), false);
  } finally { setStreetFix(null); setPadangFixOff(null); }
});

test('the rule: the tallest measured tops become rain trees that take in the tops round them', () => {
  let total = 0, tops = 0;
  for (const [cx, cz] of [[-1, 0], [-1, 1], [0, 0]]) {
    const all = decodeCanopy(chunkFile(cx, cz).ct!), { trees, taken } = padangRainTrees(all, cx, cz);
    total += trees.length; tops += taken.filter(Boolean).length;
    assert.equal(taken.length, all.length);
    for (const t of trees) {
      assert.ok(inPadang(cx * 256 + t.x, cz * 256 + t.z) && t.h >= PADANG_RAIN.min, 'a tree stands under a measured top of the box');
      assert.ok(t.r >= PADANG_RAIN.rMin && t.r <= PADANG_RAIN.rMax, `radius ${t.r}`);
      assert.ok(all.some((q) => q.x === t.x && q.z === t.z && q.h === t.h), 'the trunk is under a measured top');
    }
    // two giants of one chunk never share a top: their trunks are further apart than the reach
    for (const a of trees) for (const b of trees) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > PADANG_RAIN.reach, 'two trunks within one reach');
    // every top taken in lies under some giant; no top outside the box is touched
    all.forEach((q, i) => {
      if (!taken[i]) return;
      assert.ok(inPadang(cx * 256 + q.x, cz * 256 + q.z));
      assert.ok(trees.some((t) => Math.hypot(t.x - q.x, t.z - q.z) <= PADANG_RAIN.under), 'a taken top is under a giant');
    });
  }
  // a ring of giants, not a plantation: a few dozen trees for well over a hundred measured tops
  assert.ok(total >= 30 && total <= 60, `${total} rain trees`);
  assert.ok(tops >= total * 3, `${tops} tops taken in by ${total} trees`);
});

test('planting: the same giants on every preset and in the far chunk, drawn as wide as the rule says; off = as before', () => {
  const d = chunkFile(-1, 0), all = decodeCanopy(d.ct!), rule = padangRainTrees(all, -1, 0);
  const off = canopySites(d, 'high');
  on(() => {
    for (const preset of ['low', 'medium', 'high'] as const) for (const far of [false, true]) {
      const sites = canopySites(d, preset, far);
      for (const t of rule.trees) {
        const s = sites.find((q) => q.x === t.x && q.z === t.z && q.kind === TREE.rain);
        assert.ok(s, `${preset}${far ? ' far' : ''}: the giant at ${t.x}, ${t.z}`);
        assert.ok(Math.abs(measure(s!).r - t.r) < 1e-6, `drawn radius ${measure(s!).r} for ${t.r}`);
        assert.equal(measure(s!).h, t.h);
      }
      // nothing else is drawn at a top a giant took in
      const gone = new Set(all.filter((_, i) => rule.taken[i]).map((q) => `${q.x},${q.z}`));
      for (const t of rule.trees) gone.delete(`${t.x},${t.z}`);
      for (const s of sites) assert.ok(!gone.has(`${s.x},${s.z}`), 'a top taken into a giant is not drawn on its own');
    }
    // fewer trees than before in the chunk, and outside the box nothing changed
    const now = canopySites(d, 'high'), out = (l: typeof now) => l.filter((s) => !inPadang(-256 + s.x, s.z));
    assert.ok(now.length < off.length);
    assert.deepEqual(out(now), out(off));
  });
  assert.deepEqual(canopySites(d, 'high'), off, 'with the fix off the planting is the planting of before');
  // a chunk the box does not reach is untouched
  const far = chunkFile(3, 0);
  assert.deepEqual(on(() => canopySites(far, 'high')), canopySites(far, 'high'));
});

test('the kerb: the Padang side of the roads round it, never the far side', () => on(() => {
  assert.equal(lawnDistance(-100, 150), 0, 'inside the lawn');
  // [near kerb, far kerb] of Jalan Barrack, Jalan Tun Abang Haji Openg and the road along the north side (10.5 m roads)
  for (const [nx, nz, fx, fz] of [[-177.9, 231, -188.4, 231], [-42.5, 158.2, -33.5, 163.8], [-61.2, 48.8, -56.8, 39.2]]) {
    assert.ok(padangVerge(nx, nz), `near kerb ${nx}, ${nz}: ${lawnDistance(nx, nz).toFixed(1)} m`);
    assert.ok(!padangVerge(fx, fz), `far kerb ${fx}, ${fz}: ${lawnDistance(fx, fz).toFixed(1)} m`);
    assert.ok(lawnDistance(nx, nz) <= PADANG_VERGE_REACH - 1 && lawnDistance(fx, fz) >= PADANG_VERGE_REACH + 2, 'a clear margin both ways');
    const w = padangVergeWidth(nx, nz);
    assert.ok(w >= 0.5 && w <= 7 && w * 2 === Math.round(w * 2) && w >= lawnDistance(nx, nz), `grass ${w} m wide reaches the lawn`);
  }
  assert.ok(!padangVerge(PADANG.x1 + 40, 150) && !padangVerge(-100, PADANG.z1 + 40), 'not outside the box');
  assert.ok(padangLamp(-177.9, 231) && !padangLamp(-200, 231), 'a lamp at the kerb is the Padang\'s, one across the next block is not');
}));
