// Street fix, place 7: India Street (the hexagon-pane canopy, its west end, the gateway, The Rock Shop's lots:
// src/world/district/indiaStreet.ts, IndiaStreetMesh.ts; the switch in streetfix.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { indiaFixEnabled, setIndiaFixOff, setStreetFix } from '../../src/world/district/streetfix.ts';
import { setM5 } from '../../src/world/district/m5.ts';
import * as india from '../../src/world/district/indiaStreet.ts';

const DATA = fileURLToPath(new URL('../../public/data/kuching', import.meta.url));
const HAVE_DATA = existsSync(`${DATA}/chunks/${india.INDIA_KEY}.json`);
const chunk = () => JSON.parse(readFileSync(`${DATA}/chunks/${india.INDIA_KEY}.json`, 'utf8'));
const on = <T>(f: () => T): T => { setStreetFix(true); setM5(true); try { return f(); } finally { setStreetFix(null); setM5(null); } };

test('india fix: nothing changes while the street fix is off, or with the place left out', () => {
  assert.equal(indiaFixEnabled(), false);
  const posts = india.indiaPosts(), R = india.ROCK_SHOP;
  assert.equal(posts[0].s, india.CANOPY_INSET + 3);
  on(() => {
    let old: unknown;
    setIndiaFixOff(true);
    try {
      assert.equal(indiaFixEnabled(), false);
      assert.deepEqual(india.indiaPosts(), posts);
      old = india.heroLotStyle(R.b, R.e, R.unit);
      assert.notEqual(india.heroLotStyle(R.b, R.e, R.unit)!.wall, R.walls[R.unit]);
    } finally { setIndiaFixOff(null); }
    assert.equal(indiaFixEnabled(), true);
    assert.notDeepEqual(india.heroLotStyle(R.b, R.e, R.unit), old);
  });
});

test('india fix: two more columns, the gateway in the west mouth, the canopy out past it', () => {
  const before = india.indiaPosts();
  on(() => {
    const posts = india.indiaPosts(), g = india.indiaGate(), a = india.indiaSpine()[0];
    assert.equal(posts.length, before.length + 2);
    assert.deepEqual(posts.slice(2), before, 'the old columns stand where they stood');
    assert.equal(posts[0].s, india.CANOPY_INSET + 3 - 2 * india.POST_STEP);
    // the gate is west of the north row's end, the canopy's end west of the gate, a column between the gate and the row
    assert.ok(india.GATE_S < -10 && india.CANOPY_WEST < india.GATE_S - 5);
    assert.ok(posts[0].s > india.GATE_S + 2 && posts[0].s < india.GATE_S + 8);
    assert.ok(Math.abs((g.x - a.x) * a.tx + (g.z - a.z) * a.tz - india.GATE_S) < 1e-9);
    // its south pier stands against the south row: the row's frontage line is just beyond the pier
    const [p, q] = india.INDIA_SOUTH, ex = q[0] - p[0], ez = q[1] - p[1];
    const t = ((p[0] - g.x) * ez - (p[1] - g.z) * ex) / (g.nx * ez - g.nz * ex);
    assert.ok(t > india.GATE_HALF + india.GATE_PIER_R - 0.3 && t < india.GATE_HALF + 1.5, `south row ${t.toFixed(2)} m from the gate's middle`);
    // and the gate's line passes the south row's west end on the row's side (the row starts west of the gate)
    assert.ok((p[0] - g.x) * g.tx + (p[1] - g.z) * g.tz < 0, 'the south row begins west of the gate');
  });
});

test('india fix: The Rock Shop is blue between a grey lot and an orange lot; the other lots keep their paint', () => {
  const R = india.ROCK_SHOP;
  setM5(true);
  try {
    const old = Array.from({ length: 20 }, (_, u) => india.heroLotStyle(R.b, R.e, u)!.wall);
    setStreetFix(true);
    const now = Array.from({ length: 20 }, (_, u) => india.heroLotStyle(R.b, R.e, u)!.wall);
    assert.deepEqual(now.slice(R.unit - 1, R.unit + 2), [R.walls[R.unit - 1], R.walls[R.unit], R.walls[R.unit + 1]]);
    assert.deepEqual([...now.slice(0, R.unit - 1), ...now.slice(R.unit + 2)], [...old.slice(0, R.unit - 1), ...old.slice(R.unit + 2)]);
  } finally { setStreetFix(null); setM5(null); }
});

