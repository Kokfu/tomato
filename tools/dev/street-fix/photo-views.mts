// Street fix round 2: game cameras for the photographs of one research file, straight from its tables: a survey of a
// street before anything is drawn (which views are weak, and what is in them).
// Each table row that names an `img/` file, a heading ("heading 92 deg", "(226 deg)") and a position ("1.5523,
// 110.3649") becomes a camera at 1.3 m looking along that heading. A position more than 1.5 m off every mapped
// carriageway is moved onto the nearest one within `snap` metres (dashcam positions lie a few metres off; a camera
// inside a building shows nothing); the move is printed and stored in the view (`moved`).
// Usage: node tools/dev/street-fix/photo-views.mts <research.md> <id filter regex> <out views.json> <out photo-map.json> [--snap=14]
//   node tools/dev/street-fix/photo-views.mts docs/research/street-photos/03-padungan-east.md "padungan-(0[7-9]|1[0-6])" v.json m.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { geoToWorld } from '../../../src/world/GeoProjection.ts';
import { ROAD_STYLE, ROAD_TYPES } from '../../../src/world/types.ts';

const [research, filter, outViews, outMap, ...rest] = process.argv.slice(2);
const snap = +(rest.find((a) => a.startsWith('--snap='))?.slice(7) ?? 14);
const re = new RegExp(filter);
const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
const chunks = new Map<string, any>();
const chunk = (cx: number, cz: number) => {
  const k = `${cx}_${cz}`;
  if (!chunks.has(k)) { const f = `public/data/kuching/chunks/${k}.json`; chunks.set(k, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null); }
  return chunks.get(k);
};
/** The nearest point on a carriageway's centre line, and how far it is. */
function nearest(x: number, z: number): { x: number; z: number; d: number; hw: number; id: number } {
  let best = { x, z, d: Infinity, hw: 0, id: 0 };
  const cx = Math.floor(x / 256), cz = Math.floor(z / 256);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const d = chunk(cx + dx, cz + dz);
    if (!d) continue;
    for (const r of d.roads) {
      if (ROAD_STYLE[ROAD_TYPES[r.t]].group < 2) continue;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const ax = d.cx * 256 + r.p[i] / 100, az = d.cz * 256 + r.p[i + 1] / 100, bx = d.cx * 256 + r.p[i + 2] / 100, bz = d.cz * 256 + r.p[i + 3] / 100;
        const vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1))), px = ax + vx * t, pz = az + vz * t, dd = Math.hypot(px - x, pz - z);
        if (dd < best.d) best = { x: px, z: pz, d: dd, hw: (r.rw ?? r.w) / 200, id: r.id };
      }
    }
  }
  return best;
}
const views: any[] = [], map: Record<string, string> = {};
for (const line of readFileSync(research, 'utf8').split(/\r?\n/)) {
  const c = line.split('|').map((s) => s.trim());
  if (c.length < 9) continue;
  const file = /`(?:img\/)?([a-z0-9-]+-\d+)\.jpg`/.exec(c[2])?.[1];
  if (!file || !re.test(file)) continue;
  const cam = c[c.length - 2], pos = /(-?\d+\.\d{3,}),\s*(\d+\.\d{3,})/.exec(cam), head = /(\d{1,3}) deg/.exec(cam);
  if (!pos || !head) { console.log(`${file}: no position or heading, left out`); continue; }
  const w = geoToWorld(+pos[1], +pos[2]);
  let x = w[0], z = w[1], moved = 0;
  const n = nearest(x, z);
  if (n.d > 1.5 && n.d <= snap) { x = n.x; z = n.z; moved = +n.d.toFixed(1); }
  const name = file.replace(/^[a-z]+-/, '');
  if (!views.length) views.push({ name: '00-warm', cam: { x: +x.toFixed(2), z: +z.toFixed(2), eye: 1.4, yaw: yawOf(+head[1]), pitch: 0.06, fov: 62 }, size: [1024, 768], wait: 2500 });
  views.push({ name, cam: { x: +x.toFixed(2), z: +z.toFixed(2), eye: 1.3, yaw: yawOf(+head[1]), pitch: 0.06, fov: 62 }, size: [1024, 768], wait: 1200, moved, way: n.id });
  map[name] = `${research.replace(/[^/]+$/, '')}img/${file}.jpg`;
  console.log(`${name}: (${x.toFixed(1)}, ${z.toFixed(1)}) heading ${head[1]}${moved ? `, moved ${moved} m onto way ${n.id}` : n.d > snap ? `, ${n.d.toFixed(0)} m from any carriageway: left where it is` : ''}`);
}
writeFileSync(outViews, JSON.stringify(views, null, 1));
writeFileSync(outMap, JSON.stringify(map, null, 1) + '\n');
console.log(`${views.length - 1} views -> ${outViews}, ${outMap}`);
