// S3b: print the mapped features of Saradise (the BDC commercial centre) in world metres (for district/saradise.ts).
// Reads the OSM caches in data-src/osm (kuching.json, pois.json, street.json) and, with --overpass=<file>, an Overpass
// answer with the nodes the extract does not keep. Usage: node tools/dev/s3b-saradise.mts [--overpass=x.json] [--r=450]
import { readFileSync } from 'node:fs';
import { geoToWorld } from '../../src/world/GeoProjection.ts';

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
type El = { type: string; id: number; lat?: number; lon?: number; tags?: Record<string, string>; geometry?: { lat: number; lon: number }[]; center?: { lat: number; lon: number }; members?: unknown[] };
const els = new Map<string, El>();
for (const f of ['data-src/osm/kuching.json', 'data-src/osm/pois.json', 'data-src/osm/street.json', arg('overpass')]) {
  if (!f) continue;
  for (const e of JSON.parse(readFileSync(f, 'utf8')).elements as El[]) {
    const k = `${e.type}/${e.id}`, o = els.get(k);
    if (!o || (e.geometry && !o.geometry)) els.set(k, { ...o, ...e });
  }
}
const w = (lat: number, lon: number) => geoToWorld(lat, lon).map((v) => Math.round(v * 10) / 10);
const AT = [1.5052, 110.3612], [cx, cz] = w(AT[0], AT[1]), R = Number(arg('r') ?? 450);
console.log('centre', cx, cz);
const area = (p: number[]) => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(a / 2); };
const kinds = (t: Record<string, string>) => t.building ? 'building' : t.landuse ? 'landuse' : t.amenity === 'parking' ? 'parking' : t.highway ? 'road' : 'other';
const rows: string[] = [];
for (const e of els.values()) {
  const t = e.tags ?? {};
  if (e.type === 'way' && e.geometry) {
    const p = e.geometry.flatMap((q) => w(q.lat, q.lon));
    let near = false; for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i] - cx, p[i + 1] - cz) < R) near = true;
    if (!near) continue;
    const k = kinds(t);
    if (k === 'other' && !t.name && !t.barrier) continue;
    if (k === 'road' && !process.argv.includes('--roads')) { rows.push(`road ${e.id} ${JSON.stringify(t)} ${JSON.stringify(p)}`); continue; }
    rows.push(`${k} ${e.id} area=${Math.round(area(p))} ${JSON.stringify(t)} ${JSON.stringify(p)}`);
  } else if (e.type === 'node' && e.lat !== undefined && Object.keys(t).length) {
    const [x, z] = w(e.lat, e.lon!);
    if (Math.hypot(x - cx, z - cz) > R) continue;
    rows.push(`node ${e.id} ${x} ${z} ${JSON.stringify(t)}`);
  }
}
rows.sort();
for (const r of rows) console.log(r);

// --ts: the tables district/saradise.ts holds (world metres, one decimal): roads with their drawn width (chunk data) and
// type, and the machine-detected footprints in the plaza (Overture, chunk data).
if (process.argv.includes('--ts')) {
  const { readdirSync } = await import('node:fs');
  const BOX = [1480, 5770, 2090, 6110];
  const inBox = (x: number, z: number) => x > BOX[0] && x < BOX[2] && z > BOX[1] && z < BOX[3];
  const roads = new Map<number, { t: number; w: number }>(), small: string[] = [];
  for (const f of readdirSync('public/data/kuching/chunks')) {
    const [cx, cz] = f.replace('.json', '').split('_').map(Number);
    if (cx < 5 || cx > 8 || cz < 22 || cz > 23) continue;
    const d = JSON.parse(readFileSync(`public/data/kuching/chunks/${f}`, 'utf8'));
    for (const r of d.roads) roads.set(r.id, { t: r.t, w: r.w / 100 });
    for (const b of d.buildings) {
      if (b.id < 2 ** 52) continue;
      const p = b.r[0].map((v: number, i: number) => Math.round(((i % 2 ? cz : cx) * 256 + v / 100) * 10) / 10);
      let sx = 0, sz = 0; for (let i = 0; i < p.length; i += 2) { sx += p[i]; sz += p[i + 1]; }
      if (inBox(sx / (p.length / 2), sz / (p.length / 2))) small.push(`  { id: ${b.id}, h: ${b.h / 100}, r: ${JSON.stringify(p)} },`);
    }
  }
  console.log('// roads');
  for (const e of els.values()) {
    if (e.type !== 'way' || !e.geometry || !e.tags?.highway) continue;
    const p = e.geometry.flatMap((q) => w(q.lat, q.lon));
    let hit = false; for (let i = 0; i < p.length; i += 2) if (inBox(p[i], p[i + 1])) hit = true;
    const rd = roads.get(e.id);
    if (!hit || !rd) continue;
    console.log(`  R(${e.id}, ${rd.t}, ${rd.w}, ${JSON.stringify(p)}), // ${e.tags.highway}${e.tags.name ? ' ' + e.tags.name : ''}${e.tags.service ? ' ' + e.tags.service : ''}`);
  }
  console.log('// plaza footprints (machine-detected)');
  for (const s of small) console.log(s);
}