test('india fix: the board of The Rock Shop hangs on that lot; the columns and the piers block the way', { skip: !HAVE_DATA }, () => {
  on(() => {
    const d = chunk(), R = india.ROCK_SHOP;
    india.patchHeroData(d);
    const places = JSON.parse(readFileSync(`${DATA}/places/${india.INDIA_KEY}.json`, 'utf8')).places as { x: number; z: number; name: string }[];
    const sg = india.indiaSign(d, places.find((p) => p.name === 'The Rock Shop')!)!;
    const f = india.indiaFronts(d).find((q) => q.b.id === R.b && q.edge === R.e)!;
    assert.equal(sg.b, R.b); assert.equal(sg.e, R.e);
    assert.equal(Math.min(f.lots - 1, Math.floor(sg.t * f.lots)), R.unit);
    const n = india.heroObstacles(d).length;
    setIndiaFixOff(true);
    try { assert.equal(n - india.heroObstacles(d).length, 4, 'two columns and two piers more'); } finally { setIndiaFixOff(null); }
  });
});

// ---- geometry in a child node (three.js classes with parameter properties need --experimental-transform-types) ----
const SELF = fileURLToPath(import.meta.url), INNER = process.env.STREETFIX_IN_INNER === '1';
if (!INNER) {
  test('india fix geometry (child node with --experimental-transform-types)', { skip: !HAVE_DATA, timeout: 180000 }, () => {
    const env: Record<string, string | undefined> = { ...process.env, STREETFIX_IN_INNER: '1' };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', SELF], { env, encoding: 'utf8', timeout: 160000, cwd: fileURLToPath(new URL('../..', import.meta.url)) });
    assert.equal(r.error, undefined, `child failed to run: ${r.error}`);
    assert.match(r.stdout, /pass [1-9]/, 'the child ran its tests');
    assert.match(r.stdout, /fail 0/, r.stdout);
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
    console.log(r.stdout.split('\n').filter((l) => l.includes('triangles')).join('\n'));
  });
} else if (HAVE_DATA) {
  const { GeoBuf } = await import('../../src/world/Materials.ts');
  const { buildIndiaStreet } = await import('../../src/world/district/IndiaStreetMesh.ts');
  const { HeightMap } = await import('../../src/world/HeightMap.ts');
  const man = JSON.parse(readFileSync(`${DATA}/manifest.json`, 'utf8')), hb = readFileSync(`${DATA}/${man.height.file}`);
  const height = new HeightMap(man.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));

  test('india fix: the street builds with unit normals, within its triangle budget, in the meshes it had', () => {
    const build = (quality: string) => {
      const d = chunk();
      india.patchHeroData(d);
      const paved = new GeoBuf(), marks = new GeoBuf(), solid = new GeoBuf();
      buildIndiaStreet(d, { height: { sample: (x: number, z: number) => height.sample(x, z) }, quality: { name: quality } } as any, paved, marks, solid);
      for (const b of [marks, solid]) {
        const g = b.build()!, pos = g.attributes.position.array, nor = g.attributes.normal.array;
        for (let i = 0; i < pos.length; i += 3) assert.ok(Number.isFinite(pos[i] + pos[i + 1] + pos[i + 2]));
        for (let i = 0; i < nor.length; i += 3) assert.ok(Math.abs(Math.hypot(nor[i], nor[i + 1], nor[i + 2]) - 1) < 0.02);
      }
      // the canopy's west end: how far west it reaches, how high it is there, and the canopy's lowest point
      let west = Infinity, yWest = 0, low = Infinity;
      const mp = marks.build()!.attributes.position.array;
      for (let i = 0; i < mp.length; i += 3) { if (mp[i] < west) { west = mp[i]; yWest = mp[i + 1]; } low = Math.min(low, mp[i + 1]); }
      return { paved: paved.idx.length / 3, marks: marks.idx.length / 3, solid: solid.idx.length / 3, west, yWest, low };
    };
    setStreetFix(true); setM5(true);
    try {
      setIndiaFixOff(true);
      const a = build('high');
      setIndiaFixOff(false);
      const b = build('high'), lo = build('low');
      console.log(`  india street: canopy ${a.marks} -> ${b.marks} triangles (low ${lo.marks}), structure ${a.solid} -> ${b.solid} triangles (low ${lo.solid})`);
      assert.equal(b.paved, a.paved, 'the paving is not touched');
      assert.ok(b.marks > a.marks && b.marks < 7000, `${b.marks} canopy triangles`);
      assert.ok(lo.marks < b.marks * 0.45, `${lo.marks} canopy triangles at low quality`);
      assert.ok(b.solid - a.solid > 300 && b.solid - a.solid < 1400, `${b.solid - a.solid} triangles of gateway, columns and boughs`);
      // the canopy reaches out past the gateway and ends in a raised lip
      assert.ok(a.west - b.west > 28 && a.west - b.west < 40, `the canopy reaches ${(a.west - b.west).toFixed(1)} m further west`);
      assert.ok(b.yWest - b.low > 2.5 && b.yWest - b.low < 5, `the lip ends ${(b.yWest - b.low).toFixed(1)} m above the deck's lowest pane`);
    } finally { setIndiaFixOff(null); setStreetFix(null); setM5(null); }
  });
}
