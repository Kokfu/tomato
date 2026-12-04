// Street fix, place 3: Ewe Hai Street (src/world/district/eweHai.ts, EweHaiPaint.ts, EweHaiMesh.ts, the side rows in
// mainBazaar.ts, the per-lot ground level in arch/HeritageRow.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import { EH_ARROWS, EH_BAYS, EH_LANTERNS, EH_LINE, EH_ROAD, EH_TEMPLE, EH_WIDTH, ehAt, ehEnabled, ehLength, ehReplaces, patchEweHaiData, setEweHaiOff } from '../../src/world/district/eweHai.ts';
import { ehRoadPoint, paintEweHai } from '../../src/world/district/EweHaiPaint.ts';
import { isDistrictRow, planFront, sideFront } from '../../src/world/district/mainBazaar.ts';

const DATA = fileURLToPath(new URL('../../public/data/kuching', import.meta.url));
const HAVE_DATA = existsSync(`${DATA}/chunks/1_0.json`);
const chunk = () => JSON.parse(readFileSync(`${DATA}/chunks/1_0.json`, 'utf8'));
const on = <T>(f: () => T): T => { setStreetFix(true); try { return f(); } finally { setStreetFix(null); } };
const NORTH = 236495782, SOUTH = 236495481, YELLOW = 1380299000;
/** World ring of a building of chunk 1_0. */
const ringOf = (d: any, id: number): number[] => d.buildings.find((b: any) => b.id === id).r[0].map((v: number, i: number) => (i % 2 ? 0 : 256) + v / 100);
/** Distance from (x, z) to the line through edge e of a ring. */
const toEdge = (r: number[], e: number, x: number, z: number): number => { const j = (e + 1) % (r.length / 2), dx = r[j * 2] - r[e * 2], dz = r[j * 2 + 1] - r[e * 2 + 1]; return Math.abs((x - r[e * 2]) * dz - (z - r[e * 2 + 1]) * dx) / Math.hypot(dx, dz); };

test('ewe hai: nothing changes while the street fix is off, or with the place left out', { skip: !HAVE_DATA }, () => {
  const d = chunk(), before = JSON.stringify(d.roads);
  assert.equal(ehEnabled(), false);
  patchEweHaiData(d);
  assert.equal(JSON.stringify(d.roads), before);
  assert.equal(sideFront(NORTH, 2), undefined);
  assert.equal(ehReplaces(EH_TEMPLE), false);
  assert.equal(isDistrictRow(d.buildings.find((b: any) => b.id === SOUTH), 256, 0), false);
  assert.equal(planFront(NORTH, 2, 94.5).length, 19, 'the old plan: one lot per 4.9 m');
  on(() => {
    setEweHaiOff(true);
    try { patchEweHaiData(d); assert.equal(JSON.stringify(d.roads), before); assert.equal(sideFront(NORTH, 2), undefined); assert.equal(ehReplaces(EH_TEMPLE), false); } finally { setEweHaiOff(null); }
  });
});

test('ewe hai: the carriageway runs midway between the two rows, kerb to kerb, clear of both walls', { skip: !HAVE_DATA }, () => {
  const d = chunk(), n = ringOf(d, NORTH), s = ringOf(d, SOUTH), y = ringOf(d, YELLOW), t = ringOf(d, EH_TEMPLE);
  on(() => patchEweHaiData(d));
  const r = d.roads.find((q: any) => q.id === EH_ROAD);
  assert.equal(r.w, 740); assert.equal(r.rw, 740);
  assert.deepEqual(r.p, EH_LINE.flatMap(([x, z]) => [Math.round((x - 256) * 100), Math.round(z * 100)]));
  // the mapped junctions at both ends are kept
  assert.deepEqual(EH_LINE[0], [264, 57]); assert.deepEqual(EH_LINE[EH_LINE.length - 1], [389, 111]);
  const first = Math.hypot(EH_LINE[1][0] - EH_LINE[0][0], EH_LINE[1][1] - EH_LINE[0][1]), kink = first + Math.hypot(EH_LINE[2][0] - EH_LINE[1][0], EH_LINE[2][1] - EH_LINE[1][1]), L = ehLength();
  assert.ok(L > 130 && L < 142, `length ${L.toFixed(1)}`);
  for (let st = first + 1; st < kink - 1; st += 4) {
    const p = ehAt(st), dn = toEdge(n, 2, p.x, p.z), ds = toEdge(s, 5, p.x, p.z);
    assert.ok(Math.abs(dn - ds) < 0.3, `station ${st}: ${dn.toFixed(2)} m from the north wall, ${ds.toFixed(2)} m from the south wall`);
    assert.ok(Math.min(dn, ds) > EH_WIDTH / 2 + 0.3, `station ${st}: the kerb is clear of the wall`);
  }
  for (let st = kink + 2; st < L - 6; st += 4) {
    const p = ehAt(st);
    assert.ok(toEdge(y, 0, p.x, p.z) > EH_WIDTH / 2 + 0.1, `station ${st}: clear of the yellow building`);
    if (st < kink + 18) assert.ok(toEdge(t, 1, p.x, p.z) > EH_WIDTH / 2 + 0.5, `station ${st}: clear of the temple`);
  }
  for (const a of [...EH_ARROWS, ...EH_LANTERNS, ...EH_BAYS]) assert.ok(a > 0 && a < L, `station ${a} is on the street`);
});

