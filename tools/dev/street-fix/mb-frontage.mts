// Street fix, Main Bazaar: where each frontage lot stands, and which lot each reference photo's camera faces.
// Usage: node tools/dev/street-fix/mb-frontage.mts [--cams]
import { readFileSync, readdirSync } from 'node:fs';
import { geoToWorld } from '../../../src/world/GeoProjection.ts';
import { CHUNK_SIZE, QUANT } from '../../../src/world/config.ts';
import { FRONTS, FRONTS_PHOTO, MB_LINE, stationOf, planFront } from '../../../src/world/district/mainBazaar.ts';

const dir = 'public/data/kuching/chunks';
const want = new Set(Object.keys(FRONTS).map((k) => Number(k.split(':')[0])));
const found = new Map<number, { ring: number[]; ox: number; oz: number; f: number[] }>();
for (const f of readdirSync(dir)) {
  const m = /^(-?\d+)_(-?\d+)\.json$/.exec(f);
  if (!m || Math.abs(+m[1]) > 2 || Math.abs(+m[2]) > 2) continue;
  const d = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  for (const b of d.buildings ?? []) if (want.has(b.id) && !found.has(b.id)) found.set(b.id, { ring: b.r[0].map((v: number) => v / QUANT), ox: d.cx * CHUNK_SIZE, oz: d.cz * CHUNK_SIZE, f: b.a?.f ?? [] });
}
export interface LotPos { no: number; key: string; u: number; x: number; z: number; s: number; w: number; nx: number; nz: number }
export const lots: LotPos[] = [];
for (const [key, def] of Object.entries(FRONTS)) {
  const [id, e] = key.split(':').map(Number);
  const b = found.get(id);
  if (!b) { console.log('missing', id); continue; }
  const n = b.ring.length / 2, j = (e + 1) % n;
  const ax = b.ox + b.ring[e * 2], az = b.oz + b.ring[e * 2 + 1], bx = b.ox + b.ring[j * 2], bz = b.oz + b.ring[j * 2 + 1];
  const len = Math.hypot(bx - ax, bz - az);
  const sa = stationOf(ax, az).s, sb = stationOf(bx, bz).s;
  const pl = planFront(id, e, len);
  console.log(`${key}  n=${def.n} first=${def.first} len=${len.toFixed(1)} lot=${(len / def.n).toFixed(2)}  s ${sa.toFixed(1)}..${sb.toFixed(1)}  d=${stationOf(ax, az).d.toFixed(1)}/${stationOf(bx, bz).d.toFixed(1)}  fronts=${b.f.join(',')} ringN=${n}`);
  for (let u = 0; u < def.n; u++) {
    const t = (u + 0.5) / def.n;
    const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    lots.push({ no: pl[u].no!, key, u, x, z, s: stationOf(x, z).s, w: len / def.n, nx: 0, nz: 0 });
  }
}
// Mapillary camera positions of the frontal photographs (docs/research/street-photos/01-main-bazaar-waterfront.md).
const cams: [string, number, number, number][] = [
  ['mb-01', 1.55892, 110.34667, 209], ['mb-02', 1.55885, 110.34681, 218], ['mb-03', 1.55881, 110.34686, 219], ['mb-04', 1.55874, 110.34694, 219],
  ['mb-05', 1.55868, 110.347, 219], ['mb-06', 1.55862, 110.34705, 220], ['mb-07', 1.55858, 110.34715, 207], ['mb-08', 1.55852, 110.34728, 213],
  ['mb-09', 1.55846, 110.34736, 213], ['mb-10', 1.55842, 110.34741, 213], ['mb-11', 1.55832, 110.34755, 206], ['mb-12', 1.55831, 110.34764, 200],
  ['mb-13', 1.55827, 110.34773, 197], ['mb-14', 1.55823, 110.34782, 198], ['mb-15', 1.55819, 110.34792, 201], ['mb-16', 1.55814, 110.348, 208],
  ['mb-17', 1.55809, 110.3481, 200], ['mb-18', 1.55807, 110.34822, 226], ['mb-19', 1.55799, 110.34827, 238],
];
if (process.argv.includes('--cams')) {
  for (const [name, lat, lon, hdg] of cams) {
    const [x, z] = geoToWorld(lat, lon);
    const st = stationOf(x, z);
    // Ray along the heading (compass: 0 = north = -z, 90 = east = +x) to the nearest lot centre line.
    const dx = Math.sin((hdg * Math.PI) / 180), dz = -Math.cos((hdg * Math.PI) / 180);
    let best: LotPos | null = null, bd = 1e9;
    for (const l of lots) {
      const t = (l.x - x) * dx + (l.z - z) * dz;
      if (t < 0) continue;
      const off = Math.abs((l.x - x) * dz - (l.z - z) * dx);
      if (off < bd) { bd = off; best = l; }
    }
    let near: LotPos | null = null, nd = 1e9;
    for (const l of lots) { const d = Math.hypot(l.x - x, l.z - z); if (d < nd) { nd = d; near = l; } }
    console.log(`${name}  world ${x.toFixed(1)}, ${z.toFixed(1)}  s=${st.s.toFixed(1)} d=${st.d.toFixed(1)} side=${st.side}  faces No ${best?.no} (ray miss ${bd.toFixed(1)} m)  nearest No ${near?.no} at ${nd.toFixed(1)} m`);
  }
}
void MB_LINE;

