// Street fix round 2 (trees): the general direction of each royal palm row's way (the `axis` of ROYAL_ROWS), from the
// chunk files. node tools/dev/street-fix/tr-row-axis.mts
import * as fs from 'node:fs';
import { ROYAL_ROWS } from '../../../src/world/royalPalms.ts';
const dir = 'public/data/kuching/chunks';
for (const row of ROYAL_ROWS) {
  let sx = 0, sz = 0, len = 0, minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const f of fs.readdirSync(dir)) {
    const d = JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'));
    for (const r of d.roads ?? []) {
      if (r.id !== row.way) continue;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const ax = d.cx * 256 + r.p[i] / 100, az = d.cz * 256 + r.p[i + 1] / 100, bx = d.cx * 256 + r.p[i + 2] / 100, bz = d.cz * 256 + r.p[i + 3] / 100;
        if (row.x && (Math.max(ax, bx) < row.x[0] || Math.min(ax, bx) > row.x[1])) continue;
        // segments may run either way in the file: add them all pointing to +x
        const s = bx - ax >= 0 ? 1 : -1; sx += (bx - ax) * s; sz += (bz - az) * s; len += Math.hypot(bx - ax, bz - az);
        minX = Math.min(minX, ax, bx); maxX = Math.max(maxX, ax, bx); minZ = Math.min(minZ, az, bz); maxZ = Math.max(maxZ, az, bz);
      }
    }
  }
  const l = Math.hypot(sx, sz);
  console.log(row.way, 'axis', (sx / l).toFixed(3), (sz / l).toFixed(3), 'length', len.toFixed(0), 'straightness', (l / len).toFixed(3), 'x', minX.toFixed(0), maxX.toFixed(0), 'z', minZ.toFixed(0), maxZ.toFixed(0));
}
