// G1: OSM turn-restriction metadata on the car routing graph (node --test). Tiny deterministic synthetic networks
// cover the compiler; the real drive-graph.json covers the asset-comparison, compatibility and "routes unchanged" proofs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { compileRestrictions, checkRestrictions, parseRestrictionData, verifyMembers as verifyMembersFn, validateRestrictionsGraph, malformedRelationIds, isMemberShape, parseRestrictionMembers, compareExtracts, restrictionGate, COMPILER_VERSION } from '../../tools/generate-world/compile-restrictions.ts';
import type { Lineage, LineageEdge, RestrictionsKey, RestrictionRel, RestrictionData, OsmWay, RelMember } from '../../tools/generate-world/compile-restrictions.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { GPS_DESTINATIONS } from '../../src/ui/GpsPanel.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

// ------------------------------------------------------------------------------------------------------------
// Synthetic networks
// ------------------------------------------------------------------------------------------------------------
interface W { id: number; nodes: number[]; oneway?: boolean }
const PROV = { source: 'test', sha256: 'a'.repeat(64), osmBase: null, datePin: '2000-01-01T00:00:00Z', query: 'q', compiler: COMPILER_VERSION };

/** Contract like the real builder in the simple case: cut at every way end and at every node used by 3+ segment ends. */
function synth(ways: W[]) {
  const deg = new Map<number, number>();
  for (const w of ways) for (let i = 1; i < w.nodes.length; i++) for (const n of [w.nodes[i - 1], w.nodes[i]]) deg.set(n, (deg.get(n) ?? 0) + 1);
  const edges: LineageEdge[] = [];
  const edgeOf = new Map<number, number>(); // first edge of each way
  for (const w of ways) {
    const cut = [0];
    for (let i = 1; i < w.nodes.length - 1; i++) if (deg.get(w.nodes[i]) !== 2) cut.push(i);
    cut.push(w.nodes.length - 1);
    for (let c = 1; c < cut.length; c++) {
      if (!edgeOf.has(w.id)) edgeOf.set(w.id, edges.length);
      const nodes = w.nodes.slice(cut[c - 1], cut[c] + 1);
      edges.push({ nodes, ways: nodes.slice(1).map(() => w.id), oneway: !!w.oneway });
    }
  }
  return { lineage: { edges, alias: [] } as Lineage, edgeOf, data: dataOf(ways, []) };
}
function dataOf(ways: W[], rels: RestrictionRel[]): RestrictionData {
  return {
    relations: rels, ways: new Map(ways.map((w): [number, OsmWay] => [w.id, { id: w.id, nodes: w.nodes, tags: { highway: 'residential' } }])),
    nodes: new Set(ways.flatMap((w) => w.nodes)), // the node index is required (R3-D): every way node is an extract node
  };
}
const rel = (id: number, value: string, from: number | null, via: (number | [string, number])[], to: number | null, extra: Record<string, string> = {}): RestrictionRel => ({
  id, tags: { type: 'restriction', restriction: value, ...extra },
  members: [
    ...(from === null ? [] : [{ type: 'way', ref: from, role: 'from' }]),
    ...via.map((v) => (Array.isArray(v) ? { type: v[0], ref: v[1], role: 'via' } : { type: 'node', ref: v, role: 'via' })),
    ...(to === null ? [] : [{ type: 'way', ref: to, role: 'to' }]),
  ],
});
const viaWay = (id: number): [string, number] => ['way', id];
function compile(ways: W[], rels: RestrictionRel[], cache?: Map<number, number[]>): { key: RestrictionsKey; syn: ReturnType<typeof synth> } {
  const syn = synth(ways);
  const data = dataOf(ways, rels);
  return { key: compileRestrictions(syn.lineage, data, PROV, cache), syn };
}
/** Pseudo drive graph (edges array only) so the read-only checker can run on a synthetic key. */
function pseudoGraph(syn: ReturnType<typeof synth>, key: unknown) {
  const idx = new Map<number, number>();
  const id = (n: number) => { if (!idx.has(n)) idx.set(n, idx.size); return idx.get(n)!; };
  const edges: number[] = [];
  for (const e of syn.lineage.edges) edges.push(id(e.nodes[0]), id(e.nodes[e.nodes.length - 1]), 0, e.oneway ? 4 : 0, -1, 0);
  return { edges, nodes: new Array(idx.size * 2).fill(0), restrictions: key };
}
const reasons = (k: RestrictionsKey) => Object.fromEntries(k.excluded.map((x) => [x[0], x[3]]));

// ------------------------------------------------------------------------------------------------------------
// Compiler
// ------------------------------------------------------------------------------------------------------------
test('via node: compiles to [from arc, to arc]; contracted interior nodes and reversed way order are handled', () => {
  const ways: W[] = [{ id: 1, nodes: [10, 11, 2] }, { id: 2, nodes: [2, 3] }, { id: 3, nodes: [2, 4] }, { id: 4, nodes: [2, 9] }];
  const { key, syn } = compile(ways, [rel(100, 'no_left_turn', 1, [2], 2), rel(101, 'no_right_turn', 4, [2], 3)]);
  assert.equal(key.counts.supported, 2, JSON.stringify(key.excluded));
  const e = (w: number) => syn.edgeOf.get(w)!;
  // way 1 is one edge 10-11-2 (node 11 contracted); it arrives at node 2 in its stored direction.
  assert.deepEqual(key.rules[0], [100, 0, 0, 1, 2, 2, [2 * e(1), 2 * e(2)]]);
  // way 4 is stored 2 -> 9, so approaching node 2 along it is the REVERSE arc (odd).
  assert.deepEqual(key.rules[1], [101, 1, 0, 4, 3, 2, [2 * e(4) + 1, 2 * e(3)]]);
  assert.deepEqual(key.values, ['no_left_turn', 'no_right_turn']);
  assert.equal(checkRestrictions(pseudoGraph(syn, key)).errors.length, 0);
});

test('via way chains of 1 and 2 ways, including a via way stored against the travel direction', () => {
  const one = compile(
    [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [3, 2] }, { id: 3, nodes: [3, 4] }],
    [rel(200, 'no_u_turn', 1, [viaWay(2)], 3)],
  );
  assert.deepEqual(one.key.rules[0], [200, 0, 1, 1, 3, [2], [0, 2 * 1 + 1, 4]]);
  const two = compile(
    [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 3] }, { id: 3, nodes: [3, 4] }, { id: 4, nodes: [4, 5] }],
    [rel(201, 'no_right_turn', 1, [viaWay(2), viaWay(3)], 4)],
  );
  assert.deepEqual(two.key.rules[0], [201, 0, 1, 1, 4, [2, 3], [0, 2, 4, 6]]);
  for (const r of [one, two]) assert.equal(checkRestrictions(pseudoGraph(r.syn, r.key)).errors.length, 0);
});

test('a via way that spans several graph edges expands to every arc in travel order', () => {
  const { key } = compile(
    [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 5, 3, 6, 4] }, { id: 3, nodes: [4, 7] }, { id: 8, nodes: [5, 20] }, { id: 9, nodes: [6, 21] }],
    [rel(210, 'no_left_turn', 1, [viaWay(2)], 3)],
  );
  // nodes 5 and 6 have side roads, so way 2 is cut into three edges e1 [2,5], e2 [5,3,6], e3 [6,4]; way 1 is e0, way 3 is e4.
  assert.deepEqual(key.rules[0][6], [0, 2, 4, 6, 8]);
});

test('only_* values are kept; conflicting only_* obligations and an only_* exit banned by a no_* are reported', () => {
  const ways: W[] = [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 3] }, { id: 3, nodes: [2, 4] }];
  const { key, syn } = compile(ways, [rel(300, 'only_straight_on', 1, [2], 2), rel(301, 'only_left_turn', 1, [2], 3)]);
  assert.deepEqual(key.values, ['only_straight_on', 'only_left_turn']);
  const bad = checkRestrictions(pseudoGraph(syn, key)).errors;
  assert.ok(bad.some((e) => /conflicting only_\* obligations/.test(e)), bad.join('\n'));
  const k2 = compile(ways, [rel(302, 'only_straight_on', 1, [2], 2), rel(303, 'no_straight_on', 1, [2], 2)]);
  assert.ok(checkRestrictions(pseudoGraph(k2.syn, k2.key)).errors.some((e) => /identical arcs .* contradict each other/.test(e))); // (R4-M4 wording for identical only_* / no_* arcs)
  // a consistent pair is fine
  const k3 = compile(ways, [rel(304, 'only_straight_on', 1, [2], 2), rel(305, 'no_left_turn', 1, [2], 3)]);
  assert.equal(checkRestrictions(pseudoGraph(k3.syn, k3.key)).errors.length, 0);
});

test('no_u_turn on a same-way reversal is [forward arc, reverse arc]; a one-way way cannot be reversed', () => {
  const ok = compile([{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [1, 3] }], [rel(400, 'no_u_turn', 1, [2], 1)]);
  assert.deepEqual(ok.key.rules[0], [400, 0, 0, 1, 1, 2, [0, 1]]);
  const ow = compile([{ id: 1, nodes: [1, 2], oneway: true }, { id: 2, nodes: [1, 3] }], [rel(401, 'no_u_turn', 1, [2], 1)]);
  assert.deepEqual(reasons(ow.key), { 401: 'oneway_contradiction' });
});

test('malformed members, disconnected members and members needing a split are excluded with reason codes', () => {
  const ways: W[] = [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 3] }, { id: 3, nodes: [7, 8] }, { id: 4, nodes: [1, 5, 2, 6] }];
  const { key } = compile(ways, [
    rel(500, 'no_left_turn', null, [2], 2), // no from
    rel(501, 'no_left_turn', 1, [], 2), // no via
    rel(502, 'no_left_turn', 1, [2], 3), // to is not connected to the via node
    rel(503, 'no_left_turn', 4, [2], 2), // via node 2 is interior to way 4
    rel(504, 'no_left_turn', 1, [viaWay(2)], 3), // via way not joined to the to way
    rel(505, 'no_left_turn', 1, [2], 999), // member way absent from the data
    rel(506, 'no_left_turn', 1, [2, 3], 2), // two via nodes
  ]);
  assert.deepEqual(reasons(key), {
    500: 'malformed_missing_member', 501: 'malformed_missing_member', 502: 'disconnected', 503: 'needs_member_split',
    504: 'disconnected', 505: 'malformed_missing_member', 506: 'malformed_via',
  });
  assert.equal(key.counts.malformed, 7);
  assert.equal(key.counts.supported, 0);
});

