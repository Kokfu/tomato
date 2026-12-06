// Street fix round 2, place 13 (Jalan Tunku Abdul Rahman and the Tua Pek Kong temple's wall): game cameras for
// east-tunku-abdul-rahman-01 .. -09 (docs/research/street-photos/03-padungan-east.md section 3; Mapillary, filipb,
// 2024-09-26, CC BY-SA 4.0). The nine cameras are the survey's (tools/dev/street-fix/east-views.json, written by
// photo-views.mts): each stands at the photograph's own position unless that lies more than 1.5 m off every mapped
// carriageway, in which case it was moved onto the nearest one (`moved`, metres).
// Two corrections, both stated in the place's GAPS.md:
//  - the photographs taken ON the footpath (-02, -03, -09) have their cameras moved back from the carriageway onto
//    the footpath's middle at the same station (-06 was taken from the carriageway and stays there);
//  - -04's recorded bearing (341 deg) looks at the river with the temple behind the camera; the photograph has the
//    temple's wall ahead on the left and the tower south of it on the right, which is the opposite bearing (161 deg).
// The research file calls the temple "Hong San Si"; the temple at this junction (way 269781302) is the Tua Pek Kong.
// The views without a photograph: the wall from the junction's north side, the wall's round corner from the air, the
// footpath from the air.
// Usage: node tools/dev/street-fix/ta-views.mts <out views.json> [<out photo-map.json>]
import { readFileSync, writeFileSync } from 'node:fs';
import { TA_HW, TA_PATH_W, taPoint, taStation } from '../../../src/world/district/tunkuAbdulRahman.ts';

/** Compass bearing (0 = north, clockwise) to the game's yaw (0 = south, radians). */
const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
type View = { name: string; cam: { x: number; z: number; eye: number; yaw: number; pitch: number; fov: number }; size: [number, number]; wait: number; moved?: number; way?: number };
const east = JSON.parse(readFileSync(new URL('./east-views.json', import.meta.url), 'utf8')) as View[];
const mine = east.filter((v) => /^tunku-abdul-rahman-0[1-9]$/.test(v.name)).sort((a, b) => a.name.localeCompare(b.name));
/** Cameras corrected by hand: name -> [x, z, compass bearing] (see the header). */
const HAND: Record<string, [number, number, number]> = {
  'ta-04': [482.62, 130.43, 161],
};
/** The photographs taken on the footpath: the camera goes to the footpath's middle at the same station, bearing kept. */
const compassOf = (yaw: number) => ((-yaw * 180) / Math.PI + 360) % 360;
for (const v of east) {
  const m = /^tunku-abdul-rahman-0([239])$/.exec(v.name);
  if (!m) continue;
  const [x, z] = taPoint(taStation(v.cam.x, v.cam.z).s, TA_HW + 0.16 + TA_PATH_W * 0.55);
  HAND[`ta-0${m[1]}`] = [+x.toFixed(2), +z.toFixed(2), +compassOf(v.cam.yaw).toFixed(1)];
}
const PLACED: Record<string, [number, number, number]> = JSON.parse(process.env.TA_PLACED ?? '{}');
const views: any[] = [{ ...mine[0], name: '00-warm', wait: 2500 }];
const map: Record<string, string | null> = {};
for (const v of mine) {
  const name = v.name.replace('tunku-abdul-rahman-', 'ta-');
  const p = HAND[name] ?? PLACED[name];
  views.push(p ? { ...v, name, cam: { ...v.cam, x: p[0], z: p[1], yaw: yawOf(p[2]) }, wait: 1200, placed: true } : { ...v, name, wait: 1200 });
  map[name] = `docs/research/street-photos/img/east-${v.name}.jpg`;
}
/** name, x, z, eye height, compass bearing, lens (vertical), pitch */
const EXTRA: [string, number, number, number, number, number, number][] = JSON.parse(process.env.TA_EXTRA ?? 'null') ?? EXTRA_DEFAULT();
for (const [name, x, z, eye, compass, fov, pitch] of EXTRA) { views.push({ name, cam: { x, z, eye, yaw: yawOf(compass), pitch, fov }, size: [1024, 768], wait: 1500 }); map[name] = null; }
writeFileSync(process.argv[2], JSON.stringify(views, null, 1));
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(map, null, 1) + '\n');
console.log(`${views.length} views -> ${process.argv[2]}`);

function EXTRA_DEFAULT(): [string, number, number, number, number, number, number][] {
  return [
    ['ta-wall-air', 478, 108, 22, 150, 62, -0.42],   // the temple's wall and the junction from the air, from the north-west
    ['ta-path-air', 600, 60, 45, 140, 62, -0.6],     // the footpath, hedge and lawn in front of the hotel, from the air
    ['ta-tower', 628, 74, 1.6, 128, 74, 0.42],       // the hotel's tower from the far kerb
    ['ta-tower-air', 560, 20, 70, 125, 62, -0.32],   // the tower over the street, from above the river bank
  ];
}
