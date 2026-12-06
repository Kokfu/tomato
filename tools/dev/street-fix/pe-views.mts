// Street fix round 2, place 12 (Jalan Padungan east of the gate, the dual carriageway): game cameras for
// east-padungan-07 .. -16 (docs/research/street-photos/03-padungan-east.md section 2; Mapillary dashcam, addx,
// 2019-07-08 and -09, CC BY-SA 4.0). The ten cameras are the survey's (tools/dev/street-fix/east-views.json, written by
// photo-views.mts): each stands at the photograph's own position unless that lies more than 1.5 m off every mapped
// carriageway, in which case it was moved onto the nearest one (`moved`, metres: -07 9.7, -15 11.1, the others under 4).
// -13 and -14 were taken on Jalan Datuk Abang Abdul Rahim, the road that carries on east where Jalan Padungan turns
// south: they are kept for the record, and this place does not reach them.
// The views without a photograph: the footbridge from the south-west and from the footpath under it, the bus shelter
// from the footpath, the street from the air.
// Usage: node tools/dev/street-fix/pe-views.mts <out views.json> [<out photo-map.json>]
import { readFileSync, writeFileSync } from 'node:fs';

/** Compass bearing (0 = north, clockwise) to the game's yaw (0 = south, radians). */
const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
const east = JSON.parse(readFileSync(new URL('./east-views.json', import.meta.url), 'utf8')) as { name: string; cam: { x: number; z: number; eye: number; yaw: number; pitch: number; fov: number }; size: [number, number]; wait: number; moved?: number; way?: number }[];
const mine = east.filter((v) => /^padungan-(0[7-9]|1[0-6])$/.test(v.name)).sort((a, b) => a.name.localeCompare(b.name));
const views: any[] = [{ ...mine[0], name: '00-warm', wait: 2500 }];
const map: Record<string, string | null> = {};
for (const v of mine) {
  const name = v.name.replace('padungan-', 'pe-');
  views.push({ ...v, name, wait: 1200 });
  map[name] = `docs/research/street-photos/img/east-${v.name}.jpg`;
}
/** name, x, z, eye height, compass bearing, lens (vertical), pitch */
const EXTRA: [string, number, number, number, number, number, number][] = [
  ['pe-bridge-sw', 1806, 684, 6, 55, 62, -0.02],     // the footbridge from above the south carriageway's verge
  ['pe-bridge-path', 1812, 641, 1.6, 100, 66, 0.2],  // the stair and the piers from the footpath on the strip
  ['pe-shelter', 1876, 651, 1.6, 78, 62, 0.04],      // the bus shelter from the footpath on the strip
  ['pe-median', 2040, 675.2, 1.6, 262, 62, 0.02],      // the median's hedge and planting from the eastbound carriageway, looking back
  ['pe-air-w', 1790, 720, 60, 60, 62, -0.5],         // from the air: the footbridge, the strip, the median
  ['pe-air-e', 2150, 760, 80, 330, 62, -0.6],        // from the air: the strip of rain trees further east
];
for (const [name, x, z, eye, compass, fov, pitch] of EXTRA) { views.push({ name, cam: { x, z, eye, yaw: yawOf(compass), pitch, fov }, size: [1024, 768], wait: 1500 }); map[name] = null; }
writeFileSync(process.argv[2], JSON.stringify(views, null, 1));
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(map, null, 1) + '\n');
console.log(`${views.length} views -> ${process.argv[2]}`);
