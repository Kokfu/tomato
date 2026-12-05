// Street fix, place 5 (west, north bank, south: systemic generator fixes): game cameras for a sample of the dashcam
// photographs of docs/research/street-photos/04-west-north-bank.md and 05-south-suburbs.md. Each camera is put on the
// nearest mapped road within 15 m of the photograph's position (a dashcam position is a few metres off), 1.6 m to the
// left of its centre line as seen along the photograph's heading (traffic keeps left), looking along that heading.
// Usage: node tools/dev/street-fix/p5-views.mts <out views.json>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { geoToWorld } from '../../../src/world/GeoProjection.ts';

const dir = 'public/data/kuching/chunks';
/** name, lat, lon, compass heading, photograph (docs/research/street-photos/img) */
const CAMS: [string, number, number, number, string][] = [
  ['p5-satok-w01', 1.55329, 110.33291, 158, 'west-satok-west-01'],   // painted kerb, verge
  ['p5-satok-w07', 1.55441, 110.3295, 101, 'west-satok-west-07'],    // the road itself, painted kerb
  ['p5-satok-e01', 1.5541, 110.33807, 13, 'west-satok-east-01'],     // divided road, planted median, painted kerbs
  ['p5-satok-e02', 1.55312, 110.3362, 180, 'west-satok-east-02'],    // three-storey painted shop row
  ['p5-satok-e08', 1.55592, 110.33886, 34, 'west-satok-east-08'],    // median road toward town
  ['p5-haji-taha-03', 1.55601, 110.33908, 224, 'west-haji-taha-03'], // wide divided road, painted kerb
  ['p5-kampung-01', 1.56337, 110.34394, 89, 'north-kampung-lorong-merdeka-01'], // kampung lane, no kerb
  ['p5-petra-02', 1.56845, 110.35381, 320, 'north-petra-jaya-02'],   // dual carriageway, painted kerb, palms
  ['p5-rock-01', 1.52306, 110.34062, 253, 'south-rock-01'],          // kerbed median, shop-office row
  ['p5-penrissen-01', 1.50821, 110.33383, 38, 'south-penrissen-01'], // four-storey shop-office row over a car park
  ['p5-penrissen-03', 1.51785, 110.336, 187, 'south-penrissen-03'],  // three lanes, rain tree on the median
  ['p5-tt-03', 1.51262, 110.38906, 113, 'south-tabuan-tranquility-03'], // long row, recessed ground floor
  ['p5-zaidi-01', 1.52237, 110.33869, 246, 'south-zaidi-adruce-01'], // shop-office rows both sides
];
const yawOf = (compass: number) => { const y = (-(((compass % 360) + 360) % 360) * Math.PI) / 180; return +(y <= -Math.PI ? y + 2 * Math.PI : y).toFixed(4); };
const views: any[] = [];
const map: Record<string, string | null> = {};
for (const [name, lat, lon, compass, photo] of CAMS) {
  const [gx, gz] = geoToWorld(lat, lon), cx = Math.floor(gx / 256), cz = Math.floor(gz / 256);
  let best = { d: 15, x: gx, z: gz, id: 0, t: '' };
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const f = `${dir}/${cx + dx}_${cz + dz}.json`;
    if (!existsSync(f)) continue;
    const d = JSON.parse(readFileSync(f, 'utf8'));
    for (const r of d.roads) for (let i = 2; i < r.p.length; i += 2) {
      const ax = d.cx * 256 + r.p[i - 2] / 100, az = d.cz * 256 + r.p[i - 1] / 100, bx = d.cx * 256 + r.p[i] / 100, bz = d.cz * 256 + r.p[i + 1] / 100;
      const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((gx - ax) * vx + (gz - az) * vz) / l2));
      const px = ax + vx * t, pz = az + vz * t, dist = Math.hypot(px - gx, pz - gz);
      if (dist < best.d) best = { d: dist, x: px, z: pz, id: r.id, t: String(r.t) };
    }
  }
  // heading unit vector (compass 0 = north = -z, 90 = east = +x); left of it is (hz, -hx) rotated: left = (-(-hz)...)
  const a = (compass * Math.PI) / 180, hx = Math.sin(a), hz = -Math.cos(a), x = best.x + hz * 1.6, z = best.z - hx * 1.6;
  views.push({ name, cam: { x: +x.toFixed(2), z: +z.toFixed(2), eye: 1.3, yaw: yawOf(compass), pitch: 0.1, fov: 62 }, size: [1024, 768], wait: 1500 });
  map[name] = `docs/research/street-photos/img/${photo}.jpg`;
  console.log(name, 'photo', gx.toFixed(0), gz.toFixed(0), 'chunk', `${cx}_${cz}`, best.id ? `road ${best.id} type ${best.t}, ${best.d.toFixed(1)} m off` : 'no road within 15 m');
}
views.unshift({ ...views[0], name: '00-warm', wait: 2500 });
if (process.argv[2]) { writeFileSync(process.argv[2], JSON.stringify(views, null, 1)); writeFileSync(process.argv[2].replace(/views\.json$/, 'photo-map.json'), JSON.stringify(map, null, 1)); console.log(`${views.length} views -> ${process.argv[2]}`); }
