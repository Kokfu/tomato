// Street fix round 2, place 13: Jalan Tunku Abdul Rahman's hotel side and the Tua Pek Kong temple's wall
// (src/world/district/tunkuAbdulRahman.ts): the switch, the line and the temple's plot against the map, the paver
// footpath's kerb, the rail, hedge, posts and palms clear of every carriageway and building, the wall's plan, the
// tower on the hotel's footprint, and the mesh's normals and budget (node --test).
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import {
  TA_DOOR, TA_HEDGE_SPEC, TA_HW, TA_KEYS, TA_LINE, TA_PALMS, TA_PATH_W, TA_PAVE, TA_RAIL_SPEC, TA_SOLAR_D, TA_TEMPLE, TA_TOWER, TA_WAY,
  setTunkuOff, taBrickReach, taDragons, taEnabled, taFlags, taHedges, taPalms, taPaver, taPoint, taRails, taSolarPosts, taStation, taTowerTop, taWall, taWallAt,
} from '../../src/world/district/tunkuAbdulRahman.ts';
import { ROAD_TYPES } from '../../src/world/types.ts';

const load = (k: string) => JSON.parse(readFileSync(`public/data/kuching/chunks/${k}.json`, 'utf8'));
const chunks = TA_KEYS.map(load);
const world = (d: any, p: number[]): [number, number][] => Array.from({ length: p.length / 2 }, (_, i): [number, number] => [d.cx * 256 + p[i * 2] / 100, d.cz * 256 + p[i * 2 + 1] / 100]);
const distTo = (line: [number, number][], x: number, z: number): number => {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
    best = Math.min(best, Math.hypot(ax + vx * t - x, az + vz * t - z));
  }
  return best;
};
const inRing = (ring: [number, number][], x: number, z: number): boolean => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
};
/** Every carriageway of the two chunks (not footways or paths) with its half width. */
const carriageways: { id: number; line: [number, number][]; hw: number }[] = chunks.flatMap((d) => d.roads.filter((r: any) => !['footway', 'path', 'steps', 'pedestrian', 'cycleway'].includes(ROAD_TYPES[r.t])).map((r: any) => ({ id: r.id, line: world(d, r.p), hw: r.w / 200 })));
const buildings: { id: number; ring: [number, number][] }[] = chunks.flatMap((d) => d.buildings.map((b: any) => ({ id: b.id, ring: world(d, b.r[0]) })));
const offRoad = (x: number, z: number, margin: number): boolean => carriageways.every((r) => distTo(r.line, x, z) > r.hw + margin);
const offBuildings = (x: number, z: number): boolean => buildings.every((b) => !inRing(b.ring, x, z));
const on = () => { setStreetFix(true); setTunkuOff(false); };
/** One test; the switches follow the URL again after it. */
const it = (name: string, f: () => void) => test(name, () => { try { f(); } finally { setStreetFix(null); setTunkuOff(null); } });

it('is part of the street fix and has a diagnostic of its own', () => {
  assert.equal(taEnabled(), false, 'off under node');
  on();
  assert.equal(taEnabled(), true);
  setTunkuOff(true);
  assert.equal(taEnabled(), false, '?tafix=0 leaves the place out');
  assert.deepEqual(taRails(2, 0), []);
  assert.deepEqual(taHedges(2, 0), []);
  assert.deepEqual(taPalms(2, 0), []);
  assert.equal(taPaver(...taPoint(150, TA_HW + 0.1)), false);
});

it('TA_LINE is the mapped south carriageway, and the temple plot is the mapped one', () => {
  const lines = chunks.flatMap((d) => d.roads.filter((r: any) => r.id === TA_WAY).map((r: any) => world(d, r.p)));
  assert.equal(lines.length, 2, 'the way has a piece in each chunk');
  for (const [x, z] of TA_LINE) assert.ok(Math.min(...lines.map((l) => distTo(l, x, z))) < 0.05, `${x}, ${z} lies on the way`);
  for (const l of lines) for (const [x, z] of l) assert.ok(distTo(TA_LINE, x, z) < 0.05);
  const way = chunks.flatMap((d) => d.roads.filter((r: any) => r.id === TA_WAY))[0];
  assert.ok(Math.abs(way.w / 200 - TA_HW) < 0.01, 'half the mapped width');
  const plot = buildings.find((b) => b.id === TA_TEMPLE.way)!.ring;
  for (const c of [TA_TEMPLE.A, TA_TEMPLE.B, TA_TEMPLE.C, TA_TEMPLE.D]) assert.ok(plot.some(([x, z]) => Math.hypot(x - c[0], z - c[1]) < 0.02), `corner ${c} is a mapped corner`);
});

