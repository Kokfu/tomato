// S1 (PLAN_SOUTH.md): read-only probe of the built chunk data around every roundabout in docs/roundabouts/s0/list.json.
// For each ring it lists the buildings inside the ring or over its carriageway (and its arms' first 40 m), the street
// lamps standing on its islands, its splitter islands with their size, and its island pieces.
// Usage: node tools/dev/roundabouts-s1-probe.mts [--only=52,62] [--json=<out.json>]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import polygonClipping from 'polygon-clipping';
import { CHUNK_SIZE, QUANT, DATA_ROOT } from '../../src/world/config.ts';
import { FURN, BUILDING_KINDS } from '../../src/world/types.ts';
import { pointInRing, ringArea } from '../generate-world/osm.ts';
import type { Pt } from '../generate-world/osm.ts';

const args = process.argv.slice(2);
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const only = opt('only')?.split(',').map(Number);
const DATA = opt('data') ?? `public/${DATA_ROOT}`;
const list = JSON.parse(readFileSync('docs/roundabouts/s0/list.json', 'utf8')) as any[];

interface B { id: number; s: number; k: string; h: number; poly: Pt[][]; bb: number[] }
const blds: B[] = [], lamps: Pt[] = [], rbi: Pt[][][] = [], spl: Pt[][] = [], roads: { pts: Pt[]; hw: number; t: number; f: number }[] = [];
for (const f of readdirSync(`${DATA}/chunks`)) {
  const d = JSON.parse(readFileSync(`${DATA}/chunks/${f}`, 'utf8'));
  const ox = d.cx * CHUNK_SIZE, oz = d.cz * CHUNK_SIZE;
  const ring = (r: number[]) => { const p: Pt[] = []; for (let i = 0; i < r.length; i += 2) p.push([ox + r[i] / QUANT, oz + r[i + 1] / QUANT]); return p; };
  for (const b of d.buildings) {
    const poly = b.r.map(ring);
    const xs = poly[0].map((p: Pt) => p[0]), zs = poly[0].map((p: Pt) => p[1]);
    blds.push({ id: b.id, s: b.s ?? 0, k: BUILDING_KINDS[b.k], h: b.h / 100, poly, bb: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] });
  }
  for (let i = 0; i < (d.furn?.length ?? 0); i += 5) if (d.furn[i] === FURN.lamp) lamps.push([ox + d.furn[i + 1] / QUANT, oz + d.furn[i + 2] / QUANT]);
  for (const p of d.rbi ?? []) rbi.push(p.map(ring));
  for (const p of d.spl ?? []) spl.push(ring(p[0]));
  for (const r of d.roads) roads.push({ pts: ring(r.p), hw: (r.rw ?? r.w) / 200, t: r.t, f: r.f ?? 0 });
}

const closePoly = (p: Pt[][]) => p.map((r) => [...r, r[0]]);
const areaOf = (mp: any) => (mp as Pt[][][]).reduce((s, poly) => s + Math.abs(ringArea(poly[0])) - poly.slice(1).reduce((t, h) => t + Math.abs(ringArea(h)), 0), 0);
function ribbon(pts: Pt[], hw: number): Pt[][][] {
  const qs: Pt[][][] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const l = Math.hypot(bx - ax, bz - az); if (l < 1e-3) continue;
    const nx = (-(bz - az) / l) * hw, nz = ((bx - ax) / l) * hw;
    qs.push([[[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz], [ax + nx, az + nz]]]);
  }
  return qs;
}
const minWidth = (r: Pt[]) => { // smallest bounding-box width over 36 directions: a cheap thickness
  let best = Infinity;
  for (let a = 0; a < Math.PI; a += Math.PI / 36) {
    const c = Math.cos(a), s = Math.sin(a);
    let lo = Infinity, hi = -Infinity;
    for (const [x, z] of r) { const v = -s * x + c * z; lo = Math.min(lo, v); hi = Math.max(hi, v); }
    best = Math.min(best, hi - lo);
  }
  return best;
};

const out: any[] = [];
for (const rb of list) {
  if (only && !only.includes(rb.n)) continue;
  const R = Math.max(rb.ex, rb.ez) / 2;
  const x0 = rb.x - R - 40, x1 = rb.x + R + 40, z0 = rb.z - R - 40, z1 = rb.z + R + 40;
  // Carriageway near the ring: every road piece in the box, by its drawn width.
  const near = roads.filter((r) => r.pts.some(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1));
  const carr: Pt[][][] = near.filter((r) => r.hw > 1.6 && !(r.f & 131)).flatMap((r) => ribbon(r.pts, r.hw));
  const isl = rbi.filter((p) => p[0].some(([x, z]) => Math.hypot(x - rb.x, z - rb.z) < R + 5));
  const bs = blds.filter((b) => b.bb[2] > x0 && b.bb[0] < x1 && b.bb[3] > z0 && b.bb[1] < z1).map((b) => {
    let onRoad = 0;
    try { onRoad = carr.length ? areaOf(polygonClipping.intersection(closePoly(b.poly) as any, polygonClipping.union(...(carr as [any])) as any)) : 0; } catch { onRoad = -1; }
    const c: Pt = [(b.bb[0] + b.bb[2]) / 2, (b.bb[1] + b.bb[3]) / 2];
    const inRing = Math.hypot(c[0] - rb.x, c[1] - rb.z) < R;
    const onIsland = isl.some((p) => pointInRing(c[0], c[1], p[0]));
    return { id: b.id, src: ['osm', 'ms', 'google'][b.s], kind: b.k, h: b.h, area: +Math.abs(ringArea(b.poly[0])).toFixed(0), onRoadM2: +onRoad.toFixed(1), inRing, onIsland, dist: +Math.hypot(c[0] - rb.x, c[1] - rb.z).toFixed(1) };
  }).filter((b) => b.onRoadM2 > 1 || b.inRing);
  const islandLamps = lamps.filter(([x, z]) => isl.some((p) => pointInRing(x, z, p[0]) && !p.slice(1).some((h) => pointInRing(x, z, h))));
  const splitters = spl.filter((r) => r.some(([x, z]) => Math.hypot(x - rb.x, z - rb.z) < R + 30)).map((r) => ({ area: +Math.abs(ringArea(r)).toFixed(1), w: +minWidth(r).toFixed(2) }));
  const rec = { n: rb.n, diam: rb.diamM, type: rb.type, islands: isl.map((p) => +Math.abs(ringArea(p[0])).toFixed(0)), buildings: bs, lamps: islandLamps.length, splitters };
  out.push(rec);
  console.log(JSON.stringify(rec));
}
const j = opt('json');
if (j) writeFileSync(j, JSON.stringify(out, null, 1));
