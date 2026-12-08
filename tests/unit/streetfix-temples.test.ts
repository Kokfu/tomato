// Street fix round 2, place 14: the two temples of the east (src/world/district/temples.ts): the switch, the Kaliamman
// compound's wall, gate, tower and hall against the map, Lim Fah San's gate and wall against the service road, and the
// meshes' normals and budgets (node --test).
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import { KALI, LFS, chunkOf, kaliTop, kaliWallRuns, lfsBays, lfsGate, lfsGateTop, setTemplesOff, tmEnabled } from '../../src/world/district/temples.ts';
import { ROAD_TYPES } from '../../src/world/types.ts';

type Pt = [number, number];
const load = (k: string) => JSON.parse(readFileSync(`public/data/kuching/chunks/${k}.json`, 'utf8'));
const world = (d: any, p: number[]): Pt[] => Array.from({ length: p.length / 2 }, (_, i): Pt => [d.cx * 256 + p[i * 2] / 100, d.cz * 256 + p[i * 2 + 1] / 100]);
const distTo = (line: Pt[], x: number, z: number): number => {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
    best = Math.min(best, Math.hypot(ax + vx * t - x, az + vz * t - z));
  }
  return best;
};
const inRing = (ring: Pt[], x: number, z: number): boolean => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
};
const WALKS = ['footway', 'path', 'steps', 'pedestrian', 'cycleway'];
const scene = (key: string) => {
  const d = load(key);
  const roads: { id: number; line: Pt[]; hw: number; walk: boolean; name: string }[] = d.roads.map((r: any) => ({ id: r.id, line: world(d, r.p), hw: r.w / 200, walk: WALKS.includes(ROAD_TYPES[r.t]), name: r.n === undefined ? '' : d.names[r.n] }));
  const buildings: { id: number; ring: Pt[]; name: string }[] = d.buildings.map((b: any) => ({ id: b.id, ring: world(d, b.r[0]), name: b.n === undefined ? '' : d.names[b.n] }));
  const offRoad = (x: number, z: number, margin: number) => roads.every((r) => r.walk || distTo(r.line, x, z) > r.hw + margin);
  const offBuildings = (x: number, z: number, but: number[] = []) => buildings.every((b) => but.includes(b.id) || !inRing(b.ring, x, z));
  return { d, roads, buildings, offRoad, offBuildings };
};
const on = () => { setStreetFix(true); setTemplesOff(false); };
/** One test; the switches follow the URL again after it. */
const it = (name: string, f: () => void) => test(name, () => { try { f(); } finally { setStreetFix(null); setTemplesOff(null); } });

it('the switch: off with the street fix, off with ?tmfix=0, on otherwise', () => {
  setStreetFix(false); setTemplesOff(false);
  assert.equal(tmEnabled(), false);
  setStreetFix(true); setTemplesOff(true);
  assert.equal(tmEnabled(), false);
  on();
  assert.equal(tmEnabled(), true);
});

it('Kaliamman: the footprint, the street and the footway are the mapped ones', () => {
  const S = scene(KALI.key);
  const b = S.buildings.find((q) => q.id === KALI.way);
  assert.ok(b, 'the footprint is in the chunk');
  assert.match(b!.name, /Kaliamman/);
  assert.equal(chunkOf(b!.ring[0][0], b!.ring[0][1]), KALI.key);
  const banHock = S.roads.filter((r) => r.name === 'Jalan Ban Hock');
  for (const [x, z] of KALI.street) assert.ok(Math.min(...banHock.map((r) => distTo(r.line, x, z))) < 0.3, `street point ${x}, ${z} is on Jalan Ban Hock`);
  const foot = S.roads.find((r) => r.id === 1415533933);
  assert.ok(foot && foot.walk, 'the footway into the compound');
  assert.ok(Math.hypot(foot!.line[0][0] - KALI.footway[0], foot!.line[0][1] - KALI.footway[1]) < 0.2);
  // the footway passes through the gate, and the temple lies behind the wall
  const W = KALI.wall;
  assert.ok(W.gateWest[0] + 0.8 < KALI.footway[0] && KALI.footway[0] < W.gateEast[0] - 0.8, 'the gate stands where the footway leaves the street');
  assert.ok(b!.ring.every(([, z]) => z > W.gateWest[1] + 10), 'the temple stands behind the wall');
});