it('stations and offsets round-trip, and the hotels are on the positive side', () => {
  for (const s of [10, 75, 150, 200, 240]) for (const d of [-3, 0, 4, 9]) {
    const q = taStation(...taPoint(s, d));
    assert.ok(Math.abs(q.s - s) < 1.2 && Math.abs(q.d - d) < 0.4, `station ${s}, offset ${d} came back as ${q.s.toFixed(1)}, ${q.d.toFixed(1)}`);
  }
  assert.ok(taStation(...TA_TOWER.blocks[1].a).d > 20, 'the hotel lies south of the line');
  assert.ok(taStation(...TA_TEMPLE.D).d > 8, 'so does the temple');
});

it('the paver footpath is the south kerb only, from the temple corner to Jalan Borneo', () => {
  on();
  for (const s of [8, 40, 100, 180, 245]) {
    assert.equal(taPaver(...taPoint(s, TA_HW + 0.08)), true, `south kerb at ${s}`);
    assert.equal(taPaver(...taPoint(s, -TA_HW - 0.08)), false, `north kerb at ${s}`);
    assert.equal(taPaver(...taPoint(s, TA_HW + 3)), false, 'not a point well behind the kerb');
  }
  assert.equal(taPaver(...taPoint(TA_PAVE[1] + 12, TA_HW + 0.08)), false, 'not beyond Jalan Borneo');
});

it('rail, hedge, posts and palms stand off every carriageway and outside every building', () => {
  on();
  const R = TA_RAIL_SPEC, rails = TA_KEYS.flatMap((k) => { const [cx, cz] = k.split('_').map(Number); return taRails(cx, cz); });
  assert.ok(rails.length >= 18 && rails.length <= 26, `${rails.length} rail groups`);
  for (const g of rails) for (let k = 0; k <= g.n; k++) {
    const [x, z] = taPoint(g.s + k * R.panel, R.d);
    assert.ok(offRoad(x, z, 0.25), `rail at station ${(g.s + k * R.panel).toFixed(1)} stands behind the kerb`);
    assert.ok(Math.abs(g.s + k * R.panel - TA_DOOR) > 0.5 || g.s < 60, 'the rail is open at the door path');
  }
  const hedges = TA_KEYS.flatMap((k) => { const [cx, cz] = k.split('_').map(Number); return taHedges(cx, cz); });
  assert.ok(hedges.length >= 36 && hedges.length <= 44, `${hedges.length} hedge pieces`);
  for (const h of hedges) for (const d of [TA_HEDGE_SPEC.d - TA_HEDGE_SPEC.half, TA_HEDGE_SPEC.d + TA_HEDGE_SPEC.half]) {
    const [x, z] = taPoint(h.s, d);
    assert.ok(offRoad(x, z, 0.5) && offBuildings(x, z), `hedge at station ${h.s.toFixed(1)}`);
    assert.ok(d > TA_HW + 0.16 + TA_PATH_W, 'behind the footpath');
    assert.ok(Math.abs(h.s - TA_DOOR) >= 2.6, 'open at the door path');
  }
  const posts = TA_KEYS.flatMap((k) => { const [cx, cz] = k.split('_').map(Number); return taSolarPosts(cx, cz); });
  assert.ok(posts.length >= 5 && posts.length <= 7, `${posts.length} solar posts`);
  for (const s of posts) { const [x, z] = taPoint(s, TA_SOLAR_D); assert.ok(offRoad(x, z, 2) && offBuildings(x, z)); }
  const palms = TA_KEYS.flatMap((k) => { const [cx, cz] = k.split('_').map(Number); return taPalms(cx, cz); });
  assert.equal(palms.length, TA_PALMS.length, 'every palm falls in one of the two chunks');
  for (const p of palms) assert.ok(offRoad(p.x, p.z, 1.5) && offBuildings(p.x, p.z), `palm ${p.k} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} stands on open ground`);
});

