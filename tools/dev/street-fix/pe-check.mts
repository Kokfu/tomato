// Street fix round 2, place 12: every rule-placed tree of Jalan Padungan east with the nearest carriageway's edge.
// Usage: node tools/dev/street-fix/pe-check.mts
import { ROAD_STYLE, ROAD_TYPES } from '../../../src/world/types.ts';
import { setStreetFix } from '../../../src/world/district/streetfix.ts';
import { PE_KEYS, peTrees } from '../../../src/world/district/padunganEast.ts';
import { chunks } from './pe-survey.mts';

setStreetFix(true);
for (const k of PE_KEYS) {
  const [cx, cz] = k.split('_').map(Number);
  for (const t of peTrees(cx, cz)) {
    let best = { d: Infinity, id: 0 };
    for (const d of chunks) for (const r of d.roads) {
      if (ROAD_STYLE[ROAD_TYPES[r.t]].group < 2 || r.f & 1) continue;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const ax = d.cx * 256 + r.p[i] / 100, az = d.cz * 256 + r.p[i + 1] / 100, vx = d.cx * 256 + r.p[i + 2] / 100 - ax, vz = d.cz * 256 + r.p[i + 3] / 100 - az;
        const u = Math.max(0, Math.min(1, ((t.x - ax) * vx + (t.z - az) * vz) / (vx * vx + vz * vz || 1))), dd = Math.hypot(ax + vx * u - t.x, az + vz * u - t.z) - (r.rw ?? r.w) / 200;
        if (dd < best.d) best = { d: dd, id: r.id };
      }
    }
    if (best.d < 1.5) console.log(`${t.kind} s=${t.s.toFixed(0)} d=${t.d.toFixed(1)}: ${best.d.toFixed(1)} m from the edge of way ${best.id}`);
  }
}
