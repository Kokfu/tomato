// S1 (PLAN_SOUTH.md): the roundabout fixes, checked on the shipped chunk data (docs/roundabouts/s1/NOTES.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CHUNK_SIZE, QUANT } from '../../src/world/config.ts';
import type { ChunkData } from '../../src/world/types.ts';
import { FURN, BUILDING_KINDS } from '../../src/world/types.ts';
import { ROAD_DEEP_TUNNEL, ROAD_ROUNDABOUT } from '../../src/world/roadsFlag.ts';

const DATA = 'public/data/kuching';
const chunks: ChunkData[] = readdirSync(`${DATA}/chunks`).map((f) => JSON.parse(readFileSync(`${DATA}/chunks/${f}`, 'utf8')));
type P = [number, number];
const world = (d: ChunkData, r: number[]): P[] => { const o: P[] = []; for (let i = 0; i + 1 < r.length; i += 2) o.push([d.cx * CHUNK_SIZE + r[i] / QUANT, d.cz * CHUNK_SIZE + r[i + 1] / QUANT]); return o; };
const inPoly = (x: number, z: number, rings: P[][]) => pointInRingW(x, z, rings[0]) && !rings.slice(1).some((h) => pointInRingW(x, z, h));
function pointInRingW(x: number, z: number, r: P[]): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i][1] > z) !== (r[j][1] > z) && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) inside = !inside;
  }
  return inside;
}
const area = (r: P[]) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return Math.abs(a / 2); };
const islands = chunks.flatMap((d) => (d.rbi ?? []).map((p) => p.map((r) => world(d, r))));
const rings = chunks.flatMap((d) => d.roads.filter((r) => r.f & ROAD_ROUNDABOUT).map((r) => ({ id: r.id, pts: world(d, r.p), hw: (r.rw ?? r.w) / QUANT / 2 })));
const segDist = (x: number, z: number, a: P, b: P) => {
  const vx = b[0] - a[0], vz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(a[0] + vx * t - x, a[1] + vz * t - z);
};

test('#20 Bulatan Abang Kipali: the open cut between the underpass tunnels is part of the underpass, not drawn across the island', () => {
  const openCut = [599189068, 599190450, 599191341, 599192885, 782023513];
  const report = JSON.parse(readFileSync(`${DATA}/build-report.json`, 'utf8')) as { openCutWays: number[] };
  assert.deepEqual(report.openCutWays, openCut, 'exactly these ways, nowhere else on the map');
  let pieces = 0;
  for (const d of chunks) for (const r of d.roads) if (openCut.includes(r.id)) { pieces++; assert.ok(r.f & ROAD_DEEP_TUNNEL, `way ${r.id} is a deep tunnel`); }
  assert.ok(pieces >= 5);
  // No tunnel portal opens onto the island any more (the ones on the approaches outside the ring stay).
  for (const d of chunks) for (let i = 0; i + 5 < (d.tpr?.length ?? 0); i += 6) {
    const [x, z] = world(d, [d.tpr![i], d.tpr![i + 1]])[0];
    assert.ok(!islands.some((p) => inPoly(x, z, p)), `portal at ${x.toFixed(0)}, ${z.toFixed(0)} is on an island`);
  }
  const kipali = islands.filter((p) => p[0].some(([x, z]) => Math.hypot(x + 2623.9, z + 1149.3) < 120));
  assert.ok(Math.max(...kipali.map((p) => area(p[0]))) > 15000, 'one unbroken island');
});

