// Street fix, place 6: Lebuh Wayang (src/world/district/wayang.ts, WayangMesh.ts, the west row's lots in mainBazaar.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import { WY_HALL, WY_ROW, WY_STAGE, WY_STAGE_EDGE, setWayangOff, wyEnabled, wyReplaces, wyStageFrame } from '../../src/world/district/wayang.ts';
import { setEweHaiOff } from '../../src/world/district/eweHai.ts';
import { planFront, sideFront } from '../../src/world/district/mainBazaar.ts';

const DATA = fileURLToPath(new URL('../../public/data/kuching', import.meta.url));
const HAVE_DATA = existsSync(`${DATA}/chunks/1_0.json`);
const chunk = () => JSON.parse(readFileSync(`${DATA}/chunks/1_0.json`, 'utf8'));
const on = <T>(f: () => T): T => { setStreetFix(true); try { return f(); } finally { setStreetFix(null); } };
const ringOf = (d: any, id: number): number[] => d.buildings.find((b: any) => b.id === id).r[0].map((v: number, i: number) => (i % 2 ? 0 : 256) + v / 100);

test('wayang: nothing changes while the street fix is off, or with the place left out', () => {
  assert.equal(wyEnabled(), false);
  assert.equal(wyReplaces(WY_STAGE), false);
  assert.equal(sideFront(WY_ROW.b, WY_ROW.e), undefined);
  const old = planFront(WY_ROW.b, WY_ROW.e, 31.2);
  assert.equal(old.length, 6);
  for (const l of old) assert.equal(l.win, undefined, 'the old plan has no photo facade');
  on(() => {
    setWayangOff(true);
    try {
      assert.equal(wyReplaces(WY_STAGE), false);
      assert.equal(sideFront(WY_ROW.b, WY_ROW.e), undefined);
      // Ewe Hai Street (place 3) is not touched by this switch
      assert.ok(sideFront(WY_ROW.b, 0), 'the yellow building keeps its Ewe Hai face');
    } finally { setWayangOff(null); }
  });
});

test('wayang: the west row as the photograph shows it, south to north', () => {
  on(() => {
    const lots = planFront(WY_ROW.b, WY_ROW.e, 31.2);
    assert.equal(lots.length, WY_ROW.n);
    for (const l of lots) { assert.equal(l.no, null, 'no house number is invented'); assert.equal(l.status, 1); assert.equal(l.sign, undefined, 'no board from a 2015 photograph'); assert.ok(l.win?.length); }
    assert.deepEqual(lots.map((l) => l.storeys), [2, 2, 2, 2, 2, 3], 'two storeys, the brown lot at the north end three');
    // the corner building is two lots of one paint, the paint of its Ewe Hai face
    assert.equal(lots[0].group, lots[1].group);
    assert.equal(lots[0].wall, planFront(WY_ROW.b, 0, 28.9)[0].wall);
    assert.equal(new Set(lots.slice(1).map((l) => l.wall)).size, 5, 'every lot after it has its own paint');
    assert.equal(lots[4].win![0], 9, 'the white lot has the balcony');
    // with Ewe Hai Street left out the row is still drawn from the photograph
    setEweHaiOff(true);
    try { assert.equal(planFront(WY_ROW.b, WY_ROW.e, 31.2)[2].wall, 0x232325); assert.equal(sideFront(WY_ROW.b, 0), undefined); } finally { setEweHaiOff(null); }
  });
});

test('wayang: the stage stands at the street wall of its block, facing the temple across the road', { skip: !HAVE_DATA }, () => {
  const d = chunk(), ring = ringOf(d, WY_STAGE), temple = ringOf(d, 269780570), f = wyStageFrame(ring);
  on(() => assert.equal(wyReplaces(WY_STAGE), true));
  // the frame: the middle of the mapped wall edge, pointing into the block
  const n = ring.length / 2, j = (WY_STAGE_EDGE + 1) % n;
  assert.ok(Math.abs(f.x - (ring[WY_STAGE_EDGE * 2] + ring[j * 2]) / 2) < 1e-9);
  assert.ok(Math.abs(Math.hypot(f.tx, f.tz) - 1) < 1e-9);
  assert.ok(f.half > WY_HALL.half && f.half < 8, `half width of the wall ${f.half.toFixed(2)} m holds the hall`);
  assert.ok(f.depth > WY_HALL.depth + 10, `block depth ${f.depth.toFixed(1)} m`);
  // the temple is on the other side of the road: behind the stage's front, 15 to 40 m away
  let tx = 0, tz = 0;
  for (let i = 0; i < temple.length; i += 2) { tx += temple[i] / (temple.length / 2); tz += temple[i + 1] / (temple.length / 2); }
  const a = (tx - f.x) * f.tx + (tz - f.z) * f.tz;
  assert.ok(a < -15 && a > -40, `the temple is ${(-a).toFixed(1)} m in front of the stage`);
  // Lebuh Wayang runs between them: its mapped line passes 4 to 12 m in front of the stage
  const road = d.roads.find((r: any) => r.id === 1233221537);
  let best = Infinity;
  for (let i = 0; i < road.p.length; i += 2) best = Math.min(best, Math.hypot(256 + road.p[i] / 100 - f.x, road.p[i + 1] / 100 - f.z));
  assert.ok(best > 4 && best < 12, `road ${best.toFixed(1)} m from the stage front`);
});