test('one-way contradiction: a via way that would be driven against its direction', () => {
  const { key } = compile(
    [{ id: 1, nodes: [1, 3] }, { id: 2, nodes: [2, 3], oneway: true }, { id: 3, nodes: [2, 4] }],
    [rel(600, 'no_left_turn', 1, [viaWay(2)], 3)],
  );
  assert.deepEqual(reasons(key), { 600: 'oneway_contradiction' });
  assert.equal(key.counts.excluded, 1);
});

test('absent way / outside graph / changed way / unsupported tag', () => {
  const ways: W[] = [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 3] }, { id: 9, nodes: [2, 9] }];
  const rels = [
    rel(700, 'no_left_turn', 1, [2], 2), // fine
    rel(701, 'no_left_turn', 1, [2], 9), // way 9 is in the data but not in the graph (clipped)
    rel(702, 'no_hgv', 1, [2], 2), // unsupported value
    rel(703, 'no_left_turn', 1, [2], 2, { except: 'bus' }), // exceptions are not modelled
  ];
  const syn = synth(ways.slice(0, 2));
  const key = compileRestrictions(syn.lineage, dataOf(ways, rels), PROV);
  assert.deepEqual(reasons(key), { 701: 'outside_graph', 702: 'unsupported_tag', 703: 'unsupported_tag' });
  assert.equal(key.counts.unmapped, 1);
  // with a road-cache way table: way 9 missing from the cache, way 2 changed
  const cache = new Map<number, number[]>([[1, [1, 2]], [2, [2, 3, 33]]]);
  const k2 = compileRestrictions(syn.lineage, dataOf(ways, [rel(710, 'no_left_turn', 1, [2], 9), rel(711, 'no_left_turn', 1, [2], 2)]), PROV, cache);
  assert.deepEqual(reasons(k2), { 710: 'way_absent_from_cache', 711: 'way_changed_in_cache' });
});

test('a turn that lies wholly inside one contracted edge has no decision point and is excluded', () => {
  const lineage: Lineage = { edges: [{ nodes: [1, 2, 3], ways: [1, 2], oneway: false }], alias: [] };
  const key = compileRestrictions(lineage, dataOf([{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 3] }], [rel(800, 'no_left_turn', 1, [2], 2)]), PROV);
  assert.deepEqual(reasons(key), { 800: 'interior_to_edge' });
});

test('a dropped duplicate way resolves through its alias', () => {
  const ways: W[] = [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 3] }, { id: 3, nodes: [2, 4] }];
  const syn = synth(ways);
  syn.lineage.alias.push({ way: 77, keptWay: 2, a: 2, b: 3 });
  const data = dataOf([...ways, { id: 77, nodes: [2, 3] }], [rel(900, 'no_left_turn', 1, [2], 77)]);
  const key = compileRestrictions(syn.lineage, data, PROV);
  assert.deepEqual(key.rules[0][6], [0, 2]);
});

test('compile determinism: input order and repetition do not change the output', () => {
  const ways: W[] = [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 3] }, { id: 3, nodes: [2, 4] }];
  const rels = [rel(3, 'no_left_turn', 1, [2], 2), rel(1, 'only_left_turn', 1, [2], 3), rel(2, 'no_u_turn', 1, [2], 1), rel(5, 'no_left_turn', null, [2], 1)];
  const fwd = JSON.stringify(compile(ways, rels).key);
  assert.equal(JSON.stringify(compile(ways, rels).key), fwd);
  const data = parseRestrictionData({ elements: [...rels.slice().reverse().map((r) => ({ type: 'relation', ...r })), ...ways.map((w) => ({ type: 'way', id: w.id, nodes: w.nodes, tags: {} })), { type: 'node', id: 2, lat: 0, lon: 0 }] }); // parsed data checks node members, so the via node must be present
  assert.equal(JSON.stringify(compileRestrictions(synth(ways).lineage, data, PROV)), fwd);
});

// ------------------------------------------------------------------------------------------------------------
// Read-only checker
// ------------------------------------------------------------------------------------------------------------
test('checker: schema, arc range, continuity, one-way legality, duplicates and unknown version', () => {
  const ways: W[] = [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 3] }, { id: 3, nodes: [3, 4], oneway: true }, { id: 4, nodes: [2, 6] }];
  const { key, syn } = compile(ways, [rel(1000, 'no_left_turn', 1, [2], 2)]);
  const clone = () => JSON.parse(JSON.stringify(key)) as RestrictionsKey;
  const run = (k: unknown) => checkRestrictions(pseudoGraph(syn, k));
  assert.equal(run(key).errors.length, 0);
  const rule = (k: RestrictionsKey) => k.rules[0];
  let k = clone(); rule(k)[6] = [0, 999]; assert.ok(run(k).errors.some((e) => /out of range/.test(e)));
  k = clone(); rule(k)[6] = [0, 4]; assert.ok(run(k).errors.some((e) => /not continuous/.test(e)));
  k = clone(); rule(k)[6] = [4, 5]; assert.ok(run(k).errors.some((e) => /against one-way/.test(e)));
  k = clone(); k.rules.push(JSON.parse(JSON.stringify(k.rules[0]))); assert.ok(run(k).errors.some((e) => /duplicate relation id/.test(e)));
  k = clone(); (k.rules[0] as any).length = 3; assert.ok(run(k).errors.some((e) => /expected 7 fields/.test(e)));
  k = clone(); k.counts.supported = 5; assert.ok(run(k).errors.some((e) => /counts\.supported/.test(e)));
  k = clone(); k.excluded.push([1, 'restriction', 'x', 'bogus']); assert.ok(run(k).errors.some((e) => /unknown reason code/.test(e)));
  // unknown version: reported, no throw
  const v2 = run({ ...key, v: 2 });
  assert.ok(v2.errors.some((e) => /unsupported restrictions\.v 2/.test(e)));
  for (const junk of [5, null, 'x', [], { v: 1 }]) assert.doesNotThrow(() => run(junk));
  assert.ok(run(5).errors.length > 0);
});

// ------------------------------------------------------------------------------------------------------------
// Real graph
// ------------------------------------------------------------------------------------------------------------
const DATA = 'public/data/kuching';
const driveText = readFileSync(`${DATA}/drive-graph.json`, 'utf8');
const driveFile = JSON.parse(driveText) as GraphFile & { restrictions?: RestrictionsKey };
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

test('real graph: with `restrictions` deleted and re-serialised like build-graph, drive-graph.json hashes to the V8.6 hash', () => {
  assert.ok(driveFile.restrictions, 'drive-graph.json carries the restrictions key');
  assert.equal(Object.keys(driveFile).pop(), 'restrictions', 'serialised last');
  const copy = JSON.parse(driveText) as GraphFile & { restrictions?: unknown };
  delete copy.restrictions;
  assert.equal(sha(JSON.stringify(copy)), 'be39a7329951c99e8768b4c856c2e9d9503f8f18cb773e5df49970e4ff04a398');
  assert.equal(copy.v, 1);
});

test('real graph: the restrictions key validates, with the audited counts', () => {
  const rep = checkRestrictions(driveFile);
  assert.deepEqual(rep.errors, []);
  const c = driveFile.restrictions!.counts;
  assert.deepEqual([c.relations, c.supported, c.excluded, c.malformed, c.unmapped], [367, 338, 1, 13, 15]);
  assert.deepEqual(rep.byKind, { node: 248, way1: 55, way2: 35, wayMore: 0 });
  assert.deepEqual(rep.status.excluded, [19749012]);
});

test('real graph without the key still validates as "no restrictions"', () => {
  const copy = JSON.parse(driveText) as GraphFile & { restrictions?: unknown };
  delete copy.restrictions;
  const rep = checkRestrictions(copy);
  assert.deepEqual(rep.errors, []);
  assert.equal(rep.present, false);
  assert.ok(rep.info.some((i) => /no restrictions/.test(i)));
});

test('compatibility: the Router loader ignores `restrictions` (source check + behaviour)', () => {
  const src = readFileSync('src/ui/Router.ts', 'utf8');
  assert.ok(!/restrictions/i.test(src), 'Router.ts never mentions restrictions: its constructor reads only named GraphFile fields');
  const withKey = new RouteGraph(driveFile);
  const junk = new RouteGraph({ ...driveFile, restrictions: 'garbage' } as unknown as GraphFile);
  const without = new RouteGraph((() => { const c = JSON.parse(driveText); delete c.restrictions; return c; })() as GraphFile);
  for (const g of [junk, without]) {
    assert.equal(g.nodeCount, withKey.nodeCount);
    assert.equal(g.edgeCount, withKey.edgeCount);
  }
});

test('the 5 GPS destinations from CAR_START route identically with and without the restrictions key', () => {
  const landmarks = JSON.parse(readFileSync(`${DATA}/landmarks.json`, 'utf8')) as { id: string; x: number; z: number }[];
  const stripped = JSON.parse(driveText) as { restrictions?: unknown };
  delete stripped.restrictions;
  const a = new RouteGraph(driveFile);
  const b = new RouteGraph(stripped as GraphFile);
  const heading: [number, number] = [Math.sin(CAR_START.heading), Math.cos(CAR_START.heading)];
  assert.equal(GPS_DESTINATIONS.length, 5);
  for (const id of GPS_DESTINATIONS) {
    const lm = landmarks.find((l) => l.id === id)!;
    assert.ok(lm, id);
    const run = (g: RouteGraph) => g.route(CAR_START.x, CAR_START.z, lm.x, lm.z, { maxSnapStart: 40, maxSnap: 400, endEdge: (e) => isStoppingEdge(g, e), heading });
    const ra = run(a), rb = run(b);
    assert.ok(ra, `route to ${id}`);
    assert.deepEqual(ra, rb, `route to ${id} changed`);
  }
});

