// Street fix round 2, place 14 (the two temples of the east: Sri Srinivasagar Kaliamman on Jalan Ban Hock, Lim Fah San
// on Jalan Tabuan): game cameras for east-ban-hock-07 and east-tabuan-03, -04
// (docs/research/street-photos/03-padungan-east.md sections 6 and 9; Mapillary, CC BY-SA 4.0).
// None of the three stands where the survey (east-views.json) put it; the place's GAPS.md says why:
//  - ban-hock-07's recorded position is the temple itself and its bearing (0) points away from it. The photograph was
//    taken from Jalan Ban Hock, south carriageway, looking south-south-west at the compound's wall and gate;
//  - tabuan-03 and -04 are frames from a car on the south-west carriageway looking sideways at the temple. Their lens
//    is not recorded: read against the cars in them it is wide (about 90 degrees across), and the camera stands about
//    11 m from the gate and the wall, which is the carriageway's median-side lane. Each camera is put in that lane;
//    -04's is 6 m further south-east along the street than recorded, so that the gate's pier falls where the
//    photograph has it.
// Usage: node tools/dev/street-fix/tm-views.mts <out views.json> [<out photo-map.json>]
import { writeFileSync } from 'node:fs';

/** Compass bearing (0 = north, clockwise) to the game's yaw (radians). */
const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
/** name, photograph (or null), x, z, eye height, compass bearing, lens (vertical), pitch, size */
const VIEWS: [string, string | null, number, number, number, number, number, number, [number, number]][] = [
  ['tm-kali', 'east-ban-hock-07', 971, 608.2, 1.3, 202, 40, 0.1, [1024, 768]],
  ['tm-gate', 'east-tabuan-04', 943.04, 1371.56, 1.3, 224, 59, 0.1, [1024, 576]],
  ['tm-wall', 'east-tabuan-03', 1007, 1437.5, 1.3, 231, 59, 0.1, [1024, 576]],
  ['tm-kali-air', null, 968, 588, 16, 205, 62, -0.3, [1024, 768]],     // the Kaliamman compound from above the junction
  ['tm-kali-gate', null, 975, 606.5, 1.6, 215, 62, 0.14, [1024, 768]], // its gate and towers from the kerb
  ['tm-gate-near', null, 950.5, 1375.2, 1.6, 226, 62, 0.16, [1024, 768]],   // Lim Fah San's gate from the median
  ['tm-wall-air', null, 990, 1408, 18, 205, 62, -0.32, [1024, 768]],   // the gate, the wall and the service road from the air
];
const views: any[] = [];
const map: Record<string, string | null> = {};
for (const [name, photo, x, z, eye, compass, fov, pitch, size] of VIEWS) {
  views.push({ name, cam: { x, z, eye, yaw: yawOf(compass), pitch, fov }, size, wait: 1500 });
  map[name] = photo ? `docs/research/street-photos/img/${photo}.jpg` : null;
}
views.unshift({ ...views[0], name: '00-warm', wait: 2500 });
writeFileSync(process.argv[2], JSON.stringify(views, null, 1));
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(map, null, 1) + '\n');
console.log(`${views.length} views -> ${process.argv[2]}`);
