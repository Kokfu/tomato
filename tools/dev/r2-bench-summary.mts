// R2: frame times per scenario of alternating phone-bench pairs (tools/dev/phone-bench.sh with BASE=): the p95 of each
// run, the median over the runs, candidate vs baseline, and the long frames. Writes a compact copy of the raw outputs.
//   node tools/dev/r2-bench-summary.mts <dir of raw outputs> <candidate tag> [--out=docs/realism/r2/perf/bench.json]
// Files read: <dir>/<tag>-res1-<n>.json and <dir>/<tag>-base-res1-<n>.json.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const [dir, tag] = process.argv.slice(2);
const out = process.argv.find((a) => a.startsWith('--out='))?.slice(6);
type R = { name: string; medianMs: number; p95Ms: number; p99Ms: number; worstMs: number; over50: number; over100: number; over200: number; compiles?: { dt: number }[] };
const runs: ({ build: 'base' | 'new'; run: number; when: string } & Omit<R, 'compiles'> & { compileMaxMs: number })[] = [];
for (const f of readdirSync(dir).sort()) {
  const m = f.match(new RegExp(`^${tag}(-base)?-res1-(\\d+)\\.json$`));
  if (!m) continue;
  const j = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as { when: string; results: R[] };
  for (const r of j.results) {
    runs.push({ build: m[1] ? 'base' : 'new', run: +m[2], when: j.when, name: r.name, medianMs: r.medianMs, p95Ms: r.p95Ms, p99Ms: r.p99Ms, worstMs: r.worstMs, over50: r.over50, over100: r.over100, over200: r.over200, compileMaxMs: Math.max(0, ...(r.compiles ?? []).map((c) => c.dt)) });
  }
}
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
console.log('| Scenario | baseline p95 (runs) | candidate p95 (runs) | change of the medians | frames > 100 ms base / new | > 200 ms base / new | slowest late compile base / new |\n|---|---|---|---|---|---|---|');
for (const name of [...new Set(runs.map((r) => r.name))]) {
  const of = (b: string) => runs.filter((r) => r.name === name && r.build === b).sort((x, y) => x.run - y.run);
  const b = of('base'), c = of('new');
  const list = (a: typeof b) => a.map((r) => r.p95Ms).join(' / ');
  const sum = (a: typeof b, k: 'over100' | 'over200') => a.reduce((s, r) => s + r[k], 0);
  const d = b.length && c.length ? `${(((med(c.map((r) => r.p95Ms)) - med(b.map((r) => r.p95Ms))) / med(b.map((r) => r.p95Ms))) * 100).toFixed(1)} %` : '-';
  console.log(`| ${name} | ${list(b)} | ${list(c)} | ${d} | ${sum(b, 'over100')} / ${sum(c, 'over100')} | ${sum(b, 'over200')} / ${sum(c, 'over200')} | ${Math.max(0, ...b.map((r) => r.compileMaxMs))} / ${Math.max(0, ...c.map((r) => r.compileMaxMs))} ms |`);
}
if (out) { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, JSON.stringify(runs, null, 1)); }