it('Kaliamman: the wall, the tower and the hall stand clear of every carriageway and building', () => {
  const S = scene(KALI.key);
  let length = 0;
  for (const r of kaliWallRuns()) {
    length += r.len;
    for (let a = 0; a <= r.len; a += 0.5) {
      const x = r.x + r.ux * a, z = r.z + r.uz * a;
      assert.ok(S.offRoad(x, z, 2.0), `the wall at ${x.toFixed(1)}, ${z.toFixed(1)} is behind the footpath`);
      assert.ok(S.offBuildings(x, z), `the wall at ${x.toFixed(1)}, ${z.toFixed(1)} is not in a building`);
    }
  }
  assert.ok(length > 30 && length < 45, `the wall is ${length.toFixed(1)} m long`);
  const foot = S.roads.find((r) => r.id === 1415533933)!;
  const T = KALI.tower, r = T.side / 2 + T.plinth;
  for (const [dx, dz] of [[-r, -r], [r, -r], [r, r], [-r, r], [0, 0]]) {
    const x = T.at[0] + dx, z = T.at[1] + dz;
    assert.ok(S.offRoad(x, z, 0.5) && S.offBuildings(x, z, [T.against]), `the tower's corner ${x.toFixed(1)}, ${z.toFixed(1)} is free`);
    assert.ok(distTo(foot.line, x, z) > 0.9, 'the tower leaves the footway free');
  }
  const H = KALI.hall;
  for (const x of [H.x[0] - 0.7, H.x[1] + 0.7]) for (const z of [H.z[0] - 0.6, (H.z[0] + H.z[1]) / 2, H.z[1] + 0.6]) {
    assert.ok(S.offRoad(x, z, 0.3) && S.offBuildings(x, z), `the hall's roof at ${x}, ${z} is free`);
  }
  for (const x of H.x) for (const z of H.z) assert.ok(distTo(foot.line, x, z) > 0.9, 'the hall leaves the footway free');
  assert.ok(kaliTop() > 12 && kaliTop() < 18, `the coloured tower is ${kaliTop()} m`);
});

