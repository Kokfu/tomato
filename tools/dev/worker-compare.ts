// P1: does the chunk worker build the same chunks as the main thread? Loads a production build twice (`?worker=0` and
// the default, or two builds), visits the same places, and compares every built chunk mesh by mesh: object path, type,
// material, vertex / index / instance counts, a checksum of every attribute and instance matrix, and the bounds.
// Usage: node tools/dev/worker-compare.ts --dist=<build> [--distB=<other build>] [--port=4197] [--quality=low|medium]
//        [--out=<file.json>] [--a=worker=0] [--b=]
import { chromium } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';

const opt = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIST = opt('dist', 'dist'), DIST_B = opt('distB', DIST), PORT = +opt('port', '4197'), QUALITY = opt('quality', 'low');
const QA = opt('a', 'worker=0'), QB = opt('b', '');
const OUT = opt('out', '');
// Scenario E's waypoints and the old town: the heavy hero chunks, the river and the waterfront.
const SPOTS: [number, number][] = [[120, 0], [1065, 248], [415, 55], [-175, -1], [-396, 43], [-225, -152], [600, -500]];
// S2: --extra-spots="x,z;x,z" visits more places after these (e.g. the new south: Jalan Tun Jugah, Bulatan Taman Hui Sing,
// the airport road), so the default run stays comparable with earlier ones.
for (const s of opt('extra-spots', '').split(';').filter(Boolean)) SPOTS.push(s.split(',').map(Number) as [number, number]);

const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream' };
function serve(dist: string, port: number) {
  const root = resolve(dist);
  const s = createServer((req, res) => {
    let rel = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/+/, '') || 'index.html';
    if (rel.endsWith('/')) rel += 'index.html';
    const file = resolve(root, rel);
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise<typeof s>((r) => s.listen(port, () => r(s)));
}

async function signatures(page: Page) {
  return page.evaluate(() => {
    const k = (window as any).__k3d, W = k.world, ch = W.chunks, mats = W.materials;
    const names = new Map<any, string>();
    for (const [key, v] of Object.entries(mats)) {
      if ((v as any)?.isMaterial) names.set(v, key);
      if (Array.isArray(v)) (v as any[]).forEach((m, i) => names.set(m, `${key}.${i}`));
    }
    for (const key of ['heritage', 'signs']) { try { names.set(mats[key], key); } catch { /* */ } }
    const sum = (a: ArrayLike<number>) => { let s = 0, w = 0; for (let i = 0; i < a.length; i++) { s += a[i] * (1 + (i % 7)); w += Math.abs(a[i]); } return [+s.toFixed(1), +w.toFixed(1)]; };
    const out: Record<string, any> = {};
    for (const c of ch.chunks.values()) {
      if (!c.group || c.decor) continue;
      const meshes: any[] = [];
      c.group.traverse((o: any) => {
        if (!o.isMesh) return;
        const g = o.geometry, mat = Array.isArray(o.material) ? o.material : [o.material];
        const path: string[] = []; for (let a = o; a && a !== c.group; a = a.parent) path.push(a.name || a.type);
        const attrs: Record<string, any> = {};
        for (const [n, a] of Object.entries(g.attributes) as any) attrs[n] = [a.count, a.itemSize, ...sum(a.array)];
        meshes.push({
          path: path.join('<'), type: o.type, mat: mat.map((m: any) => names.get(m) ?? `${m.type}${m.map ? '+map' : ''}`).join(','),
          ro: o.renderOrder, cs: o.castShadow, rs: o.receiveShadow, vis: o.visible, idx: g.index ? [g.index.count, ...sum(g.index.array)] : null, attrs,
          count: o.isInstancedMesh ? o.count : undefined, im: o.isInstancedMesh ? sum(o.instanceMatrix.array.subarray(0, o.count * 16)) : undefined,
          ic: o.instanceColor ? sum(o.instanceColor.array.subarray(0, o.count * 3)) : undefined,
          sphere: g.boundingSphere ? [g.boundingSphere.center.x, g.boundingSphere.center.y, g.boundingSphere.center.z, g.boundingSphere.radius].map((v: number) => +v.toFixed(2)) : null,
          tex: mat[0].map ? [mat[0].map.image?.width, mat[0].map.image?.height, mat[0].map.flipY, mat[0].map.colorSpace] : undefined,
        });
      });
      out[`${c.key}/${c.built}`] = meshes;
    }
    return out;
  });
}

async function visit(page: Page) {
  const all: Record<string, any> = {};
  for (const [x, z] of SPOTS) {
    await page.evaluate(([px, pz]) => (window as any).__k3d.player.teleport(px, pz), [x, z]);
    await page.waitForTimeout(200);
    await page.waitForFunction(() => { const k = (window as any).__k3d, p = k.player.position; return k.world.chunks.isReady(p.x, p.z) && k.world.chunks.progress() >= 0.999; }, null, { timeout: 180_000 });
    await page.waitForTimeout(300);
    Object.assign(all, await signatures(page));
  }
  return all;
}

async function load(dist: string, query: string, port: number) {
  const server = await serve(dist, port);
  const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.addInitScript((q) => { localStorage.setItem('k3d.quality', q); localStorage.setItem('k3d.character', 'man'); }, QUALITY);
  await page.goto(`http://localhost:${port}/${query ? `?${query}` : ''}`);
  await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 180_000 });
  await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
  const worker = await page.evaluate(() => { const w = (window as any).__k3d.world.chunks.worker; return w ? (w.ok ? 'on' : 'failed') : 'off'; });
  const sig = await visit(page);
  const prof = await page.evaluate(() => (window as any).__k3d.world.chunks.worker?.profile ?? null);
  await browser.close();
  server.close();
  return { sig, errors, worker, prof };
}

const a = await load(DIST, QA, PORT);
const b = await load(DIST_B, QB, PORT + 1);
console.log(`A (${QA || 'default'}): worker ${a.worker}, ${Object.keys(a.sig).length} chunks; B (${QB || 'default'}): worker ${b.worker}, ${Object.keys(b.sig).length} chunks`);
console.log('B worker profile (ms by stage):', JSON.stringify(b.prof));
for (const e of [...a.errors.map((x) => `A ${x}`), ...b.errors.map((x) => `B ${x}`)].slice(0, 20)) console.log('  console', e.slice(0, 300));
let same = 0, diff = 0;
const report: any[] = [];
for (const key of new Set([...Object.keys(a.sig), ...Object.keys(b.sig)])) {
  const x = a.sig[key], y = b.sig[key];
  if (!x || !y) { continue; } // visited in only one run (streaming order): not comparable
  const sx = JSON.stringify(x), sy = JSON.stringify(y);
  if (sx === sy) { same++; continue; }
  diff++;
  const d: any[] = [];
  for (let i = 0; i < Math.max(x.length, y.length); i++) if (JSON.stringify(x[i]) !== JSON.stringify(y[i])) d.push({ i, a: x[i], b: y[i] });
  report.push({ key, meshesA: x.length, meshesB: y.length, diffs: d.slice(0, 4) });
}
console.log(`chunks identical: ${same}, different: ${diff}`);
for (const r of report.slice(0, 8)) console.log(JSON.stringify(r).slice(0, 1500));
if (OUT) writeFileSync(OUT, JSON.stringify({ a: { q: QA, worker: a.worker, errors: a.errors }, b: { q: QB, worker: b.worker, errors: b.errors, prof: b.prof }, same, diff, report }, null, 1));
process.exit(0);
