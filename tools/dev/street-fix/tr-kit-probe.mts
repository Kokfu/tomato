// Street fix round 2 (trees): prints the tree kit's parts (triangles, extents, root and stem tone) and, for each royal
// palm row, the palms per chunk and every pair standing closer than half a step. node tools/dev/street-fix/tr-kit-probe.mts
import * as fs from 'node:fs';
import type * as THREE from 'three';
import { treeKit } from '../../../src/world/trees.ts';
import { ROYAL_ROWS, royalPalmSites } from '../../../src/world/royalPalms.ts';

const k = treeKit();
for (const [name, g] of Object.entries(k) as [string, THREE.BufferGeometry][]) {
  g.computeBoundingBox(); const b = g.boundingBox!;
  const p = g.getAttribute('position'), c = g.getAttribute('color');
  let root = 9, stem = 0;
  for (let i = 0; i < p.count; i++) { if (p.getY(i) < 1e-6) root = Math.min(root, c.getX(i)); if (p.getY(i) > 0.3) stem = Math.max(stem, c.getX(i)); }
  console.log(name, g.index!.count / 3, 'x', b.min.x.toFixed(2), b.max.x.toFixed(2), 'y', b.min.y.toFixed(2), b.max.y.toFixed(2), 'z', b.min.z.toFixed(2), b.max.z.toFixed(2), 'root', root.toFixed(2), 'stem', stem.toFixed(2));
}
const dir = 'public/data/kuching/chunks';
for (const row of ROYAL_ROWS) {
  const list: { x: number; z: number; s: number; c: string }[] = [], per: string[] = [];
  for (const f of fs.readdirSync(dir)) {
    const d = JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'));
    const ways = (d.roads ?? []).filter((r: { id: number }) => r.id === row.way);
    if (!ways.length) continue;
    const got = royalPalmSites({ ...d, roads: ways });
    for (const q of got) list.push({ x: d.cx * 256 + q.x, z: d.cz * 256 + q.z, s: q.s, c: `${d.cx}_${d.cz}` });
    const xs = ways.flatMap((r: { p: number[] }) => r.p.filter((_: number, i: number) => i % 2 === 0)), zs = ways.flatMap((r: { p: number[] }) => r.p.filter((_: number, i: number) => i % 2 === 1));
    per.push(`${d.cx}_${d.cz}:${got.length} (${ways.length} parts, x ${Math.min(...xs) / 100}..${Math.max(...xs) / 100}, z ${Math.min(...zs) / 100}..${Math.max(...zs) / 100})`);
  }
  console.log(`way ${row.way}: ${list.length} palms; ${per.join('; ')}`);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const g = Math.hypot(list[i].x - list[j].x, list[i].z - list[j].z);
    if (g < row.step * 0.5) console.log(`  close: ${g.toFixed(2)} m, chunks ${list[i].c} and ${list[j].c}, at ${list[i].x.toFixed(1)}, ${list[i].z.toFixed(1)}`);
  }
}