// ------------------------------------------------------------------------------------------------------------
// G1 fix round: one regression test per reviewed defect (each failed on the previous code)
// ------------------------------------------------------------------------------------------------------------
/** Pseudo graph: e0 n0->n1, e1 n1->n2, e2 n1->n3, e3 n3->n4, all two-way. Arc 2e = forward, 2e+1 = reverse. */
const FOUR_EDGES = [0, 1, 0, 0, -1, 0, 1, 2, 0, 0, -1, 0, 1, 3, 0, 0, -1, 0, 3, 4, 0, 0, -1, 0];
function mkKey(values: string[], rules: unknown[][], excluded: unknown[][] = [], byReason: Record<string, number> = {}) {
  const counts = { relations: rules.length + excluded.length, supported: rules.length, excluded: 0, malformed: 0, unmapped: 0, byReason };
  for (const x of excluded) counts[REASON_STATUS_FOR_TEST[x[3] as string] ?? 'excluded']++;
  return { v: 1, provenance: PROV, values, rules, excluded, counts };
}
const REASON_STATUS_FOR_TEST: Record<string, 'excluded' | 'malformed' | 'unmapped'> = { oneway_contradiction: 'excluded', disconnected: 'malformed' };
const checkFour = (key: unknown, ways?: Record<string, number>) => checkRestrictions({ edges: FOUR_EDGES, nodes: new Array(10).fill(0), ways, restrictions: key });

test('D1: a one-way duplicate way is aliased only on its own directed occurrence, never on the kept way\'s reverse segment', () => {
  // way 7 is one-way with surviving segments 1->2 (edge 0) and 2->1 (edge 1); way 8 (one-way 1->2) was deduplicated onto 7's 1->2.
  const lineage: Lineage = {
    edges: [{ nodes: [1, 2], ways: [7], oneway: true }, { nodes: [2, 1], ways: [7], oneway: true }, { nodes: [1, 5], ways: [9], oneway: false }],
    alias: [{ way: 8, keptWay: 7, a: 1, b: 2, oneway: true }],
  };
  const ways: W[] = [{ id: 7, nodes: [1, 2, 1] }, { id: 8, nodes: [1, 2] }, { id: 9, nodes: [1, 5] }];
  // arriving at node 1 on way 8 means driving 2->1 on way 8, which is illegal: must be excluded, not compiled to [2,4]
  const bad = compileRestrictions(lineage, dataOf(ways, [rel(500, 'no_left_turn', 8, [1], 9)]), PROV);
  assert.deepEqual(bad.rules, []);
  assert.deepEqual(reasons(bad), { 500: 'oneway_contradiction' });
  // leaving node 1 on way 8 (1->2) is its own occurrence and maps to edge 0 forward (arc 0)
  const ok = compileRestrictions(lineage, dataOf(ways, [rel(501, 'no_left_turn', 9, [1], 8)]), PROV);
  assert.deepEqual(ok.rules.map((r) => r[6]), [[5, 0]]);
});

test('D2: only_* semantics - (a) contradictory = error, (b) unreachable = warning, (c) incorrectly compiled = error', () => {
  const V = ['only_straight_on', 'only_left_turn', 'no_left_turn'];
  // (b) [0,2] requires exit 2 after arc 0; a no_* rule [0,4,6] leaves that obligation at the first decision point
  // (R2 semantics: if that second rule were an only_* the two obligations would contradict, see R2-D2a)
  const b = checkFour(mkKey(V, [[1, 0, 0, 10, 11, 1, [0, 2]], [2, 2, 1, 10, 13, [12], [0, 4, 6]]]));
  assert.deepEqual(b.errors, []);
  assert.equal(b.warnings.length, 1);
  assert.match(b.warnings[0], /relation 2 can never apply: after arcs \[0\] only_\* relation 1 requires arc 2, relation 2 takes arc 4/);
  // a no_* that bans a required intermediate prefix: R3 grades this an ERROR (round 2 graded it a warning; that was
  // inconsistent: every step of an only_* path is mandatory, so a ban on it is a contradiction)
  const b2 = checkFour(mkKey(V, [[3, 2, 0, 10, 12, 1, [0, 4]], [2, 1, 1, 10, 13, [12], [0, 4, 6]]]));
  assert.match(b2.errors.join('\n'), /relation 3 \(no_left_turn\) bans a step that only_\* relation 2 requires/);
  // consistent only_* chain: no warning
  const fine = checkFour(mkKey(V, [[1, 0, 0, 10, 12, 1, [0, 4]], [2, 1, 1, 10, 13, [12], [0, 4, 6]]]));
  assert.deepEqual([fine.errors, fine.warnings], [[], []]);
  // (a) contradictory, same prefix and different exits; and a no_* banning the required exit
  const a = checkFour(mkKey(V, [[1, 0, 0, 10, 11, 1, [0, 2]], [2, 1, 0, 10, 12, 1, [0, 4]]]));
  assert.match(a.errors.join('\n'), /conflicting only_\* obligations/);
  const a2 = checkFour(mkKey(V, [[1, 0, 0, 10, 11, 1, [0, 2]], [2, 2, 0, 10, 11, 1, [0, 2]]]));
  assert.match(a2.errors.join('\n'), /identical arcs \[0,2\] but contradict each other/); // R4-M4 wording
  // (c) wrong member ids / arc count against the graph: a bridge edge carries its single OSM way id
  const c = checkFour(mkKey(V, [[1, 0, 0, 10, 11, 1, [0, 2]]]), { 0: 99 });
  assert.match(c.errors.join('\n'), /from way 10 != OSM way 99 of bridge edge 0/);
  const c2 = checkFour(mkKey(V, [[1, 0, 0, 10, 11, 1, [0, 4, 6]]]));
  assert.match(c2.errors.join('\n'), /via-node rule must have exactly 2 arcs/);
});

test('D3: extract, restriction meta, road cache and graph must share one date pin', async () => {
  const { checkDatePins } = await import('../../tools/generate-world/compile-restrictions.ts');
  const T = '2026-11-14T16:38:21Z';
  assert.deepEqual(checkDatePins({ extract: T, meta: T, road: T, graph: T }), []);
  assert.deepEqual(checkDatePins({ extract: T, meta: T, road: T }), []);
  const newer = '2026-11-15T00:00:00Z';
  assert.match(checkDatePins({ extract: T, meta: T, road: newer })[0], /extract datePin .* != road cache osmBaseTimestamp/);
  assert.equal(checkDatePins({ extract: T, meta: newer, road: T }).length, 1);
  assert.equal(checkDatePins({ extract: T, meta: T, road: T, graph: newer }).length, 1);
  assert.match(checkDatePins({ meta: T, road: T })[0], /extract datePin .* is missing/);
  assert.match(checkDatePins({ extract: 'yesterday', meta: T, road: T })[0], /not a timestamp/);
  assert.match(checkDatePins({ extract: T, meta: T })[0], /road cache osmBaseTimestamp .* is missing/);
});

test('D4: unknown member roles and way members absent from the extract are per-relation malformed codes, not a TypeError', () => {
  const lineage: Lineage = { edges: [{ nodes: [10, 2], ways: [1], oneway: false }, { nodes: [2, 3], ways: [2], oneway: false }], alias: [] };
  const ways: W[] = [{ id: 1, nodes: [10, 2] }, { id: 2, nodes: [2, 3] }];
  const hint = { type: 'way', ref: 99, role: 'location_hint' };
  const r600 = rel(600, 'no_left_turn', 1, [2], 2);
  r600.members.push(hint);
  const r601 = rel(601, 'no_left_turn', 1, [2], 2);
  r601.members.push({ type: 'way', ref: 99, role: 'via' }); // valid role, way 99 is in the road cache but not in the extract
  const r602 = rel(602, 'no_left_turn', 1, [2], 2);
  const cache = new Map<number, number[]>([[1, [10, 2]], [2, [2, 3]], [99, [7, 8]]]);
  let key!: RestrictionsKey;
  assert.doesNotThrow(() => { key = compileRestrictions(lineage, dataOf(ways, [r600, r601, r602]), PROV, cache); });
  assert.deepEqual(reasons(key), { 600: 'malformed_unknown_role', 601: 'malformed_missing_member' });
  assert.deepEqual(key.rules.map((r) => r[0]), [602]);
});

test('D5: own-property reason lookup, supported values, byReason histogram, value-string duplicates', () => {
  const V = ['no_left_turn'];
  // reason "constructor" is an error, never a throw
  const ex = mkKey(V, [], [[1, 'restriction', 'no_left_turn', 'constructor']], { constructor: 1 });
  let rep!: ReturnType<typeof checkFour>;
  assert.doesNotThrow(() => { rep = checkFour(ex); });
  assert.match(rep.errors.join('\n'), /unknown reason code constructor/);
  for (const bad of ['toString', '__proto__', 'hasOwnProperty']) assert.doesNotThrow(() => checkFour(mkKey(V, [], [[1, 'restriction', 'x', bad]], { [bad]: 1 })));
  // a value the compiler cannot emit
  assert.match(checkFour(mkKey(['garbage'], [[1, 0, 0, 10, 11, 1, [0, 2]]])).errors.join('\n'), /unsupported restriction value "garbage"/);
  // counts.byReason must equal the histogram of the excluded reasons
  const hist = mkKey(V, [], [[1, 'restriction', 'no_left_turn', 'disconnected']], { disconnected: 1 });
  assert.deepEqual(checkFour(hist).errors, []);
  hist.counts.byReason = { bogus: 999 };
  assert.match(checkFour(hist).errors.join('\n'), /counts\.byReason/);
  // the same value written under two table indexes is still a duplicate
  const dup = checkFour(mkKey(['no_left_turn', 'no_left_turn'], [[1, 0, 0, 10, 11, 1, [0, 2]], [2, 1, 0, 10, 11, 1, [0, 2]]]));
  // R4-M4: identical no_* rules are redundant, not an error: one warning on the higher id
  assert.deepEqual(dup.errors, ['values holds duplicate entries']);
  assert.deepEqual(dup.warnings, ['relation 2: duplicate of relation 1 (identical arcs [0,2])']);
});

