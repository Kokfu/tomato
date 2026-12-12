// E9 (PLAN_ECONOMY.md): the tambang jetties, as one small file the game bundles, src/play/jetties.json. Every mapped
// OpenStreetMap ferry terminal (amenity=ferry_terminal) in the box is a jetty; no route=ferry is mapped, so crossings
// run jetty to jetty across the river. For each jetty this works out, against the shipped chunks' collision (the same
// CollisionWorld the game uses, landmark sites included):
//   - where its tambang moors: the hull pose nearest the mapped terminal that lies wholly on the water, with room
//     round it, under no low deck, its bow toward open water (BoatBody.check, the boat's own rule);
//   - where the walker stands to board it: the nearest free standing place on dry ground or a pier deck beside the
//     moored hull;
//   - its bank: the land the jetty is on, by a flood fill of the dry ground round the river (a deck is not land, so the
//     bridges do not join the banks). Bank 0 is the city's (the spawn's) bank.
// The mapped name is kept: a ferry terminal is a public place, named on the map like a landmark.
// Usage: node tools/generate-world/build-jetties.ts   (reads data-src/osm/pois.json and public/data/kuching)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { DATA_BBOX, DATA_ROOT, WATER_LEVEL } from '../../src/world/config.ts';
import { geoToWorld } from '../../src/world/GeoProjection.ts';
import { TAMBANG } from '../../src/vehicle/BoatPhysics.ts';
import { riverWorld } from './river-world.ts';
import { BOARD_RANGE, hullGap } from '../../src/play/ferry.ts';
import type { JettiesFile } from '../../src/play/ferry.ts';

const POIS = 'data-src/osm/pois.json', DATA = `public/${DATA_ROOT}`, OUT = 'src/play/jetties.json';
if (!existsSync(POIS)) throw new Error(`${POIS} is missing: run npm run data:fetch first`);

// ---- the mapped terminals
interface Node { type: string; id: number; lat?: number; lon?: number; tags?: Record<string, string> }
const nodes = (JSON.parse(readFileSync(POIS, 'utf8')).elements as Node[])
  .filter((e) => e.type === 'node' && e.tags?.amenity === 'ferry_terminal' && e.lat !== undefined && e.lon !== undefined)
  .filter((e) => e.lat! >= DATA_BBOX.south && e.lat! <= DATA_BBOX.north && e.lon! >= DATA_BBOX.west && e.lon! <= DATA_BBOX.east)
  .sort((a, b) => a.id - b.id);
const terminals = nodes.map((e) => { const [x, z] = geoToWorld(e.lat!, e.lon!); return { id: e.id, name: e.tags!.name ?? e.tags!['name:en'] ?? 'Jetty', x, z }; });

// ---- the collision world round them (the game's own rules)
const MARGIN = 420;
const x0 = Math.min(...terminals.map((t) => t.x)) - MARGIN, x1 = Math.max(...terminals.map((t) => t.x)) + MARGIN;
const z0 = Math.min(...terminals.map((t) => t.z)) - MARGIN, z1 = Math.max(...terminals.map((t) => t.z)) + MARGIN;
const { world, boat, manifest } = riverWorld(x0, z0, x1, z1, DATA);

// ---- the banks: dry ground flood-filled on a 4 m grid (decks are not land)
const CELL = 4, NX = Math.ceil((x1 - x0) / CELL), NZ = Math.ceil((z1 - z0) / CELL);
const bank = new Int32Array(NX * NZ).fill(-2);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL;
  bank[j * NX + i] = world.isLoaded(x, z) && !world.inWater(x, z) ? -1 : -2;
}
let banks = 0;
for (let start = 0; start < bank.length; start++) {
  if (bank[start] !== -1) continue;
  const id = banks++, stack = [start];
  bank[start] = id;
  while (stack.length) {
    const c = stack.pop()!, i = c % NX, j = (c - i) / NX;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= NX || b >= NZ || bank[b * NX + a] !== -1) continue;
      bank[b * NX + a] = id;
      stack.push(b * NX + a);
    }
  }
}
/** The land nearest a point (its component), searched outward ring by ring. */
function bankAt(x: number, z: number): number {
  const ci = Math.floor((x - x0) / CELL), cj = Math.floor((z - z0) / CELL);
  for (let r = 0; r < 20; r++) {
    let best = -1, bd = Infinity;
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= NX || j >= NZ) continue;
      const b = bank[j * NX + i], d = Math.hypot(x0 + (i + 0.5) * CELL - x, z0 + (j + 0.5) * CELL - z);
      if (b >= 0 && d < bd) { bd = d; best = b; }
    }
    if (best >= 0) return best;
  }
  return -1;
}

