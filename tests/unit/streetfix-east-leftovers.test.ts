// Street fix round 3, priority 3: the east's leftovers (src/world/district/eastLeftovers.ts): the switch, the yellow
// edge line on Jalan Tunku Abdul Rahman's kerb side, the Tua Pek Kong's own buildings (node --test).
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import { elEnabled, setEastLeftoversOff } from '../../src/world/district/eastLeftovers.ts';
import { LFS, LFS_LAMPS, lfsLamps } from '../../src/world/district/temples.ts';
import { TA_HW, TA_KEYS, TA_WAY, setTunkuOff, taPaver, taYellowEdge } from '../../src/world/district/tunkuAbdulRahman.ts';

const on = (f: () => void) => { setStreetFix(true); try { f(); } finally { setStreetFix(null); setEastLeftoversOff(null); setTunkuOff(null); } };

test('east leftovers: off without a page, on with the street fix, off with ?elfix=0 or without the place', () => {
  assert.equal(elEnabled(), false);
  assert.equal(taYellowEdge(TA_WAY), 0);
  on(() => {
    assert.equal(elEnabled(), true);
    assert.equal(taYellowEdge(TA_WAY), -1);
    assert.equal(taYellowEdge(TA_WAY + 1), 0, 'no other way');
    setTunkuOff(true);
    assert.equal(taYellowEdge(TA_WAY), 0, 'not without place 13');
    setTunkuOff(false);
    setEastLeftoversOff(true);
    assert.equal(elEnabled(), false);
    assert.equal(taYellowEdge(TA_WAY), 0);
  });
});

test('the yellow edge line lies on the side of the paver footpath (the right of the way\'s node order)', () => {
  on(() => {
    let right = 0, left = 0;
    for (const k of TA_KEYS) {
      const d = JSON.parse(readFileSync(`public/data/kuching/chunks/${k}.json`, 'utf8'));
      for (const r of d.roads.filter((q: { id: number }) => q.id === TA_WAY)) {
        const P = Array.from({ length: r.p.length / 2 }, (_, i) => [d.cx * 256 + r.p[i * 2] / 100, d.cz * 256 + r.p[i * 2 + 1] / 100]);
        for (let i = 1; i < P.length; i++) {
          const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
          if (l < 1) continue;
          const dx = (P[i][0] - P[i - 1][0]) / l, dz = (P[i][1] - P[i - 1][1]) / l, mx = (P[i][0] + P[i - 1][0]) / 2, mz = (P[i][1] + P[i - 1][1]) / 2, o = TA_HW + 0.2;
          // the offsets' left is (-dz, dx) (RoadBuilder.offsets); the yellow line's sign is negative: the right, (dz, -dx)
          if (taPaver(mx + dz * o, mz - dx * o)) right++;
          if (taPaver(mx - dz * o, mz + dx * o)) left++;
        }
      }
    }
    assert.ok(right > 5 && left === 0, `paver footpath on the right ${right}, on the left ${left}`);
  });
});

test('the temple\'s own buildings: unit normals, low behind the wall (even the upswept ridge tips under 7.5 m), inside a budget', () => {
  const code = `
    import { Model } from './src/world/landmarks/kit.ts';
    import { templeHalls } from './src/world/landmarks/tuaPekKong.ts';
    const m = new Model();
    templeHalls(m, 27.8, 15.5, 5, 1);
    const b = m.buf;
    let bad = 0, lo = Infinity, hi = -Infinity;
    for (let i = 0; i < b.count; i++) {
      const n = Math.hypot(b.nor[i * 3], b.nor[i * 3 + 1], b.nor[i * 3 + 2]);
      if (!(Math.abs(n - 1) < 1e-3)) bad++;
      lo = Math.min(lo, b.pos[i * 3 + 1]); hi = Math.max(hi, b.pos[i * 3 + 1]);
    }
    console.log(JSON.stringify({ tris: b.idx.length / 3, bad, lo, hi }));`;
  const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', '--input-type=module', '-e', code], { cwd: fileURLToPath(new URL('../..', import.meta.url)), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout.trim().split('\n').pop()!);
  assert.equal(out.bad, 0, 'every vertex has a unit normal');
  assert.ok(out.lo >= 5 - 0.3, `nothing below the terrace: ${out.lo}`);
  // the earlier model's pavilion rose 10.3 m above the terrace before its ridge tips
  assert.ok(out.hi < 5 + 7.5, `highest point ${out.hi - 5} m above the terrace`);
  assert.ok(out.tris > 300 && out.tris < 3000, `${out.tris} triangles`);
});

test('Lim Fah San: lamp columns just behind the wall, clear of the carriageway, none with the item off', () => {
  assert.deepEqual(lfsLamps(), []);
  on(() => {
    const lamps = lfsLamps(), [a, b] = LFS.street, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = JSON.parse(readFileSync(`public/data/kuching/chunks/${LFS.key}.json`, 'utf8'));
    const hw = d.roads.find((r: { id: number }) => r.id === LFS.streetWay).rw / 200;
    assert.equal(lamps.length, LFS_LAMPS.at.length);
    for (const p of lamps) {
      // distance from the carriageway's centre line, on the temple's side
      const off = ((b[0] - a[0]) * (p.z - a[1]) - (b[1] - a[1]) * (p.x - a[0])) / len;
      assert.ok(Math.abs(off) > LFS.back + 0.3 && Math.abs(off) < LFS.back + 1.5 && Math.abs(off) > hw + 2, `lamp at ${p.s}: ${off} m from the centre line`);
    }
    setEastLeftoversOff(true);
    assert.deepEqual(lfsLamps(), []);
  });
});
