// Street fix round 3 (`aprons`): the street walls of the shop rows near a point and the room in front of each.
// Usage: node tools/dev/street-fix/apron-probe.mts <x> <z> [radius=60]
import { readFileSync, existsSync } from 'node:fs';
import { CHUNK_SIZE, QUANT } from '../../../src/world/config.ts';
import { FRONTAGE, streetFrontage } from '../../../src/world/arch/frontageRow.ts';
import { typedBuildings } from '../../../src/world/arch/buildingType.ts';
import type { ChunkData } from '../../../src/world/types.ts';

const [x, z, r = 60] = process.argv.slice(2).map(Number);
const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
  const f = `public/data/kuching/chunks/${i}_${j}.json`;
  if (!existsSync(f)) continue;
  const data = JSON.parse(readFileSync(f, 'utf8')) as ChunkData, ox = i * CHUNK_SIZE, oz = j * CHUNK_SIZE;
  const typed = typedBuildings(data);
  for (const b of data.buildings) {
    const t = typed.get(b.id);
    if (!t || t.type !== 'shophouse') continue;
    if (Math.hypot(ox + t.fp.cx - x, oz + t.fp.cz - z) > r) continue;
    const ring = b.r[0].map((v) => v / QUANT), fr = streetFrontage(ring, data, ox, oz, FRONTAGE.farReach);
    console.log(`${i}_${j} ${b.id} at (${(ox + t.fp.cx).toFixed(0)}, ${(oz + t.fp.cz).toFixed(0)}) storeys ${t.storeys}:`, [...fr].map(([e, room]) => `edge ${e} room ${room.toFixed(2)}`).join(', ') || 'no street wall');
  }
}