it('Lim Fah San: the gate stands across the service road, its piers beside it', () => {
  const S = scene(LFS.key);
  const road = S.roads.find((r) => r.id === LFS.road), street = S.roads.find((r) => r.id === LFS.streetWay);
  assert.ok(road && street, 'the service road and the carriageway are in the chunk');
  assert.equal(street!.name, 'Jalan Tabuan');
  for (const p of LFS.entry) assert.ok(distTo(road!.line, p[0], p[1]) < 0.2, `point ${p} is on the service road`);
  for (const p of LFS.street) assert.ok(distTo(street!.line, p[0], p[1]) < 0.2, `point ${p} is on the carriageway`);
  for (let t = 0; t <= 1; t += 0.05) assert.ok(distTo(street!.line, LFS.street[0][0] + (LFS.street[1][0] - LFS.street[0][0]) * t, LFS.street[0][1] + (LFS.street[1][1] - LFS.street[0][1]) * t) < 0.3, 'the carriageway is straight in front of the temple');
  const place = JSON.parse(readFileSync(`public/data/kuching/places/${LFS.key}.json`, 'utf8')).places.find((q: any) => /Lim Fah San/.test(q.name));
  assert.ok(place, 'the map names the temple');
  const g = lfsGate(), G = LFS.gate;
  assert.ok((place.x - g.x) * g.nx + (place.z - g.z) * g.nz > 10, 'the temple lies behind the gate line');
  assert.ok(distTo(road!.line, g.x, g.z) < 0.1, 'the gate is centred on the service road');
  assert.ok(Math.abs(distTo(street!.line, g.x, g.z) - LFS.back) < 0.15, 'and stands on the line behind the carriageway');
  assert.ok(G.span - G.col / 2 - 0.34 > road!.hw + 0.5, 'the clear span is wider than the road');
  const others = S.roads.filter((r) => !r.walk && r.id !== LFS.road);
  for (const s of [-1, 1]) for (const a of [G.span, G.span + G.pair]) {
    const x = g.x + g.tx * s * a, z = g.z + g.tz * s * a;
    assert.ok(distTo(road!.line, x, z) > road!.hw + 0.6, 'a column stands off the service road');
    assert.ok(others.every((r) => distTo(r.line, x, z) > r.hw + 0.8), 'and off every other carriageway');
    assert.ok(S.offBuildings(x, z), 'and not in a building');
  }
  // the roof's ends do not reach over Jalan Tabuan's carriageway
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const x = g.x + g.tx * s * (G.half1 + 0.75) + g.nx * e * (G.depth + 0.3), z = g.z + g.tz * s * (G.half1 + 0.75) + g.nz * e * (G.depth + 0.3);
    assert.ok(others.filter((r) => r.name === 'Jalan Tabuan').every((r) => distTo(r.line, x, z) > r.hw + 1), 'the lower roof stays off Jalan Tabuan');
  }
  assert.ok(lfsGateTop() > 6.5 && lfsGateTop() < 8.5);
});

it('Lim Fah San: the wall and the fence stand between the street and the service road, clear of roads and buildings', () => {
  const S = scene(LFS.key);
  const bays = lfsBays(), g = lfsGate(), road = S.roads.find((r) => r.id === LFS.road)!;
  assert.equal(bays.length, LFS.wall.bays + LFS.wall.side);
  assert.ok(Math.abs(bays[LFS.wall.side].s - LFS.wall.bay / 2 - (LFS.gate.span + LFS.gate.pair + LFS.gate.col / 2 + 0.3)) < 1e-9, 'the wall starts at the gate\'s pier');
  for (const b of bays) {
    assert.equal(chunkOf(b.x, b.z), LFS.key);
    for (const a of [-LFS.wall.bay / 2, 0, LFS.wall.bay / 2]) {
      const x = b.x + g.tx * a, z = b.z + g.tz * a;
      assert.ok(S.offRoad(x, z, 0.3) && S.offBuildings(x, z), `the wall at ${b.s} m is free`);
      if (!b.fence) continue;
      const fx = x - g.nx * LFS.fence.front, fz = z - g.nz * LFS.fence.front;
      assert.ok(S.offRoad(fx, fz, 1.0) && S.offBuildings(fx, fz), `the fence at ${b.s} m is free`);
    }
  }
  // the mapped service road is the lane inside the wall
  const last = bays[bays.length - 1];
  for (const b of [bays[LFS.wall.side + 4], bays[LFS.wall.side + 15], last]) {
    const d = distTo(road.line, b.x, b.z), inside = distTo(road.line, b.x + g.nx * d, b.z + g.nz * d);
    assert.ok(inside < 1.5, `the service road lies behind the wall at ${b.s} m`);
  }
});

