// R1 fix round: open a view, then report the haze uniforms the far-wall program got, the sky's horizon, the camera,
// and for given screen points the view elevation and the first footprint the ray meets (id, distance, height, chunk
// detail and ring). Usage:
// node tools/dev/r1-fog-probe.mts <url> '<view json>' '<[[x,y],...] css px>' [--size=1366x768] [--quality=medium]
import { chromium } from '@playwright/test';
const [url, viewJson, ptsJson, ...rest] = process.argv.slice(2);
const opt = (k: string, d: string) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const [w, h] = opt('size', '1366x768').split('x').map(Number);
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
await page.addInitScript(() => { try { localStorage.setItem('k3d.character', 'man'); } catch { /* */ } });
await page.goto(url);
await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 60000 });
await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
await page.evaluate((q) => (document.querySelector(`#quality-seg [data-q="${q}"]`) as HTMLElement).click(), opt('quality', 'medium'));
const v = JSON.parse(viewJson);
await page.evaluate((v) => { const k = (window as any).__k3d; k.player.teleport(v.x, v.z); k.tpc.yaw = v.yaw; k.tpc.pitch = v.pitch; k.tpc.distance = v.dist; if (v.time !== undefined) k.setTime(v.time); }, v);
await page.waitForFunction(() => (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 60000 });
await page.waitForTimeout(3000);
const out = await page.evaluate(([pts, W, H]) => {
  const k = (window as any).__k3d, cam = k.camera;
  const props = k.renderer.properties, walls = k.world.materials.wallsPlain;
  const u = props.get(walls)?.uniforms;
  const fz = u?.fogZenith?.value, fc = u?.fogColor?.value;
  const res: any = { horizon: k.world.skyMat.uniforms.uHorizon.value, target: k.renderer.getRenderTarget() ? "rt" : "canvas", out: k.renderer.outputColorSpace, fov: cam.fov, camPos: cam.position.toArray().map((n: number) => +n.toFixed(1)), fogZenith: fz, fogColor: fc, fogNear: u?.fogNear?.value, fogFar: u?.fogFar?.value, uniformKeys: u ? Object.keys(u).filter((s) => s.startsWith('fog')) : null, hits: [] };
  const V = cam.position.constructor;
  for (const [x, y] of pts as number[][]) {
    const d = new V((x / W) * 2 - 1, -(y / H) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize();
    // nearest chunk-mesh hit along the ray (bounding-box-free brute force over the chunk group's meshes)
    // march along the ray over the loaded chunks' footprints: the first building whose outline holds the point and
    // whose top is above it (heights as drawn: oh when measured, else h)
    let hit: any = null;
    const chunks = [...k.world.chunks.chunks.values()].filter((c: any) => c.data);
    const inRing = (r: number[], px: number, pz: number) => { let o = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1]; if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) o = !o; } return o; };
    for (let t = 5; t < 2500 && !hit; t += 2) {
      const px = cam.position.x + d.x * t, py = cam.position.y + d.y * t, pz = cam.position.z + d.z * t;
      const cx = Math.floor(px / 256), cz = Math.floor(pz / 256);
      const c = chunks.find((c: any) => c.data.cx === cx && c.data.cz === cz);
      if (!c) continue;
      const lx = (px - cx * 256) * 100, lz = (pz - cz * 256) * 100;
      for (const b of c.data.buildings) {
        if (!inRing(b.r[0], lx, lz)) continue;
        const top = k.world.height.sample(px, pz) + (b.h / 100);
        if (py <= top + 1) { hit = { id: b.id, dist: t, h: b.h / 100, oh: b.oh, hs: b.hs, k: b.k, a: !!b.a, lm: b.lm, chunk: c.key, built: c.built, ring: Math.max(Math.abs(cx - Math.floor(cam.position.x / 256)), Math.abs(cz - Math.floor(cam.position.z / 256))) }; break; }
      }
    }
    res.hits.push({ x, y, dirY: +d.y.toFixed(4), elevDeg: +(Math.asin(d.y) * 180 / Math.PI).toFixed(2), hit });
  }
  return res;
}, [JSON.parse(ptsJson), w, h]);
console.log(JSON.stringify(out, null, 1));
await browser.close();
