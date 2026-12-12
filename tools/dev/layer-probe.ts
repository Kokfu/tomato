// P0 (PLAN_SOUTH.md): what each layer of the world costs in the frames really drawn.
// For each view it records every draw call of one frame (WebGLRenderer.renderBufferDirect, which the main pass and the
// shadow pass both go through), with the triangles three.js counts for it, and sorts them into layers: terrain, water,
// roads, street structure (kerbs, drains, bridges, shore), buildings, landmarks, V5 kit, V5 landmarks, trees, furniture
// (with the signals), dressing and signs, life (traffic, walkers), the player, sky and other. It also lists every
// renderer.render() call of the frame, so the frame totals the game and the bench report can be checked.
// With --timing it hides one layer at a time and measures the frame time without it (GPU cost per layer on a
// GPU-bound device such as the phone).
//
// Usage: node tools/dev/layer-probe.ts --dist=<build> [--port=4198] [--views=01,04,07] [--mobile] [--cpu=4]
//        [--quality=low] [--query=signals=0] [--timing[=2500]] [--cdp=http://localhost:9222] [--res=0.5] [--out=file.json]
// Views are the frozen tour (tools/dev/city-tour.json), by name prefix. Chunk meshes are tagged with the build stage
// that made them by rebuilding every chunk once after the hook is installed (a measurement step only; nothing persists).
import { chromium } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { pinDryDay } from './benchQuery.ts';

const opt = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const flag = (k: string) => process.argv.some((a) => a === `--${k}` || a.startsWith(`--${k}=`));
const DIST = opt('dist', 'dist'), PORT = +opt('port', '4198'), OUT = opt('out', 'test-results/layer-probe.json');
// (QUERY: a dry day unless it names `time=` / `rain=`: over --cdp the phone's Chrome is not `navigator.webdriver`, so the
// game would run its day/night cycle; docs/perf-phone/NIGHT-BENCH.md)
const MOBILE = flag('mobile'), CPU = +opt('cpu', '1'), QUALITY = opt('quality', 'low'), QUERY = pinDryDay(opt('query', ''));
const CDP = opt('cdp', ''), RES = +opt('res', '1');
const TIMING = flag('timing') ? +(opt('timing', '2500') || 2500) || 2500 : 0;
// P2: --gpu[=N] times N synchronous draws of the view (render, then a 1-pixel readPixels that waits for the GPU) and N
// draws back to back with one wait: millisecond resolution where frame times only show vsync steps (16.7 / 33.3 ms).
/** --layers=v5-kit,sky limits --timing to these layers. */
const ONLY = opt('layers', '').split(',').filter(Boolean);
const GPU = flag('gpu') ? +(opt('gpu', '15') || 15) || 15 : 0;
const tour = JSON.parse(readFileSync('tools/dev/city-tour.json', 'utf8')) as any[];
const pick = opt('views', '').split(',').filter(Boolean);
const views = pick.length ? tour.filter((v) => pick.some((p) => v.name.startsWith(p))) : tour;

const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const root = resolve(DIST);
const server = createServer((req, res) => {
  let rel = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/+/, '') || 'index.html';
  if (rel.endsWith('/')) rel += 'index.html';
  const file = resolve(root, rel);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(readFileSync(file));
});
await new Promise<void>((r, rej) => { server.once('error', rej); server.listen(PORT, () => r()); });

/** In the page: tag chunk meshes with their build stage, then rebuild every chunk so all of them carry a tag. */
function install(): void {
  const w = window as any, k = w.__k3d, ch = k.world.chunks;
  let proto = Object.getPrototypeOf(k.world.scene);
  while (proto && !Object.prototype.hasOwnProperty.call(proto, 'add')) proto = Object.getPrototypeOf(proto);
  const add = proto.add;
  proto.add = function (...objs: any[]) {
    const j = ch.job;
    if (j) for (const o of objs) if (o && !o.userData.__stage) o.userData.__stage = j.kind === 'decor' ? 'decor' : j.stage;
    return add.apply(this, objs);
  };
  // Shared materials by name (Materials.ts fields), so decor meshes (trees, furniture, signs) are told apart.
  const M = k.world.materials, mats = new Map<any, string>();
  for (const key of [...Object.keys(M), 'heritage', 'signs']) {
    let v: any; try { v = M[key]; } catch { continue; }
    if (v?.isMaterial) mats.set(v, key);
    else if (Array.isArray(v)) v.forEach((m: any, i: number) => m?.isMaterial && mats.set(m, `${key}${i}`));
  }
  w.__matName = mats;
  ch.setQuality(ch.quality);
}

