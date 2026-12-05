// Street fix, place 8: Jalan Gambier (the row under one green roof, the old mosque's gate, the crossing in front of it,
// the floating mosque's name sign: src/world/district/gambier.ts, GambierRow.ts, arch/Shophouse.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import { setM5 } from '../../src/world/district/m5.ts';
import * as india from '../../src/world/district/indiaStreet.ts';
import * as gb from '../../src/world/district/gambier.ts';
import { unitsAlong } from '../../src/world/arch/frontage.ts';
import { FURN } from '../../src/world/types.ts';

const DATA = fileURLToPath(new URL('../../public/data/kuching', import.meta.url));
const KEY = `${gb.GB_CHUNK.cx}_${gb.GB_CHUNK.cz}`;
const HAVE_DATA = existsSync(`${DATA}/chunks/${KEY}.json`);
const chunk = () => JSON.parse(readFileSync(`${DATA}/chunks/${KEY}.json`, 'utf8'));
const on = <T>(f: () => T): T => { setStreetFix(true); setM5(true); try { return f(); } finally { setStreetFix(null); setM5(null); } };
const OX = gb.GB_CHUNK.cx * 256, OZ = gb.GB_CHUNK.cz * 256;
const zebras = (d: { furn?: number[] }) => { let n = 0; for (let i = 0; i < (d.furn ?? []).length; i += 5) if (d.furn![i] === FURN.zebra) n++; return n; };

test('gambier: nothing changes while the street fix is off, or with the place left out', { skip: !HAVE_DATA }, () => {
  assert.equal(gb.gbEnabled(), false);
  assert.equal(gb.gbFront(gb.GB_BLOCK, 16), false);
  const d = chunk(), z0 = zebras(d);
  setM5(true);
  try { india.patchHeroData(d); } finally { setM5(null); }
  assert.equal(zebras(d), z0, 'no crossing is added');
  on(() => {
    gb.setGambierOff(true);
    try {
      assert.equal(gb.gbEnabled(), false);
      const e = chunk();
      india.patchHeroData(e);
      assert.equal(zebras(e), z0);
      assert.equal(gb.gbFront(gb.GB_BLOCK, 16), false);
    } finally { gb.setGambierOff(null); }
    assert.equal(gb.gbEnabled(), true);
    assert.equal(gb.gbFront(gb.GB_BLOCK, 16), true);
    assert.equal(gb.gbFront(gb.GB_BLOCK, 23), false, 'the west mouth of India Street is not part of the row');
    assert.equal(gb.gbFront(gb.GB_BLOCK + 1, 16), false);
  });
});

test('gambier: the row is the mapped Gambier frontage; the gate is the lot at the mapped crossing, in front of the old mosque', { skip: !HAVE_DATA }, () => {
  assert.equal(gb.GB_BLOCK, india.GAMBIER_BLOCK);
  on(() => {
    for (let e = 0; e < 24; e++) assert.equal(gb.gbFront(gb.GB_BLOCK, e), india.heroFront(gb.GB_BLOCK, e) === 'gambier', `edge ${e}`);
    const d = chunk(), b = d.buildings.find((q: { id: number }) => q.id === gb.GB_BLOCK), r: number[] = b.r[0].map((v: number, i: number) => (i % 2 ? OZ : OX) + v / 100), n = r.length / 2;
    const gates: [number, number, number, number][] = [];
    for (const e of gb.GB_EDGES) {
      const j = (e + 1) % n, len = Math.hypot(r[j * 2] - r[e * 2], r[j * 2 + 1] - r[e * 2 + 1]), units = unitsAlong(len).n;
      const u = gb.gbGateUnit(r[e * 2], r[e * 2 + 1], r[j * 2], r[j * 2 + 1], units);
      if (u >= 0) gates.push([e, u, units, len]);
    }
    assert.equal(gates.length, 1, 'one gate');
    const [e, u, units, len] = gates[0], j = (e + 1) % n;
    assert.ok(len > 130, 'on the long straight wall');
    assert.ok(r[j * 2] < r[e * 2], 'that wall runs westward, so lots after the gate are west of it');
    assert.equal(gb.gbFromGate(u + 2, u, false), 2);
    assert.equal(gb.gbFromGate(u + 2, u, true), -2);
    assert.ok(Number.isNaN(gb.gbFromGate(3, -1, false)));
    const t = (u + 0.5) / units, gx = r[e * 2] + (r[j * 2] - r[e * 2]) * t, gz = r[e * 2 + 1] + (r[j * 2 + 1] - r[e * 2 + 1]) * t;
    assert.ok(Math.abs(gx - gb.GB_CROSSING[0]) < 2.7, `gate ${gx.toFixed(1)} against the crossing ${gb.GB_CROSSING[0]}`);
    assert.ok(gz > gb.GB_CROSSING[1] + 4 && gz < gb.GB_CROSSING[1] + 12, 'the row is south of the carriageway');
    // the old mosque (OSM way 256949638) lies behind that lot
    const m = d.buildings.find((q: { id: number }) => q.id === 256949638), mr: number[] = m.r[0].map((v: number, i: number) => (i % 2 ? OZ : OX) + v / 100);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity;
    for (let i = 0; i < mr.length; i += 2) { x0 = Math.min(x0, mr[i]); x1 = Math.max(x1, mr[i]); z0 = Math.min(z0, mr[i + 1]); }
    assert.ok(gx > x0 && gx < x1 && z0 > gz && z0 < gz + 20, 'the mosque is straight behind the gate');
    // the gate unit is clear of the wall's ends: three photographed lots each side
    assert.ok(u >= 4 && u <= units - 5);
  });
});

