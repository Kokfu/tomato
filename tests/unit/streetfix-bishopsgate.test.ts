// Street fix, place 9: the lanterns over Jalan Bishopsgate (src/world/district/bishopsgate.ts, BishopsgateMesh.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import * as bg from '../../src/world/district/bishopsgate.ts';

const DATA = fileURLToPath(new URL('../../public/data/kuching', import.meta.url));
const HAVE_DATA = existsSync(`${DATA}/chunks/1_0.json`);
const CHUNKS = [{ cx: 1, cz: 0 }, { cx: 1, cz: -1 }];

test('bishopsgate: nothing is drawn while the street fix is off, or with the place left out', () => {
  assert.equal(bg.bgEnabled(), false);
  for (const c of CHUNKS) assert.deepEqual(bg.bgStringsIn(c), []);
  setStreetFix(true);
  try {
    bg.setBishopsgateOff(true);
    assert.equal(bg.bgEnabled(), false);
    for (const c of CHUNKS) assert.deepEqual(bg.bgStringsIn(c), []);
    bg.setBishopsgateOff(null);
    assert.equal(bg.bgEnabled(), true);
    const all = CHUNKS.flatMap((c) => bg.bgStringsIn(c));
    assert.equal(all.length, bg.BG_STRINGS.length + 1, 'every line is in one of the lane\'s two chunks');
    assert.equal(all.filter(([, k]) => k === 1).length, 1, 'one line carries the cluster of large lanterns');
    assert.equal(all.filter(([, k]) => k === 2).length, 1, 'one line of small lamps');
    assert.deepEqual(bg.bgStringsIn({ cx: 0, cz: 0 }), []);
  } finally { bg.setBishopsgateOff(null); setStreetFix(null); }
});

test('bishopsgate: the lines hang along the mapped lane, in order, clear of traffic', { skip: !HAVE_DATA }, () => {
  // the centre line is the mapped way's
  const pts: [number, number][] = [];
  for (const c of CHUNKS) {
    const d = JSON.parse(readFileSync(`${DATA}/chunks/${c.cx}_${c.cz}.json`, 'utf8'));
    for (const r of d.roads) if (r.id === bg.BG_WAY) for (let i = 0; i < r.p.length; i += 2) pts.push([c.cx * 256 + r.p[i] / 100, c.cz * 256 + r.p[i + 1] / 100]);
  }
  assert.ok(pts.length >= 4);
  for (const q of bg.BG_LINE) assert.ok(pts.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.11), `${q} is a point of the mapped way`);
  assert.ok(bg.BG_LENGTH > 70 && bg.BG_LENGTH < 85);
  const st = [bg.BG_LAMPS, ...bg.BG_STRINGS];
  for (let i = 1; i < st.length; i++) assert.ok(st[i] - st[i - 1] >= 6, 'lines at least 6 m apart');
  assert.ok(st[0] > 1 && st[st.length - 1] < bg.BG_LENGTH - 5, 'inside the lane, short of Main Bazaar');
  // the lowest lantern is above a van's roof; a line spans the lane and no more
  assert.ok(bg.BG.h - bg.BG.sag - 0.42 > 4.5);
  assert.ok(bg.BG.h - 0.75 - 0.12 - 0.78 > 4.5, 'the large lanterns\' tassels too');
  assert.ok(bg.BG.half > 3.5 && bg.BG.half < 5);
  const a = bg.bgAt(0), e = bg.bgAt(999);
  assert.deepEqual([a.x, a.z], [...bg.BG_LINE[0]]);
  assert.ok(Math.hypot(e.x - bg.BG_LINE[3][0], e.z - bg.BG_LINE[3][1]) < 1e-6);
  assert.ok(Math.abs(Math.hypot(a.tx, a.tz) - 1) < 1e-9 && a.tz < 0, 'the lane runs north');
});

// ---- geometry in a child node (three.js classes with parameter properties need --experimental-transform-types) ----
const SELF = fileURLToPath(import.meta.url), INNER = process.env.STREETFIX_BG_INNER === '1';
if (!INNER) {
  test('bishopsgate geometry (child node with --experimental-transform-types)', { timeout: 180000 }, () => {
    const env: Record<string, string | undefined> = { ...process.env, STREETFIX_BG_INNER: '1' };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', SELF], { env, encoding: 'utf8', timeout: 160000, cwd: fileURLToPath(new URL('../..', import.meta.url)) });
    assert.equal(r.error, undefined, `child failed to run: ${r.error}`);
    assert.match(r.stdout, /pass [1-9]/, 'the child ran its tests');
    assert.match(r.stdout, /fail 0/, r.stdout);
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
    console.log(r.stdout.split('\n').filter((l) => l.includes('triangles')).join('\n'));
  });
} else {
  const { GeoBuf } = await import('../../src/world/Materials.ts');
  const { buildBishopsgate } = await import('../../src/world/district/BishopsgateMesh.ts');

  test('bishopsgate: the lanterns build with unit normals, over the lane, within their triangle budget', () => {
    setStreetFix(true);
    try {
      let total = 0;
      for (const c of CHUNKS) {
        const buf = new GeoBuf();
        buildBishopsgate(c, buf, () => 10);
        const g = buf.build()!, pos = g.attributes.position.array, nor = g.attributes.normal.array;
        for (let i = 0; i < nor.length; i += 3) assert.ok(Math.abs(Math.hypot(nor[i], nor[i + 1], nor[i + 2]) - 1) < 0.02, 'a normal on every vertex');
        for (let i = 0; i < pos.length; i += 3) {
          const x = c.cx * 256 + pos[i], z = c.cz * 256 + pos[i + 2];
          assert.ok(pos[i + 1] - 10 > 4.5 && pos[i + 1] - 10 < bg.BG.h + 1.6, `height ${(pos[i + 1] - 10).toFixed(2)} m over the road`);
          // within half a span (and a lantern) of the centre line
          let best = Infinity;
          for (let s = 0; s <= bg.BG_LENGTH; s += 0.5) { const p = bg.bgAt(s); best = Math.min(best, Math.hypot(p.x - x, p.z - z)); }
          assert.ok(best < bg.BG.half + 0.4, `${best.toFixed(2)} m from the lane's middle`);
        }
        total += buf.idx.length / 3;
      }
      console.log(`  bishopsgate lanterns: ${total} triangles in the dressing mesh`);
      assert.ok(total > 300 && total < 1100, `${total} triangles`);
      bg.setBishopsgateOff(true);
      const none = new GeoBuf();
      buildBishopsgate(CHUNKS[0], none, () => 10);
      assert.equal(none.idx.length, 0);
    } finally { bg.setBishopsgateOff(null); setStreetFix(null); }
  });
}
