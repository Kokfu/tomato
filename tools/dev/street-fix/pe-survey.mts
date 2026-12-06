// Street fix round 2, place 12 (Jalan Padungan east of the gate): what the map holds along the dual carriageway.
// Usage: node tools/dev/street-fix/pe-survey.mts            the roads of the corridor: way, kind, width, chunks, ends
//        node tools/dev/street-fix/pe-survey.mts --line     the line midway between the carriageways, every 20 m, for
//                                                           padunganEast.ts PE_LINE: [x, z, gap between the centre lines]
//        node tools/dev/street-fix/pe-survey.mts --tops     the measured crown tops within 34 m of that line (station, side, height)
//        node tools/dev/street-fix/pe-survey.mts --lamps    (prints nothing: lamps are generated, not stored)
import { existsSync, readFileSync } from 'node:fs';
import { ROAD_TYPES } from '../../../src/world/types.ts';
import { decodeCanopy } from '../../../src/world/canopy.ts';

export const KEYS = ['6_1', '6_2', '7_2', '8_2', '9_2', '10_2', '6_3', '7_3', '8_3', '9_3'];
const dir = 'public/data/kuching/chunks';
export const chunks = KEYS.filter((k) => existsSync(`${dir}/${k}.json`)).map((k) => JSON.parse(readFileSync(`${dir}/${k}.json`, 'utf8')));
/** A way's pieces in every chunk, joined end to end into one world-metre polyline (in the way's own direction). */
export function stitch(id: number): [number, number][] {
  const segs: [number, number][][] = [];
  for (const d of chunks) for (const r of d.roads) if (r.id === id) segs.push(Array.from({ length: r.p.length / 2 }, (_, i): [number, number] => [d.cx * 256 + r.p[i * 2] / 100, d.cz * 256 + r.p[i * 2 + 1] / 100]));
  if (!segs.length) return [];
  const out = segs.shift()!;
  while (segs.length) {
    let hit = false;
    for (let i = 0; i < segs.length && !hit; i++) {
      const s = segs[i], d0 = Math.hypot(s[0][0] - out[out.length - 1][0], s[0][1] - out[out.length - 1][1]), d1 = Math.hypot(s[s.length - 1][0] - out[0][0], s[s.length - 1][1] - out[0][1]);
      if (d0 < 0.6) { out.push(...s.slice(1)); segs.splice(i, 1); hit = true; }
      else if (d1 < 0.6) { out.unshift(...s.slice(0, -1)); segs.splice(i, 1); hit = true; }
    }
    if (!hit) break;
  }
  return out;
}
export const near = (line: [number, number][], x: number, z: number) => {
  let best = { d: Infinity, s: 0, side: 0, x: 0, z: 0 }, acc = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], vx = bx - ax, vz = bz - az, l = Math.hypot(vx, vz) || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (l * l))), px = ax + vx * t, pz = az + vz * t, d = Math.hypot(px - x, pz - z);
    if (d < best.d) best = { d, s: acc + t * l, side: Math.sign(vx * (z - az) - vz * (x - ax)), x: px, z: pz };
    acc += l;
  }
  return best;
};
/** The eastbound (north) carriageway from the gate to the far east, and the westbound (south) one, as mapped. */
export const EAST_WAYS = [1198221692, 647453016], WEST_WAYS = [1150131285];
const args = process.argv.slice(2);
if (process.argv[1]?.endsWith('pe-survey.mts')) {
  if (!args.length) {
    const seen = new Map<number, { t: string; w: number; f: number; keys: string[]; x0: number; x1: number; z0: number; z1: number; name?: string }>();
    for (const d of chunks) for (const r of d.roads) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < r.p.length; i += 2) { const x = d.cx * 256 + r.p[i] / 100, z = d.cz * 256 + r.p[i + 1] / 100; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      if (x1 < 1600 || x0 > 2700 || z1 < 560 || z0 > 760) continue;
      const e = seen.get(r.id) ?? { t: ROAD_TYPES[r.t], w: (r.rw ?? r.w) / 100, f: r.f, keys: [] as string[], x0, x1, z0, z1, name: r.n !== undefined ? d.names[r.n] : undefined };
      e.keys.push(`${d.cx}_${d.cz}`); e.x0 = Math.min(e.x0, x0); e.x1 = Math.max(e.x1, x1); e.z0 = Math.min(e.z0, z0); e.z1 = Math.max(e.z1, z1);
      seen.set(r.id, e);
    }
    for (const [id, e] of [...seen].sort((a, b) => a[1].x0 - b[1].x0)) console.log(`${id} ${e.t} w=${e.w} f=${e.f} x ${e.x0.toFixed(0)}..${e.x1.toFixed(0)} z ${e.z0.toFixed(0)}..${e.z1.toFixed(0)} ${e.keys.join(',')} ${e.name ?? ''}`);
    for (const d of chunks) console.log(`${d.cx}_${d.cz}: med ${(d.med ?? []).length} rbi ${(d.rbi ?? []).length} tops ${decodeCanopy(d.ct).length} furn ${Object.keys(d).join(',')}`);
  }
  const east = EAST_WAYS.flatMap((id) => stitch(id)), west = stitch(WEST_WAYS[0]);
  if (args.includes('--line')) {
    let acc = 0;
    const out: string[] = [];
    for (let i = 1; i < east.length; i++) {
      const [ax, az] = east[i - 1], [bx, bz] = east[i], l = Math.hypot(bx - ax, bz - az);
      for (let s = Math.ceil(acc / 20) * 20; s <= acc + l; s += 20) {
        const t = (s - acc) / l, x = ax + (bx - ax) * t, z = az + (bz - az) * t, w = near(west, x, z);
        out.push(`s=${s} east=(${x.toFixed(1)},${z.toFixed(1)}) [${((x + w.x) / 2).toFixed(1)}, ${((z + w.z) / 2).toFixed(1)}, ${w.d.toFixed(1)}]`);
      }
      acc += l;
    }
    console.log(out.join('\n'));
  }
  if (args.includes('--tops')) {
    const rows: string[] = [];
    for (const d of chunks) for (const t of decodeCanopy(d.ct)) {
      const x = d.cx * 256 + t.x, z = d.cz * 256 + t.z, q = near(east, x, z);
      if (q.d <= 34 && q.s > 1 ) rows.push(`${q.s.toFixed(0).padStart(5)} ${(q.side * q.d).toFixed(1).padStart(6)} h=${t.h.toFixed(1)} (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
    console.log(rows.sort().join('\n'));
  }
}
