// S3a: p95 / median / frames over 100 ms per scenario over a phone series (drive-bench JSON files of one directory).
// Usage: node tools/dev/s3a-summary.mts <dir> [prefix=day-res1-]
import { readdirSync, readFileSync } from 'node:fs';
const [dir, prefix = 'day-res1-'] = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.startsWith(prefix) && f.endsWith('.json')).sort();
const rows: Record<string, { p95: number[]; med: number[]; over100: number[]; worst: number[]; tris: number[]; scale: number[] }> = {};
for (const f of files) for (const r of JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).results) {
  const k = r.name.split(' ')[0];
  const o = (rows[k] ??= { p95: [], med: [], over100: [], worst: [], tris: [], scale: [] });
  o.p95.push(r.p95Ms); o.med.push(r.medianMs); o.over100.push(r.over100); o.worst.push(r.worstMs); o.tris.push(r.maxTrisK); o.scale.push(r.adapt?.scale ?? 1);
}
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log(`${files.length} runs: ${files.join(', ')}`);
for (const [k, o] of Object.entries(rows)) console.log(`${k}: p95 ${median(o.p95)} (${o.p95.join(', ')}) median ${median(o.med)} >100ms ${o.over100.join('/')} worst ${o.worst.map((w) => w.toFixed(0)).join('/')} maxTrisK ${o.tris.join('/')} scale ${o.scale.join('/')}`);
