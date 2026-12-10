// E6b bench summary: p95 / median / avg fps per scenario and run, base e470a470 vs E6b, alternating pairs.
// (run on the drive-bench --out JSON files, not kept: summary.txt is its output; the .txt files are the runs themselves)
import fs from 'node:fs';
const files = fs.readdirSync('.').filter((f) => /^e6b-\d+-(base|e6b)\.json$/.test(f)).sort();
const rows = {}, out = [];
for (const f of files) {
  const who = f.includes('base') ? 'base' : 'e6b', j = JSON.parse(fs.readFileSync(f, 'utf8'));
  out.push(`${f}: ` + j.results.map((r) => `${r.name} p95 ${r.p95Ms} med ${r.medianMs} fps ${r.avgFps} progs ${r.programs?.join('/')}`).join(' | '));
  for (const r of j.results) ((rows[r.name] ??= { base: [], e6b: [] })[who]).push(r.p95Ms);
}
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length, med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
out.push('', 'p95 ms by scenario: base | e6b | mean diff | median diff');
for (const [k, v] of Object.entries(rows)) out.push(`${k}: [${v.base.join(', ')}] | [${v.e6b.join(', ')}] | ${(mean(v.e6b) - mean(v.base)).toFixed(1)} | ${(med(v.e6b) - med(v.base)).toFixed(1)}`);
console.log(out.join('\n'));
