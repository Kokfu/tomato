// Street fix round 2: which edges of the car graph are Ewe Hai Street, and how far they lie from the redrawn centre
// line (EH_LINE). Usage: node tools/dev/street-fix/eh-graph-probe.mts [--fixed]
import { readFileSync } from 'node:fs';
import { RouteGraph, type GraphFile } from '../../../src/ui/Router.ts';
import { EH_LINE } from '../../../src/world/district/eweHai.ts';
import { patchEweHaiGraph } from '../../../src/world/district/eweHaiGraph.ts';

const file = JSON.parse(readFileSync('public/data/kuching/drive-graph.json', 'utf8')) as GraphFile;
if (process.argv.includes('--fixed')) patchEweHaiGraph(file, true);
const g = new RouteGraph(file);
const dist = (x: number, z: number): number => {
  let best = Infinity;
  for (let i = 1; i < EH_LINE.length; i++) {
    const [ax, az] = EH_LINE[i - 1], [bx, bz] = EH_LINE[i], vx = bx - ax, vz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
    best = Math.min(best, Math.hypot(ax + vx * t - x, az + vz * t - z));
  }
  return best;
};
for (let e = 0; e < g.edgeCount; e++) {
  const p = g.epts[e];
  let far = 0, near = Infinity;
  for (let i = 0; i < p.length; i += 2) { const d = dist(p[i], p[i + 1]); far = Math.max(far, d); near = Math.min(near, d); }
  if (near > 12) continue;
  console.log(e, g.typeOf(e), g.names[g.ename[e]] ?? '-', 'flags', g.eflags[e], 'len', g.elen[e].toFixed(1), 'a', g.ea[e], [g.nx[g.ea[e]], g.nz[g.ea[e]]], 'b', g.eb[e], [g.nx[g.eb[e]], g.nz[g.eb[e]]],
    'max off line', far.toFixed(2), 'pts', p.map((v) => v.toFixed(1)).join(' '));
}
