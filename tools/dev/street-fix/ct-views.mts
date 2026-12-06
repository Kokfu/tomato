// Street fix round 2, place 11 (the Cat Column junction and the Great Cat's garden, Jalan Padungan): game cameras for
// east-padungan-03, -04 (Mapillary dashcam, ronny_mile, CC BY-SA 4.0), -17, -18, -19 (Wikimedia Commons, Marufish,
// CC BY-SA 2.0) of docs/research/street-photos/03-padungan-east.md.
// ct-03, ct-18 and ct-19 are place 4's cameras (pd-views.mts) unchanged, so the sheets compare like with like.
// ct-04: the photograph's own position (1098.0, 250.9) lies 4 m from the south row's wall; the photograph was taken
// from a car on the link that passes north-west of the column (way 69063575, heading 229, the photograph's 226), with
// the corner block 22 m away. The camera stands on that way's centre line, 14 m from the recorded position.
// ct-17 has no position in the research (a Commons photograph): the Kapit Hotel's west face on its right and the
// evening sun on its left put it south of the column, looking north; the cats' size in the frame puts it 9 to 10 m
// away, on the westbound carriageway. The air views have no photograph.
// Usage: node tools/dev/street-fix/ct-views.mts <out views.json>
import { writeFileSync } from 'node:fs';

/** Compass bearing (0 = north, clockwise) to the game's yaw (0 = south, radians). */
const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
const views: any[] = [{ name: '00-warm', cam: { x: 1090, z: 250, eye: 1.4, yaw: yawOf(90), pitch: 0.06, fov: 62 }, size: [1024, 768], wait: 2500 }];
/** name, x, z, eye height, compass bearing, lens (vertical), pitch, [width, height] */
export const CAMS: [string, number, number, number, number, number, number, [number, number]?][] = [
  ['ct-03', 1081.73, 242.86, 1.3, 287, 62, 0.1],        // the junction looking west along Jalan Padungan
  ['ct-04', 1101.2, 236.6, 1.3, 226, 62, 0.08],         // the slate-blue corner block across the junction (see below)
  ['ct-17', 1104.1, 253.2, 1.5, 0, 66, 0.36, [768, 1024]], // looking up the Cat Column from the carriageway south of it
  ['ct-18', 1589.84, 566.36, 1.5, 299.5, 62, 0.2],      // back through the gate from the east
  ['ct-19', 1589, 553, 1.3, 282, 58, 0.2],              // the Great Cat in its garden, the gate behind
];
for (const [name, x, z, eye, compass, fov, pitch, size] of CAMS) views.push({ name, cam: { x, z, eye, yaw: yawOf(compass), pitch, fov }, size: size ?? [1024, 768], wait: 1000 });
// no photograph: the junction and the garden from the air, and the column from the four sides
views.push({ name: 'ct-air-col', cam: { x: 1104, z: 300, eye: 70, yaw: yawOf(0), pitch: -0.9, fov: 62 }, size: [1024, 768], wait: 1500 });
views.push({ name: 'ct-air-cat', cam: { x: 1600, z: 572, eye: 16, yaw: yawOf(315), pitch: -0.45, fov: 62 }, size: [1024, 768], wait: 1500 });
for (const [n, dx, dz, c] of [['n', 0, -26, 180], ['e', 26, 0, 270], ['s', 0, 26, 0], ['w', -26, 0, 90]] as [string, number, number, number][])
  views.push({ name: `ct-col-${n}`, cam: { x: 1104.13 + dx, z: 243.7 + dz, eye: 1.6, yaw: yawOf(c), pitch: 0.16, fov: 62 }, size: [1024, 768], wait: 1000 });
writeFileSync(process.argv[2], JSON.stringify(views, null, 1));
console.log(`${views.length} views -> ${process.argv[2]}`);