/** In the page: the layer of one drawn object. */
function layers(): void {
  const w = window as any, k = w.__k3d, W = k.world, cache = new WeakMap<any, string>();
  w.__v5part = new WeakMap<any, string>();
  const DECOR: Record<string, string> = { trunk: 'trees', crown: 'trees', frond: 'trees', foliage: 'trees', furniture: 'furniture', lampGlow: 'furniture', pools: 'furniture', marks: 'roads', signs: 'signs' };
  const STAGE: Record<string, string> = { terrain: 'terrain', roads: 'roads', shore: 'structure', buildings: 'buildings', landmarks: 'landmarks', upload: 'other-chunk' };
  w.__layerOf = (o: any): string => {
    if (!o) return 'none';
    const hit = cache.get(o);
    if (hit) return hit;
    const path: any[] = [];
    for (let a = o; a; a = a.parent) path.push(a);
    const top = path[path.length - 2]; // child of the scene
    let L = 'other';
    const mat = Array.isArray(o.material) ? o.material[0] : o.material, mname = w.__matName.get(mat);
    if (top === W.chunks.group) {
      const st = o.userData.__stage;
      if (o.userData.landmark) L = 'landmarks';
      else if (mname === 'water' || mat?.type === 'ShaderMaterial' && st === 'terrain') L = 'water';
      else if (o.name === 'hero-near-props' || mname === 'structure') L = 'structure';
      else if (st === 'decor') L = DECOR[mname] ?? 'dressing';
      else if (st && STAGE[st]) L = STAGE[st];
      else if (mname?.startsWith('roads') || mname === 'marks') L = 'roads';
      else if (/walls|roofs|arch|heritage/.test(mname ?? '')) L = 'buildings';
      else L = `chunk?${st ?? ''}`;
    } else if (top?.name === 'v5-scene') {
      L = path.some((a) => a.userData?.landmark) ? 'v5-landmarks' : path.some((a) => a.name === 'v7-pedestrians') ? 'life' : 'v5-kit';
      // (which part of the section: the child of v5-scene it hangs from, and the mesh's own name)
      // (the section's meshes are unnamed and merged per material: the material's program key names them, e.g. k5-plaster-l)
      const part = path[path.length - 3], key = mat?.customProgramCacheKey?.();
      w.__v5part.set(o, `${part?.name || ''}${o.name || mat?.name || (key && key !== mat?.onBeforeCompile?.toString() ? key : mat?.type)}${o.isInstancedMesh ? ' (instanced)' : ''}`);
    } else if (top?.name === 'life') L = 'life';
    else if (top?.name === 'landmark-models') L = 'landmarks';
    else if (path.some((a) => a === k.player?.visual?.root || a === k.driving?.model?.root)) L = 'player';
    else if (o === W.sky || o.name === 'sky' || mat?.side === 1 && o.geometry?.type === 'SphereGeometry') L = 'sky';
    else L = `other:${o.name || top?.name || o.type}`;
    cache.set(o, L);
    return L;
  };
}

