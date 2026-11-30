// R1: p95 frame time per scenario and run for the drive-bench pairs (raw drive-bench outputs bench-<base|r1>-<pair>.json,
// kept outside the repo; docs/realism/r1/perf/bench.json is their compact copy), median over the pairs, candidate vs
// baseline. Usage: node tools/dev/r1-bench-summary.mts [dir of raw outputs]
import { readdirSync, readFileSync } from 'node:fs';

const dir = process.argv[2] ?? 'docs/realism/r1/perf';
type R = { name: string; p95Ms: number; over100: number; over200: number; compiles?: { dt: number }[] };
const by: Record<string, Record<string, number[]>> = {};
let stalls = 0, compileMax = 0;
for (const f of readdirSync(dir).filter((f) => /^bench-(base|r1)-\d+\.json$/.test(f))) {
  const build = f.split('-')[1];
  for (const r of (JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).results as R[])) {
    ((by[r.name] ??= {})[build] ??= []).push(r.p95Ms);
    if (build === 'r1') { stalls += r.over200; for (const c of r.compiles ?? []) compileMax = Math.max(compileMax, c.dt); }
  }
}
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
console.log('| Scenario | baseline p95 (runs) | R1 p95 (runs) | change of the medians |\n|---|---|---|---|');
for (const [name, v] of Object.entries(by)) {
  const b = v.base ?? [], c = v.r1 ?? [];
  const d = b.length && c.length ? `${(((med(c) - med(b)) / med(b)) * 100).toFixed(1)} %` : '-';
  console.log(`| ${name} | ${b.join(' / ')} ms | ${c.join(' / ')} ms | ${d} |`);
}
console.log(`R1 frames over 200 ms: ${stalls}; slowest frame with a late program compile: ${compileMax} ms`);