// ------------------------------------------------------------------------------------------------------------
// G1 fix round 2: R2-<id> regression tests
// ------------------------------------------------------------------------------------------------------------
/** e0 n0->n1, e1 n1->n2, e2 n1->n4, e3 n2->n3, e4 n4->n5, e5 n2->n6 (all two-way): arcs 0,2,4,6,8,10 forward; 1,3,.. reverse. */
const SIX_PAIRS = [[0, 1], [1, 2], [1, 4], [2, 3], [4, 5], [2, 6]];
const SIX = SIX_PAIRS.flatMap(([a, b]) => [a, b, 0, 0, -1, 0]);
const VALS = ['only_straight_on', 'no_left_turn', 'no_u_turn'];
const R = (id: number, value: number, arcs: number[]) => [id, value, arcs.length === 2 ? 0 : 1, 10, 11, arcs.length === 2 ? 1 : [12], arcs];
const checkSix = (rules: unknown[][]) => checkRestrictions({ edges: SIX, nodes: new Array(14).fill(0), restrictions: mkKey(VALS, rules) });

test('R2-D2a: only_* obligations are checked at every decision point, with reachability decided first', () => {
  // only [0,2,6] vs only [0,4,8]: both active after arc 0 -> contradictory ERROR
  assert.match(checkSix([R(1, 0, [0, 2, 6]), R(2, 0, [0, 4, 8])]).errors.join('\n'), /conflicting only_\* obligations between relation 1 and relation 2: after arcs \[0\]/); // (R5: pair heading, lower id first)
  // only [0,2,6] vs no [2,6]: the only_* requires a banned step -> ERROR
  assert.match(checkSix([R(1, 0, [0, 2, 6]), R(3, 1, [2, 6])]).errors.join('\n'), /relation 3 \(no_left_turn\) bans the exit that only_\* relation 1 requires/);
  // only [0,2,6] vs no_u_turn [0,1]: already forbidden by the obligation -> no error
  const uturn = checkSix([R(1, 0, [0, 2, 6]), R(4, 2, [0, 1])]);
  assert.deepEqual(uturn.errors, []);
  assert.deepEqual(uturn.warnings, ['relation 4 can never apply: after arcs [0] only_* relation 1 requires arc 2, relation 4 takes arc 1']);
  // no [0,2] + only [0,2,6] + only [0,2,10]: R3 grades both only_* rules as ERRORS (a ban on a mandatory step); round 2
  // graded them as warnings, which was an inconsistency in the brief
  const u = checkSix([R(5, 1, [0, 2]), R(1, 0, [0, 2, 6]), R(2, 0, [0, 2, 10])]);
  assert.equal(u.errors.length, 2);
  assert.match(u.errors[0], /relation 5 \(no_left_turn\) bans a step that only_\* relation 1 requires/);
  assert.match(u.errors[1], /relation 5 \(no_left_turn\) bans a step that only_\* relation 2 requires/);
  // the obligation triggers at ANY offset: only [2,6] vs a rule that takes arc 2 then 10
  const off = checkSix([R(1, 0, [2, 6]), R(2, 1, [0, 2, 10])]);
  assert.deepEqual(off.errors, []);
  assert.match(off.warnings.join('\n'), /relation 2 can never apply: after arcs \[2\] only_\* relation 1 requires arc 6, relation 2 takes arc 10/);
  assert.match(checkSix([R(1, 0, [2, 6]), R(2, 0, [0, 2, 10])]).errors.join('\n'), /conflicting only_\* obligations between relation 1 and relation 2: after arcs \[2\]/);
  // any rule containing a full no_* sequence at any offset can never apply
  const c = checkSix([R(1, 1, [2, 6]), R(2, 1, [0, 2, 6])]);
  assert.deepEqual(c.errors, []);
  assert.match(c.warnings.join('\n'), /relation 2 can never apply: its arcs contain the full no_\* sequence of relation 1/);
  // a no_* that diverges from an only_* is redundant: one warning, no error
  const ok = checkSix([R(1, 0, [0, 2]), R(2, 1, [0, 4])]);
  assert.deepEqual([ok.errors, ok.warnings.length], [[], 1]);
});

test('R2-D2b: verifyMembers catches wrong from/to/via way ids and junction nodes at build time', async () => {
  const { verifyMembers } = await import('../../tools/generate-world/compile-restrictions.ts');
  const ways: W[] = [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 3] }, { id: 3, nodes: [3, 4] }, { id: 4, nodes: [2, 9] }, { id: 5, nodes: [2, 8] }];
  const syn = synth(ways);
  const srcData = dataOf(ways, [rel(10, 'no_left_turn', 1, [viaWay(2)], 3), rel(11, 'no_left_turn', 1, [2], 4)]);
  const key = compileRestrictions(syn.lineage, srcData, PROV);
  assert.equal(key.counts.supported, 2, JSON.stringify(key.excluded));
  assert.deepEqual(verifyMembers(key, syn.lineage, srcData), []);
  const mut = (f: (r: any[]) => void, i = 0) => { const k = JSON.parse(JSON.stringify(key)) as RestrictionsKey; f(k.rules[i] as any[]); return verifyMembers(k, syn.lineage, srcData); };
  // (R4-M2: the reference is the SOURCE relation, so a tuple that disagrees with it is reported as differing from the relation)
  assert.match(mut((r) => { r[3] = 999999999; }).join('\n'), /from way 999999999 differs from the relation's from member 1/);
  assert.match(mut((r) => { r[4] = 999999999; }).join('\n'), /to way 999999999 differs from the relation's to member 3/);
  assert.match(mut((r) => { r[5] = [77]; }).join('\n'), /via \[77\] differs from the relation's via members \[2\]/);
  assert.match(mut((r) => { r[5] = 7; }, 1).join('\n'), /via 7 differs from the relation's via members 2/);
  // a middle arc whose lineage way matches only the from way
  const lin2: Lineage = { edges: syn.lineage.edges.map((e) => ({ ...e, ways: e.ways.slice() })), alias: [] };
  lin2.edges[syn.edgeOf.get(2)!].ways = [1];
  assert.match(verifyMembers(key, lin2, srcData).join('\n'), /do not follow the member path/);
});

test('R2-D3: compareDatePins compares every available pin; absent differs from present-but-empty', async () => {
  const { compareDatePins } = await import('../../tools/generate-world/compile-restrictions.ts');
  const T = '2026-11-14T16:38:21Z', N = '2026-11-15T00:00:00Z';
  const P = (value?: unknown) => ({ present: true, value });
  const A = { present: false };
  assert.deepEqual(compareDatePins({ extract: P(T), meta: P(T), road: P(T), graph: P(T) }).errors, []);
  // extract Nov 15, meta and graph Nov 14, road meta absent -> error
  assert.match(compareDatePins({ extract: P(N), meta: P(T), road: A, graph: P(T) }).errors.join('\n'), /extract datePin .* 2026-11-15.* != restriction meta datePin/);
  // road meta file present but `{}` -> error, not "not found"
  const empty = compareDatePins({ extract: P(T), meta: P(T), road: P(undefined), graph: P(T) });
  assert.match(empty.errors.join('\n'), /kuching\.meta\.json\): file present but the field is missing/);
  assert.equal(empty.notes.length, 0);
  // restriction meta absent must not hide extract-vs-graph or road-vs-graph mismatches
  const pairs = compareDatePins({ extract: P(N), meta: A, road: P(T), graph: P(T) });
  assert.equal(pairs.errors.length, 2); // extract vs road and extract vs graph (road vs graph agree)
  assert.match(pairs.errors[0], /extract datePin .* != road cache osmBaseTimestamp/);
  assert.match(pairs.errors[1], /extract datePin .* != graph restrictions\.provenance\.datePin/);
  assert.match(pairs.notes.join('\n'), /restriction meta datePin .*: not available/);
  const rg = compareDatePins({ extract: A, meta: A, road: P(N), graph: P(T) });
  assert.equal(rg.errors.length, 1);
  assert.match(rg.errors[0], /road cache osmBaseTimestamp .* != graph restrictions\.provenance\.datePin/);
  // everything absent except the graph pin: nothing to compare, one note per absent pin
  const solo = compareDatePins({ extract: A, meta: A, road: A, graph: P(T) });
  assert.deepEqual(solo.errors, []);
  assert.deepEqual(solo.notes.map((n) => n.split(' ')[0]), ['extract', 'restriction', 'road']);
  assert.match(compareDatePins({ extract: P(5), meta: P(T), road: P(T), graph: P(T) }).errors[0], /not a timestamp/);
});

test('R2-D4: a null / malformed member and a via node missing from the extract are per-relation diagnostics', () => {
  const lineage: Lineage = { edges: [{ nodes: [10, 2], ways: [1], oneway: false }, { nodes: [2, 3], ways: [2], oneway: false }], alias: [] };
  const ways: W[] = [{ id: 1, nodes: [10, 2] }, { id: 2, nodes: [2, 3] }];
  const nullMember = rel(700, 'no_left_turn', 1, [2], 2);
  nullMember.members.push(null as any);
  const badRef = rel(701, 'no_left_turn', 1, [2], 2);
  badRef.members.push({ type: 'way', ref: 'x' as any, role: 'via' });
  const noNode = rel(702, 'no_left_turn', 1, [2], 2);
  const data = dataOf(ways, [nullMember, badRef, noNode]);
  data.nodes = new Set([10, 3]); // node 2 is missing from the extract
  let key!: RestrictionsKey;
  assert.doesNotThrow(() => { key = compileRestrictions(lineage, data, PROV); });
  assert.deepEqual(reasons(key), { 700: 'malformed_member_shape', 701: 'malformed_member_shape', 702: 'malformed_missing_member' });
  data.nodes.add(2);
  key = compileRestrictions(lineage, data, PROV);
  assert.deepEqual(key.rules.map((r) => r[0]), [702]); // the well-formed relation compiles once its node exists
  assert.deepEqual(reasons(key), { 700: 'malformed_member_shape', 701: 'malformed_member_shape' });
  assert.equal(parseRestrictionData({ elements: [{ type: 'node', id: 5, lat: 0, lon: 0 }] }).nodes!.has(5), true);
});

test('R2-D5: a non-string or unsupported value is reported and the rule skipped, never a throw', () => {
  const bad = mkKey([{ toString: null } as unknown as string], [[1, 0, 0, 10, 11, 1, [0, 2]]]);
  let rep!: ReturnType<typeof checkFour>;
  assert.doesNotThrow(() => { rep = checkFour(bad); });
  assert.match(rep.errors.join('\n'), /values must all be strings/);
  assert.match(rep.errors.join('\n'), /is not a supported restriction value/);
  assert.deepEqual(rep.byValue, {}); // the invalid rule is not counted
  // R3-E: null and number entries are reported per rule, stay out of byValue and out of the obligation analysis
  const mixed = checkFour(mkKey([null as unknown as string, 7 as unknown as string, 'only_straight_on'], [[1, 0, 0, 10, 11, 1, [0, 2]], [2, 1, 0, 10, 11, 1, [0, 4]], [3, 2, 0, 10, 12, 1, [0, 2]]]));
  assert.equal(mixed.errors.filter((e) => /relation 1\): value null is not a supported restriction value/.test(e)).length, 1);
  assert.equal(mixed.errors.filter((e) => /relation 2\): value 7 is not a supported restriction value/.test(e)).length, 1);
  assert.deepEqual(mixed.byValue, { only_straight_on: 1 });
  assert.ok(!mixed.errors.some((e) => /conflicting|bans/.test(e)), 'invalid rules take no part in obligation analysis');
  assert.deepEqual(mixed.warnings, []);
});