/** In the page: record one drawn frame. */
function oneFrame(): Promise<any> {
  return new Promise((done) => {
    const w = window as any, k = w.__k3d, r = k.renderer, info = r.info.render;
    const draws: Record<string, { calls: number; tris: number }> = {}, passes: Record<string, { calls: number; tris: number }> = {}, renders: string[] = [];
    const v5parts: Record<string, { calls: number; tris: number }> = {};
    const rbd = r.renderBufferDirect, render = r.render;
    let infoAtWorldUpdate: any = null;
    const upd = k.world.update;
    let armed = false;
    k.world.update = function (...a: any[]) {
      if (armed) {
        // what the drive bench reads (renderer.info at the start of the next frame)
        infoAtWorldUpdate = { calls: info.calls, tris: info.triangles };
        r.renderBufferDirect = rbd; r.render = render; k.world.update = upd;
        done({ draws, passes, renders, infoAtWorldUpdate, v5parts: Object.fromEntries(Object.entries(v5parts).sort((a, b) => b[1].tris - a[1].tris).slice(0, 12)) });
      }
      return upd.apply(this, a);
    };
    r.render = function (scene: any, cam: any) {
      armed = true;
      renders.push(`${scene === k.world.scene ? 'world' : scene?.name || scene?.type}${r.getRenderTarget() ? '->target' : ''}`);
      return render.call(this, scene, cam);
    };
    r.renderBufferDirect = function (cam: any, scene: any, geo: any, mat: any, obj: any, group: any) {
      const t0 = info.triangles, c0 = info.calls;
      const res = rbd.call(this, cam, scene, geo, mat, obj, group);
      if (!armed) return res;
      const pass = scene === null ? 'shadow' : scene === k.world.scene ? 'main' : `other:${scene?.name || scene?.type}`;
      const L = pass === 'main' ? w.__layerOf(obj) : pass;
      const d = (draws[L] ??= { calls: 0, tris: 0 }), p = (passes[pass] ??= { calls: 0, tris: 0 });
      d.calls += info.calls - c0; d.tris += info.triangles - t0; p.calls += info.calls - c0; p.tris += info.triangles - t0;
      const part = L === 'v5-kit' ? w.__v5part.get(obj) : undefined;
      if (part) { const q = (v5parts[part] ??= { calls: 0, tris: 0 }); q.calls += info.calls - c0; q.tris += info.triangles - t0; }
      return res;
    };
  });
}

/** In the page: median frame time over `ms` (requestAnimationFrame deltas). */
function frameMs(ms: number): Promise<{ median: number; p95: number; n: number; mean: number }> {
  return new Promise((done) => {
    const d: number[] = []; let last = 0; const t0 = performance.now();
    const f = (t: number) => {
      if (last) d.push(t - last);
      last = t;
      if (t - t0 < ms) requestAnimationFrame(f);
      else { d.sort((a, b) => a - b); done({ median: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), n: d.length, mean: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(1) }); }
    };
    requestAnimationFrame(f);
  });
}

/** In the page (P2): the view drawn `n` times with a GPU wait after each (sync), and `n` times with one wait (batch). */
function gpuMs(n: number): { sync: number; syncMin: number; batch: number; js: number } {
  const k = (window as any).__k3d, r = k.renderer, gl: WebGL2RenderingContext = r.getContext(), px = new Uint8Array(4);
  const draw = () => { r.info.reset(); if (k.v5?.usesPipeline) k.v5.pipeline.render(); else r.render(k.world.scene, k.camera); };
  const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  draw(); wait(); draw(); wait();
  const sync: number[] = [], js: number[] = [];
  for (let i = 0; i < n; i++) { const t0 = performance.now(); draw(); const t1 = performance.now(); wait(); sync.push(performance.now() - t0); js.push(t1 - t0); }
  const t0 = performance.now();
  for (let i = 0; i < n; i++) draw();
  wait();
  const batch = (performance.now() - t0) / n;
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
  return { sync: +med(sync).toFixed(2), syncMin: +Math.min(...sync).toFixed(2), batch: +batch.toFixed(2), js: +med(js).toFixed(2) };
}

/** In the page: hide (or show again) every object of one layer. The V5 section's own group is shown and hidden by the
 *  game every frame, so its children are hidden instead; everything else is hidden at the drawn object. */
