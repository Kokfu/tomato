// Street fix, place 4: Jalan Padungan's west shophouse street (src/world/district/padunganStreet.ts,
// PadunganStreetMesh.ts, the lot paint and the gate's clock in padungan.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import { setM5 } from '../../src/world/district/m5.ts';
import * as ps from '../../src/world/district/padunganStreet.ts';
import { PADUNGAN_FRONTS, gateClock, padunganBoard, padunganLotStyle, padunganObstacles } from '../../src/world/district/padungan.ts';
import { unitsAlong } from '../../src/world/arch/frontage.ts';
import { TILE } from '../../src/world/arch/FacadeAtlas.ts';

const DATA = fileURLToPath(new URL('../../public/data/kuching', import.meta.url));
const HAVE_DATA = existsSync(`${DATA}/chunks/5_1.json`);
const chunk = (k: string) => JSON.parse(readFileSync(`${DATA}/chunks/${k}.json`, 'utf8'));
const on = <T>(f: () => T): T => { setStreetFix(true); setM5(true); try { return f(); } finally { setStreetFix(null); setM5(null); } };
/** The points of a mapped way in the place's chunks, world metres. */
const wayPts = (id: number): number[][] => ps.PD_KEYS.flatMap((k) => { const d = chunk(k); return d.roads.filter((r: any) => r.id === id).flatMap((r: any) => Array.from({ length: r.p.length / 2 }, (_, i) => [d.cx * 256 + r.p[i * 2] / 100, d.cz * 256 + r.p[i * 2 + 1] / 100])); });
const distTo = (pts: number[][], x: number, z: number): number => {
  // nearest point on the segments between points less than 120 m apart (the parts of one way in different chunks are not chained)
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
    if (l2 > 14400 || l2 < 1e-6) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2));
    best = Math.min(best, Math.hypot(ax + vx * t - x, az + vz * t - z));
  }
  return best;
};

test('padungan street: nothing while the street fix is off, or with the place left out', { skip: !HAVE_DATA }, () => {
  const d = chunk('5_1'), before = JSON.stringify(d.buildings);
  assert.equal(ps.pdEnabled(), false);
  ps.patchPadunganData(d);
  assert.equal(JSON.stringify(d.buildings), before);
  assert.deepEqual(ps.pdTrees(5, 1), []);
  assert.deepEqual(ps.pdLanterns(5, 1), []);
  assert.deepEqual(ps.pdPlanting(5, 1), { hedges: [], pots: [] });
  assert.equal(ps.pdOnMedian(1401, 442.9), false);
  assert.equal(ps.pdBayWay(ps.PD_EAST), false);
  assert.equal(ps.pdLot(236525827, 1, 7), undefined);
  on(() => {
    ps.setPadunganOff(true);
    try {
      ps.patchPadunganData(d);
      assert.equal(JSON.stringify(d.buildings), before);
      assert.deepEqual(ps.pdTrees(5, 1), []);
      assert.equal(ps.pdMedianLamp(1401, 442.9), false);
      assert.equal(gateClock(chunk('6_2')), null);
    } finally { ps.setPadunganOff(null); }
  });
});

test('padungan street: the median line lies midway between the two mapped carriageways', { skip: !HAVE_DATA }, () => {
  const east = wayPts(ps.PD_EAST), west = wayPts(ps.PD_WEST);
  assert.ok(east.length > 10 && west.length > 10);
  for (const [x, z, half] of ps.PD_MEDIAN) {
    const de = distTo(east, x, z), dw = distTo(west, x, z);
    assert.ok(Math.abs(de - dw) < 0.8, `(${x}, ${z}): ${de.toFixed(2)} m from the eastbound line, ${dw.toFixed(2)} m from the westbound one`);
    assert.ok(Math.abs((de + dw) / 2 - ps.PD_ROAD / 2 - half) < 0.35, `(${x}, ${z}): the clear half width ${half} against ${((de + dw) / 2 - ps.PD_ROAD / 2).toFixed(2)}`);
    assert.ok(half >= 1.5, 'wide enough to plant');
  }
  const L = ps.pdLength();
  assert.ok(L > 395 && L < 410, `length ${L.toFixed(1)}`);
  // pdAt and pdStation agree
  for (const s of [0, 37, 180.5, 333, L]) { const p = ps.pdAt(s), q = ps.pdStation(p.x, p.z); assert.ok(Math.abs(q.s - s) < 0.01 && Math.abs(q.d) < 0.01); }
});