test('ewe hai: the lot plans of both rows', () => {
  on(() => {
    const north = planFront(NORTH, 2, 94.5), south = planFront(SOUTH, 5, 96), lane = planFront(NORTH, 0, 29), mouth = planFront(NORTH, 1, 6.9), yellow = planFront(YELLOW, 0, 28.9);
    assert.deepEqual([north.length, south.length, lane.length, mouth.length, yellow.length], [21, 21, 6, 2, 6]);
    for (const l of [...north, ...south, ...lane, ...mouth, ...yellow]) { assert.equal(l.no, null, 'no house number is invented'); assert.ok(l.win?.length, 'the photo facade'); }
    // the cream corner block: seven bays on the street, two at the mouth, four on the lane; one building per frontage; pillars orange and pink in turn
    const cream = [...north.slice(0, 7), ...mouth, ...lane.slice(2)];
    for (const l of cream) { assert.equal(l.wall, 0xe9d9a4); assert.equal(l.storeys, 2); assert.ok(l.pier === 0xf0581e || l.pier === 0xef8fd0); assert.equal(l.status, 1); }
    assert.equal(new Set(north.slice(0, 7).map((l) => l.group)).size, 1);
    for (let i = 1; i < 7; i++) assert.notEqual(north[i].pier, north[i - 1].pier);
    assert.notEqual(north[7].group, north[6].group);
    // the white building with terracotta shutters at the west end of the south row, the yellow building at the east end
    assert.equal(south[20].wall, 0xf2f2ef); assert.equal(south[19].group, south[20].group); assert.equal(south[18].win![0], 9);
    assert.equal(new Set(yellow.map((l) => l.wall)).size, 1);
    // the rule lots: mostly two storeys, no painted pier, Approximate
    const rule = [...north, ...south].filter((l) => l.status === 0);
    assert.ok(rule.length >= 25);
    assert.ok(rule.filter((l) => l.storeys === 3).length <= rule.length * 0.4, 'mostly two storeys');
    for (const l of rule) assert.equal(l.pier, undefined);
    // the south block is drawn as a district row; a block that was one already still is
    assert.equal(isDistrictRow({ id: SOUTH, r: [[0, 0, 100, 0, 100, 100]], a: { f: [0] } }, 100000, 100000), true);
  });
  assert.equal(isDistrictRow({ id: SOUTH, r: [[0, 0, 100, 0, 100, 100]], a: { f: [0] } }, 100000, 100000), false);
});