function hideLayer([L, on]: [string, boolean]): number {
  const w = window as any, k = w.__k3d;
  w.__hidden ??= new Map<string, any[]>();
  if (!on) { for (const o of w.__hidden.get(L) ?? []) o.visible = true; w.__hidden.delete(L); return 0; }
  const list: any[] = [];
  k.world.scene.traverse((o: any) => { if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && o.visible && w.__layerOf(o) === L) list.push(o); });
  for (const o of list) o.visible = false;
  w.__hidden.set(L, list);
  return list.length;
}

const browser = CDP ? await chromium.connectOverCDP(CDP) : await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = CDP ? browser.contexts()[0] : await browser.newContext(MOBILE ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 } : { viewport: { width: 1920, height: 1080 } });
const page: Page = await ctx.newPage();
const out: any = { dist: DIST, quality: QUALITY, query: QUERY, mobile: MOBILE, cdp: !!CDP, cpu: CPU, res: RES, when: new Date().toISOString(), views: [] };
try {
  await page.addInitScript(([q, host]) => { if (location.host !== host) return; try { localStorage.setItem('k3d.quality', q); if (!localStorage.getItem('k3d.character')) localStorage.setItem('k3d.character', 'man'); } catch { /* ignore */ } }, [QUALITY, `localhost:${PORT}`]);
  if (CPU > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: CPU });
  page.on('console', (m) => { if (m.type() === 'error') console.log('[page]', m.text()); });
  await page.goto(`http://localhost:${PORT}/${QUERY ? `?${QUERY}` : ''}`);
  await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 300_000 });
  await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
  await page.evaluate(() => { const el = document.getElementById('opt-adaptive') as HTMLInputElement | null; if (el?.checked) { el.checked = false; el.dispatchEvent(new Event('change')); } });
  await page.evaluate(() => (window as any).__k3d.setTime?.('day'));
  if (RES !== 1) await page.evaluate((f) => { const r = (window as any).__k3d.renderer, set = r.setPixelRatio.bind(r); r.setPixelRatio = (p: number) => set(p * f); window.dispatchEvent(new Event('resize')); }, RES);
  await page.evaluate(install);
  await page.evaluate(layers);
  out.meta = await page.evaluate(() => { const k = (window as any).__k3d, g = k.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return { gl: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '', buffer: [g.drawingBufferWidth, g.drawingBufferHeight], css: [innerWidth, innerHeight], quality: k.world.chunks.quality.name, autoReset: k.renderer.info.autoReset }; });
  console.log('meta', JSON.stringify(out.meta));
  for (const v of views) {
    await page.evaluate((v) => {
      const k = (window as any).__k3d;
      k.player.teleport(v.x, v.z);
      k.tpc.yaw = v.yaw; k.tpc.pitch = v.pitch;
      if (v.fp !== undefined) { k.tpc.firstPerson = !!v.fp; k.player.visual.root.visible = !v.fp; }
      k.tpc.snap?.();
    }, v);
    await page.waitForTimeout(300);
    await page.waitForFunction(() => { const k = (window as any).__k3d, ch = k.world.chunks; return ch.progress() >= 0.999 && !ch.job; }, null, { timeout: 180_000 });
    await page.waitForFunction(() => (window as any).__k3d.world.landmarkModels?.settled !== false, null, { timeout: 60_000 }).catch(() => {});
    await page.waitForTimeout(v.wait ?? 3000);
    const f = await page.evaluate(oneFrame);
    const sum = (o: Record<string, { calls: number; tris: number }>) => Object.values(o).reduce((s, x) => ({ calls: s.calls + x.calls, tris: s.tris + x.tris }), { calls: 0, tris: 0 });
    const rec: any = { name: v.name, ...f, drawn: sum(f.draws), chunks: await page.evaluate(() => (window as any).__k3d.world.chunks.loadedCount) };
    // GPU-side size of each built chunk's own geometry (vertex attributes + index; shared and instanced templates once),
    // the size an offline bake would have to download before compression.
    rec.chunkGeometry = await page.evaluate(() => {
      const ch = (window as any).__k3d.world.chunks, out: any[] = [];
      for (const c of ch.chunks.values()) {
        if (!c.group) continue;
        let bytes = 0, tris = 0, verts = 0; const seen = new Set<any>();
        c.group.traverse((o: any) => {
          const g = o.geometry; if (!g || seen.has(g)) return; seen.add(g);
          for (const a of Object.values(g.attributes) as any[]) bytes += a.array.byteLength;
          if (g.index) bytes += g.index.array.byteLength;
          verts += g.attributes.position?.count ?? 0; tris += (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;
          if (o.isInstancedMesh) bytes += o.instanceMatrix.array.byteLength + (o.instanceColor?.array.byteLength ?? 0);
        });
        out.push({ key: c.key, detail: c.built, kB: Math.round(bytes / 1024), verts, tris: Math.round(tris) });
      }
      return out;
    });
    rec.draws = Object.fromEntries(Object.entries(f.draws as Record<string, any>).sort((a, b) => b[1].tris - a[1].tris));
    console.log(`\n${v.name}: drawn ${rec.drawn.calls} calls ${(rec.drawn.tris / 1000).toFixed(0)}k tris; renderer.info at world.update ${f.infoAtWorldUpdate?.calls} / ${(f.infoAtWorldUpdate?.tris / 1000).toFixed(0)}k; renders ${f.renders.join(', ')}`);
    for (const [L, d] of Object.entries(rec.draws as Record<string, any>)) console.log(`  ${L.padEnd(16)} ${String(d.calls).padStart(4)} calls ${String((d.tris / 1000).toFixed(1)).padStart(7)}k tris`);
    for (const [P, d] of Object.entries(f.v5parts as Record<string, any>)) console.log(`    v5 ${P.padEnd(40)} ${String(d.calls).padStart(4)} calls ${String((d.tris / 1000).toFixed(1)).padStart(7)}k tris`);
    if (GPU) {
      const g: any[] = [];
      for (let i = 0; i < 3; i++) { g.push(await page.evaluate(gpuMs, GPU)); await page.waitForTimeout(300); }
      g.sort((a, b) => a.sync - b.sync);
      rec.gpu = { ...g[1], runs: g };
      console.log(`  gpu: sync ${rec.gpu.sync} ms (min ${rec.gpu.syncMin}), batch ${rec.gpu.batch} ms/draw, js ${rec.gpu.js} ms  [runs ${g.map((x) => x.sync).join(' / ')}]`);
    }
    if (TIMING) {
      const base = await page.evaluate(frameMs, TIMING);
      rec.timing = { base, without: {} as Record<string, any> };
      for (const L of Object.keys(rec.draws)) {
        if (L === 'shadow' || L.startsWith('other:')) continue;
        if (ONLY.length && !ONLY.includes(L)) continue;
        const n = await page.evaluate(hideLayer, [L, true] as [string, boolean]);
        await page.waitForTimeout(400);
        const t = await page.evaluate(frameMs, TIMING);
        await page.evaluate(hideLayer, [L, false] as [string, boolean]);
        rec.timing.without[L] = { ...t, objects: n, savedMs: +(base.median - t.median).toFixed(1), savedMeanMs: +(base.mean - t.mean).toFixed(1) };
        console.log(`  without ${L.padEnd(14)} median ${t.median} ms (saves ${(base.median - t.median).toFixed(1)}), mean ${t.mean} (saves ${(base.mean - t.mean).toFixed(1)}), p95 ${t.p95}, ${n} objects`);
      }
      rec.timing.baseEnd = await page.evaluate(frameMs, TIMING);
      console.log(`  base ${base.median} ms (mean ${base.mean}) -> end ${rec.timing.baseEnd.median} ms (mean ${rec.timing.baseEnd.mean})`);
    }
    out.views.push(rec);
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 1));
  console.log('\nwritten', OUT);
} finally {
  if (CDP) await page.close().catch(() => {});
  await browser.close();
  await new Promise((r) => server.close(r));
  process.exit(0);
}