test('gambier: the lots around the gate are the photographed ones; the rest follow the rule', () => {
  assert.equal(gb.gbBay(0, 5), 'gate');
  assert.deepEqual([1, 2, 3].map((k) => gb.gbBay(k, 99)), ['board-white', 'balustrade', 'balustrade']);
  assert.deepEqual([-1, -2, -3].map((k) => gb.gbBay(k, 99)), ['board-yellow', 'board-white', 'board-white']);
  assert.equal(gb.gbPent(0, 1), 0, 'no pent roof over the gate');
  assert.equal(gb.gbPent(-1, 1), 2, 'blue sheet east of the gate');
  assert.equal(gb.gbPent(1, 1), 1);
  assert.equal(gb.gbLouvre(-2, 7), gb.GB_PAINT.louvre[0]);
  assert.equal(gb.gbLouvre(2, 7), gb.GB_PAINT.louvre[1]);
  // away from the gate (and on the walls without it): mostly bare beams, mostly clay tile
  let boards = 0, tile = 0, none = 0;
  for (let h = 0; h < 4000; h++) { const k = (h * 2654435761) >>> 0; if (gb.gbBay(NaN, k) === 'board-white') boards++; const p = gb.gbPent(NaN, k); if (p === 1) tile++; if (p === 0) none++; assert.notEqual(gb.gbBay(9, k), 'gate'); }
  assert.ok(boards > 600 && boards < 1200, `${boards} boards in 4000`);
  assert.ok(tile > 2500 && none < 500, `${tile} tile, ${none} none`);
  // heights in order from the pavement up
  const G = gb.GB;
  assert.ok(G.pent0 < G.pent1 && G.pent1 <= 3.0 && 3.0 < G.sill0 && G.sill0 < G.sill1 && G.sill1 < G.spring && G.spring < G.crown && G.crown < G.eave);
  assert.ok(gb.GB_GATE.apex < 3.0 && gb.GB_GATE.panel > 3.75 && gb.GB_GATE.board < G.eave && gb.GB_GATE.finial < G.eave);
});

test('gambier: the crossing is added once, on the carriageway; parked cars keep clear of it; the sign blocks the way', { skip: !HAVE_DATA }, () => {
  on(() => {
    const d = chunk(), z0 = zebras(d);
    india.patchHeroData(d); india.patchHeroData(d);
    assert.equal(zebras(d), z0 + 1);
    const f: number[] = d.furn, i = f.length - 5;
    assert.equal(f[i], FURN.zebra);
    const zx = OX + f[i + 1] / 100, zz = OZ + f[i + 2] / 100;
    // on Jalan Gambier's centre line, turned along it
    const way = d.roads.find((q: { id: number }) => q.id === india.GAMBIER_WAY), p: number[] = way.p.map((v: number, k: number) => (k % 2 ? OZ : OX) + v / 100);
    let best = Infinity, deg = 0;
    for (let k = 2; k < p.length; k += 2) {
      const vx = p[k] - p[k - 2], vz = p[k + 1] - p[k - 1], l2 = vx * vx + vz * vz, t = Math.max(0, Math.min(1, ((zx - p[k - 2]) * vx + (zz - p[k - 1]) * vz) / l2)), dd = Math.hypot(p[k - 2] + vx * t - zx, p[k - 1] + vz * t - zz);
      if (dd < best) { best = dd; deg = ((Math.atan2(vx, vz) * 180) / Math.PI + 360) % 360; }
    }
    assert.ok(best < 0.3, `${best.toFixed(2)} m from the centre line`);
    assert.ok(Math.abs(deg - f[i + 3]) < 6 || Math.abs(Math.abs(deg - f[i + 3]) - 180) < 6, `turned ${f[i + 3]} against the road's ${deg.toFixed(0)}`);
    assert.equal(f[i + 4], way.w, 'as wide as the carriageway');
    const cars = india.gambierParked(d);
    assert.ok(cars.length > 10);
    for (const c of cars) assert.ok(Math.hypot(c.x - zx, c.z - zz) > 9, 'a parked vehicle on the crossing');
    const n = india.heroObstacles(d).length;
    gb.setGambierOff(true);
    try { assert.equal(n - india.heroObstacles(d).length, 1, 'the sign plinth'); } finally { gb.setGambierOff(null); }
    // the sign stands on the river side of the road, clear of the carriageway and of the floating mosque
    assert.ok(gb.GB_SIGN.z < gb.GB_CROSSING[1] - 15);
    const mq = d.buildings.find((q: { id: number }) => q.id === 568501301);
    if (mq) { let zmax = -Infinity; for (let k = 1; k < mq.r[0].length; k += 2) zmax = Math.max(zmax, OZ + mq.r[0][k] / 100); assert.ok(gb.GB_SIGN.z > zmax - 40); }
  });
});

