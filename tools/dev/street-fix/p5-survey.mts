// Street fix, place 5: the generic buildings near a point, with their type and which of their walls the frontage rule
// (arch/frontageRow.ts) takes as street walls. Usage: node tools/dev/street-fix/p5-survey.mts <x> <z> [radius=60]
// With --count: for every chunk, how many shophouse blocks there are and how many get at least one street wall.
import { readdirSync, readFileSync } from 'node:fs';
import { typedBuildings } from '../../../src/world/arch/buildingType.ts';
import { streetFrontage, lotsAlong, FRONTAGE } from '../../../src/world/arch/frontageRow.ts';

const dir = 'public/data/kuching/chunks';
const load = (k: string) => JSON.parse(readFileSync(`${dir}/${k}.json`, 'utf8'));
if (process.argv.includes('--count')) {
  let blocks = 0, withFront = 0, lots = 0, chunks = 0, worst = { k: '', lots: 0 };
  for (const f of readdirSync(dir)) {
    if (!/^-?\d+_-?\d+\.json$/.test(f)) continue;
    const d = load(f.replace('.json', '')), typed = typedBuildings(d);
    let here = 0;
    for (const b of d.buildings) {
      const t = typed.get(b.id);
      if (!t || t.type !== 'shophouse') continue;
      blocks++;
      const ring = b.r[0].map((v: number) => v / 100), fr = streetFrontage(ring, d, d.cx * 256, d.cz * 256, FRONTAGE.farReach);
      if (fr.size) withFront++;
      for (const e of fr.keys()) { const j = (e + 1) % (ring.length / 2); here += lotsAlong(Math.hypot(ring[j * 2] - ring[e * 2], ring[j * 2 + 1] - ring[e * 2 + 1]), FRONTAGE.shopLot).count; }
    }
    lots += here; chunks++;
    if (here > worst.lots) worst = { k: f, lots: here };
  }
  console.log(`${chunks} chunks, ${blocks} shophouse blocks, ${withFront} with a street wall, ${lots} lots; most in one chunk: ${worst.lots} (${worst.k})`);
} else {
  const x = +process.argv[2], z = +process.argv[3], R = +(process.argv[4] ?? 60), cx = Math.floor(x / 256), cz = Math.floor(z / 256);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    let d; try { d = load(`${cx + dx}_${cz + dz}`); } catch { continue; }
    const typed = typedBuildings(d), ox = d.cx * 256, oz = d.cz * 256;
    for (const b of d.buildings) {
      const ring = b.r[0].map((v: number) => v / 100), n = ring.length / 2;
      let mx = 0, mz = 0; for (let i = 0; i < n; i++) { mx += ring[i * 2] / n; mz += ring[i * 2 + 1] / n; }
      if (Math.hypot(ox + mx - x, oz + mz - z) > R) continue;
      const t = typed.get(b.id), fr = streetFrontage(ring, d, ox, oz, FRONTAGE.farReach);
      console.log(`${d.cx}_${d.cz} ${b.id} at (${(ox + mx).toFixed(0)},${(oz + mz).toFixed(0)}) type=${t?.type ?? '-'} storeys=${t?.storeys ?? '-'} h=${b.h} s=${b.s} a=${JSON.stringify(b.a ?? null)} edges=${n} street walls=${JSON.stringify([...fr].map(([e, room]) => `${e}:${room.toFixed(1)}m`))}`);
    }
  }
}
