// S3a: print the mapped features of The Spring and Vivacity Megamall in world metres (for district/malls.ts).
// Reads the OSM caches in data-src/osm (kuching.json, pois.json) and, with --overpass=<file>, an Overpass answer with the
// nodes the extract does not keep (lift gates, parking entrances). Usage: node tools/dev/s3a-malls.mts [--overpass=x.json]
import { readFileSync } from 'node:fs';
import { geoToWorld } from '../../src/world/GeoProjection.ts';

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
type El = { type: string; id: number; lat?: number; lon?: number; tags?: Record<string, string>; geometry?: { lat: number; lon: number }[]; center?: { lat: number; lon: number } };
const els = new Map<string, El>();
for (const f of ['data-src/osm/kuching.json', 'data-src/osm/pois.json', 'data-src/osm/street.json', arg('overpass')]) {
  if (!f) continue;
  for (const e of JSON.parse(readFileSync(f, 'utf8')).elements as El[]) {
    const k = `${e.type}/${e.id}`, o = els.get(k);
    if (!o || (e.geometry && !o.geometry)) els.set(k, { ...o, ...e });
  }
}
const w = (lat: number, lon: number) => geoToWorld(lat, lon).map((v) => Math.round(v * 10) / 10);
const ring = (id: number) => {
  const e = els.get(`way/${id}`);
  if (!e?.geometry) return null;
  return e.geometry.flatMap((p) => w(p.lat, p.lon));
};
const inRing = (x: number, z: number, r: number[]) => {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
};
const PLACES = {
  spring: { building: 166091377, parks: [234064156, 234064168], at: [1.5356, 110.3582] },
  vivacity: { building: 249608123, parks: [] as number[], at: [1.5268, 110.3693] },
};
for (const [name, p] of Object.entries(PLACES)) {
  console.log(`\n== ${name}`);
  console.log('building', p.building, JSON.stringify(ring(p.building)));
  for (const id of p.parks) {
    const r = ring(id)!;
    console.log('car park', id, els.get(`way/${id}`)!.tags!.name, JSON.stringify(r));
    for (const e of els.values()) {
      if (e.type !== 'way' || !e.geometry || e.tags?.highway !== 'service') continue;
      const pts = e.geometry.map((q) => w(q.lat, q.lon));
      const inside = pts.filter(([x, z]) => inRing(x, z, r)).length;
      if (inside) console.log('  aisle', e.id, `${inside}/${pts.length} in`, JSON.stringify(e.tags), JSON.stringify(pts.flat()));
    }
  }
  const [la, lo] = p.at, [cx, cz] = w(la, lo);
  for (const e of els.values()) {
    if (e.type !== 'node' || e.lat === undefined || !e.tags) continue;
    const [x, z] = w(e.lat, e.lon!);
    if (Math.hypot(x - cx, z - cz) > 330) continue;
    const t = e.tags;
    if (t.barrier || t.amenity === 'parking_entrance' || t.highway === 'bus_stop' || t.amenity === 'taxi' || t.entrance || t.public_transport) console.log('node', e.id, x, z, JSON.stringify(t));
  }
  for (const e of els.values()) {
    if (e.type !== 'way' || !e.geometry) continue;
    const t = e.tags ?? {};
    if (!['footway', 'steps', 'pedestrian'].includes(t.highway) && !(t.highway === 'service' && t.layer === '-1')) continue;
    const pts = e.geometry.map((q) => w(q.lat, q.lon));
    if (pts.every(([x, z]) => Math.hypot(x - cx, z - cz) > 260)) continue;
    console.log('way', e.id, JSON.stringify(t), JSON.stringify(pts.flat()));
  }
}
