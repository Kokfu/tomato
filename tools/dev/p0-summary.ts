// P0 (PLAN_SOUTH.md): summary of the drive-bench runs in a folder: per device, render resolution and scenario, the
// median over runs of each frame statistic and of each system's ms per frame. Writes perf.json and prints Markdown tables.
// Usage: node tools/dev/p0-summary.ts <rawDir> <perf.json>
// Run files are named <device>-res<factor>-<n>.json (tools/dev/phone-bench.sh, and the emulated bench by hand).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const [dir, outFile] = process.argv.slice(2);
const med = (a: number[]) => { const s = a.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); return s.length ? +(s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2).toFixed(2) : null; };
const groups = new Map<string, any[]>();
const metas: Record<string, any> = {};
for (const f of readdirSync(dir).filter((x) => /^(phone|bench)-res[\d.]+-\d+\.json$/.test(x)).sort()) {
  const [, device, res] = /^(phone|bench)-res([\d.]+)-/.exec(f)!;
  const d = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  metas[`${device}-res${res}`] ??= { gl: d.meta.gl, buffer: d.meta.buffer, css: d.meta.css, dpr: d.meta.dpr, pixelRatio: d.meta.pixelRatio, quality: d.meta.quality };
  for (const r of d.results) {
    const sc = r.name.split(' ')[0];
    const key = `${device}|${res}|${sc}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push({ file: f, loadMs: d.meta.loadMs, ...r });
  }
}
const STATS = ['medianMs', 'p95Ms', 'p99Ms', 'worstMs', 'over50', 'over100', 'avgFps', 'maxTrisK', 'maxCalls', 'avgCalls', 'buildMsMax', 'buildTotalMsMax', 'decorMsMax', 'peakHeapMB'];
const BUCKETS = ['render', 'other', 'physics', 'life', 'camera', 'world.update', 'chunks.update', 'build', 'v5.update', 'minimap', 'play', 'gps'];
const out: any = { when: new Date().toISOString(), meta: metas, runs: {} as Record<string, any> };
for (const [key, runs] of [...groups.entries()].sort()) {
  const [device, res, sc] = key.split('|');
  const row: any = { device, res: +res, scenario: sc, runs: runs.length, files: runs.map((r) => r.file) };
  for (const s of STATS) row[s] = med(runs.map((r) => r[s]));
  row.p95Each = runs.map((r) => r.p95Ms);
  row.worstEach = runs.map((r) => r.worstMs);
  row.msPerFrame = Object.fromEntries(BUCKETS.map((b) => [b, med(runs.map((r) => r.msPerFrame?.[b] ?? 0))]));
  row.stageMax = Object.fromEntries(['terrain', 'roads', 'shore', 'buildings', 'landmarks', 'upload', 'decor'].map((s) => [s, Math.max(0, ...runs.map((r) => r.stageMax?.[s] ?? 0))]));
  row.thermal = runs.map((r) => r.thermal ? { battery: [r.thermal.before?.battery, r.thermal.after?.battery], cpu: [r.thermal.before?.cluster1, r.thermal.after?.cluster1], gpu: [r.thermal.before?.gpu, r.thermal.after?.gpu], status: r.thermal.after?.thermalStatus } : null).filter(Boolean);
  row.slowFrames = med(runs.map((r) => r.slowFrameAttribution?.n));
  row.slowShare = Object.fromEntries(['render', 'other', 'build', 'physics', 'life'].map((b) => [b, med(runs.map((r) => r.slowFrameAttribution?.totalMs ? (r.slowFrameAttribution[b] ?? 0) / r.slowFrameAttribution.totalMs : 0))]));
  out.runs[`${device}-res${res}-${sc}`] = row;
}
writeFileSync(outFile, JSON.stringify(out, null, 1));
const rows = Object.values(out.runs) as any[];
console.log('| Device | Res | Scene | Runs | Median ms | p95 ms (each run) | p99 | Worst (each run) | >50 ms | >100 ms | Tris k | Calls |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.device} | ${r.res} | ${r.scenario} | ${r.runs} | ${r.medianMs} | ${r.p95Ms} (${r.p95Each.join(', ')}) | ${r.p99Ms} | ${r.worstMs} (${r.worstEach.join(', ')}) | ${r.over50} | ${r.over100} | ${r.maxTrisK} | ${r.maxCalls} |`);
console.log('\n| Device | Res | Scene | ' + BUCKETS.join(' | ') + ' |');
console.log('|---|---|---|' + BUCKETS.map(() => '---').join('|') + '|');
for (const r of rows) console.log(`| ${r.device} | ${r.res} | ${r.scenario} | ` + BUCKETS.map((b) => r.msPerFrame[b]).join(' | ') + ' |');
console.log('\n| Device | Res | Scene | build slice max | build total max | stage max (roads / buildings / landmarks / decor) | slow-frame share render / other / build / physics |');
console.log('|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.device} | ${r.res} | ${r.scenario} | ${r.buildMsMax} | ${r.buildTotalMsMax} | ${r.stageMax.roads} / ${r.stageMax.buildings} / ${r.stageMax.landmarks} / ${r.stageMax.decor} | ${['render', 'other', 'build', 'physics'].map((b) => r.slowShare[b]).join(' / ')} |`);