// ------------------------------------------------------------------------------------------------------------
// G1 fix round 3: R3-<id> regression tests
// ------------------------------------------------------------------------------------------------------------
const dataWith = (ways: W[]): RestrictionData => dataOf(ways, []);
const ruleOf = (id: number, from: number, to: number, via: number | number[], arcs: number[]): RestrictionsKey['rules'][number] =>
  [id, 0, Array.isArray(via) ? 1 : 0, from, to, via, arcs];
/** The SOURCE relation a hand-written rule tuple is verified against (R4-M2). */
const srcOf = (r: ReturnType<typeof ruleOf>) => rel(r[0], 'no_left_turn', r[3], Array.isArray(r[5]) ? r[5].map(viaWay) : [r[5]], r[4]);
/** verifyMembers on hand-written tuples; `src` (default: the same tuples) are the relations in the extract. */
const verOn = (rules: ReturnType<typeof ruleOf>[], lin: Lineage, data: RestrictionData, src: ReturnType<typeof ruleOf>[] = rules) =>
  verifyMembersFn({ rules, values: ['no_left_turn'], excluded: [] }, lin, { ...data, relations: src.map(srcOf) });

test('R3-A: verifyMembers is segment-exact (Codex false negatives must error)', async () => {
  const { verifyMembers } = await import('../../tools/generate-world/compile-restrictions.ts');
  // approach edge 0->1->2 carries ways [8,10]; way 9 also spans 1->2 as the dedup alias candidate; to way 11 leaves node 2
  const edges: Lineage['edges'] = [{ nodes: [0, 1, 2], ways: [8, 10], oneway: false }, { nodes: [2, 3], ways: [11], oneway: false }];
  const data = dataWith([{ id: 8, nodes: [0, 1] }, { id: 9, nodes: [1, 2] }, { id: 10, nodes: [1, 2] }, { id: 11, nodes: [2, 3] }]);
  const run = (rule: ReturnType<typeof ruleOf>, alias: Lineage['alias'] = []) => verOn([rule], { edges, alias }, data);
  assert.deepEqual(run(ruleOf(1, 10, 11, 2, [0, 2])), []); // the correct rule
  const swapped = ruleOf(1, 9, 11, 2, [0, 2]); // from way swapped to 9, which is NOT what the lineage carries on 1->2
  assert.match(run(swapped).join('\n'), /do not follow the member path/);
  // alias of 9 on the wrong node pair (0->1), and on an unrelated 7->8 segment: still errors
  assert.match(run(swapped, [{ way: 9, keptWay: 10, a: 0, b: 1 }]).join('\n'), /do not follow the member path/);
  assert.match(run(swapped, [{ way: 9, keptWay: 7, a: 7, b: 8 }]).join('\n'), /do not follow the member path/);
  // alias on exactly 1->2 passes; a one-way alias must keep its direction; a two-way alias may be used in either
  assert.deepEqual(run(swapped, [{ way: 9, keptWay: 10, a: 1, b: 2, oneway: true }]), []);
  assert.match(run(swapped, [{ way: 9, keptWay: 10, a: 2, b: 1, oneway: true }]).join('\n'), /do not follow the member path/);
  assert.deepEqual(run(swapped, [{ way: 9, keptWay: 10, a: 2, b: 1 }]), []);
  // contracted middle arc carrying ways [2,3] (1->2 on way 2, 2->3 on way 3): via list [2,3] fine, [3,2] must error
  const edges2: Lineage['edges'] = [{ nodes: [0, 1], ways: [1], oneway: false }, { nodes: [1, 2, 3], ways: [2, 3], oneway: false }, { nodes: [3, 4], ways: [4], oneway: false }];
  const data2 = dataWith([{ id: 1, nodes: [0, 1] }, { id: 2, nodes: [1, 2] }, { id: 3, nodes: [2, 3] }, { id: 4, nodes: [3, 4] }]);
  const run2 = (via: number[]) => verOn([ruleOf(2, 1, 4, via, [0, 2, 4])], { edges: edges2, alias: [] }, data2);
  assert.deepEqual(run2([2, 3]), []);
  assert.ok(run2([3, 2]).length > 0);
});

test('R3-A: verifyMembers accepts valid aliases scoped to their node pair, forward and reverse (Codex false positives)', async () => {
  const { verifyMembers } = await import('../../tools/generate-world/compile-restrictions.ts');
  // kept way 9 covers 1->2->3->4; alias via way 2 covers 1->2->3, alias via way 3 covers 3->4
  const lineage: Lineage = {
    edges: [
      { nodes: [0, 1], ways: [1], oneway: false }, { nodes: [1, 2, 3], ways: [9, 9], oneway: false },
      { nodes: [3, 4], ways: [9], oneway: false }, { nodes: [4, 5], ways: [4], oneway: false },
    ],
    alias: [{ way: 2, keptWay: 9, a: 1, b: 2 }, { way: 2, keptWay: 9, a: 2, b: 3 }, { way: 3, keptWay: 9, a: 3, b: 4 }],
  };
  const ways: W[] = [{ id: 1, nodes: [0, 1] }, { id: 2, nodes: [1, 2, 3] }, { id: 3, nodes: [3, 4] }, { id: 4, nodes: [4, 5] }, { id: 9, nodes: [1, 2, 3, 4] }];
  const data = dataOf(ways, [rel(1, 'no_left_turn', 1, [viaWay(2), viaWay(3)], 4), rel(2, 'no_left_turn', 4, [viaWay(3), viaWay(2)], 1)]);
  const key = compileRestrictions(lineage, data, PROV);
  assert.deepEqual(key.rules.map((r) => r[6]), [[0, 2, 4, 6], [7, 5, 3, 1]], JSON.stringify(key.excluded));
  assert.deepEqual(verifyMembers(key, lineage, data), []);
  // the same arcs with the via order swapped do not follow the member path
  assert.match(verOn([ruleOf(3, 1, 4, [3, 2], [0, 2, 4, 6])], lineage, data).join('\n'), /cannot derive the member path/);
});

/** e0 n0>n1, e1 n1>n2, e2 n1>n3, e3 n2>n4, e4 n3>n5, e5 n2>n6, e6 n4>n7, e7 n4>n8 (all two-way). */
const BIG = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [2, 6], [4, 7], [4, 8]].flatMap(([a, b]) => [a, b, 0, 0, -1, 0]);
const checkOn = (edges: number[], rules: unknown[][]) => checkRestrictions({ edges, nodes: new Array(20).fill(0), restrictions: mkKey(VALS, rules) });

