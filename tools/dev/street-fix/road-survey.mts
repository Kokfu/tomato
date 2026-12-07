// Street fix round 2: the mapped roads near a photograph's position (chunk data), to put a camera or a planted row on
// the right carriageway. Usage: node tools/dev/street-fix/road-survey.mts <lat> <lon> [radius=40]   (or --xz <x> <z>)
// Prints, nearest first: way id, type, width, flags, the distance, which side of the way the point is on, and the
// way's compass heading there.
import { existsSync, readFileSync } from 'node:fs';
import { geoToWorld } from '../../../src/world/GeoProjection.ts';
import { ROAD_TYPES } from '../../../src/world/types.ts';

const args = process.argv.slice(2), xz = args[0] === '--xz';
const [x, z] = xz ? [+args[1], +args[2]] : geoToWorld(+args[0], +args[1]);
const R = +(args[xz ? 3 : 2] ?? 40), cx = Math.floor(x / 256), cz = Math.floor(z / 256);
console.log(`point ${x.toFixed(1)}, ${z.toFixed(1)} (chunk ${cx}_${cz})`);
const rows: { d: number; s: string }[] = [];
for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
  const f = `public/data/kuching/chunks/${cx + dx}_${cz + dz}.json`;
  if (!existsSync(f)) continue;
  const d = JSON.parse(readFileSync(f, 'utf8')), ox = d.cx * 256, oz = d.cz * 256;
  for (const r of d.roads) {
    let best = Infinity, head = 0, side = 0;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const ax = ox + r.p[i] / 100, az = oz + r.p[i + 1] / 100, vx = ox + r.p[i + 2] / 100 - ax, vz = oz + r.p[i + 3] / 100 - az, l = Math.hypot(vx, vz) || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (l * l))), ex = x - ax - vx * t, ez = z - az - vz * t, dist = Math.hypot(ex, ez);
      if (dist < best) { best = dist; head = ((Math.atan2(vx, -vz) * 180) / Math.PI + 360) % 360; side = (vx * ez - vz * ex) / l; }
    }
    if (best <= R) rows.push({ d: best, s: `${String(r.id).padEnd(12)} ${ROAD_TYPES[r.t].padEnd(12)} w ${(r.w / 100).toFixed(1).padStart(5)} f ${r.f ?? 0} chunk ${d.cx}_${d.cz}  ${best.toFixed(1).padStart(5)} m ${side > 0 ? 'right' : 'left '} of it, way heading ${head.toFixed(0)}` });
  }
}
rows.sort((a, b) => a.d - b.d);
for (const r of rows) console.log(r.s);