// ---- geometry in a child node (three.js classes with parameter properties need --experimental-transform-types) ----
const SELF = fileURLToPath(import.meta.url), INNER = process.env.STREETFIX_GB_INNER === '1';
if (!INNER) {
  test('gambier geometry (child node with --experimental-transform-types)', { skip: !HAVE_DATA, timeout: 180000 }, () => {
    const env: Record<string, string | undefined> = { ...process.env, STREETFIX_GB_INNER: '1' };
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
  const { addShophouseRow, addRowRoof } = await import('../../src/world/arch/Shophouse.ts');
  const { buildIndiaStreet } = await import('../../src/world/district/IndiaStreetMesh.ts');
  const { HeightMap } = await import('../../src/world/HeightMap.ts');
  const man = JSON.parse(readFileSync(`${DATA}/manifest.json`, 'utf8')), hb = readFileSync(`${DATA}/${man.height.file}`);
  const height = new HeightMap(man.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
  const sample = (x: number, z: number) => height.sample(x, z);

  test('gambier: the row builds with unit normals in the meshes it had, lower than before, within its triangle budget', () => {
    const build = (detail: string) => {
      const d = chunk();
      india.patchHeroData(d);
      const b = d.buildings.find((q: { id: number }) => q.id === gb.GB_BLOCK);
      const arch = new GeoBuf(true), roofs = new GeoBuf(true);
      const fr = addShophouseRow(b, OX, OZ, { height: { sample }, detail } as any, arch);
      assert.equal(addRowRoof(b, fr, roofs, arch, detail === 'high'), true);
      const solid = new GeoBuf();
      buildIndiaStreet(d, { height: { sample }, quality: { name: 'high' } } as any, new GeoBuf(), new GeoBuf(), solid);
      let roofLow = Infinity;
      for (const buf of [arch, roofs, solid]) {
        const g = buf.build()!, pos = g.attributes.position.array, nor = g.attributes.normal.array;
        for (let i = 0; i < pos.length; i += 3) assert.ok(Number.isFinite(pos[i] + pos[i + 1] + pos[i + 2]));
        for (let i = 0; i < nor.length; i += 3) assert.ok(Math.abs(Math.hypot(nor[i], nor[i + 1], nor[i + 2]) - 1) < 0.02, 'a normal on every vertex');
        if (buf === roofs) for (let i = 1; i < pos.length; i += 3) roofLow = Math.min(roofLow, pos[i]);
      }
      return { arch: arch.idx.length / 3, roofs: roofs.idx.length / 3, solid: solid.idx.length / 3, roofLow, ground: fr.ground, top: fr.top };
    };
    setStreetFix(true); setM5(true);
    try {
      gb.setGambierOff(true);
      const a = build('high'), af = build('low');
      gb.setGambierOff(false);
      const b = build('high'), bf = build('low');
      console.log(`  gambier block: row ${a.arch} -> ${b.arch} triangles (far ${af.arch} -> ${bf.arch}), roof ${a.roofs} -> ${b.roofs} triangles, dressing ${a.solid} -> ${b.solid} triangles`);
      assert.ok(b.arch > a.arch && b.arch < a.arch * 2.2, `${a.arch} -> ${b.arch} row triangles`);
      assert.ok(bf.arch < af.arch * 1.7, `${af.arch} -> ${bf.arch} row triangles far away`);
      assert.ok(Math.abs(b.roofs - a.roofs) < 200, 'the roof is about as heavy as it was');
      assert.ok(b.solid - a.solid > 100 && b.solid - a.solid < 700, `${b.solid - a.solid} triangles of name sign`);
      // the eave: its edge hangs below the eave line, far below the block's old roof line
      assert.ok(Math.abs(b.roofLow - (b.ground + gb.GB.eave - gb.GB.drop)) < 0.02, `eave edge at ${(b.roofLow - b.ground).toFixed(2)} m`);
      assert.ok(a.roofLow > b.roofLow + 1, 'the row is lower than the generic one');
    } finally { gb.setGambierOff(null); setStreetFix(null); setM5(null); }
  });
}