test('R3-B: one reachability walk grades only the first block of each path', () => {
  // Codex: only [0,2,6,12] + no [2,6] + only [6,14] -> exactly ONE error (the ban); the 12-vs-14 decision is unreachable
  const a = checkOn(BIG, [R(1, 0, [0, 2, 6, 12]), R(3, 1, [2, 6]), R(2, 0, [6, 14])]);
  assert.equal(a.errors.length, 1, a.errors.join('\n'));
  assert.match(a.errors[0], /relation 3 \(no_left_turn\) bans a step that only_\* relation 1 requires \(step 2, arc 6/);
  assert.deepEqual(a.warnings, []);
  // an earlier obligation already blocked the path: only [0,2], only [0,4,5], only [4,8] -> ONE error (1 vs 2)
  const b = checkOn(BIG, [R(1, 0, [0, 2]), R(2, 0, [0, 4, 5]), R(3, 0, [4, 8])]);
  assert.equal(b.errors.length, 1, b.errors.join('\n'));
  assert.match(b.errors[0], /conflicting only_\* obligations between relation 1 and relation 2: after arcs \[0\] only_\* relation 1 requires arc 2, relation 2 takes arc 4 \(step 1\)/); // canonical: lower id first (R4-M3, R5 heading)
  // a compiler-emitted only [0,2,0,4] re-triggers its own obligation at the second 0
  const loop = [[0, 1], [1, 0], [1, 2]].flatMap(([x, y]) => [x, y, 0, 0, -1, 0]);
  const c = checkOn(loop, [R(1, 0, [0, 2, 0, 4])]);
  assert.equal(c.errors.length, 1, c.errors.join('\n'));
  assert.match(c.errors[0], /only_\* relation 1 requires arc 2, relation 1 takes arc 4 \(step 3\)/);
  // a no_* prefix of an only_* is an ERROR for every only_* it blocks (round 2 graded it a warning)
  const d = checkOn(BIG, [R(5, 1, [0, 2]), R(1, 0, [0, 2, 6]), R(2, 0, [0, 2, 10])]);
  assert.equal(d.errors.length, 2);
  // a no_* blocked by an obligation is a redundant WARNING with the exact text
  const e = checkOn(BIG, [R(1, 0, [0, 2, 6]), R(4, 2, [0, 1])]);
  assert.deepEqual([e.errors, e.warnings], [[], ['relation 4 can never apply: after arcs [0] only_* relation 1 requires arc 2, relation 4 takes arc 1']]);
});

test('R3-C: date-pin errors do not depend on provenance.sha256', async () => {
  const { checkProvenanceInputs } = await import('../../tools/generate-world/compile-restrictions.ts');
  const T = '2026-11-14T16:38:21Z', N = '2026-11-15T00:00:00Z';
  const inp = { data: { present: true, sha256: 'abc', datePin: N }, meta: { present: true, json: { sha256: 'abc', datePin: T, osmBase: null, query: 'q' } }, road: { present: true, osmBaseTimestamp: T } };
  const r = checkProvenanceInputs({ datePin: T, osmBase: null, query: 'q' }, inp); // no provenance.sha256
  assert.ok(r.errors.some((e) => /provenance\.sha256 missing/.test(e)));
  assert.equal(r.errors.filter((e) => /date pin mismatch: extract datePin/.test(e)).length, 3, r.errors.join('\n')); // vs meta, road and graph
  const ok = checkProvenanceInputs({ sha256: 'abc', datePin: T, osmBase: null, query: 'q' }, { ...inp, data: { present: true, sha256: 'abc', datePin: T } });
  assert.deepEqual(ok.errors, []);
});

test('R3-D: the normaliser keeps malformed members, and the node index is required by compileRestrictions', async () => {
  const { normaliseOverpassElements } = await import('../../tools/generate-world/compile-restrictions.ts');
  const out = normaliseOverpassElements([
    { type: 'node', id: 3, lat: 1, lon: 2, user: 'x' },
    { type: 'relation', id: 2, version: 1, user: 'someone', uid: 5, changeset: 9, members: [null, 'junk', { type: 'way', ref: 1, role: 'from', extra: 1 }], tags: { type: 'restriction', restriction: 'no_left_turn', a: 'b' } },
    { type: 'relation', id: 2, members: [] }, // duplicate dropped
    { type: 'relation', id: 1, members: 'broken', tags: { type: 'restriction', restriction: 'no_left_turn' } },
    { type: 'way', id: 1, nodes: [3] },
    null,
  ]);
  assert.deepEqual(out.map((e) => `${e.type}${e.id}`), ['relation1', 'relation2', 'way1', 'node3']);
  assert.deepEqual(out[1].members, [null, 'junk', { type: 'way', ref: 1, role: 'from' }]);
  assert.equal(out[1].user, undefined);
  assert.equal(out[0].members, 'broken');
  // such a relation is classified, not thrown on
  const lin: Lineage = { edges: [], alias: [] };
  const key = compileRestrictions(lin, parseRestrictionData({ elements: out }), PROV);
  assert.deepEqual(reasons(key), { 1: 'malformed_member_shape', 2: 'malformed_member_shape' });
  // the node index is required
  const noNodes = { relations: [], ways: new Map() } as unknown as RestrictionData;
  assert.throws(() => compileRestrictions(lin, noNodes, PROV), /data\.nodes .* is required/);
});

// ------------------------------------------------------------------------------------------------------------
// G1 fix round 4: R4-<id> regression tests
// ------------------------------------------------------------------------------------------------------------
const perms = <T,>(a: T[]): T[][] => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
const THREE = [[0, 1], [1, 2], [1, 3], [1, 4]].flatMap(([a, b]) => [a, b, 0, 0, -1, 0]); // arcs 2, 4, 6 all leave the head of arc 0

test('R4-M2: verifyMembers verifies against the SOURCE relation, not the compiled tuple', () => {
  const ways: W[] = [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 3] }, { id: 3, nodes: [2, 4] }];
  const src = dataOf(ways, [rel(1, 'no_left_turn', 1, [2], 2), rel(2, 'no_right_turn', 1, [2], 3)]);
  const syn = synth(ways);
  const key = compileRestrictions(syn.lineage, src, PROV);
  assert.deepEqual(key.rules.map((r) => [r[0], r[6]]), [[1, [0, 2]], [2, [0, 4]]]);
  assert.deepEqual(verifyMembersFn(key, syn.lineage, src), []);
  const clone = () => JSON.parse(JSON.stringify(key)) as RestrictionsKey;
  // Codex: swap the payloads of the two compiled rules but keep their ids. Each payload matches its own lineage; both must error.
  const sw = clone();
  const [a, b] = [sw.rules[0], sw.rules[1]];
  sw.rules[0] = [a[0], ...b.slice(1)] as any;
  sw.rules[1] = [b[0], ...a.slice(1)] as any;
  const e = verifyMembersFn(sw, syn.lineage, src).join('\n');
  assert.match(e, /relation 1: compiled value "no_right_turn" != the relation's restriction "no_left_turn"/);
  assert.match(e, /relation 2: compiled value "no_left_turn" != the relation's restriction "no_right_turn"/);
  assert.match(e, /relation 1: to way 3 differs from the relation's to member 2/);
  assert.match(e, /relation 2: to way 2 differs from the relation's to member 3/);
  // a rule whose id is absent from the data
  const ghost = clone();
  ghost.rules[0][0] = 99;
  assert.match(verifyMembersFn(ghost, syn.lineage, src).join('\n'), /relation 99: appears in the key but not in the source data/);
  assert.match(verifyMembersFn(ghost, syn.lineage, src).join('\n'), /relation 1: is in the source data but in neither rules nor excluded/);
  // a correct path with the wrong value
  const wrong = clone();
  wrong.rules[0][1] = 1;
  assert.match(verifyMembersFn(wrong, syn.lineage, src).join('\n'), /relation 1: compiled value "no_right_turn" != the relation's restriction "no_left_turn"/);
  // wrong via kind
  const kind = clone();
  kind.rules[0][2] = 1;
  assert.match(verifyMembersFn(kind, syn.lineage, src).join('\n'), /relation 1: compiled via kind 1 != the relation's via kind 0/);
  // coverage: an id twice, and a relation that is nowhere
  const twice = clone();
  twice.rules.push(JSON.parse(JSON.stringify(twice.rules[0])));
  assert.match(verifyMembersFn(twice, syn.lineage, src).join('\n'), /relation 1: appears 2 times across rules and excluded/);
  const gone = clone();
  gone.rules.pop();
  assert.match(verifyMembersFn(gone, syn.lineage, src).join('\n'), /relation 2: is in the source data but in neither rules nor excluded/);
});

test('R4-M3: every blocker at the first blocked step is reported, once per unordered pair, in any input order', () => {
  const rules = [R(1, 0, [0, 2]), R(2, 0, [0, 4]), R(3, 0, [0, 6])];
  const ref = checkOn(THREE, rules);
  assert.equal(ref.errors.length, 3, ref.errors.join('\n'));
  for (const [x, y] of [[1, 2], [1, 3], [2, 3]]) assert.ok(ref.errors.some((m) => m.includes(`relation ${x} requires arc`) && m.includes(`relation ${y} takes arc`)), `pair ${x}-${y}`);
  for (const p of perms(rules)) assert.deepEqual(checkOn(THREE, p), ref, 'output must not depend on input order');
  // ban + obligation fixture: same output for all 6 orderings
  const mix = [R(1, 0, [0, 2, 6, 12]), R(3, 1, [2, 6]), R(2, 0, [6, 14])];
  const base = checkOn(BIG, mix);
  assert.equal(base.errors.length, 1);
  for (const p of perms(mix)) assert.deepEqual(checkOn(BIG, p), base);
  // a ban and an obligation at the same first blocked step are both reported
  const both = checkOn(BIG, [R(1, 0, [0, 2, 6]), R(3, 1, [2, 6]), R(2, 0, [0, 2, 10])]);
  assert.equal(both.errors.length, 2, both.errors.join('\n'));
  assert.match(both.errors.join('\n'), /relation 3 \(no_left_turn\) bans the exit that only_\* relation 1 requires/);
  assert.match(both.errors.join('\n'), /only_\* relation 1 requires arc 6, relation 2 takes arc 10/);
});

test('R4-M4: identical arc sequences are redundant (warning) or contradictory (error), never a refresh failure', () => {
  const V2 = ['no_left_turn', 'no_right_turn', 'only_straight_on'];
  const mk = (rules: unknown[][]) => checkFour(mkKey(V2, rules));
  const r = (id: number, v: number) => [id, v, 0, 10, 11, 1, [0, 2]];
  const warn = ['relation 2: duplicate of relation 1 (identical arcs [0,2])'];
  for (const order of [[r(1, 0), r(2, 0)], [r(2, 0), r(1, 0)]]) assert.deepEqual([mk(order).errors, mk(order).warnings], [[], warn], 'same label');
  for (const order of [[r(1, 0), r(2, 1)], [r(2, 1), r(1, 0)]]) assert.deepEqual([mk(order).errors, mk(order).warnings], [[], warn], 'different label');
  for (const order of [[r(1, 2), r(2, 2)], [r(2, 2), r(1, 2)]]) assert.deepEqual([mk(order).errors, mk(order).warnings], [[], warn], 'two only_*');
  // only_* vs no_* on the same arcs: contradiction
  for (const order of [[r(1, 2), r(2, 0)], [r(2, 0), r(1, 2)]]) {
    const m = mk(order);
    assert.equal(m.errors.length, 1);
    assert.match(m.errors[0], /relation 1 and relation 2 have identical arcs \[0,2\] but contradict each other: only_\* relation 1 requires what no_\* relation 2 \(no_left_turn\) bans/);
  }
  // the same relation id twice stays an error
  assert.ok(mk([r(1, 0), r(1, 0)]).errors.some((m) => /duplicate relation id/.test(m)));
});

test('R4-m: validator logic - pins compared without graph provenance, diagnostics once, shape predicate shared', () => {
  const T = '2026-11-14T16:38:21Z', N = '2026-11-15T00:00:00Z';
  const files = { data: { present: true, sha256: 'x', datePin: N }, meta: { present: true, json: { sha256: 'x', datePin: T, osmBase: null, query: 'q' } }, road: { present: true, osmBaseTimestamp: T } };
  const base = mkKey(VALS, []) as Record<string, unknown>;
  // (1) graph provenance deleted: the missing field AND the surviving mismatches are all reported
  const noProv = { ...base } as Record<string, unknown>;
  delete noProv.provenance;
  const v1 = validateRestrictionsGraph({ edges: FOUR_EDGES, nodes: new Array(10).fill(0), restrictions: noProv }, files);
  assert.ok(v1.errors.some((e) => /provenance missing or not an object/.test(e)));
  assert.ok(v1.errors.some((e) => /graph restrictions\.provenance\.datePin: file present but the field is missing/.test(e)));
  assert.ok(v1.errors.some((e) => /date pin mismatch: extract datePin .* 2026-11-15.* != restriction meta datePin/.test(e)));
  assert.ok(v1.errors.some((e) => /extract datePin .* 2026-11-15.* != road cache osmBaseTimestamp/.test(e)));
  // (2) a missing digest is printed exactly once
  const noDigest = { ...base, provenance: { ...PROV, sha256: undefined, datePin: T } };
  const v2 = validateRestrictionsGraph({ edges: FOUR_EDGES, nodes: new Array(10).fill(0), restrictions: noDigest }, { ...files, data: { present: true, sha256: 'x', datePin: T } });
  assert.equal(v2.errors.filter((e) => e === 'provenance.sha256 missing or not a string').length, 1, v2.errors.join('\n'));
  assert.equal(v2.errors.length, new Set(v2.errors).size);
  // (3) the compiler's member-shape predicate decides what --compare-ref reports
  const els = [
    { type: 'relation', id: 99, members: [null, 0, false, 'junk'] },
    { type: 'relation', id: 98, members: [{}, [], { type: 'way', ref: '7', role: 'from' }] },
    // 97 is structurally valid (R5: malformedRelationIds now uses the strict parser, so it needs from + via + to)
    { type: 'relation', id: 97, members: [{ type: 'way', ref: 7, role: 'from' }, { type: 'node', ref: 8, role: 'via' }, { type: 'way', ref: 9, role: 'to' }], tags: { type: 'restriction', restriction: 'no_left_turn' } },
    { type: 'relation', id: 96, members: 'x' },
    { type: 'way', id: 5, nodes: [] },
  ];
  assert.deepEqual(malformedRelationIds(els), [99, 98, 96]);
  assert.equal(isMemberShape({ type: 'way', ref: 7, role: 'from' }), true);
  for (const bad of [null, 0, '', {}, [], { type: 'way', ref: '7', role: 'from' }, { type: 'way', ref: 7.5, role: 'from' }]) assert.equal(isMemberShape(bad), false);
});

test('R4-M1: a via way starting and ending inside contracted edges compiles to [0,2,4] and verifies; a wrong via way does not', () => {
  // ways 10=[0,1], 20=[1,2,3,4,5], 30=[5,6]; edges 0>1>2, 2>3>4, 4>5>6 carry [10,20], [20,20], [20,30]. Nodes 1 and 5 are INTERIOR
  // to contracted edges (degree 2, no other drive edge), so no decision exists there: travelling arcs 0,2,4 is exactly
  // from-way 10, all of via-way 20, then to-way 30.
  const lin: Lineage = {
    edges: [{ nodes: [0, 1, 2], ways: [10, 20], oneway: false }, { nodes: [2, 3, 4], ways: [20, 20], oneway: false }, { nodes: [4, 5, 6], ways: [20, 30], oneway: false }],
    alias: [],
  };
  const ways: W[] = [{ id: 10, nodes: [0, 1] }, { id: 20, nodes: [1, 2, 3, 4, 5] }, { id: 30, nodes: [5, 6] }];
  const data = dataOf(ways, [rel(1, 'no_left_turn', 10, [viaWay(20)], 30)]);
  const key = compileRestrictions(lin, data, PROV);
  assert.deepEqual(key.rules.map((r) => r[6]), [[0, 2, 4]], JSON.stringify(key.excluded));
  assert.deepEqual(verifyMembersFn(key, lin, data), []);
  // negative: the via member swapped to a way that does not cover nodes 1..5 in order
  const bad = dataOf([...ways, { id: 21, nodes: [1, 3, 2, 4, 5] }], [rel(1, 'no_left_turn', 10, [viaWay(21)], 30)]);
  const k2 = JSON.parse(JSON.stringify(key)) as RestrictionsKey;
  k2.rules[0][5] = [21];
  assert.match(verifyMembersFn(k2, lin, bad).join('\n'), /do not follow the member path/);
});

// ------------------------------------------------------------------------------------------------------------
// G1 round 5: one strict member parser, used by the compiler AND the gate. R5-<topic> tests.
// ------------------------------------------------------------------------------------------------------------
const mem = (type: string, ref: number, role: string) => ({ type, ref, role });
const R5_WAYS: W[] = [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 3] }, { id: 3, nodes: [2, 4] }, { id: 4, nodes: [3, 5] }];
const relWith = (members: unknown, tags: Record<string, string> = { type: 'restriction', restriction: 'no_left_turn' }): RestrictionRel => ({ id: 7, tags, members: members as RelMember[] });

test('R5-parser: never throws and enforces role, type and cardinality (every code kept)', () => {
  const data = dataOf(R5_WAYS, []);
  const code = (rel: unknown) => { const p = parseRestrictionMembers(rel, data); return p.ok ? 'ok' : p.code; };
  const good = [mem('way', 1, 'from'), mem('node', 2, 'via'), mem('way', 2, 'to')];
  assert.deepEqual(parseRestrictionMembers(relWith(good), data), { ok: true, value: 'no_left_turn', viaKind: 0, from: 1, via: 2, to: 2 });
  assert.deepEqual(parseRestrictionMembers(relWith([mem('way', 1, 'from'), mem('way', 3, 'via'), mem('way', 4, 'via'), mem('way', 2, 'to')]), data), { ok: true, value: 'no_left_turn', viaKind: 1, from: 1, via: [3, 4], to: 2 });
  const cases: [string, unknown, string][] = [
    ['rel null', null, 'malformed_member_shape'], ['rel undefined', undefined, 'malformed_member_shape'], ['rel scalar', 5, 'malformed_member_shape'],
    ['members missing', relWith(undefined), 'malformed_member_shape'], ['members not an array', relWith('x'), 'malformed_member_shape'], ['members object', relWith({}), 'malformed_member_shape'],
    ['null member', relWith([...good, null]), 'malformed_member_shape'], ['scalar member', relWith([...good, 5]), 'malformed_member_shape'],
    ['{} member', relWith([...good, {}]), 'malformed_member_shape'], ['[] member', relWith([...good, []]), 'malformed_member_shape'],
    ['string ref', relWith([...good, { type: 'way', ref: '1', role: 'via' }]), 'malformed_member_shape'],
    ['unknown role', relWith([...good, mem('way', 1, 'location_hint')]), 'malformed_unknown_role'],
    ['missing from', relWith(good.slice(1)), 'malformed_missing_member'], ['missing to', relWith(good.slice(0, 2)), 'malformed_missing_member'],
    ['two froms', relWith([mem('way', 3, 'from'), ...good]), 'malformed_missing_member'], ['missing via', relWith([good[0], good[2]]), 'malformed_missing_member'],
    ['via way absent', relWith([good[0], mem('way', 99, 'via'), good[2]]), 'malformed_missing_member'],
    ['via node absent', relWith([good[0], mem('node', 99, 'via'), good[2]]), 'malformed_missing_member'],
    ['two via nodes', relWith([good[0], good[1], mem('node', 3, 'via'), good[2]]), 'malformed_via'],
    ['via node + via way', relWith([good[0], good[1], mem('way', 3, 'via'), good[2]]), 'malformed_via'],
    ['via relation', relWith([good[0], mem('relation', 5, 'via'), good[2]]), 'malformed_via'],
    ['from typed node (same ref)', relWith([mem('node', 1, 'from'), good[1], good[2]]), 'malformed_via'],
    ['to typed node (same ref)', relWith([good[0], good[1], mem('node', 2, 'to')]), 'malformed_via'],
    ['restriction not a string', relWith(good, { type: 'restriction', restriction: 5 as unknown as string }), 'unsupported_tag'],
    ['tags missing', { id: 7, members: good }, 'unsupported_tag'],
  ];
  for (const [name, rel, want] of cases) { let got = ''; assert.doesNotThrow(() => { got = code(rel); }, name); assert.equal(got, want, name); }
  assert.doesNotThrow(() => parseRestrictionMembers(null)); // data is optional
});

test('R5-both-paths: every malformed source is excluded by the compiler AND refused by the gate for a hand-built tuple', () => {
  const lin = synth(R5_WAYS).lineage;
  const cases: [string, unknown, string][] = [
    ['two via nodes', [mem('way', 1, 'from'), mem('node', 2, 'via'), mem('node', 3, 'via'), mem('way', 2, 'to')], 'malformed_via'],
    ['via node plus via way', [mem('way', 1, 'from'), mem('node', 2, 'via'), mem('way', 3, 'via'), mem('way', 2, 'to')], 'malformed_via'],
    ['via relation', [mem('way', 1, 'from'), mem('relation', 5, 'via'), mem('way', 2, 'to')], 'malformed_via'],
    ['from typed node, same ref', [mem('node', 1, 'from'), mem('node', 2, 'via'), mem('way', 2, 'to')], 'malformed_via'],
    ['to typed node, same ref', [mem('way', 1, 'from'), mem('node', 2, 'via'), mem('node', 2, 'to')], 'malformed_via'],
    ['missing from', [mem('node', 2, 'via'), mem('way', 2, 'to')], 'malformed_missing_member'],
    ['missing to', [mem('way', 1, 'from'), mem('node', 2, 'via')], 'malformed_missing_member'],
    ['two froms', [mem('way', 1, 'from'), mem('way', 3, 'from'), mem('node', 2, 'via'), mem('way', 2, 'to')], 'malformed_missing_member'],
    ['null member', [mem('way', 1, 'from'), mem('node', 2, 'via'), mem('way', 2, 'to'), null], 'malformed_member_shape'],
    ['scalar member', [mem('way', 1, 'from'), mem('node', 2, 'via'), mem('way', 2, 'to'), 5], 'malformed_member_shape'],
    ['{} member', [mem('way', 1, 'from'), mem('node', 2, 'via'), mem('way', 2, 'to'), {}], 'malformed_member_shape'],
    ['[] member', [mem('way', 1, 'from'), mem('node', 2, 'via'), mem('way', 2, 'to'), []], 'malformed_member_shape'],
    ['string ref', [mem('way', 1, 'from'), mem('node', 2, 'via'), { type: 'way', ref: '2', role: 'to' }], 'malformed_member_shape'],
    ['members not an array', 'x', 'malformed_member_shape'],
    ['via way absent from the extract', [mem('way', 1, 'from'), mem('way', 99, 'via'), mem('way', 2, 'to')], 'malformed_missing_member'],
    ['via node absent from the extract', [mem('way', 1, 'from'), mem('node', 99, 'via'), mem('way', 2, 'to')], 'malformed_missing_member'],
  ];
  for (const [name, members, want] of cases) {
    const data = dataOf(R5_WAYS, [relWith(members)]);
    assert.deepEqual(reasons(compileRestrictions(lin, data, PROV)), { 7: want }, `compiler: ${name}`);
    // the gate is handed a tuple as if a (buggy) compiler had emitted it
    const tuple = { rules: [[7, 0, 0, 1, 2, 2, [0, 2]]] as RestrictionsKey['rules'], values: ['no_left_turn'], excluded: [] as RestrictionsKey['excluded'] };
    const errs = verifyMembersFn(tuple, lin, data).join('\n');
    assert.match(errs, new RegExp(`relation 7: the source relation fails the strict member parser \\(${want}`), `gate: ${name}`);
  }
  // a null relation entry in the data cannot crash either path
  const nullData = dataOf(R5_WAYS, [null as unknown as RestrictionRel]);
  assert.doesNotThrow(() => compileRestrictions(lin, nullData, PROV));
  assert.match(verifyMembersFn({ rules: [[7, 0, 0, 1, 2, 2, [0, 2]]], values: ['no_left_turn'], excluded: [] }, lin, nullData).join('\n'), /relation 7: appears in the key but not in the source data/);
});

test('R5-identity: swapped road identities and reordered via ways are refused by the gate', () => {
  const ways: W[] = [{ id: 1, nodes: [0, 1] }, { id: 2, nodes: [1, 2] }, { id: 3, nodes: [2, 3] }, { id: 4, nodes: [3, 4] }, { id: 5, nodes: [1, 8] }, { id: 6, nodes: [1, 9] }];
  const syn = synth(ways);
  const src = dataOf(ways, [rel(1, 'no_left_turn', 1, [viaWay(2), viaWay(3)], 4), rel(2, 'no_left_turn', 1, [1], 5)]);
  const key = compileRestrictions(syn.lineage, src, PROV);
  assert.equal(key.counts.supported, 2, JSON.stringify(key.excluded));
  assert.deepEqual(verifyMembersFn(key, syn.lineage, src), []);
  const swapped = JSON.parse(JSON.stringify(key)) as RestrictionsKey;
  const [a, b] = [swapped.rules[0], swapped.rules[1]];
  swapped.rules[0] = [a[0], ...b.slice(1)] as never;
  swapped.rules[1] = [b[0], ...a.slice(1)] as never;
  const e = verifyMembersFn(swapped, syn.lineage, src).join('\n');
  assert.match(e, /relation 1: .*differs from the relation's/);
  assert.match(e, /relation 2: .*differs from the relation's/);
  const reordered = JSON.parse(JSON.stringify(key)) as RestrictionsKey;
  reordered.rules[0][5] = [3, 2];
  assert.match(verifyMembersFn(reordered, syn.lineage, src).join('\n'), /relation 1: via \[3,2\] differs from the relation's via members \[2,3\]/);
});

test('R5-gate: any gate error means nothing is written', () => {
  const ways: W[] = [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [2, 3] }];
  const syn = synth(ways);
  const src = dataOf(ways, [rel(1, 'no_left_turn', 1, [2], 2)]);
  const key = compileRestrictions(syn.lineage, src, PROV);
  const graph = { ...pseudoGraph(syn, key) };
  assert.deepEqual(restrictionGate(graph, key, syn.lineage, src).errors, []);
  const bad = JSON.parse(JSON.stringify(key)) as RestrictionsKey;
  bad.rules[0][4] = 1; // wrong to way
  assert.ok(restrictionGate({ ...graph, restrictions: bad }, bad, syn.lineage, src).errors.length > 0);
  // the build throws on gate errors BEFORE its only write of the graph file
  const text = readFileSync('tools/generate-world/build-graph.ts', 'utf8');
  const gateAt = text.indexOf('restrictionGate(graph, key, lineage, rdata)'), throwAt = text.indexOf('compiled restrictions failed verification, nothing written');
  const writeAt = text.indexOf("guardedGraphWrite(DRIVE ? 'drive' : 'walk'");
  assert.ok(gateAt > 0 && throwAt > gateAt && writeAt > throwAt, 'gate, then throw, then the single write');
});

test('R5-conflicts: no error cap, lower id first (incl. shifted), identical-arc conflict only when not blocked earlier', () => {
  // 21 only_* obligations [0, 2k] from the same arc: all C(21,2) = 210 pairs, lower id first, order-independent
  const wide = [[0, 1], ...Array.from({ length: 21 }, (_, k) => [1, 10 + k])].flatMap(([a, b]) => [a, b, 0, 0, -1, 0]);
  const rules = Array.from({ length: 21 }, (_, i) => R(i + 1, 0, [0, 2 * (i + 1)]));
  const ref = checkOn(wide, rules);
  assert.equal(ref.errors.length, 210);
  const pairs = new Set(ref.errors.map((m) => { const g = /between relation (\d+) and relation (\d+):/.exec(m)!; assert.ok(Number(g[1]) < Number(g[2]), m); return `${g[1]}_${g[2]}`; }));
  assert.equal(pairs.size, 210);
  for (const p of [rules.slice().reverse(), [...rules.slice(7), ...rules.slice(0, 7)]]) assert.deepEqual(checkOn(wide, p), ref);
  // shifted: only 1=[0,2,10] and only 2=[2,12]
  const shifted = [[0, 1], [1, 2], [8, 8], [8, 8], [8, 8], [2, 5], [2, 6]].flatMap(([a, b]) => [a, b, 0, 0, -1, 0]);
  const s = checkOn(shifted, [R(1, 0, [0, 2, 10]), R(2, 0, [2, 12])]);
  assert.equal(s.errors.length, 1, s.errors.join('\n'));
  assert.match(s.errors[0], /^conflicting only_\* obligations between relation 1 and relation 2: after arcs \[2\] only_\* relation 2 requires arc 12, relation 1 takes arc 10 \(step 2\)/);
  // only [0,2,10] + no [0,2] + no [0,2,10]: the earlier prefix ban already blocked the path; no identical-arc conflict on top
  const m = checkOn(shifted, [R(1, 0, [0, 2, 10]), R(2, 1, [0, 2]), R(3, 1, [0, 2, 10])]);
  assert.equal(m.errors.length, 1, m.errors.join('\n'));
  assert.match(m.errors[0], /relation 2 \(no_left_turn\) bans a step that only_\* relation 1 requires/);
  assert.ok(!m.errors.some((x) => /identical arcs/.test(x)));
  // ...but without the earlier block the identical-arc contradiction is reported
  const only = checkOn(shifted, [R(1, 0, [0, 2, 10]), R(3, 1, [0, 2, 10])]);
  assert.match(only.errors.join('\n'), /relation 1 and relation 3 have identical arcs/);
});

test('R5-compare-ref: a malformed extract is reported by index and never throws', () => {
  let lines: string[] = [];
  const doc = { elements: [null, 5, {}, { type: 'relation', members: [null] }, { type: 'relation', id: 9, members: [null], tags: {} }, { type: 'way', id: 1, nodes: [] }] };
  assert.doesNotThrow(() => { lines = compareExtracts('this.json', { elements: [{ type: 'way', id: 1, nodes: [] }] }, 'ref.json', doc); });
  const text = lines.join('\n');
  assert.match(text, /reference: element 0 is not an object \(null\)/);
  assert.match(text, /reference: element 1 is not an object \(5\)/);
  assert.match(text, /reference: element 2 has no valid type/);
  assert.match(text, /reference: element 3 \(relation\) has no integer id/);
  assert.match(text, /relations with malformed members: this \[\]; reference \[9\]/);
  for (const bad of [null, 5, 'x', {}, { elements: 'no' }]) assert.doesNotThrow(() => compareExtracts('a', bad, 'b', bad));
  assert.match(compareExtracts('a', {}, 'b', { elements: 'no' }).join('\n'), /"elements" is not an array/);
});

test('R5-no-second-parser: no structural member check remains outside parseRestrictionMembers', () => {
  const src = readFileSync('tools/generate-world/compile-restrictions.ts', 'utf8');
  // role / type cardinality checks live in the parser only: `.role ===` / `.role !==` appear there and nowhere else
  const parserStart = src.indexOf('export function parseRestrictionMembers'), parserEnd = src.indexOf('interface Resolved');
  const outside = src.slice(0, parserStart) + src.slice(parserEnd);
  assert.ok(!/\.role\s*[!=]==\s*'(from|to|via)'/.test(outside), 'a from / to / via role comparison exists outside the parser');
  assert.ok(!/\.members\.(some|filter|every|find)\(/.test(outside), 'a members scan exists outside the parser');
});