test('padungan street: trees, hedges, pots and lantern strings stand on the median, each in one chunk', { skip: !HAVE_DATA }, () => on(() => {
  const trees = ps.PD_KEYS.flatMap((k) => { const [cx, cz] = k.split('_').map(Number); return ps.pdTrees(cx, cz).map((t) => ({ ...t, k })); });
  assert.equal(trees.length, ps.pdTreeStations().length);
  assert.ok(trees.length >= 13 && trees.length <= 16, `${trees.length} rain trees`);
  for (const t of trees) {
    assert.ok(ps.pdOnMedian(t.x, t.z), 'a tree stands on the median');
    assert.equal(`${Math.floor(t.x / 256)}_${Math.floor(t.z / 256)}`, t.k);
  }
  let hedges = 0, pots = 0, strings = 0;
  for (const k of ps.PD_KEYS) {
    const [cx, cz] = k.split('_').map(Number), pl = ps.pdPlanting(cx, cz);
    hedges += pl.hedges.length; pots += pl.pots.length; strings += ps.pdLanterns(cx, cz).length;
    for (const [h0, h1] of pl.hedges) {
      assert.ok(h1 - h0 > 3 && h1 - h0 <= ps.PD_HEDGE[1] - ps.PD_HEDGE[0] + 1e-6);
      // a hedge and a pot never stand where a tree does
      for (const t of ps.pdTreeStations()) assert.ok(t < h0 - 3 || t > h1 + 3);
    }
    for (const p of pl.pots) for (const t of ps.pdTreeStations()) assert.ok(Math.abs(t - p) > 5);
    for (const l of ps.pdLanterns(cx, cz)) {
      assert.ok(l.north > ps.PD_ROAD + 1.5 && l.south > l.north, 'a string spans both carriageways');
      for (const t of ps.pdTreeStations()) assert.ok(Math.abs(t - l.s) > 6, 'a string hangs between two trees');
    }
  }
  assert.equal(hedges, trees.length);
  assert.ok(pots >= trees.length - 1);
  assert.equal(strings, ps.pdLanternStations().length);
  assert.ok(strings >= 12);
  // the generic tree pass and the lamp posts are told where the median is
  assert.equal(ps.pdOnMedian(1401, 442.9), true);
  assert.equal(ps.pdOnMedian(1401 + 6, 442.9 - 6), false, 'not on the carriageway');
  assert.equal(ps.pdMedianLamp(1401, 442.9), true);
  assert.equal(ps.pdMedianLamp(1560, 544.5), true, 'the gate island, east of the line');
  assert.equal(ps.pdMedianLamp(1104, 244), false, 'not at the Cat Column');
}));

test('padungan street: bays and arrows are painted on the two carriageways only, between the bay stations', { skip: !HAVE_DATA }, () => on(() => {
  assert.equal(ps.pdBayWay(ps.PD_EAST), true); assert.equal(ps.pdBayWay(ps.PD_WEST), true); assert.equal(ps.pdBayWay(232143137), false);
  const p = ps.pdAt(200), n = { x: p.x + p.tz * (p.half + ps.PD_ROAD / 2), z: p.z - p.tx * (p.half + ps.PD_ROAD / 2) };
  const q = ps.pdPaintAt(ps.PD_EAST, n.x, n.z)!;
  assert.ok(q.bays && Math.abs(q.s - 200) < 0.5);
  assert.equal(ps.pdPaintAt(ps.PD_EAST, 1104, 244), null, 'not at the Cat Column');
  assert.equal(ps.pdPaintAt(232143137, n.x, n.z), null);
  const end = ps.pdAt(ps.pdLength());
  assert.equal(ps.pdPaintAt(ps.PD_EAST, end.x, end.z - 5)!.bays, false, 'no bays at the gate');
  assert.ok(ps.PD_BAY + 3 <= ps.PD_ROAD, 'a driving lane is left beside the bays');
  assert.deepEqual(ps.pdArrows(ps.PD_WEST).map((s, i) => s - ps.pdArrows(ps.PD_EAST)[i]), [30, 30, 30, 30]);
}));

