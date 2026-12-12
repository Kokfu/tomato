// Street fix round 4: the table of one phone A/B folder (tools/dev/street-fix/phone-ab2.sh): p95 and median per route
// and arm, the on and off means and their difference, max triangles and mean draw calls, and each arm's page size
// (every arm should be portrait, css 360 x 700). Reads <dir>/<on|off>-<n>-res1-1.json.
// Usage: node tools/dev/street-fix/phone-ab-table.mjs <dir> [--title="Phone A/B: flag `x` (off arm `x=0`)"]
import { readdirSync, readFileSync } from 'node:fs';

const [dir, ...rest] = process.argv.slice(2);
const title = rest.find((a) => a.startsWith('--title='))?.slice(8) ?? `Phone A/B: ${dir}`;
const arms = {};
for (const f of readdirSync(dir).filter((f) => /^(on|off)-\d+-res1-1\.json$/.test(f)).sort()) arms[f.replace('-res1-1.json', '')] = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
const tags = Object.keys(arms).sort((a, b) => (a.startsWith('on') === b.startsWith('on') ? a.localeCompare(b) : a.startsWith('on') ? -1 : 1));
const on = tags.filter((t) => t.startsWith('on')), off = tags.filter((t) => t.startsWith('off'));
const routes = [...new Set(tags.flatMap((t) => arms[t].results.map((r) => r.name.replace(/ cold$/, ''))))];
const val = (t, route, k) => arms[t].results.find((r) => r.name.replace(/ cold$/, '') === route)?.[k];
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sign = (d) => (d >= 0 ? '+' : '') + d.toFixed(1);
const out = [`# ${title}`, ''];
out.push(`Build: ${arms[tags[0]].dist ?? '?'}`);
out.push(`Arms in the order run: ${[...tags].sort((a, b) => arms[a].when.localeCompare(arms[b].when)).map((t) => `${t} (ended ${arms[t].when})`).join(', ')}.`);
out.push(`Page size (css) per arm: ${tags.map((t) => `${t} ${arms[t].meta.css.join(' x ')}`).join(', ')}. Preset ${arms[tags[0]].meta.quality}, pixel ratio ${arms[tags[0]].meta.pixelRatio}.`, '');
for (const [k, name] of [['p95Ms', 'p95 ms'], ['medianMs', 'median ms']]) {
  out.push(`## ${name}`, '', `| Route | ${tags.join(' | ')} | on mean | off mean | on - off |`, `|---|${tags.map(() => '---|').join('')}---|---|---|`);
  const mo = [], mf = [];
  for (const r of routes) {
    const a = mean(on.map((t) => val(t, r, k))), b = mean(off.map((t) => val(t, r, k)));
    mo.push(a); mf.push(b);
    out.push(`| ${r} | ${tags.map((t) => val(t, r, k)?.toFixed(1) ?? '').join(' | ')} | ${a.toFixed(1)} | ${b.toFixed(1)} | ${sign(a - b)} |`);
  }
  out.push(`| mean of routes | ${tags.map(() => '').join(' | ')} | ${mean(mo).toFixed(1)} | ${mean(mf).toFixed(1)} | ${sign(mean(mo) - mean(mf))} |`, '');
}
out.push('## Max triangles (thousand) and mean draw calls, on / off', '');
for (const r of routes) out.push(`- ${r}: ${mean(on.map((t) => val(t, r, 'maxTrisK'))).toFixed(0)} / ${mean(off.map((t) => val(t, r, 'maxTrisK'))).toFixed(0)} thousand, ${mean(on.map((t) => val(t, r, 'avgCalls'))).toFixed(0)} / ${mean(off.map((t) => val(t, r, 'avgCalls'))).toFixed(0)} calls, frames over 50 ms ${mean(on.map((t) => val(t, r, 'over50'))).toFixed(1)} / ${mean(off.map((t) => val(t, r, 'over50'))).toFixed(1)}`);
console.log(out.join('\n'));
