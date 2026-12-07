// Street fix, place 6 (Lebuh Wayang): game cameras for the 2015 photographs of
// docs/research/street-photos/02-old-town-core.md section 6 (oldtown-wayang-01..04, Marufish, CC BY-SA 2.0).
// The photographs carry no position. They were placed from what they show against the map:
//  wayang-01  the stage with the green tiled roof at the east kerb of Lebuh Wayang, seen from the temple side (west),
//             the multi-storey car park behind on the right, the tower east of Lebuh Temple behind;
//  wayang-02  the west row north of Jalan Ewe Hai (the hostel at "1 Wayang Street" is OSM node 4506109859 on it),
//             seen from the east kerb looking north-west;
//  wayang-03, -04  the gateway and the stage of Yang Choon Tai, which stand on Carpenter Street (a landmark of its own).
// Cameras stand on the mapped road at the photograph's station.
// Usage: node tools/dev/street-fix/wy-views.mts <out views.json>
import { writeFileSync } from 'node:fs';

/** Compass bearing (0 = north, clockwise) to the game's yaw (0 = south, radians). */
const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
const views: any[] = [{ name: '00-warm', cam: { x: 392, z: 108, eye: 1.7, yaw: 0.95, pitch: 0.02, fov: 70 }, size: [1024, 768], wait: 2500 }];
/** name, x, z, eye height, compass bearing, lens (vertical), pitch */
const CAMS: [string, number, number, number, number, number, number][] = [
  ['wy-01', 381.5, 116.5, 1.6, 108, 78, 0.16],   // the stage across the road, from the temple's kerb
  ['wy-02', 398.2, 107.6, 1.6, 343, 86, 0.2],    // the west row from the east kerb
  ['wy-03', 125.0, 9.3, 1.6, 32, 84, 0.22],      // Yang Choon Tai's gateway on Carpenter Street, from the temple's kerb (survey only)
  ['wy-04', 130.9, 0.0, 1.6, 32, 84, 0.3],       // inside the hall, the stage ahead (survey only)
  ['wy-n', 416.5, 78.5, 1.6, 219, 74, 0.1],      // no photograph: from the Main Bazaar mouth, looking up the street
  ['wy-s', 384.0, 131.0, 1.6, 22, 74, 0.1],      // no photograph: from the Wawasan junction, looking down the street
  ['wy-row-e', 392.5, 100.5, 1.6, 95, 74, 0.2],  // no photograph: the east side opposite the row
];
for (const [name, x, z, eye, compass, fov, pitch] of CAMS) views.push({ name, cam: { x, z, eye, yaw: yawOf(compass), pitch, fov }, size: [1024, 768], wait: 1000 });
// from above, both ways
views.push({ name: 'wy-air-s', cam: { x: 432, z: 58, eye: 30, yaw: yawOf(222), pitch: -0.5, fov: 62 }, size: [1024, 768], wait: 1200 });
views.push({ name: 'wy-air-n', cam: { x: 372, z: 150, eye: 30, yaw: yawOf(38), pitch: -0.5, fov: 62 }, size: [1024, 768], wait: 1200 });
writeFileSync(process.argv[2], JSON.stringify(views, null, 1));
console.log(`${views.length} views -> ${process.argv[2]}`);