// ---- geometry in a child node (three.js classes with parameter properties need --experimental-transform-types) ----
const SELF = fileURLToPath(import.meta.url), INNER = process.env.STREETFIX_WY_INNER === '1';
if (!INNER) {
  test('wayang geometry (child node with --experimental-transform-types)', { skip: !HAVE_DATA, timeout: 180000 }, () => {
    const env: Record<string, string | undefined> = { ...process.env, STREETFIX_WY_INNER: '1' };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', SELF], { env, encoding: 'utf8', timeout: 160000, cwd: fileURLToPath(new URL('../..', import.meta.url)) });
    assert.equal(r.error, undefined, `child failed to run: ${r.error}`);
    assert.match(r.stdout, /pass [1-9]/, 'the child ran its tests');
    assert.match(r.stdout, /fail 0/, r.stdout);
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
    console.log(r.stdout.split('\n').filter((l) => l.includes('triangles')).join('\n'));
  });
} else if (HAVE_DATA) {
  const { GeoBuf, setGeoPack } = await import('../../src/world/Materials.ts');
  const { buildWayang } = await import('../../src/world/district/WayangMesh.ts');
  const { buildBuildings } = await import('../../src/world/BuildingBuilder.ts');
  const { HeightMap } = await import('../../src/world/HeightMap.ts');
  const man = JSON.parse(readFileSync(`${DATA}/manifest.json`, 'utf8')), hb = readFileSync(`${DATA}/${man.height.file}`);
  const height = new HeightMap(man.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
  const sample = (x: number, z: number) => height.sample(x, z);

  test('wayang: the stage builds with unit normals, under 1,500 triangles, in chunk 1_0 only', () => {
    const none = new GeoBuf();
    buildWayang({ ...chunk(), cx: 0, cz: 0 }, none, () => 0);
    assert.equal(none.idx.length, 0);
    const buf = new GeoBuf();
    buildWayang(chunk(), buf, (x: number, z: number) => sample(256 + x, z));
    const tris = buf.idx.length / 3, g = buf.build()!;
    assert.ok(tris > 500 && tris < 1500, `${tris} triangles`);
    const pos = g.attributes.position.array, nor = g.attributes.normal.array;
    let top = -Infinity, low = Infinity;
    for (let i = 0; i < pos.length; i += 3) { assert.ok(Number.isFinite(pos[i] + pos[i + 1] + pos[i + 2])); top = Math.max(top, pos[i + 1]); low = Math.min(low, pos[i + 1]); }
    for (let i = 0; i < nor.length; i += 3) assert.ok(Math.abs(Math.hypot(nor[i], nor[i + 1], nor[i + 2]) - 1) < 0.02);
    assert.ok(top - low > WY_HALL.ridge && top - low < WY_HALL.ridge + 3, `the stage is ${(top - low).toFixed(1)} m from plinth to ornament`);
    console.log(`  wayang stage: ${tris} triangles`);
  });

  test('wayang: chunk 1_0 builds with normals, within +12 % triangles and no new mesh', () => {
    const ctx: any = { height: { sample }, detail: 'high', landmarks: { replacesBuilding: () => false }, mats: new Proxy({}, { get: (_t, k) => ({ name: String(k) }) }) };
    const build = () => {
      const it = buildBuildings(chunk(), ctx);
      let r = it.next();
      while (!r.done) r = it.next();
      let tris = 0, bad = 0, noNormal = 0;
      for (const m of r.value as any[]) { const g = m.geometry; tris += g.index.count / 3; if (!g.attributes.normal) noNormal++; for (const v of g.attributes.position.array) if (!Number.isFinite(v)) bad++; }
      return { tris, bad, noNormal, meshes: (r.value as any[]).length };
    };
    setGeoPack(false); setStreetFix(true);
    try {
      setWayangOff(true);
      const a = build();
      setWayangOff(false);
      const b = build();
      assert.equal(b.bad, 0); assert.equal(b.noNormal, 0);
      assert.equal(b.meshes, a.meshes, 'no new draw call');
      console.log(`  wayang buildings of 1_0: ${a.tris} -> ${b.tris} triangles (${(((b.tris - a.tris) / a.tris) * 100).toFixed(1)} %)`);
      assert.ok(b.tris <= a.tris * 1.12, `${a.tris} -> ${b.tris} triangles`);
    } finally { setWayangOff(null); setStreetFix(null); setGeoPack(true); }
  });
}