// --views=<out.json>: fixed cameras for the before/after pairs. Each faces the point of the frontage that the reference
// photograph is centred on, given as a house number (a lot No n spans n .. n+1; 28.0 = the party wall between 27 and 28)
// in the photo-verified numbering (block 2 = Nos 23-40 in 18 lots, block 3 from No 41), from 12.5 m out, like the photos.
const viewsArg = process.argv.find((a) => a.startsWith('--views='));
if (viewsArg) {
  const { writeFileSync } = await import('node:fs');
  const LAYOUT = FRONTS_PHOTO as Record<string, { n: number; first: number }>;
  const at = (c: number): { x: number; z: number; nx: number; nz: number } => {
    const keys = Object.keys(LAYOUT);
    for (let q = 0; q < keys.length; q++) {
      const key = keys[q], def = LAYOUT[key];
      const lastOfBlock = q === keys.length - 1 || keys[q + 1].split(':')[0] !== key.split(':')[0];
      if (c < def.first || c > def.first + def.n + (lastOfBlock ? 0.6 : 0)) continue;
      const [id, e] = key.split(':').map(Number);
      const b = found.get(id)!;
      const n = b.ring.length / 2, j = (e + 1) % n;
      const ax = b.ox + b.ring[e * 2], az = b.oz + b.ring[e * 2 + 1], bx = b.ox + b.ring[j * 2], bz = b.oz + b.ring[j * 2 + 1];
      const len = Math.hypot(bx - ax, bz - az), t = (c - def.first) / def.n;
      // outward normal: the side MB_LINE is on
      let nx = -(bz - az) / len, nz = (bx - ax) / len;
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      if (stationOf(x + nx * 3, z + nz * 3).d > stationOf(x, z).d) { nx = -nx; nz = -nz; }
      return { x, z, nx, nz };
    }
    throw new Error(`no lot ${c}`);
  };
  const shots: [string, number][] = [
    ['mb-01', 28.0], ['mb-02', 31.0], ['mb-03', 33.0], ['mb-04', 36.0], ['mb-05', 38.0], ['mb-06', 40.3], ['mb-07', 41.2], ['mb-08', 44.6], ['mb-09', 47.0],
    ['mb-10', 48.6], ['mb-11', 52.6], ['mb-12', 54.9], ['mb-13', 57.0], ['mb-14', 59.1], ['mb-15', 61.6], ['mb-16', 64.3], ['mb-17', 67.0], ['mb-18', 69.1], ['mb-19', 72.0],
    // not photographed: the west third
    ['mb-w1', 5.0], ['mb-w2', 13.0], ['mb-w3', 20.0], ['mb-w4', 24.5],
  ];
  const views: any[] = [{ name: '00-warm', cam: { x: 262, z: -40.5, eye: 1.7, yaw: 0.95, pitch: 0.02, fov: 70 }, size: [1024, 768], wait: 2500 }];
  const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
  for (const [name, c] of shots) {
    const p = at(c), dist = 12.5;
    const x = p.x + p.nx * dist, z = p.z + p.nz * dist;
    const compass = (Math.atan2(-p.nx, p.nz) * 180) / Math.PI; // look direction = -n; compass 0 = north = -z
    views.push({ name, cam: { x: +x.toFixed(2), z: +z.toFixed(2), eye: 1.5, yaw: yawOf(compass), pitch: 0.24, fov: 68 }, size: [1024, 768], wait: 900 });
  }
  // along the street, like the 2018 dashcam frames (river-side carriageway, looking south-east), and from the walk
  const dash: [string, number, number, number][] = [['mb-27', 1.55949, 110.34607, 126], ['mb-29', 1.55882, 110.34703, 126], ['mb-30', 1.55831, 110.34788, 117], ['mb-31', 1.55791, 110.34845, 141]];
  for (const [name, lat, lon, hdg] of dash) {
    const [x, z] = geoToWorld(lat, lon);
    views.push({ name, cam: { x: +x.toFixed(2), z: +z.toFixed(2), eye: 1.4, yaw: yawOf(hdg), pitch: 0.03, fov: 55 }, size: [1024, 768], wait: 900 });
  }
  views.push({ name: 'mb-walk', cam: { x: 200, z: -105, eye: 1.7, yaw: 2.534, pitch: 0.03, fov: 75 }, size: [1024, 768], wait: 900 });
  // from over the river, looking back at the row: the roofs, the storeys, the median
  for (const [name, c] of [['mb-aerial', 36.0], ['mb-aerial2', 56.0]] as [string, number][]) {
    const p = at(c), compass = (Math.atan2(-p.nx, p.nz) * 180) / Math.PI;
    views.push({ name, cam: { x: +(p.x + p.nx * 62).toFixed(2), z: +(p.z + p.nz * 62).toFixed(2), eye: 34, yaw: yawOf(compass), pitch: -0.42, fov: 62 }, size: [1024, 768], wait: 1500 });
  }
  writeFileSync(viewsArg.slice(8), JSON.stringify(views, null, 1));
  console.log(`${views.length} views -> ${viewsArg.slice(8)}`);
}
