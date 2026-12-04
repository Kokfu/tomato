// Street fix, place 2 (the waterfront opposite Main Bazaar): game cameras at the positions of the 2019 river-facing
// street photographs (docs/research/street-photos/01-main-bazaar-waterfront.md, waterfront-03..11, Mapillary, raito).
// The photographs' GPS positions are a few metres off, so each camera is put on the shophouse-side carriageway at the
// photograph's station along the street, looking the way the photograph looks.
// Usage: node tools/dev/street-fix/wf-views.mts <out views.json>
import { writeFileSync } from 'node:fs';
import { geoToWorld } from '../../../src/world/GeoProjection.ts';
import { MB_LINE, MB_NORTH, pointAt, stationOf } from '../../../src/world/district/mainBazaar.ts';

const PHOTOS: [string, number, number, number][] = [
  ['wf-03', 1.55939, 110.34598, 40], ['wf-04', 1.55906, 110.34652, 34], ['wf-05', 1.55892, 110.34672, 33], ['wf-06', 1.55862, 110.34713, 28],
  ['wf-07', 1.55848, 110.34736, 25], ['wf-08', 1.55841, 110.3475, 3], ['wf-09', 1.55832, 110.3477, 17], ['wf-10', 1.55816, 110.34806, 27], ['wf-11', 1.55804, 110.34824, 45],
];
const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
const views: any[] = [{ name: '00-warm', cam: { x: 262, z: -40.5, eye: 1.7, yaw: 0.95, pitch: 0.02, fov: 70 }, size: [1024, 768], wait: 2500 }];
for (const [name, lat, lon, hdg] of PHOTOS) {
  const [gx, gz] = geoToWorld(lat, lon), s = stationOf(gx, gz).s, p = pointAt(MB_LINE, s);
  views.push({ name, cam: { x: +p.x.toFixed(2), z: +p.z.toFixed(2), eye: 1.5, yaw: yawOf(hdg), pitch: 0.06, fov: 62 }, size: [1024, 768], wait: 900 });
  console.log(name, 'station', s.toFixed(0), 'gps', gx.toFixed(1), gz.toFixed(1), 'cam', p.x.toFixed(1), p.z.toFixed(1), 'north carriageway at', stationOf(gx, gz, MB_NORTH).s.toFixed(0));
}
// on the promenade itself: looking along the walk from three places, and from over the river
for (const [name, s, off, hdgOff, eye, pitch] of [['wf-walk-w', 150, 26, 0, 1.7, 0], ['wf-walk-m', 232, 31, 0, 1.7, 0], ['wf-walk-e', 318, 33, 0, 1.7, 0], ['wf-air-w', 170, 75, 180, 30, -0.4], ['wf-air-e', 320, 75, 180, 30, -0.4]] as [string, number, number, number, number, number][]) {
  const p = pointAt(MB_LINE, s);
  // the river is on the left of the line's direction of travel (the row is on the right): try both sides, keep the one nearer MB_NORTH
  let nx = p.tz, nz = -p.tx;
  if (stationOf(p.x + nx * 8, p.z + nz * 8, MB_NORTH).d > stationOf(p.x - nx * 8, p.z - nz * 8, MB_NORTH).d) { nx = -nx; nz = -nz; }
  const along = (Math.atan2(p.tx, -p.tz) * 180) / Math.PI, toRow = (Math.atan2(-nx, nz) * 180) / Math.PI;
  views.push({ name, cam: { x: +(p.x + nx * off).toFixed(2), z: +(p.z + nz * off).toFixed(2), eye, yaw: yawOf(hdgOff ? toRow : along), pitch, fov: hdgOff ? 62 : 70 }, size: [1024, 768], wait: 1200 });
}
// the Chinese History Museum (landmark at 473, 90): from four sides at eye height, and from above
const MUSEUM: [number, number] = [473.06, 90];
for (const [name, compassFrom, dist, eye, pitch] of [['wf-museum-n', 330, 30, 1.7, 0.06], ['wf-museum-w', 250, 30, 1.7, 0.06], ['wf-museum-s', 160, 30, 1.7, 0.06], ['wf-museum-e', 70, 30, 1.7, 0.06], ['wf-museum-air', 290, 38, 20, -0.42]] as [string, number, number, number, number][]) {
  const r = (compassFrom * Math.PI) / 180, x = MUSEUM[0] + Math.sin(r) * dist, z = MUSEUM[1] - Math.cos(r) * dist;
  views.push({ name, cam: { x: +x.toFixed(2), z: +z.toFixed(2), eye, yaw: yawOf(compassFrom + 180), pitch, fov: 62 }, size: [1024, 768], wait: 1200 });
}
writeFileSync(process.argv[2], JSON.stringify(views, null, 1));
console.log(`${views.length} views -> ${process.argv[2]}`);