it('the meshes: unit normals, nothing underground, inside the budget; the gate alone is drawn in a far chunk', () => {
  // three.js classes: a child node with type stripping for the mesh modules
  const code = `
    import { readFileSync } from 'node:fs';
    import { setStreetFix } from './src/world/district/streetfix.ts';
    import { GeoBuf } from './src/world/Materials.ts';
    import { buildTemples } from './src/world/district/TemplesMesh.ts';
    import { buildKaliamman } from './src/world/landmarks/kaliamman.ts';
    import { KALI, LFS } from './src/world/district/temples.ts';
    import { setEastLeftoversOff } from './src/world/district/eastLeftovers.ts';
    setStreetFix(true);
    // round 3's lamp columns (priority 3) apart: they are measured on their own below
    setEastLeftoversOff(true);
    const G = 5;
    const stat = (pos, nor, n, tris, y0, y1) => {
      let bad = 0, far = 0;
      for (let i = 0; i < n; i++) {
        if (!(Math.abs(Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) - 1) < 1e-3)) bad++;
        if (!(pos[i * 3 + 1] >= y0 && pos[i * 3 + 1] <= y1)) far++;
      }
      return { tris, bad, far };
    };
    const data = JSON.parse(readFileSync('public/data/kuching/chunks/' + LFS.key + '.json', 'utf8'));
    const near = new GeoBuf(), far = new GeoBuf(), other = new GeoBuf();
    buildTemples(data, near, () => G, true);
    buildTemples(data, far, () => G, false);
    buildTemples({ cx: 0, cz: 0 }, other, () => G, true);
    setEastLeftoversOff(false);
    const lamps = new GeoBuf(), lampsFar = new GeoBuf();
    buildTemples(data, lamps, () => G, true);
    buildTemples(data, lampsFar, () => G, false);
    const kd = JSON.parse(readFileSync('public/data/kuching/chunks/' + KALI.key + '.json', 'utf8'));
    const mesh = buildKaliamman({ data: kd, ctx: { height: { sample: () => G }, mats: {}, detail: 'high' } });
    const p = mesh.geometry.getAttribute('position'), q = mesh.geometry.getAttribute('normal');
    console.log(JSON.stringify({
      near: stat(near.pos, near.nor, near.count, near.idx.length / 3, G - 0.3, G + 9.5),
      far: stat(far.pos, far.nor, far.count, far.idx.length / 3, G - 0.3, G + 9.5),
      other: other.count,
      lamps: stat(lamps.pos, lamps.nor, lamps.count, lamps.idx.length / 3 - near.idx.length / 3, G - 0.3, G + 9.5),
      lampsFar: lampsFar.count - far.count,
      kali: stat(p.array, q.array, p.count, mesh.userData.triangles, G - 0.4, G + 16.5),
      none: buildKaliamman({ data, ctx: { height: { sample: () => G }, mats: {}, detail: 'high' } }) === null,
    }));`;
  const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', '--input-type=module', '-e', code], { cwd: fileURLToPath(new URL('../..', import.meta.url)), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout.trim().split('\n').pop()!);
  for (const part of ['near', 'far', 'kali']) {
    assert.equal(out[part].bad, 0, `${part}: every vertex has a unit normal`);
    assert.equal(out[part].far, 0, `${part}: nothing below the ground or far above`);
  }
  assert.equal(out.other, 0, 'nothing in another chunk');
  // street fix round 3, priority 3: the lamp columns and lantern strings, near chunks only
  assert.equal(out.lamps.bad, 0, 'lamps: every vertex has a unit normal');
  assert.equal(out.lamps.far, 0, 'lamps: nothing below the ground or far above');
  assert.ok(out.lamps.tris > 1000 && out.lamps.tris < 3200, `the lamps and lanterns are ${out.lamps.tris} triangles`);
  assert.equal(out.lampsFar, 0, 'no lamps in a far chunk');
  assert.equal(out.none, true, 'no Kaliamman model without its footprint');
  assert.ok(out.far.tris > 250 && out.far.tris < 700, `the gate is ${out.far.tris} triangles`);
  assert.ok(out.near.tris - out.far.tris > 1000 && out.near.tris - out.far.tris < 2200, `the wall and fence are ${out.near.tris - out.far.tris} triangles`);
  assert.ok(out.kali.tris > 1200 && out.kali.tris < 3500, `the Kaliamman compound is ${out.kali.tris} triangles`);
  console.log('temples meshes:', JSON.stringify(out));
});