it('the temple wall: outside the plot on its two street sides, a round north corner, clear of the street', () => {
  const T = TA_TEMPLE, w = taWall(), plot = [T.D, T.A, T.B, T.C] as [number, number][];
  assert.ok(w.length > 40 && w.length < 50, `the wall is ${w.length.toFixed(1)} m long`);
  // (the two end points lie on the plot's own side lines, so the walk starts and stops half a metre in)
  for (let u = 0.5; u <= w.length - 0.5; u += 0.5) {
    const p = taWallAt(w, u);
    assert.ok(Math.abs(Math.hypot(p.nx, p.nz) - 1) < 1e-6, 'unit normal');
    // (the round corner trims the mapped plot's square north corner, by 1.2 m at most)
    const corner = Math.hypot(p.x - T.D[0], p.z - T.D[1]) < T.radius;
    assert.ok(!inRing(plot, p.x, p.z) || corner, 'the face is outside the plot');
    if (corner) assert.ok(Math.hypot(p.x - T.D[0], p.z - T.D[1]) < T.radius && distTo(plot.concat([plot[0]]), p.x, p.z) < 1.25, 'the corner cut is small');
    assert.ok(inRing(plot, p.x - p.nx * 6, p.z - p.nz * 6), 'and its normal points away from it');
    assert.ok(distTo(plot.concat([plot[0]]), p.x, p.z) < T.radius * 0.45 + T.out, 'never far from the plot line');
    assert.ok(offRoad(p.x, p.z, 3.5), 'well behind the kerb');
    const reach = taBrickReach(p.x, p.z, p.nx, p.nz);
    assert.ok(reach >= 2 && reach <= 7, `brick paving reaches ${reach} m`);
    assert.ok(offRoad(p.x + p.nx * reach, p.z + p.nz * reach, 2.5), 'the paving stops behind the paver footpath');
  }
  // it starts at the plot's east corner and ends at its west corner
  assert.ok(Math.hypot(w.path[0].x - T.C[0], w.path[0].z - T.C[1]) < T.out + 0.01);
  const end = w.path[w.path.length - 1];
  assert.ok(Math.hypot(end.x - T.A[0], end.z - T.A[1]) < T.out + 0.01);
  // the terrace ring holds the plot
  const ring: [number, number][] = Array.from({ length: w.ring.length / 2 }, (_, i) => [w.ring[i * 2], w.ring[i * 2 + 1]]);
  const mid: [number, number] = [(T.A[0] + T.C[0]) / 2, (T.A[1] + T.C[1]) / 2];
  assert.ok(inRing(ring, ...mid));
  // the stair comes down on the south-west side, off every road
  const foot: [number, number] = [w.stair.x + w.stair.ox * T.steps * T.run, w.stair.z + w.stair.oz * T.steps * T.run];
  assert.ok(!inRing(plot, ...foot) && offRoad(...foot, 2), 'the stair lands on open ground');
  const dr = taDragons(w.length), fl = taFlags(w.length);
  assert.ok(dr.length >= 5 && dr.length <= 7 && dr.every((d) => d.u1 - d.u0 > 4 && d.u0 > 0 && d.u1 < w.length));
  assert.ok(dr.some((d) => d.gold) && dr.some((d) => !d.gold), 'gold and green dragons');
  assert.ok(fl.length >= 8 && fl.length <= 11 && fl.every((f) => f.u > 0 && f.u < w.length));
});