// ---- the mooring: the free hull pose nearest the terminal, bow to open water
const PAD = 0.5;
/** How much open water lies ahead of the bow (0..1). */
function open(x: number, z: number, h: number): number {
  const s = Math.sin(h), c = Math.cos(h);
  let n = 0;
  for (const d of [8, 14, 20, 26, 32]) { const px = x + s * d, pz = z + c * d; if (world.isLoaded(px, pz) && world.inWater(px, pz) && world.overhead(px, pz) >= WATER_LEVEL + TAMBANG.headroom) n++; }
  return n / 5;
}
/** The boat can go straight ahead from its mooring: the hull lies free at every step of LANE metres off the bow. */
const LANE = 16;
function lane(x: number, z: number, h: number): boolean {
  const s = Math.sin(h), c = Math.cos(h);
  for (let d = 1; d <= LANE; d += 1) if (!boat.canLie(x + s * d, z + c * d, h, 0.3)) return false;
  return true;
}
function moor(t: { x: number; z: number }): [number, number, number] | null {
  let best: [number, number, number] | null = null, score = Infinity;
  for (let dz = -36; dz <= 36; dz += 1) for (let dx = -36; dx <= 36; dx += 1) {
    const x = t.x + dx, z = t.z + dz;
    if (Math.hypot(dx, dz) > 36 || !world.inWater(x, z)) continue;
    for (let k = 0; k < 48; k++) {
      const h = (k / 48) * Math.PI * 2;
      const gap = hullGap(x, z, h, t.x, t.z), base = gap + 0.15 * Math.hypot(dx, dz);
      if (gap > 12 || base >= score) continue;
      const s = base + 6 * (1 - open(x, z, h));
      if (s >= score || !boat.canLie(x, z, h, PAD) || !lane(x, z, h)) continue;
      score = s; best = [x, z, h];
    }
  }
  return best;
}
/** Where the walker stands to board: free ground or pier deck beside the hull, within reach. */
function stand(dock: [number, number, number], t: { x: number; z: number }): [number, number, number] | null {
  let best: [number, number, number] | null = null, score = Infinity;
  for (let dz = -10; dz <= 10; dz += 0.5) for (let dx = -10; dx <= 10; dx += 0.5) {
    const x = dock[0] + dx, z = dock[1] + dz;
    if (!world.isLoaded(x, z)) continue;
    const gap = hullGap(dock[0], dock[1], dock[2], x, z);
    if (gap < 0.6 || gap > BOARD_RANGE - 0.4) continue;
    const g = world.groundAt(x, z, 60);
    if ((!g.deck && world.inWater(x, z)) || g.h - WATER_LEVEL > 3.2 || g.h - WATER_LEVEL < 0.2) continue;
    if (world.insideBuilding(x, z, g.h + 0.1)) continue;
    const [rx, rz] = world.resolve(x, z, 0.35, g.h);
    if (Math.hypot(rx - x, rz - z) > 0.02) continue;
    const s = gap + 0.1 * Math.hypot(x - t.x, z - t.z);
    if (s < score) { score = s; best = [x, g.h, z]; }
  }
  return best;
}

const round = (v: number, p = 100) => Math.round(v * p) / p;
const out: JettiesFile = { v: 1, jetties: [] };
const cityBank = bankAt(manifest.spawn?.x ?? 0, manifest.spawn?.z ?? 0);
for (const t of terminals) {
  const dock = moor(t);
  if (!dock) { console.warn(`${t.name} (${t.id}): no room to moor a tambang within 36 m: left out`); continue; }
  const st = stand(dock, t);
  if (!st) { console.warn(`${t.name} (${t.id}): no free place to stand beside the moored boat: left out`); continue; }
  const b = bankAt(st[0], st[2]);
  out.jetties.push({ id: t.id, name: t.name, bank: b === cityBank ? 0 : b < 0 ? -1 : 1, dock: [round(dock[0]), round(dock[1]), round(dock[2], 1000)], stand: [round(st[0]), round(st[1]), round(st[2])] });
  console.log(`${t.name.padEnd(24)} bank ${b} (city ${cityBank})  dock ${dock.map((v) => v.toFixed(1)).join(', ')}  ${hullGap(dock[0], dock[1], dock[2], t.x, t.z).toFixed(1)} m from the terminal, stand ${st.map((v) => v.toFixed(1)).join(', ')}`);
}
const other = new Set(out.jetties.filter((j) => j.bank !== 0).map((j) => bankAt(j.stand[0], j.stand[2])));
if (other.size > 1) console.warn(`the jetties off the city's bank are on ${other.size} different pieces of land: all counted as the far bank`);
writeFileSync(OUT, `${JSON.stringify(out)}\n`);
console.log(`${OUT}: ${out.jetties.length} jetties of ${terminals.length} mapped (${banks} pieces of dry land in the window)`);
