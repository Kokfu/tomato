// Street fix, place 7 (India Street and its lanes): game cameras for the photographs of
// docs/research/street-photos/02-old-town-core.md section 7 (oldtown-india-02..06, Mapillary, CC BY-SA 4.0) and
// oldtown-market-gartak-power-08 (the west mouth from Jalan Market).
// The photographs' computed positions are metres off (india-02 lies 36 m outside the street), so each camera stands on
// the street's middle line (indiaStreet.ts indiaSpine) at the station read off the photograph.
// Usage: node tools/dev/street-fix/in-views.mts <out views.json>
import { writeFileSync } from 'node:fs';
import { INDIA_LENGTH, indiaSpine } from '../../../src/world/district/indiaStreet.ts';

const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
const sp = indiaSpine();
/** Point on the street's middle line at station s (metres from the west end of the north frontage), b metres towards the south row; the street's compass bearing there. */
const at = (s: number, b = 0) => {
  const q = sp.reduce((m, n) => (Math.abs(n.s - Math.max(0, Math.min(INDIA_LENGTH, s))) < Math.abs(m.s - Math.max(0, Math.min(INDIA_LENGTH, s))) ? n : m)), d = s - q.s;
  return { x: q.x + q.nx * (q.w / 2 + b) + q.tx * (Math.abs(d) > 1.6 ? d : 0), z: q.z + q.nz * (q.w / 2 + b) + q.tz * (Math.abs(d) > 1.6 ? d : 0), along: (Math.atan2(q.tx, -q.tz) * 180) / Math.PI, w: q.w };
};
const views: any[] = [{ name: '00-warm', cam: { x: -100, z: -120, eye: 1.7, yaw: 0.95, pitch: 0.02, fov: 70 }, size: [1024, 768], wait: 2500 }];
/** name, station, metres towards the south row, compass offset from the street's direction (east), lens, pitch, eye */
const CAMS: [string, number, number, number, number, number, number][] = [
  ['in-02', 152, 0.5, 180, 76, 0.1, 1.6],     // from the east part looking west along the mall: The Rock Shop on the left, the canopy ahead
  ['in-03', 131, -3.5, 90, 96, 0.3, 1.6],     // The Rock Shop's front (south row) from under the canopy
  ['in-04', -22.5, -0.5, 0, 90, 0.75, 1.6],   // the west gateway "Gerbang Perpaduan" from below, the canopy beyond
  ['in-06', 25, -1.0, 96, 72, 0.12, 1.6],     // from the mall into the lane on the south side (Lorong Ban Hock)
  ['in-05', 26, 3.0, 177, 76, 0.22, 1.6],     // in the mall by that lane, looking west along the south row
  ['in-m8', -42.2, 24.6, -47, 62, 0.1, 1.6],   // the west mouth seen from Jalan Market (market-gartak-power-08)
  ['in-gate', -31, 0, 0, 70, 0.3, 1.6],       // no photograph: the gateway from the street in front of it
  ['in-under', 40, 0, 0, 80, 0.5, 1.6],       // no photograph: under the canopy, looking up along it
  ['in-mid', 80, 0, 0, 76, 0.12, 1.6],        // no photograph: the middle of the mall looking east
];
for (const [name, s, b, off, fov, pitch, eye] of CAMS) {
  const p = at(s, b);
  views.push({ name, cam: { x: +p.x.toFixed(2), z: +p.z.toFixed(2), eye, yaw: yawOf(p.along + off), pitch, fov }, size: [1024, 768], wait: 1000 });
  console.log(name, 'at', p.x.toFixed(1), p.z.toFixed(1), 'heading', ((p.along + off + 360) % 360).toFixed(0), 'street width', p.w.toFixed(1));
}
for (const [name, s, off] of [['in-air-e', -30, 0], ['in-air-w', INDIA_LENGTH + 30, 180]] as [string, number, number][]) {
  const p = at(s);
  views.push({ name, cam: { x: +p.x.toFixed(2), z: +p.z.toFixed(2), eye: 30, yaw: yawOf(p.along + off), pitch: -0.5, fov: 62 }, size: [1024, 768], wait: 1200 });
}
writeFileSync(process.argv[2], JSON.stringify(views, null, 1));
console.log(`${views.length} views -> ${process.argv[2]}`);
