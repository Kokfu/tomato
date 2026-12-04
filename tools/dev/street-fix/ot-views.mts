// Street fix, place 3 (old town core, Ewe Hai Street): game cameras for the geotagged 2024 street photographs
// (docs/research/street-photos/02-old-town-core.md section 5, oldtown-ewe-hai-04..10, Mapillary, filipb).
// The photographs' computed positions are a few metres off (two of them fall inside a building) and their headings are
// the centre of an ultra-wide frame, so each camera is put on the street's centre line (eweHai.ts EH_LINE) at the
// photograph's station, looking the way the photograph looks, with a wide lens.
// Usage: node tools/dev/street-fix/ot-views.mts <out views.json>
import { writeFileSync } from 'node:fs';
import { ehAt } from '../../../src/world/district/eweHai.ts';

const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
const views: any[] = [{ name: '00-warm', cam: { x: 330, z: 84, eye: 1.7, yaw: 0.95, pitch: 0.02, fov: 70 }, size: [1024, 768], wait: 2500 }];
/** name, station along the street, metres to the right of the direction of travel, compass offset from the street's direction, lens, pitch */
const CAMS: [string, number, number, number, number, number][] = [
  ['eh-04', 108, 0.6, 4, 84, 0.1],    // east end: the yellow end wall (left), the temple (right)
  ['eh-05', 80, 0.8, 0, 84, 0.1],     // mid-street looking east
  ['eh-06', 3, 0.3, 0, 88, 0.12],     // west mouth looking east: painted pillars (left), the white building (right), arrow, lanterns
  ['eh-07', -8, 3.2, -52, 92, 0.14],  // the junction: the corner block with its painted pillars, the lane to the river (left)
  ['eh-08', 92, -0.5, 42, 84, 0.12],  // towards the temple on the bend
  ['eh-10', 9, 0, 180, 84, 0.1],      // from inside the street back to the west mouth
];
for (const [name, s, b, off, fov, pitch] of CAMS) {
  const p = ehAt(Math.max(0, s)), back = Math.min(0, s), along = (Math.atan2(p.tx, -p.tz) * 180) / Math.PI;
  const x = p.x + p.tx * back - p.tz * b, z = p.z + p.tz * back + p.tx * b;
  views.push({ name, cam: { x: +x.toFixed(2), z: +z.toFixed(2), eye: 1.5, yaw: yawOf(along + off), pitch, fov }, size: [1024, 768], wait: 1000 });
  console.log(name, 'at', x.toFixed(1), z.toFixed(1), 'heading', ((along + off + 360) % 360).toFixed(0));
}
// inside the north row's five-foot way, looking west (ewe-hai-09)
{
  const p = ehAt(80), along = (Math.atan2(p.tx, -p.tz) * 180) / Math.PI, b = -5.4;
  views.push({ name: 'eh-09', cam: { x: +(p.x - p.tz * b).toFixed(2), z: +(p.z + p.tx * b).toFixed(2), eye: 1.5, yaw: yawOf(along + 180), pitch: 0.04, fov: 78 }, size: [1024, 768], wait: 1000 });
}
// without a photograph: the street from above, both ways
for (const [name, s, off] of [['eh-air-e', -22, 0], ['eh-air-w', 150, 180]] as [string, number, number][]) {
  const p = ehAt(Math.max(0, Math.min(136, s))), d = s < 0 ? s : s - 136, along = (Math.atan2(p.tx, -p.tz) * 180) / Math.PI;
  views.push({ name, cam: { x: +(p.x + p.tx * d).toFixed(2), z: +(p.z + p.tz * d).toFixed(2), eye: 26, yaw: yawOf(along + off), pitch: -0.5, fov: 62 }, size: [1024, 768], wait: 1200 });
}
writeFileSync(process.argv[2], JSON.stringify(views, null, 1));
console.log(`${views.length} views -> ${process.argv[2]}`);
