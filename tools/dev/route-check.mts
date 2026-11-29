// P1 helper: route between two points on the drive graph and report its length, straightness and the roads it uses.
// Usage: node tools/dev/route-check.mts x0 z0 x1 z1
import { readFileSync } from 'node:fs';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';

const [x0, z0, x1, z1] = process.argv.slice(2).map(Number);
const g = new RouteGraph(JSON.parse(readFileSync('public/data/kuching/drive-graph.json', 'utf8')));
const r = g.route(x0, z0, x1, z1, { endEdge: (e) => isStoppingEdge(g, e) });
if (!r) { console.log('no route'); process.exit(1); }
const p = r.points;
let len = 0, turns = 0;
for (let k = 2; k < p.length; k += 2) len += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
for (let k = 4; k < p.length; k += 2) {
  const a = Math.atan2(p[k - 2] - p[k - 4], p[k - 1] - p[k - 3]), b = Math.atan2(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
  const d = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
  if (d > 0.5) turns++;
}
const chunks = new Set<string>();
for (let k = 0; k < p.length; k += 2) chunks.add(`${Math.floor(p[k] / 256)}_${Math.floor(p[k + 1] / 256)}`);
console.log(JSON.stringify({ points: p.length / 2, len: Math.round(len), span: Math.round(Math.hypot(x1 - x0, z1 - z0)), turnsOver30deg: turns, chunks: chunks.size, first: [p[0], p[1]], last: [p[p.length - 2], p[p.length - 1]], keys: Object.keys(r).join(',') }));