test('ewe hai: the paint lies on the road ribbon, inside the carriageway', () => {
  // a street that tilts from kerb to kerb, like the real one (0.7 m over 7.4 m)
  const H = (x: number, z: number) => 5 + 0.09 * z - 0.02 * x;
  let verts = 0, tris = 0;
  const pts: [number, number, number][] = [];
  const marks: any = { vert: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => { assert.ok(Number.isFinite(x + y + z)); assert.deepEqual([nx, ny, nz], [0, 1, 0]); pts.push([x, y, z]); return verts++; }, triUp: () => { tris++; } };
  paintEweHai({ cx: 0, cz: 0 }, marks, H);
  assert.equal(tris, 0, 'only chunk 1_0');
  paintEweHai({ cx: 1, cz: 0 }, marks, H);
  assert.ok(tris > 200 && tris < 1200, `${tris} triangles`);
  for (const [x, y, z] of pts) {
    const t = H(x, z);
    assert.ok(y - t > 0.05 && y - t < 0.2, `paint ${(y - t).toFixed(3)} m above the terrain at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
  // on a plane the ribbon is the plane: the point on the road is the terrain's
  const [px, py, pz] = ehRoadPoint(40, 1.2, 256, 0, H);
  assert.ok(Math.abs(py - H(px, pz)) < 1e-9);
  // on a street with a crown the ribbon spans it from kerb to kerb (the terrain in mid-road is not the road)
  const crown = (x: number, z: number) => { const p = ehAt(40), b = (x + 256 - p.x) * -p.tz + (z - p.z) * p.tx; return 5 + 0.3 * Math.max(0, 1 - Math.abs(b) / 3.7); };
  assert.ok(Math.abs(ehRoadPoint(40, 0, 256, 0, crown)[1] - 5) < 0.02, 'the ribbon is flat between its two edges');
});

// ---- geometry in a child node (three.js classes with parameter properties need --experimental-transform-types) ----
const SELF = fileURLToPath(import.meta.url), INNER = process.env.STREETFIX_EH_INNER === '1';
if (!INNER) {
  test('ewe hai geometry (child node with --experimental-transform-types)', { skip: !HAVE_DATA, timeout: 180000 }, () => {
    const env: Record<string, string | undefined> = { ...process.env, STREETFIX_EH_INNER: '1' };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', SELF], { env, encoding: 'utf8', timeout: 160000, cwd: fileURLToPath(new URL('../..', import.meta.url)) });
    assert.equal(r.error, undefined, `child failed to run: ${r.error}`);
    assert.match(r.stdout, /pass [1-9]/, 'the child ran its tests');
    assert.match(r.stdout, /fail 0/, r.stdout);
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
    console.log(r.stdout.split('\n').filter((l) => l.includes('triangles') || l.includes('level')).join('\n'));
  });
} else if (HAVE_DATA) {
  const { GeoBuf, setGeoPack } = await import('../../src/world/Materials.ts');
  const { buildEweHai } = await import('../../src/world/district/EweHaiMesh.ts');
  const { buildBuildings } = await import('../../src/world/BuildingBuilder.ts');
  const { sideDatum } = await import('../../src/world/arch/HeritageRow.ts');
  const { HeightMap } = await import('../../src/world/HeightMap.ts');
  const { edgeOutward, ringArea2 } = await import('../../src/world/arch/frontage.ts');
  const man = JSON.parse(readFileSync(`${DATA}/manifest.json`, 'utf8')), hb = readFileSync(`${DATA}/${man.height.file}`);
  const height = new HeightMap(man.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
  const sample = (x: number, z: number) => height.sample(x, z);

  test('ewe hai: the lanterns and the temple build with unit normals, under 2,500 triangles', () => {
    const buf = new GeoBuf();
    buildEweHai(chunk(), buf, (x: number, z: number) => sample(256 + x, z));
    const tris = buf.idx.length / 3, g = buf.build()!;
    assert.ok(tris > 600 && tris < 2500, `${tris} triangles`);
    for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v));
    const nor = g.attributes.normal.array;
    for (let i = 0; i < nor.length; i += 3) assert.ok(Math.abs(Math.hypot(nor[i], nor[i + 1], nor[i + 2]) - 1) < 0.02);
    console.log(`  ewe hai lanterns and temple: ${tris} triangles`);
  });

  test('ewe hai: each lot of a side row stands on the street at its own front', () => {
    setStreetFix(true);
    try {
      const d = chunk();
      for (const [id, e] of [[NORTH, 2], [NORTH, 0], [SOUTH, 5]] as [number, number][]) {
        const b = d.buildings.find((q: any) => q.id === id), ring: number[] = b.r[0].map((v: number) => v / 100), a2 = ringArea2(ring), n = ring.length / 2, j = (e + 1) % n;
        const len = Math.hypot(ring[j * 2] - ring[e * 2], ring[j * 2 + 1] - ring[e * 2 + 1]), lots = planFront(id, e, len);
        const g = sideDatum(id, ring, a2, e, lots, 256, 0, sample)!;
        assert.equal(g.length, lots.length);
        const [nx, nz] = edgeOutward(ring, e, a2);
        let mean = 0;
        for (let i = 0; i < n; i++) mean += sample(256 + ring[i * 2], ring[i * 2 + 1]) / n;
        let worstOld = 0;
        lots.forEach((lot, u) => {
          const t = (u + 0.5) / lots.length, x = 256 + ring[e * 2] + (ring[j * 2] - ring[e * 2]) * t + nx * 0.5, z = ring[e * 2 + 1] + (ring[j * 2 + 1] - ring[e * 2 + 1]) * t + nz * 0.5;
          assert.ok(Math.abs(g[u] - sample(x, z)) < 0.6, `${id}:${e} lot ${u}: level ${g[u].toFixed(2)}, street ${sample(x, z).toFixed(2)}`);
          worstOld = Math.max(worstOld, Math.abs(mean - sample(x, z)));
          if (u > 0 && lot.group === lots[u - 1].group && id === NORTH && e === 2) assert.equal(g[u], g[u - 1], 'one building, one level (the street is gentle here)');
        });
        console.log(`  ewe hai ${id}:${e}: lots within 0.6 m of their street level (the block's one level was up to ${worstOld.toFixed(1)} m off)`);
      }
      assert.equal(sideDatum(236495776, [0, 0, 10, 0, 10, 10], 200, 0, planFront(236495776, 0, 45.9), 0, 0, sample), undefined, 'Main Bazaar frontages keep the block level');
    } finally { setStreetFix(null); }
  });

  test('ewe hai: chunk 1_0 builds with normals, within +12 % triangles and no new mesh', () => {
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
      setEweHaiOff(true);
      const a = build();
      setEweHaiOff(false);
      const b = build();
      assert.equal(b.bad, 0); assert.equal(b.noNormal, 0);
      assert.equal(b.meshes, a.meshes, 'no new draw call');
      console.log(`  ewe hai buildings of 1_0: ${a.tris} -> ${b.tris} triangles (${(((b.tris - a.tris) / a.tris) * 100).toFixed(1)} %)`);
      assert.ok(b.tris <= a.tris * 1.12, `${a.tris} -> ${b.tris} triangles`);
    } finally { setEweHaiOff(null); setStreetFix(null); setGeoPack(true); }
  });
}
