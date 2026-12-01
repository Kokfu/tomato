// R2 diagnostic: pictures of the canopy raster over the game's own map, in world metres (north up).
//   node tools/dev/r2-canopy-map.mts <out.png> --geo=lat,lon [--size=600] [--mpp=1] [--shift=e,n] [--trees]
//   node tools/dev/r2-canopy-map.mts <out.png> --all [--mpp=8]
// Green = canopy height (3 m and up), grey = under 3 m, magenta = no observation (mask 0); red = building outlines,
// blue = roads, cyan = water; with --trees, yellow = the chunk file's canopy trees (`ct`), white = mapped OSM trees.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { CHUNK_SIZE, DATA_BBOX, QUANT } from '../../src/world/config.ts';
import { geoToWorld, worldToGeo } from '../../src/world/GeoProjection.ts';
import type { ChunkData } from '../../src/world/types.ts';
import { decodeCanopy } from '../../src/world/canopy.ts';
import { lonLatToMercator, readGeoTiff, samplePoint } from '../geo/raster.ts';

const out = process.argv[2];
const opt = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const all = process.argv.includes('--all');
const mpp = Number(opt('mpp') ?? (all ? 8 : 1));
const [se, sn] = (opt('shift') ?? '0,0').split(',').map(Number);
const ras = await readGeoTiff(opt('raster') ?? 'data-src/canopy/canopy_height_v2.tif');
let x0: number, z0: number, W: number, H: number;
if (all) {
  const [ax, az] = geoToWorld(DATA_BBOX.north, DATA_BBOX.west), [bx, bz] = geoToWorld(DATA_BBOX.south, DATA_BBOX.east);
  x0 = ax; z0 = az; W = Math.round((bx - ax) / mpp); H = Math.round((bz - az) / mpp);
} else {
  const [la, lo] = opt('geo')!.split(',').map(Number), [cx, cz] = geoToWorld(la, lo), s = Number(opt('size') ?? 600);
  x0 = cx - s / 2; z0 = cz - s / 2; W = H = Math.round(s / mpp);
}
const img = new Uint8Array(W * H * 3);
const set = (px: number, py: number, c: number[]) => { if (px >= 0 && py >= 0 && px < W && py < H) img.set(c, (py * W + px) * 3); };
for (let py = 0; py < H; py++) {
  for (let px = 0; px < W; px++) {
    const [la, lo] = worldToGeo(x0 + (px + 0.5) * mpp + se, z0 + (py + 0.5) * mpp - sn);
    const [mx, my] = lonLatToMercator(la, lo);
    const v = samplePoint(ras, mx, my);
    set(px, py, v === null ? [200, 60, 200] : v < 3 ? [150 + v * 20, 150 + v * 20, 150 + v * 20] : [Math.max(0, 90 - v * 4), Math.max(40, 220 - v * 7), 40]);
  }
}
const line = (ax: number, az: number, bx: number, bz: number, c: number[]) => {
  const a = (ax - x0) / mpp, b = (az - z0) / mpp, dx = (bx - ax) / mpp, dz = (bz - az) / mpp, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz), 1));
  if (Math.max(a, a + dx) < 0 || Math.min(a, a + dx) > W || Math.max(b, b + dz) < 0 || Math.min(b, b + dz) > H) return;
  for (let i = 0; i <= n; i++) set(Math.floor(a + (dx * i) / n), Math.floor(b + (dz * i) / n), c);
};
const manifest = JSON.parse(readFileSync('public/data/kuching/manifest.json', 'utf8')) as { chunks: string[] };
for (const key of manifest.chunks) {
  const c = JSON.parse(readFileSync(`public/data/kuching/chunks/${key}.json`, 'utf8')) as ChunkData;
  const ox = c.cx * CHUNK_SIZE, oz = c.cz * CHUNK_SIZE;
  if (ox > x0 + W * mpp || ox + CHUNK_SIZE < x0 || oz > z0 + H * mpp || oz + CHUNK_SIZE < z0) continue;
  const poly = (r: number[], col: number[], close: boolean) => {
    for (let i = 0; i + 3 < r.length + (close ? 2 : 0); i += 2) {
      const j = (i + 2) % r.length;
      line(ox + r[i] / QUANT, oz + r[i + 1] / QUANT, ox + r[j] / QUANT, oz + r[j + 1] / QUANT, col);
    }
  };
  for (const w of c.water) for (const r of w) poly(r, [0, 220, 220], true);
  for (const r of c.roads) poly(r.p, [30, 60, 230], false);
  for (const b of c.buildings) poly(b.r[0], [230, 30, 30], true);
  if (process.argv.includes('--trees')) {
    const dot = (x: number, z: number, col: number[], r: number) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) set(Math.floor((x - x0) / mpp) + a, Math.floor((z - z0) / mpp) + b, col); };
    for (const t of decodeCanopy(c.ct)) dot(ox + t.x, oz + t.z, [255, 230, 0], 1);
    for (let i = 0; i < c.trees.length; i += 2) dot(ox + c.trees[i] / QUANT, oz + c.trees[i + 1] / QUANT, [255, 255, 255], 2);
  }
}
// PNG, RGB, filter 0.
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const chunk = (type: string, data: Buffer) => {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length, 0); b.write(type, 4, 'ascii'); data.copy(b, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8);
  b.writeUInt32BE((c ^ 0xffffffff) >>> 0, 8 + data.length);
  return b;
};
const raw = Buffer.alloc(H * (W * 3 + 1));
for (let y = 0; y < H; y++) Buffer.from(img.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(`${out}: ${W} x ${H} at ${mpp} m/px`);
