// P3: what the adaptive quality did in phone runs recorded with `drive-bench --adapt`: per build and scenario, the
// pixel ratio and detail step over the frames, the controller's changes, and checks (never below the floor, no
// oscillation). Frame-time medians and p95 come from p1-summary.ts. Reads drive-bench JSON files.
// Usage: node tools/dev/p3-summary.ts <label>=<dir/prefix> ... [--out=file.json]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const OUT = process.argv.find((a) => a.startsWith('--out='))?.slice(6);
/** frameTimes columns (drive-bench.ts): dt at 1, pixel ratio at 12, detail step at 13. */
const DT = 1, PR = 12, STEP = 13;
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const out: any = {};
const lines = ['| Build | Scene | Run | p95 ms | Mean ms | Frames >33 ms | Pixel ratio (share of frames) | Detail step (share) | Settle s | Changes in the run (t s: scale/detail, mean ms, why) |', '|---|---|---|---|---|---|---|---|---|---|'];
for (const a of args) {
  const [label, prefix] = a.split('=');
  const dir = dirname(prefix), stem = basename(prefix);
  for (const f of readdirSync(dir).filter((x) => x.startsWith(stem) && x.endsWith('.json') && /^\d/.test(x.slice(stem.length))).sort()) {
    const j = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
    for (const r of j.results) {
      const sc = r.name.split(' ')[0], fr: number[][] = r.frameTimes;
      const share = (col: number) => {
        const m = new Map<number, number>();
        for (const x of fr) if (x[col] !== undefined) m.set(x[col], (m.get(x[col]) ?? 0) + 1);
        return [...m].sort((p, q) => q[0] - p[0]).map(([v, n]) => ({ v, share: +(n / fr.length).toFixed(2) }));
      };
      const mean = fr.reduce((s, x) => s + x[DT], 0) / fr.length, over = fr.filter((x) => x[DT] > 33.0).length / fr.length;
      const prs = share(PR), steps = share(STEP), log: any[] = r.adapt?.log ?? [];
      const run = { file: f, p95: r.p95Ms, median: r.medianMs, meanMs: +mean.toFixed(1), over33: +over.toFixed(3), pixelRatio: prs, detail: steps, minPixelRatio: Math.min(...fr.map((x) => x[PR] ?? Infinity)), settledS: r.adapt?.settledS, end: r.adapt ? { scale: r.adapt.scale, detail: r.adapt.detail } : null, log };
      ((out[label] ??= {})[sc] ??= []).push(run);
      const p = (v: { v: number; share: number }[]) => v.map((x) => `${x.v} (${Math.round(x.share * 100)} %)`).join(', ') || '–';
      lines.push(`| ${label} | ${sc} | ${f.replace('.json', '').slice(stem.length)} | ${run.p95} | ${run.meanMs} | ${Math.round(over * 100)} % | ${p(prs)} | ${p(steps)} | ${run.settledS ?? '–'} | ${log.map((c) => `${c.t}: ${c.scale}/${c.detail}, ${c.meanMs}, ${c.why}`).join('; ') || '–'} |`);
    }
  }
}
console.log(lines.join('\n'));
console.log('\nChecks and medians over runs:');
for (const [label, scs] of Object.entries<any>(out)) for (const [sc, runs] of Object.entries<any>(scs)) {
  // the log is cumulative over the page: the last scenario of a run holds all of it
  const mins = runs.map((r: any) => r.minPixelRatio).filter(Number.isFinite);
  const flips = runs.map((r: any) => { const w = r.log.filter((c: any) => c.why === 'headroom' || c.why === 'over'); let n = 0; for (let i = 1; i < w.length; i++) if (w[i].why !== w[i - 1].why && w[i].t - w[i - 1].t < 30) n++; return n; });
  console.log(`  ${label} ${sc}: p95 median ${med(runs.map((r: any) => r.p95))}, mean ${med(runs.map((r: any) => r.meanMs))} ms, lowest pixel ratio ${mins.length ? Math.min(...mins) : '–'}, up/down reversals within 30 s: ${flips.join(', ')}`);
}
if (OUT) writeFileSync(OUT, JSON.stringify(out, null, 1));
