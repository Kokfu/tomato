// Street fix, place 2: what the map already puts between Main Bazaar's river-side carriageway and the river.
// Lists every building footprint whose centre is on the river side of the street, with its station along the street.
// Usage: node tools/dev/street-fix/wf-survey.mts
import { readFileSync, readdirSync } from 'node:fs';
import { MB_LINE, MB_NORTH, lineLength, pointAt, stationOf } from '../../../src/world/district/mainBazaar.ts';

const dir = 'public/data/kuching/chunks';
const L = lineLength(MB_LINE);
console.log('MB_LINE length', L.toFixed(0), 'MB_NORTH length', lineLength(MB_NORTH).toFixed(0));
const rows: string[] = [];
for (const f of readdirSync(dir)) {
  const m = /^(-?\d+)_(-?\d+)\.json$/.exec(f);
  if (!m || Math.abs(+m[1]) > 2 || Math.abs(+m[2]) > 2) continue;
  const d = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')), ox = +m[1] * 256, oz = +m[2] * 256;
  for (const b of d.buildings ?? []) {
    const r = b.r[0], n = r.length / 2;
    let cx = 0, cz = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) { const x = ox + r[i * 2] / 100, z = oz + r[i * 2 + 1] / 100; cx += x / n; cz += z / n; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const st = stationOf(cx, cz), sn = stationOf(cx, cz, MB_NORTH);
    if (st.d > 75 || sn.d >= st.d || st.s < -40 || st.s > L + 60) continue; // nearer the north carriageway than the main line = river side
    // extents along and across the street (the tangent of MB_NORTH at the centre), and the gap from the north carriageway's centre line to the near face
    const t = pointAt(MB_NORTH, sn.s);
    let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9;
    for (let i = 0; i < n; i++) { const x = ox + r[i * 2] / 100 - t.x, z = oz + r[i * 2 + 1] / 100 - t.z, al = x * t.tx + z * t.tz, ac = x * t.tz - z * t.tx; a0 = Math.min(a0, al); a1 = Math.max(a1, al); c0 = Math.min(c0, ac); c1 = Math.max(c1, ac); }
    const obb = ` along=${(a1 - a0).toFixed(1)} across=${(c1 - c0).toFixed(1)} near=${c0.toFixed(1)} far=${c1.toFixed(1)} sN=${sn.s.toFixed(0)}`;
    rows.push(`${String(Math.round(st.s)).padStart(4)}  d=${st.d.toFixed(0).padStart(3)}  ${f.replace('.json', '').padEnd(6)} id=${b.id} c=(${cx.toFixed(0)},${cz.toFixed(0)}) box=${(x1 - x0).toFixed(0)}x${(z1 - z0).toFixed(0)} h=${(b.h / 100).toFixed(1)} n=${n}${b.lm !== undefined ? ` lm=${b.lm}` : ''}${b.s ? ` s=${b.s}` : ''}${b.t !== undefined ? ` t=${b.t}` : ''}${b.name ? ` name=${b.name}` : ''}${obb}`);
  }
}
console.log(rows.sort().join('\n'));
