// Street fix, place 4 (Jalan Padungan, the west shophouse street and the gate): game cameras for the photographs of
// docs/research/street-photos/03-padungan-east.md section 2 (east-padungan-01..06 Mapillary dashcam 2018, -18, -19
// Commons 2015). Dashcam positions are a few metres off, so each camera is put on the centre line of the carriageway
// the car drove on, at the station nearest to the photograph's position, looking along the photograph's heading.
// Usage: node tools/dev/street-fix/pd-views.mts <out views.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { geoToWorld } from '../../../src/world/GeoProjection.ts';

const dir = 'public/data/kuching/chunks';
/** The points of one mapped way (world metres), stitched over the chunks it crosses. */
function way(id: number, keys: string[]): number[][] {
  const parts: number[][][] = [];
  for (const k of keys) {
    const d = JSON.parse(readFileSync(`${dir}/${k}.json`, 'utf8'));
    for (const r of d.roads) if (r.id === id) { const p: number[][] = []; for (let i = 0; i < r.p.length; i += 2) p.push([d.cx * 256 + r.p[i] / 100, d.cz * 256 + r.p[i + 1] / 100]); parts.push(p); }
  }
  // chain the parts end to start
  const out = parts.shift()!;
  while (parts.length) {
    const tail = out[out.length - 1], head = out[0];
    let done = false;
    for (let i = 0; i < parts.length && !done; i++) {
      const p = parts[i];
      if (Math.hypot(p[0][0] - tail[0], p[0][1] - tail[1]) < 1) { out.push(...p.slice(1)); parts.splice(i, 1); done = true; }
      else if (Math.hypot(p[p.length - 1][0] - head[0], p[p.length - 1][1] - head[1]) < 1) { out.unshift(...p.slice(0, -1)); parts.splice(i, 1); done = true; }
    }
    if (!done) break;
  }
  return out;
}
const KEYS = ['4_0', '4_1', '5_1', '5_2', '6_2'];
export const EAST = way(69063574, KEYS);  // the north carriageway, one way east
export const WEST = way(68023796, KEYS);  // the south carriageway, one way west
function nearest(line: number[][], x: number, z: number): { x: number; z: number; tx: number; tz: number; d: number } {
  let best = { x: 0, z: 0, tx: 1, tz: 0, d: Infinity };
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], vx = bx - ax, vz = bz - az, l = Math.hypot(vx, vz) || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (l * l))), px = ax + vx * t, pz = az + vz * t, d = Math.hypot(px - x, pz - z);
    if (d < best.d) best = { x: px, z: pz, tx: vx / l, tz: vz / l, d };
  }
  return best;
}
const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };

const views: any[] = [{ name: '00-warm', cam: { x: 1480, z: 500, eye: 1.7, yaw: yawOf(120), pitch: 0.02, fov: 70 }, size: [1024, 768], wait: 2500 }];
/** name, lat, lon, compass heading, line, metres to the right of travel, vertical lens, pitch */
const CAMS: [string, number, number, number, number[][], number, number, number][] = [
  ['pd-03', 1.55639, 110.3541, 287, WEST, 0, 62, 0.1],    // the Cat Column junction looking west-north-west
  ['pd-04', 1.5564, 110.35442, 226, WEST, 0, 62, 0.08],   // across the junction to the blue-grey corner block
  ['pd-02', 1.554004, 110.357717, 124, EAST, 0.4, 62, 0.12], // (12 m behind the photograph's computed position, which is 5 m off the road: the white block must be beside the camera) // 40 m before the gate: rows, median tree, arrow
  ['pd-06', 1.55389, 110.35792, 124, EAST, 0.4, 62, 0.12], // yellow house (left), cream shops (right), the gate ahead
  ['pd-01', 1.55372, 110.35822, 120, EAST, 0.4, 62, 0.14], // the gate, Tian Lee corner (left), island kerb (right)
  ['pd-05', 1.55369, 110.35829, 114, EAST, 0.4, 62, 0.16], // close on the gate
];
for (const [name, lat, lon, compass, line, right, fov, pitch] of CAMS) {
  const [gx, gz] = geoToWorld(lat, lon), p = nearest(line, gx, gz);
  const x = p.x - p.tz * right, z = p.z + p.tx * right;
  views.push({ name, cam: { x: +x.toFixed(2), z: +z.toFixed(2), eye: 1.3, yaw: yawOf(compass), pitch, fov }, size: [1024, 768], wait: 1000 });
  if (process.argv[1].endsWith("pd-views.mts")) console.log(name, "photo", gx.toFixed(1), gz.toFixed(1), 'cam', x.toFixed(1), z.toFixed(1), `(${p.d.toFixed(1)} m off the line)`, 'line heading', (((Math.atan2(p.tx, -p.tz) * 180) / Math.PI + 360) % 360).toFixed(0));
}
// Commons 2015 (no position in the file): from the east side, on the south carriageway, back through the gate
{
  const p = nearest(WEST, 1590, 566), along = (Math.atan2(p.tx, -p.tz) * 180) / Math.PI;
  views.push({ name: 'pd-18', cam: { x: +p.x.toFixed(2), z: +p.z.toFixed(2), eye: 1.5, yaw: yawOf(along + 6), pitch: 0.2, fov: 62 }, size: [1024, 768], wait: 1000 });
  views.push({ name: 'pd-19', cam: { x: 1589, z: 553, eye: 1.3, yaw: yawOf(282), pitch: 0.2, fov: 58 }, size: [1024, 768], wait: 1000 });
}
// without a photograph: the street from above, both ways, and the gate island
views.push({ name: 'pd-air-e', cam: { x: 1420, z: 462, eye: 30, yaw: yawOf(122), pitch: -0.45, fov: 62 }, size: [1024, 768], wait: 1200 });
views.push({ name: 'pd-air-w', cam: { x: 1560, z: 548, eye: 30, yaw: yawOf(300), pitch: -0.45, fov: 62 }, size: [1024, 768], wait: 1200 });
views.push({ name: 'pd-air-gate', cam: { x: 1500, z: 500, eye: 22, yaw: yawOf(118), pitch: -0.35, fov: 62 }, size: [1024, 768], wait: 1200 });
if (process.argv[1].endsWith("pd-views.mts") && process.argv[2]) { writeFileSync(process.argv[2], JSON.stringify(views, null, 1)); console.log(`${views.length} views -> ${process.argv[2]}`); }
