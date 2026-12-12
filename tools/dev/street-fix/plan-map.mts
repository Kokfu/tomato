// Street fix round 2: a plan of what the chunk data holds round a point, as a PNG: roads at their drawn width with
// their way ids, buildings with their ids and edge numbers, areas, mapped trees, and marks given on the command line.
// For reading a place before it is drawn (which block is which in a photograph, where a camera stood).
// Usage: node tools/dev/street-fix/plan-map.mts <x> <z> <radius> <out.png> [mark:x,z,label ...]
// North is up; one grid square is 10 m.
import { existsSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { ROAD_TYPES } from '../../../src/world/types.ts';

const [x, z, R] = process.argv.slice(2, 5).map(Number), out = process.argv[5], marks = process.argv.slice(6);
const S = 1400, k = S / (2 * R), X = (wx: number) => ((wx - x + R) * k).toFixed(1), Z = (wz: number) => ((wz - z + R) * k).toFixed(1);
const cx = Math.floor(x / 256), cz = Math.floor(z / 256);
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" font-family="Arial" font-size="13"><rect width="${S}" height="${S}" fill="#f4f1e8"/>`;
for (let g = Math.ceil((x - R) / 10) * 10; g <= x + R; g += 10) svg += `<line x1="${X(g)}" y1="0" x2="${X(g)}" y2="${S}" stroke="#ddd"/>${g % 50 === 0 ? `<text x="${X(g)}" y="12" fill="#888">${g}</text>` : ''}`;
for (let g = Math.ceil((z - R) / 10) * 10; g <= z + R; g += 10) svg += `<line x1="0" y1="${Z(g)}" x2="${S}" y2="${Z(g)}" stroke="#ddd"/>${g % 50 === 0 ? `<text x="2" y="${Z(g)}" fill="#888">${g}</text>` : ''}`;
let roads = '', labels = '', blds = '', areas = '';
for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
  const f = `public/data/kuching/chunks/${cx + dx}_${cz + dz}.json`;
  if (!existsSync(f)) continue;
  const d = JSON.parse(readFileSync(f, 'utf8')), ox = d.cx * 256, oz = d.cz * 256;
  const pts = (p: number[]) => Array.from({ length: p.length / 2 }, (_, i) => [ox + p[i * 2] / 100, oz + p[i * 2 + 1] / 100]);
  const inside = (q: number[][]) => q.some(([a, b]) => Math.abs(a - x) < R && Math.abs(b - z) < R);
  for (const a of d.areas ?? []) { const q = pts(a.r[0]); if (inside(q)) areas += `<polygon points="${q.map(([a2, b]) => `${X(a2)},${Z(b)}`).join(' ')}" fill="${[3, 4, 5].includes(a.k) ? '#cfe6c0' : '#e9e4d4'}" stroke="none" opacity="0.6"/>`; }
  for (const r of d.roads) {
    const q = pts(r.p);
    if (!inside(q)) continue;
    const foot = /foot|path|step|cycle|pedes/.test(ROAD_TYPES[r.t]);
    roads += `<polyline points="${q.map(([a, b]) => `${X(a)},${Z(b)}`).join(' ')}" fill="none" stroke="${foot ? '#c9a27a' : '#9a9a9a'}" stroke-width="${Math.max(1.5, ((r.rw ?? r.w) / 100) * k).toFixed(1)}" stroke-linecap="butt" opacity="0.75"/>`;
    const m = q[Math.floor(q.length / 2)];
    if (Math.abs(m[0] - x) < R && Math.abs(m[1] - z) < R) labels += `<text x="${X(m[0])}" y="${Z(m[1])}" fill="#000" font-size="11">${r.id}${r.f & 8 ? ' 1w' : ''}</text>`;
    // an arrow head at the way's last point (the direction it is drawn in)
    const [e0, e1] = [q[q.length - 2], q[q.length - 1]];
    labels += `<circle cx="${X(e1[0])}" cy="${Z(e1[1])}" r="3" fill="#555"/><circle cx="${X(e0[0] + (e1[0] - e0[0]) * 0.5)}" cy="${Z(e0[1] + (e1[1] - e0[1]) * 0.5)}" r="1.5" fill="#555"/>`;
  }
  for (const b of d.buildings ?? []) {
    const q = pts(b.r[0]);
    if (!inside(q)) continue;
    blds += `<polygon points="${q.map(([a, c]) => `${X(a)},${Z(c)}`).join(' ')}" fill="${b.a ? '#f2c9a0' : b.s ? '#d9d9ee' : '#e6d6c6'}" stroke="#7a4b2a" stroke-width="1.2"/>`;
    const mx = q.reduce((s, p) => s + p[0], 0) / q.length, mz = q.reduce((s, p) => s + p[1], 0) / q.length;
    labels += `<text x="${X(mx)}" y="${Z(mz)}" fill="#6a2a00" text-anchor="middle">${b.id}</text><text x="${X(mx)}" y="${(+Z(mz) + 14).toFixed(1)}" fill="#6a2a00" text-anchor="middle" font-size="11">h ${(b.h / 100).toFixed(1)}${b.oh ? `/${(b.oh / 100).toFixed(1)}` : ''}${b.a ? ` f[${b.a.f}]` : ''}</text>`;
    for (let i = 0; i < q.length; i++) { const j = (i + 1) % q.length, l = Math.hypot(q[j][0] - q[i][0], q[j][1] - q[i][1]); if (l > 6) labels += `<text x="${X((q[i][0] + q[j][0]) / 2 + (mx - (q[i][0] + q[j][0]) / 2) * 0.12)}" y="${Z((q[i][1] + q[j][1]) / 2 + (mz - (q[i][1] + q[j][1]) / 2) * 0.12)}" fill="#b0531a" font-size="11" text-anchor="middle">${i}</text>`; }
  }
  for (let i = 0; i + 1 < (d.trees ?? []).length; i += 2) labels += `<circle cx="${X(ox + d.trees[i] / 100)}" cy="${Z(oz + d.trees[i + 1] / 100)}" r="4" fill="#3a8a3a"/>`;
}
svg += areas + roads + blds + labels;
for (const m of marks) { const [mx, mz, label] = m.replace(/^mark:/, '').split(','); svg += `<circle cx="${X(+mx)}" cy="${Z(+mz)}" r="5" fill="#d0142c"/><text x="${(+X(+mx) + 7).toFixed(1)}" y="${Z(+mz)}" fill="#d0142c" font-weight="bold">${label ?? ''}</text>`; }
svg += '</svg>';
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge' }), page = await browser.newPage({ viewport: { width: S, height: S } });
await page.setContent(`<body style="margin:0">${svg}</body>`);
await page.screenshot({ path: out });
await browser.close();
console.log(`plan ${2 * R} m square -> ${out}`);
