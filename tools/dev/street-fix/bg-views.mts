// Street fix, place 9 (Jalan Bishopsgate): game cameras for the 2015 photographs of
// docs/research/street-photos/02-old-town-core.md section 4 (oldtown-bishopsgate-01, -02, Marufish, CC BY-SA 2.0).
// The photographs carry no position: both look north down the lane from its Carpenter Street end towards the assembly
// building's roof, so the cameras stand on the mapped centre line (OSM way 124545029) near that end.
// Usage: node tools/dev/street-fix/bg-views.mts <out views.json>
import { writeFileSync } from 'node:fs';
import { BG_LINE, bgAt } from '../../../src/world/district/bishopsgate.ts';

const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
const views: any[] = [{ name: '00-warm', cam: { x: BG_LINE[0][0], z: BG_LINE[0][1], eye: 1.7, yaw: 0.95, pitch: 0.02, fov: 70 }, size: [1024, 768], wait: 2500 }];
/** name, station from the south end, metres to the right of the centre line, compass offset from the lane's direction, lens, pitch, size */
const CAMS: [string, number, number, number, number, number, [number, number]][] = [
  ['bg-02', 4, 0.8, 0, 74, 0.22, [768, 1024]],   // portrait, from the Carpenter Street end: lanterns over the lane, the roof at its end
  ['bg-01', 9, 0.5, 0, 62, 0.12, [1024, 768]],   // the same way, landscape
  ['bg-n', 68, 0, 180, 70, 0.16, [1024, 768]],   // no photograph: from the Main Bazaar end, looking back up the lane
  ['bg-mid', 30, 0, 0, 80, 0.4, [1024, 768]],    // no photograph: under a string in the middle of the lane
];
for (const [name, s, b, off, fov, pitch, size] of CAMS) {
  const p = bgAt(s), along = (Math.atan2(p.tx, -p.tz) * 180) / Math.PI;
  views.push({ name, cam: { x: +(p.x - p.tz * b).toFixed(2), z: +(p.z + p.tx * b).toFixed(2), eye: 1.6, yaw: yawOf(along + off), pitch, fov }, size, wait: 1000 });
}
writeFileSync(process.argv[2], JSON.stringify(views, null, 1));
console.log(`${views.length} views -> ${process.argv[2]}`);
