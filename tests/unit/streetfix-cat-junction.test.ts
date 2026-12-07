// Street fix round 3, priority 2c: the Cat Column junction's hall and paint (catJunction.ts) (node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  CJ_BLOCK, CJ_BLOCK_RING, CJ_HALL, CJ_ROAD, CJ_YELLOW, CJ_ZEBRA, cjEnabled, cjHall, cjObstacles, cjYellowLine, cjZebraBars, patchCatJunction, setCatJunctionOff,
} from '../../src/world/district/catJunction.ts';
import { patchCatsData } from '../../src/world/district/padunganCats.ts';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import { setM5 } from '../../src/world/district/m5.ts';
import type { ChunkData } from '../../src/world/types.ts';

const chunk = (k: string): ChunkData => JSON.parse(readFileSync(`public/data/kuching/chunks/${k}.json`, 'utf8'));
const on = (f: () => void) => { setStreetFix(true); setM5(true); try { f(); } finally { setStreetFix(null); setM5(null); setCatJunctionOff(null); } };
const area = (r: number[]) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return a / 2; };

test('cat junction: off without a page, on with the street fix and m5, off with ?cjfix=0', () => {
  assert.equal(cjEnabled(), false);
  assert.equal(cjHall(), null);
  on(() => {
    assert.equal(cjEnabled(), true);
    setCatJunctionOff(true);
    assert.equal(cjEnabled(), false);
    assert.deepEqual(cjObstacles({ cx: 4, cz: 0 }), []);
  });
});

test('cat junction: the block in the data is the outline the hall is cut from', () => {
  const b = chunk('4_0').buildings.find((x) => x.id === CJ_BLOCK);
  assert.ok(b);
  assert.deepEqual(b!.r[0], [...CJ_BLOCK_RING]);
});

test('cat junction: the patch cuts the hall out of the block, once, and the hall stands on the junction corner', () => {
  on(() => {
    const d = chunk('4_0'), b = d.buildings.find((x) => x.id === CJ_BLOCK)!, before = Math.abs(area(b.r[0]));
    patchCatsData(d);
    const after = Math.abs(area(b.r[0])), h = cjHall()!;
    assert.equal(b.r[0].length, 16, 'three corners in place of one');
    // the cut is the hall's parallelogram (cm^2)
    const hallArea = Math.abs((h.u[0] * h.v[1] - h.u[1] * h.v[0]) * CJ_HALL.w * CJ_HALL.d) * 1e4;
    assert.ok(Math.abs(before - after - hallArea) < 2e3, `${before} - ${after} = ${hallArea}`);
    assert.ok(Math.hypot(h.a[0] - 1092.0, h.a[1] - 230.5) < 0.2, 'the corner north-west of the column');
    const ring = [...b.r[0]];
    patchCatJunction(d);
    assert.deepEqual(b.r[0], ring, 'a second patch changes nothing');
    const [o] = cjObstacles({ cx: 4, cz: 0 });
    assert.ok(o.ring.length === 8 && o.h === CJ_HALL.eave);
    assert.deepEqual(cjObstacles({ cx: 4, cz: 1 }), []);
  });
});

test('cat junction: the zebra spans the carriageway past the side street; the yellow line stays on the south kerb', () => {
  const bars = cjZebraBars();
  assert.ok(bars.length >= 7 && bars.length <= 9, `${bars.length} bars`);
  for (const q of bars) {
    const len = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), wd = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]);
    assert.ok(Math.abs(len - CJ_ZEBRA.len) < 0.01 && Math.abs(wd - CJ_ZEBRA.bar) < 0.01);
  }
  // across: the outermost bars lie within the carriageway
  const c = (q: [number, number][]) => [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2];
  const [a, z] = [c(bars[0]), c(bars[bars.length - 1])];
  assert.ok(Math.hypot(a[0] - z[0], a[1] - z[1]) + CJ_ZEBRA.bar < CJ_ROAD.width);
  // the yellow line: south of the road's line (larger z on this westward road), short of the side street's mouth (1054.6, 229.5)
  const y = cjYellowLine();
  assert.ok(y.length >= 16);
  const last = y[y.length - 1][2];
  assert.ok(Math.hypot(last[0] - 1054.6, last[1] - 229.5) > 3, 'ends before the mouth');
  assert.ok(CJ_YELLOW.off < CJ_ROAD.width / 2);
});

test('cat junction: the mesh of the hall has unit normals, stands on its ground and stays under its ridge, near and far', () => {
  const code = `
    import { Model } from './src/world/landmarks/kit.ts';
    import { catHall } from './src/world/landmarks/padunganCats.ts';
    import { hallFrom, CJ_BLOCK_RING } from './src/world/district/catJunction.ts';
    const h = hallFrom(CJ_BLOCK_RING, 4, 0), out = {};
    for (const near of [true, false]) {
      const m = new Model();
      catHall(m, h, 1024, 0, () => 3, near);
      const b = m.buf;
      let bad = 0, lo = Infinity, hi = -Infinity;
      for (let i = 0; i < b.count; i++) {
        if (!(Math.abs(Math.hypot(b.nor[i * 3], b.nor[i * 3 + 1], b.nor[i * 3 + 2]) - 1) < 1e-3)) bad++;
        lo = Math.min(lo, b.pos[i * 3 + 1]); hi = Math.max(hi, b.pos[i * 3 + 1]);
      }
      out[near ? 'near' : 'far'] = { tris: b.idx.length / 3, bad, lo, hi };
    }
    console.log(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', '--input-type=module', '-e', code], { cwd: fileURLToPath(new URL('../..', import.meta.url)), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout.trim().split('\n').pop()!);
  for (const k of ['near', 'far']) {
    assert.equal(out[k].bad, 0, `${k}: every vertex has a unit normal`);
    assert.ok(out[k].lo >= 3 - 0.31 && out[k].hi <= 3 + CJ_HALL.ridge + 0.05, `${k}: ${out[k].lo} .. ${out[k].hi}`);
  }
  assert.ok(out.far.tris < out.near.tris && out.near.tris < 600, `near ${out.near.tris}, far ${out.far.tris} triangles`);
});
