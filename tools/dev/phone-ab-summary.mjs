// Phone speed (docs/perf-phone/NOTES.md): summary of a tools/dev/phone-ab.sh series: per build label and scenario, the runs' p95 / mean / median / render JS / calls / tris / scale.
// node tools/dev/phone-ab-summary.mjs <dir> [--runs]
import { readdirSync, readFileSync } from 'node:fs';
const dir = process.argv[2], showRuns = process.argv.includes('--runs');
const rows = {};
for (const f of readdirSync(dir).filter((f) => /^.+-\d+\.json$/.test(f)).sort()) {
  const [, label, r] = f.match(/^(.+)-(\d+)\.json$/);
  const j = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  for (const x of j.results) {
    const sc = x.name.split(' ')[0];
    const k = `${sc}|${label}`;
    (rows[k] ??= []).push({ r: +r, p95: x.p95Ms, mean: 1000 / x.avgFps, med: x.medianMs, rend: x.msPerFrame?.render ?? 0, calls: x.avgCalls, tris: x.maxTrisK, scale: x.adapt?.scale, o50: x.over50, n: x.frames, cpu: x.thermal?.before?.cluster1 });
  }
}
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
console.log('| scen | build | n | p95 median (runs) | mean ms avg (runs) | median | render JS | calls | tris k | scale |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const k of Object.keys(rows).sort()) {
  const a = rows[k].sort((x, y) => x.r - y.r), [sc, label] = k.split('|');
  const runs = (key, d = 1) => showRuns ? ' (' + a.map((x) => x[key].toFixed(d)).join(' ') + ')' : '';
  console.log(`| ${sc} | ${label} | ${a.length} | ${med(a.map((x) => x.p95)).toFixed(1)}${runs('p95')} | ${avg(a.map((x) => x.mean)).toFixed(2)}${runs('mean', 2)} | ${med(a.map((x) => x.med)).toFixed(1)} | ${avg(a.map((x) => x.rend)).toFixed(2)} | ${Math.round(avg(a.map((x) => x.calls)))} | ${Math.round(avg(a.map((x) => x.tris)))} | ${[...new Set(a.map((x) => x.scale))].join(',')} |`);
}
