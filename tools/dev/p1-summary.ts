// P1: medians over phone runs per build and scenario, and the cause of every frame over 100 ms.
// Reads drive-bench JSON files (best recorded with --gl-calls --who-geo) and writes Markdown to stdout, JSON to --out.
// Usage: node tools/dev/p1-summary.ts <label>=<glob-prefix> ... [--out=perf.json]
//   e.g. node tools/dev/p1-summary.ts p0=docs/south/p0/raw/phone-res1- p1=docs/south/p1/raw/after-res1-
// A slow frame's cause (from the bench's `worst` list, the 8 slowest frames of each run):
//   build   - chunk building on the main thread (build + decor job time) is over half the frame
//   upload  - this frame or the one before sent over 500 KB of buffers or textures, or waited over 20 ms on a sync GL
//             query (a query waits behind the uploads queued before it)
//   gc      - the heap shrank inside a timed call
//   other   - none of these: no build, no upload and no GC the bench can see (on the phone the heap is too coarse to see
//             a GC, so P0's major GCs land here; traced P1 frames of this kind were GPU-process stalls)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const OUT = process.argv.find((a) => a.startsWith('--out='))?.slice(6);
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const uploadKB = (g: any) => (g ? (g.bufferDataKB ?? 0) + (g.texSubImage2DKB ?? 0) + (g.texImage2DKB ?? 0) + (g.bufferSubDataKB ?? 0) : 0);
function cause(w: any): string {
  const build = (w.build ?? 0) + (w.decor ?? 0);
  if (build > w.dt / 2) return 'build';
  if (w.gc) return 'gc';
  const kb = Math.max(uploadKB(w.gl), uploadKB(w.prevGl));
  if (kb > 500 || (w.gl?.getProgramParameterMs ?? 0) > 20) return `upload ${Math.round(kb)} KB${w.ng?.length ? ` (${w.ng[0][0]})` : ''}`;
  if (!w.gl) return 'unknown (no --gl-calls)';
  // (a chunk swap deletes the old mesh's buffers in the frame before: noted, as a lead)
  if ((w.prevGl?.deleteBuffer ?? 0) + (w.gl?.deleteBuffer ?? 0) >= 10) return 'other (after buffer deletes)';
  return 'other';
}
const table: any = {};
for (const a of args) {
  const [label, prefix] = a.split('=');
  const dir = dirname(prefix), stem = basename(prefix);
  const files = readdirSync(dir).filter((f) => f.startsWith(stem) && f.endsWith('.json')).sort();
  for (const f of files) {
    const j = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
    for (const r of j.results) {
      const sc = r.name.split(' ')[0];
      const t = ((table[label] ??= {})[sc] ??= { runs: [] as any[] });
      t.runs.push({
        file: f, median: r.medianMs, p95: r.p95Ms, worst: r.worstMs, over50: r.over50, over100: r.over100, frames: r.frames,
        tris: r.maxTrisK, calls: r.maxCalls, buildMax: r.buildMsMax, decorMax: r.decorMsMax,
        slow: (r.worst ?? []).filter((w: any) => w.dt > 100).map((w: any) => ({ dt: w.dt, cause: cause(w) })),
        unbuilt: r.collision?.unbuiltFrames, reached: r.collision?.reached, maxKmh: r.collision?.maxKmh,
        thermal: r.thermal ? { before: r.thermal.before?.cluster1, after: r.thermal.after?.cluster1, battery: r.thermal.before?.battery } : undefined,
      });
    }
  }
}
const lines: string[] = ['| Build | Scene | Runs | Median ms | p95 ms (each run) | Worst ms (each run) | >100 ms (each run) | Frames over 100 ms by cause |', '|---|---|---|---|---|---|---|---|'];
for (const [label, scs] of Object.entries<any>(table)) {
  for (const [sc, t] of Object.entries<any>(scs)) {
    const R = t.runs;
    t.median = med(R.map((r: any) => r.median)); t.p95 = med(R.map((r: any) => r.p95)); t.worst = med(R.map((r: any) => r.worst));
    const causes: Record<string, number> = {};
    for (const r of R) for (const s of r.slow) { const c = s.cause.split(' (')[0].replace(/ \d+ KB/, ''); causes[c] = (causes[c] ?? 0) + 1; }
    t.causes = causes;
    lines.push(`| ${label} | ${sc} | ${R.length} | ${t.median} | **${t.p95}** (${R.map((r: any) => r.p95).join(', ')}) | ${t.worst} (${R.map((r: any) => r.worst).join(', ')}) | ${R.map((r: any) => r.over100).join(', ')} | ${Object.entries(causes).map(([c, n]) => `${c} ${n}`).join(', ') || '–'} |`);
  }
}
console.log(lines.join('\n'));
console.log('\nSlow frames (> 100 ms):');
for (const [label, scs] of Object.entries<any>(table)) for (const [sc, t] of Object.entries<any>(scs)) for (const r of t.runs) for (const s of r.slow) console.log(`  ${label} ${sc} ${r.file}: ${s.dt} ms ${s.cause}`);
if (OUT) writeFileSync(OUT, JSON.stringify(table, null, 1));
