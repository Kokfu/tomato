// Street fix, place 8 (Jalan Gambier): game cameras for the photographs of
// docs/research/street-photos/02-old-town-core.md section 8 (oldtown-gambier-02..07, Mapillary, CC BY-SA 4.0).
// The photographs' computed positions are metres off (gambier-06 lies 20 m from where its landmarks put it), so each
// camera stands on the mapped road or footpath at the place read off the photograph:
//  gambier-02  on the river-side footpath at the zebra crossing (mapped footway 1141786969), looking south at the row
//              and the gate of the old mosque (Masjid Bandar Kuching, OSM way 256949638 behind the row);
//  gambier-03  on the riverside paving in front of the name sign of Masjid India Bandar Kuching (the floating mosque);
//  gambier-04  on Jalan Gambier where it meets Main Bazaar, looking east-south-east (the white bank on the right);
//  gambier-05  on Jalan Gambier by the Brooke Memorial, the same way;
//  gambier-06  at the mouth of Jalan Court House (Square Tower left, the memorial right);
//  gambier-07  on the riverside square, looking north-north-east at the bridge and the assembly building.
// Usage: node tools/dev/street-fix/gb-views.mts <out views.json>
import { writeFileSync } from 'node:fs';

/** Compass bearing (0 = north, clockwise) to the game's yaw (0 = south, radians). */
const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
const views: any[] = [{ name: '00-warm', cam: { x: -123, z: -216, eye: 1.7, yaw: 0.95, pitch: 0.02, fov: 70 }, size: [1024, 768], wait: 2500 }];
/** name, x, z, eye height, compass bearing, lens (vertical), pitch */
const CAMS: [string, number, number, number, number, number, number][] = [
  ['gb-02', -123.2, -220.5, 1.6, 177, 56, 0.1],    // the row and the mosque gate across the zebra crossing
  ['gb-03', -133.6, -237.2, 1.6, 291, 58, 0.06],   // the name sign of the floating mosque, the river behind
  ['gb-04', 96.0, -163.5, 1.5, 122, 62, 0.06],     // Jalan Gambier into Main Bazaar: the bank on the corner, the gabled hall on the left
  ['gb-05', 66.0, -184.8, 1.5, 120, 62, 0.08],     // the same road further west
  ['gb-06', 52.0, -188.5, 1.5, 111, 62, 0.06],     // from the mouth of Jalan Court House: Square Tower, tents, the memorial
  ['gb-07', 85.0, -205.0, 1.6, 31, 62, 0.14],      // the riverside square: tents, the bridge pylon, the assembly building
  ['gb-w', -190.0, -203.0, 1.6, 98, 70, 0.08],     // no photograph: along the row from the bend at Lebuh Jawa, looking east
  ['gb-e', -20.0, -214.5, 1.6, 266, 70, 0.08],     // no photograph: along the row from its east end, looking west
  ['gb-gate', -122.5, -208.5, 1.6, 180, 80, 0.2],  // no photograph: the mosque gate from the kerb in front of it
  ['gb-row-e', -70.0, -215.0, 1.6, 180, 80, 0.12], // no photograph: the east half of the row, frontal
  ['gb-row-w', -160.0, -210.5, 1.6, 180, 80, 0.12],// no photograph: the west half of the row, frontal
];
for (const [name, x, z, eye, compass, fov, pitch] of CAMS) views.push({ name, cam: { x, z, eye, yaw: yawOf(compass), pitch, fov }, size: [1024, 768], wait: 1000 });
views.push({ name: 'gb-air', cam: { x: -122, z: -262, eye: 34, yaw: yawOf(180), pitch: -0.5, fov: 62 }, size: [1024, 768], wait: 1200 });
writeFileSync(process.argv[2], JSON.stringify(views, null, 1));
console.log(`${views.length} views -> ${process.argv[2]}`);
