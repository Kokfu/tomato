// Street fix, place 4: the Jalan Padungan frontages (district/padungan.ts PADUNGAN_FRONTS) with where each one stands,
// and the median between the two carriageways. Usage: node tools/dev/street-fix/pd-survey.mts [--median]
import { readFileSync } from 'node:fs';
import { PADUNGAN_FRONTS, PADUNGAN_KEYS } from '../../../src/world/district/padungan.ts';
import { unitsAlong } from '../../../src/world/arch/frontage.ts';
import { EAST, WEST } from './pd-views.mts';

const dir = 'public/data/kuching/chunks';
const near = (line: number[][], x: number, z: number) => {
  let best = { d: Infinity, s: 0, side: 0, x: 0, z: 0 }, acc = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], vx = bx - ax, vz = bz - az, l = Math.hypot(vx, vz) || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (l * l))), px = ax + vx * t, pz = az + vz * t, d = Math.hypot(px - x, pz - z);
    if (d < best.d) best = { d, s: acc + t * l, side: Math.sign(vx * (z - az) - vz * (x - ax)), x: px, z: pz };
    acc += l;
  }
  return best;
};
if (process.argv.includes('--median')) {
  // midway between the carriageways, every 10 m of the eastbound one: x, z, clear half width (to the kerbs of 6.6 m carriageways)
  let acc = 0;
  const out: string[] = [];
  for (let i = 1; i < EAST.length; i++) {
    const [ax, az] = EAST[i - 1], [bx, bz] = EAST[i], l = Math.hypot(bx - ax, bz - az);
    for (let s = Math.ceil(acc / 10) * 10; s <= acc + l; s += 10) {
      const t = (s - acc) / l, x = ax + (bx - ax) * t, z = az + (bz - az) * t, w = near(WEST, x, z);
      out.push(`s=${s} east=(${x.toFixed(1)},${z.toFixed(1)}) mid=(${((x + w.x) / 2).toFixed(1)},${((z + w.z) / 2).toFixed(1)}) gap=${w.d.toFixed(1)} half=${(w.d / 2 - 3.3).toFixed(1)}`);
    }
    acc += l;
  }
  console.log(out.join('\n'));
  console.log('EAST', JSON.stringify(EAST.map((p) => p.map((v) => +v.toFixed(1)))));
  console.log('WEST', JSON.stringify(WEST.map((p) => p.map((v) => +v.toFixed(1)))));
} else {
  for (const k of PADUNGAN_KEYS) {
    const d = JSON.parse(readFileSync(`${dir}/${k}.json`, 'utf8'));
    for (const b of d.buildings) for (const e of PADUNGAN_FRONTS[b.id] ?? []) {
      const r = b.r[0], n = r.length / 2, j = (e + 1) % n;
      const ax = d.cx * 256 + r[e * 2] / 100, az = d.cz * 256 + r[e * 2 + 1] / 100, bx = d.cx * 256 + r[j * 2] / 100, bz = d.cz * 256 + r[j * 2 + 1] / 100;
      const len = Math.hypot(bx - ax, bz - az), a = near(EAST, ax, az), c = near(EAST, bx, bz);
      console.log(`${k} ${b.id}:${e} lots=${unitsAlong(len).n} len=${len.toFixed(1)} from (${ax.toFixed(0)},${az.toFixed(0)}) s=${a.s.toFixed(0)} to (${bx.toFixed(0)},${bz.toFixed(0)}) s=${c.s.toFixed(0)} side=${a.side > 0 ? 'south' : 'north'} d=${a.d.toFixed(1)} h=${b.h} lv=${b.a?.lv ?? '-'} f=${JSON.stringify(b.a?.f)}`);
    }
  }
}
if (process.argv.includes('--line')) {
  // the median's centre line for padunganStreet.ts PD_MEDIAN: [x, z, clear half width], every 10 m of the eastbound way
  let acc = 0;
  const out: string[] = [];
  for (let i = 1; i < EAST.length; i++) {
    const [ax, az] = EAST[i - 1], [bx, bz] = EAST[i], l = Math.hypot(bx - ax, bz - az);
    for (let s = Math.ceil(acc / 10) * 10; s <= acc + l; s += 10) {
      const t = (s - acc) / l, x = ax + (bx - ax) * t, z = az + (bz - az) * t, w = near(WEST, x, z), half = w.d / 2 - 3.3;
      if (s >= 60 && s <= 600) out.push(`[${((x + w.x) / 2).toFixed(1)}, ${((z + w.z) / 2).toFixed(1)}, ${half.toFixed(1)}]`);
    }
    acc += l;
  }
  console.log(out.join(', '));
}