test('no roundabout centre line runs through a building, and no machine-detected footprint stands inside a ring', () => {
  const roof = BUILDING_KINDS.indexOf('roof');
  // Ring centre lines sampled every metre (a building over a long chord between two vertices is caught too).
  const samples: { id: number; x: number; z: number }[] = [];
  for (const r of rings) for (let k = 1; k < r.pts.length; k++) {
    const [a, b] = [r.pts[k - 1], r.pts[k]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
    for (let i = 0; i <= n; i++) samples.push({ id: r.id, x: a[0] + ((b[0] - a[0]) * i) / n, z: a[1] + ((b[1] - a[1]) * i) / n });
  }
  // Each ring as a circle inside its carriageway (docs/roundabouts/s0/list.json): centre, and radius to the inner edge.
  const list = JSON.parse(readFileSync('docs/roundabouts/s0/list.json', 'utf8')) as { n: number; x: number; z: number; diamM: number; widthM: number; edge?: string }[];
  const circles = list.filter((r) => !r.edge).map((r) => ({ n: r.n, x: r.x, z: r.z, r: r.diamM / 2 - r.widthM / 2 }));
  const all = chunks.flatMap((d) => d.buildings.filter((b) => b.k !== roof && !b.lm).map((b) => {
    const poly = b.r.map((r) => world(d, r));
    const xs = poly[0].map((p) => p[0]), zs = poly[0].map((p) => p[1]);
    return { b, poly, bb: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
  }));
  for (const { b, poly, bb } of all) for (const s of samples) {
    if (s.x < bb[0] || s.x > bb[2] || s.z < bb[1] || s.z > bb[3]) continue;
    assert.ok(!inPoly(s.x, s.z, poly), `ring ${s.id} runs through building ${b.id}`);
  }
  for (const c of circles) {
    const inside = all.filter(({ bb }) => Math.hypot((bb[0] + bb[2]) / 2 - c.x, (bb[1] + bb[3]) / 2 - c.z) < c.r);
    if (inside.some(({ b }) => !b.s)) continue; // a city block (Bulatan Engleham holds Transit Inn): its footprints stay
    assert.deepEqual(inside.filter(({ b }) => b.s).map(({ b }) => b.id), [], `machine-detected footprints inside ring #${c.n}`);
  }
  // #52: the apartment block over its drop-off ring is trimmed back, not removed.
  assert.ok(all.some(({ b }) => b.id === 1055706257), 'way 1055706257 kept');
});

test('a ring\'s own street lamps stand on its outer verge, not on the island', () => {
  let onIsland = 0;
  for (const d of chunks) for (let i = 0; i < (d.furn?.length ?? 0); i += 5) {
    if (d.furn![i] !== FURN.lamp || d.furn![i + 4] === 2) continue;
    const [x, z] = world(d, [d.furn![i + 1], d.furn![i + 2]])[0];
    if (!islands.some((p) => inPoly(x, z, p))) continue;
    // A lamp may stand on a large island beside a road that crosses it, never next to the ring itself.
    let ringD = Infinity, otherD = Infinity;
    for (const r of rings) for (let k = 1; k < r.pts.length; k++) ringD = Math.min(ringD, segDist(x, z, r.pts[k - 1], r.pts[k]));
    for (const c of chunks) {
      if (Math.abs(c.cx * CHUNK_SIZE + 128 - x) > 400 || Math.abs(c.cz * CHUNK_SIZE + 128 - z) > 400) continue;
      for (const r of c.roads) if (!(r.f & (ROAD_ROUNDABOUT | 3)) && r.t <= 6) { const p = world(c, r.p); for (let k = 1; k < p.length; k++) otherD = Math.min(otherD, segDist(x, z, p[k - 1], p[k])); }
    }
    if (ringD < otherD) onIsland++;
  }
  assert.equal(onIsland, 0);
});

test('splitter islands are islands, not slivers; tight entries get painted islands; the 5 m ring is a mini-roundabout', () => {
  // hull width, or 4 x area / perimeter when smaller (a thin L-shaped sliver has a wide hull)
  const thick = (r: P[]) => { let per = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) per += Math.hypot(r[i][0] - r[j][0], r[i][1] - r[j][1]); let best = (4 * area(r)) / per; for (let k = 0; k < 36; k++) { const a = (k * Math.PI) / 36, c = Math.cos(a), s = Math.sin(a); let lo = Infinity, hi = -Infinity; for (const [x, z] of r) { const v = -s * x + c * z; lo = Math.min(lo, v); hi = Math.max(hi, v); } best = Math.min(best, hi - lo); } return best; };
  let spl = 0, gis = 0, mrb = 0;
  for (const d of chunks) {
    for (const p of d.spl ?? []) {
      spl++;
      const r = world(d, p[0]);
      // (a piece cut by a chunk border may be smaller than the island it belongs to)
      const onBorder = p[0].some((v) => v <= 1 || v >= CHUNK_SIZE * QUANT - 1);
      if (!onBorder) assert.ok(area(r) >= 7.5 && thick(r) >= 1.15, `splitter ${area(r).toFixed(1)} m2, ${thick(r).toFixed(2)} m wide in ${d.cx}_${d.cz}`);
    }
    gis += d.gis?.length ?? 0;
    for (let i = 0; i + 2 < (d.mrb?.length ?? 0); i += 3) {
      mrb++;
      const [x, z] = world(d, [d.mrb![i], d.mrb![i + 1]])[0];
      assert.ok(Math.hypot(x - 398.3, z - 3637.7) < 3, 'the mini-roundabout is #50 (way 644850765)');
    }
  }
  assert.ok(spl >= 20, `splitter pieces ${spl}`);
  assert.ok(gis >= 10, `painted islands ${gis}`);
  assert.equal(mrb, 1);
});
