// Street fix round 4 (`signs2`): where the generic shop rows, terrace rows and malls that carry boards stand, and
// cameras in front of them. Usage: node tools/dev/street-fix/signs2-survey.mts [views.json]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { typedBuildings } from '../../../src/world/arch/buildingType.ts';
import { streetFrontage, lotsAlong, FRONTAGE } from '../../../src/world/arch/frontageRow.ts';
import { planTerrace } from '../../../src/world/arch/ShopSigns2.ts';
import { edgeOutward, hash3, ringArea2 } from '../../../src/world/arch/frontage.ts';
import { CHUNK_SIZE, QUANT } from '../../../src/world/config.ts';
import type { ChunkData } from '../../../src/world/types.ts';

const dir = 'public/data/kuching/chunks';
interface Hit { type: string; rule: string; storeys: number; x: number; z: number; nx: number; nz: number; len: number; room: number; key: string; lots: number[]; dir: number }
const hits: Hit[] = [], count: Record<string, number> = {};
for (const f of readdirSync(dir)) {
  if (!/^-?\d+_-?\d+\.json$/.test(f)) continue;
  const data = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as ChunkData, ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, typed = typedBuildings(data);
  for (const b of data.buildings) {
    const t = typed.get(b.id);
    if (!t || !['shophouse', 'terrace', 'mall'].includes(t.type)) continue;
    const k = `${t.type} / ${t.rule}`;
    count[k] = (count[k] ?? 0) + 1;
    const r = b.r[0].map((v) => v / QUANT), a2 = ringArea2(r);
    const front = streetFrontage(r, data, ox, oz, t.type === 'mall' ? 60 : t.type === 'shophouse' ? FRONTAGE.farReach : FRONTAGE.reach);
    for (const [e, room] of front) {
      const j = (e + 1) % (r.length / 2), len = Math.hypot(r[j * 2] - r[e * 2], r[j * 2 + 1] - r[e * 2 + 1]), [nx, nz] = edgeOutward(r, e, a2);
      // (terrace rows: the units that carry a board, metres from the wall's middle; same hash as TypedBuilding.ts)
      const lots: number[] = [];
      if (t.type === 'terrace' && t.storeys >= 2) {
        const L = lotsAlong(len, FRONTAGE.terraceUnit), k0 = Math.round(r[e * 2] * 10) * 31 + Math.round(r[e * 2 + 1] * 10);
        for (const s of planTerrace(L.count, L.width, (q) => hash3(t.hash, k0, q))) lots.push((s.q0 + 0.5) * L.width - len / 2);
      }
      hits.push({ lots, dir: Math.sign(-(r[j * 2] - r[e * 2]) * nz + (r[j * 2 + 1] - r[e * 2 + 1]) * nx), type: t.type, rule: t.rule, storeys: t.storeys, x: ox + (r[e * 2] + r[j * 2]) / 2, z: oz + (r[e * 2 + 1] + r[j * 2 + 1]) / 2, nx, nz, len, room, key: `${data.cx}_${data.cz}` });
    }
  }
}
console.log(count);
const views: object[] = [];
/** Which way the wall runs (edge start to end) against (-nz, nx). */
const ringSign = (h: Hit): number => h.dir;
for (const type of ['shophouse', 'terrace', 'mall']) {
  const of = hits.filter((h) => h.type === type), lots = of.reduce((s, h) => s + (type === 'mall' ? 1 : lotsAlong(h.len, type === 'terrace' ? 6.6 : 5.2).count), 0);
  console.log(type, of.length, 'street walls,', lots, 'lots; storeys', Object.entries(of.reduce((m, h) => { m[h.storeys] = (m[h.storeys] ?? 0) + 1; return m; }, {} as Record<number, number>)).join(' '));
  // long walls, spread over the city: a slanted camera on the street and one on the five-foot way's side
  const seen = new Set<string>();
  for (const h of of.filter((q) => q.storeys >= 2 && q.len > (type === 'mall' ? 40 : 30) && q.room > 2 && q.room < 30 && (type !== 'terrace' || q.lots.length > 1)).sort((a, b) => b.len - a.len)) {
    const cell = `${Math.floor(h.x / 900)}_${Math.floor(h.z / 900)}`;
    if (seen.has(cell) || seen.size >= (type === 'shophouse' ? 16 : 8)) continue;
    seen.add(cell);
    const back = type === 'mall' ? h.room + 14 : h.room + 5, along = type === 'mall' ? 14 : 9;
    if (type === 'terrace') { const ex = -h.nz, ez = h.nx, sg = ringSign(h); h.x += ex * h.lots[0] * sg; h.z += ez * h.lots[0] * sg; }
    const x = h.x + h.nx * back - h.nz * along, z = h.z + h.nz * back + h.nx * along;
    // look at the wall, a little along the row (yaw 0 looks along -z, positive turns left)
    const tx = h.x + h.nz * 3 - x, tz = h.z - h.nx * 3 - z;
    views.push({ name: `${type}-${String(seen.size).padStart(2, '0')}`, cam: { x: +x.toFixed(2), z: +z.toFixed(2), eye: 1.7, yaw: +Math.atan2(-tx, -tz).toFixed(4), pitch: type === 'mall' ? 0.16 : 0.12, fov: 62 }, size: [1024, 768], wait: 1500, chunk: h.key, len: Math.round(h.len), storeys: h.storeys, rule: h.rule, room: h.room });
  }
}
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(views, null, 1));