test('padungan street: the photographed lots are real lots of the Padungan frontages, painted from the table', { skip: !HAVE_DATA }, () => on(() => {
  const blocks = new Map<number, any>();
  for (const k of ps.PD_KEYS) { const d = chunk(k); for (const b of d.buildings) if (PADUNGAN_FRONTS[b.id]) blocks.set(b.id, { b, d }); }
  let lots = 0;
  for (const [key, table] of Object.entries(ps.PD_LOTS)) {
    const [id, edge] = key.split(':').map(Number), { b, d } = blocks.get(id);
    assert.ok(PADUNGAN_FRONTS[id].includes(edge), `${key} is a Padungan frontage`);
    const r = b.r[0], j = (edge + 1) % (r.length / 2), n = unitsAlong(Math.hypot(r[j * 2] - r[edge * 2], r[j * 2 + 1] - r[edge * 2 + 1]) / 100).n;
    for (const u of Object.keys(table).map(Number)) {
      assert.ok(u >= 0 && u < n, `${key} lot ${u} of ${n}`);
      const st = padunganLotStyle(id, edge, u)!;
      assert.equal(st.wall, table[u].wall); assert.equal(st.upper, table[u].upper); assert.equal(st.blind, -1);
      assert.equal(padunganBoard(id, edge, u), null, 'no invented board on a photographed lot');
      lots++;
    }
    // the frontage faces the street: its middle is within 22 m of the median line
    const mx = d.cx * 256 + (r[edge * 2] + r[j * 2]) / 200, mz = d.cz * 256 + (r[edge * 2 + 1] + r[j * 2 + 1]) / 200;
    assert.ok(Math.abs(ps.pdStation(mx, mz).d) < 22);
  }
  assert.equal(lots, 28);
  // the Tian Lee corner: cream, round-headed windows; the south side: flat tops
  assert.equal(ps.pdLot(236525827, 1, 7)!.upper, TILE.upperArched);
  assert.equal(padunganLotStyle(236525824, 3, 0)!.parapet, 0.54);
  // a lot outside the table keeps the M5 rule
  const rule = padunganLotStyle(236514181, 3, 2)!;
  assert.equal(rule.upper, undefined);
  // the three-storey block
  const d = chunk('5_1'), tall = d.buildings.find((b: any) => b.id === ps.PD_TALL), h0 = tall.h;
  ps.patchPadunganData(d);
  assert.equal(tall.a.lv, 3); assert.ok(tall.h >= 1160 && tall.h >= h0);
  for (const b of d.buildings) if (b.id !== ps.PD_TALL && PADUNGAN_FRONTS[b.id]) assert.equal(b.a.lv, 2);
}));

test('padungan street: the clock pillar stands on the island west of the gate and blocks', { skip: !HAVE_DATA }, () => on(() => {
  const d = chunk('6_2'), c = gateClock(d)!;
  assert.ok(c, 'the gate is in chunk 6_2');
  // on the island: clear of both carriageways
  assert.ok(distTo(wayPts(ps.PD_EAST), c.x, c.z) > ps.PD_ROAD / 2 + 1.2);
  assert.ok(distTo(wayPts(ps.PD_WEST), c.x, c.z) > ps.PD_ROAD / 2 + 1.2);
  const end = ps.PD_MEDIAN[ps.PD_MEDIAN.length - 1];
  assert.ok(Math.hypot(c.x - end[0], c.z - end[1]) < 25, 'at the east end of the median');
  const obs = padunganObstacles(d);
  assert.ok(obs.some((o) => o.h === 4.8 && Math.abs((o.ring[0] + o.ring[4]) / 2 - c.x) < 0.01), 'the pillar is an obstacle');
}));

test('padungan street: the mesh has normals and stays inside its budget', { skip: !HAVE_DATA }, () => {
  // three.js classes: a child node with type stripping for the mesh modules
  const code = `
    import { setStreetFix } from './src/world/district/streetfix.ts';
    import { GeoBuf } from './src/world/Materials.ts';
    import { buildPadunganStreet } from './src/world/district/PadunganStreetMesh.ts';
    setStreetFix(true);
    const out = {};
    for (const k of ['4_1', '5_1', '5_2', '6_2']) {
      const [cx, cz] = k.split('_').map(Number), buf = new GeoBuf();
      buildPadunganStreet({ cx, cz }, buf, () => 3);
      let bad = 0, far = 0;
      for (let i = 0; i < buf.count; i++) {
        const n = Math.hypot(buf.nor[i * 3], buf.nor[i * 3 + 1], buf.nor[i * 3 + 2]);
        if (!(Math.abs(n - 1) < 1e-3)) bad++;
        if (buf.pos[i * 3] < -20 || buf.pos[i * 3] > 276 || buf.pos[i * 3 + 2] < -20 || buf.pos[i * 3 + 2] > 276 || buf.pos[i * 3 + 1] < 2.9 || buf.pos[i * 3 + 1] > 12) far++;
      }
      out[k] = { tris: buf.idx.length / 3, verts: buf.count, bad, far };
    }
    console.log(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', '--input-type=module', '-e', code], { cwd: fileURLToPath(new URL('../..', import.meta.url)), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout.trim().split('\n').pop()!);
  let tris = 0;
  for (const k of Object.keys(out)) { assert.equal(out[k].bad, 0, `${k}: every vertex has a unit normal`); assert.equal(out[k].far, 0, `${k}: nothing far outside the chunk or off the ground`); tris += out[k].tris; }
  assert.ok(out['5_1'].tris > 1500, 'most of the street is in chunk 5_1');
  assert.ok(tris < 7500, `${tris} triangles in all`);
  console.log('padungan street mesh:', JSON.stringify(out));
});