it('the tower stands on the hotel footprint, behind its street edges', () => {
  const fp = buildings.find((b) => b.id === TA_TOWER.way)!.ring;
  assert.ok(inRing(fp, ...TA_TOWER.inside));
  for (const blk of TA_TOWER.blocks) {
    for (const p of [blk.a, blk.b]) assert.ok(distTo(fp.concat([fp[0]]), p[0], p[1]) < 0.05, 'each block starts on a mapped edge');
    const len = Math.hypot(blk.b[0] - blk.a[0], blk.b[1] - blk.a[1]), tx = (blk.b[0] - blk.a[0]) / len, tz = (blk.b[1] - blk.a[1]) / len;
    const inw = -tz * (TA_TOWER.inside[0] - blk.a[0]) + tx * (TA_TOWER.inside[1] - blk.a[1]) > 0 ? 1 : -1;
    assert.ok(len > 20 && len < 36);
    // the middle of the block is inside the footprint; its balconies stay clear of the footpath's hedge
    assert.ok(inRing(fp, blk.a[0] + tx * len / 2 - tz * inw * 6, blk.a[1] + tz * len / 2 + tx * inw * 6));
    for (const t of [0, 0.5, 1]) assert.ok(taStation(blk.a[0] + tx * len * t + tz * inw * TA_TOWER.balcony, blk.a[1] + tz * len * t - tx * inw * TA_TOWER.balcony).d > TA_HEDGE_SPEC.d + 3);
  }
  assert.ok(taTowerTop() > 50 && taTowerTop() < 62);
});

it('the mesh: unit normals, nothing underground, inside the budget; the tower alone is drawn in a far chunk', () => {
  // three.js classes: a child node with type stripping for the mesh modules
  const code = `
    import { readFileSync } from 'node:fs';
    import { setStreetFix } from './src/world/district/streetfix.ts';
    import { GeoBuf } from './src/world/Materials.ts';
    import { buildTunkuAbdulRahman } from './src/world/district/TunkuAbdulRahmanMesh.ts';
    import { TA_KEYS } from './src/world/district/tunkuAbdulRahman.ts';
    setStreetFix(true);
    const stat = (buf, y0, y1) => {
      let bad = 0, far = 0;
      for (let i = 0; i < buf.count; i++) {
        const n = Math.hypot(buf.nor[i * 3], buf.nor[i * 3 + 1], buf.nor[i * 3 + 2]);
        if (!(Math.abs(n - 1) < 1e-3)) bad++;
        if (!(buf.pos[i * 3 + 1] >= y0 && buf.pos[i * 3 + 1] <= y1)) far++;
      }
      return { tris: buf.idx.length / 3, bad, far };
    };
    const out = {};
    for (const k of TA_KEYS) {
      const data = JSON.parse(readFileSync('public/data/kuching/chunks/' + k + '.json', 'utf8'));
      const solid = new GeoBuf(), paving = new GeoBuf(), far = new GeoBuf(), farPaving = new GeoBuf();
      buildTunkuAbdulRahman(data, solid, paving, () => 5.3, true);
      buildTunkuAbdulRahman(data, far, farPaving, () => 5.3, false);
      out[k] = { solid: stat(solid, 5, 70), paving: stat(paving, 5.3, 5.5), far: stat(far, 5, 70), farPaving: farPaving.count };
    }
    console.log(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', '--input-type=module', '-e', code], { cwd: fileURLToPath(new URL('../..', import.meta.url)), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout.trim().split('\n').pop()!);
  let total = 0;
  for (const k of TA_KEYS) {
    for (const part of ['solid', 'paving', 'far']) {
      assert.equal(out[k][part].bad, 0, `${k} ${part}: every vertex has a unit normal`);
      assert.equal(out[k][part].far, 0, `${k} ${part}: nothing below the ground or far above`);
    }
    assert.equal(out[k].farPaving, 0, `${k}: no paving in a far chunk`);
    total += out[k].solid.tris + out[k].paving.tris;
  }
  assert.equal(out['1_0'].far.tris, 0, 'nothing of the temple corner in a far chunk');
  assert.ok(out[TA_TOWER.key].far.tris > 250 && out[TA_TOWER.key].far.tris < 900, `the far tower is ${out[TA_TOWER.key].far.tris} triangles`);
  assert.ok(out[TA_TEMPLE.key].paving.tris > 100, 'the brick paving by the wall');
  assert.ok(total > 4000 && total < 10000, `place 13 draws ${total} triangles in two chunks`);
  console.log('tunku abdul rahman meshes:', JSON.stringify(out));
});
