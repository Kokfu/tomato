// Street fix round 2, place 10 (the Padang Merdeka edge): game cameras for the photographs of
// docs/research/street-photos/02-old-town-core.md sections 10 and 11 (oldtown-khoo-barrack-03..07,
// oldtown-padang-merdeka-02..10; Mapillary, CC BY-SA 4.0). Each camera stands at the photograph's own position
// (tools/dev/street-fix/road-survey.mts <lat> <lon> puts all of them within 8 m of the road they were taken on).
// The three Jalan Barrack cameras looking north (kb-04, -05, -06) are moved 5.5 m to the left of the photographs' own
// positions: those lie 8 m right of the mapped centre line of a 10.5 m road, on the lawn; the photographs were taken
// from the carriageway's right-hand lane.
// Usage: node tools/dev/street-fix/pm-views.mts <out views.json>
import { writeFileSync } from 'node:fs';

/** Compass bearing (0 = north, clockwise) to the game's yaw (0 = south, radians). */
const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
const views: any[] = [{ name: '00-warm', cam: { x: -68, z: 220, eye: 1.4, yaw: yawOf(288), pitch: 0.06, fov: 62 }, size: [1024, 768], wait: 2500 }];
/** name, x, z, eye height, compass bearing, lens (vertical), pitch */
const CAMS: [string, number, number, number, number, number, number][] = [
  ['pm-07', -67.9, 220.0, 1.3, 288, 60, 0.1],    // Jalan McDougall: kerb, lawn, the huge rain trees, a green lamp post
  ['pm-08', -49.0, 195.7, 1.3, 339, 60, 0.08],   // across the Padang to the mosque's domes and a white tower
  ['pm-09', -17.8, 202.4, 1.3, 21, 60, 0.12],    // the fence with white posts, lawn, rain trees, the cream hotel
  ['pm-10', -18.9, 205.7, 1.3, 292, 62, 0.08],   // the bend: red brick pavement, a two-arm lamp, rain trees
  ['kb-04', -145.1, 129.1, 1.3, 21, 62, 0.12],   // Jalan Barrack looking north: rain trees over the road, white colonial blocks
  ['kb-05', -156.5, 163.0, 1.3, 35, 62, 0.1],    // the same road: a white tower and low colonial blocks
  ['kb-06', -179.9, 210.5, 1.3, 32, 62, 0.1],    // the avenue of rain trees, a yellow and green block on the left
  ['kb-07', -154.7, 160.3, 1.3, 281, 62, 0.08],  // the kerb, a palm, a 1960s block with lattice eaves
  ['pm-06', -2.2, 65.2, 1.3, 207, 62, 0.08],     // the junction at the Padang's north-east corner: signal, crossing, bollards
  ['pm-02', -74.6, 54.2, 1.4, 25, 62, 0.12],     // Plaza Merdeka across the road
  ['pm-03', 7.8, 53.1, 1.4, 115, 62, 0.06],      // the General Post Office's colonnade
  ['kb-03', -109.1, 59.7, 1.3, 261, 62, 0.08],   // the white colonial building on Jalan Barrack's west side
];
for (const [name, x, z, eye, compass, fov, pitch] of CAMS) views.push({ name, cam: { x, z, eye, yaw: yawOf(compass), pitch, fov }, size: [1024, 768], wait: 1000 });
views.push({ name: 'pm-air', cam: { x: -90, z: 330, eye: 90, yaw: yawOf(0), pitch: -0.62, fov: 62 }, size: [1024, 768], wait: 1500 });
writeFileSync(process.argv[2], JSON.stringify(views, null, 1));
console.log(`${views.length} views -> ${process.argv[2]}`);
