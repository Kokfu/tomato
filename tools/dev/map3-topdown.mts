// MAP-REALISM-03: straight-down tiles of a running build, haze off, fixed noon, dry, for satellite comparisons and
// before / after pairs (same camera, time, weather and quality for every run). Tiles are stitched into one PNG.
// node tools/dev/map3-topdown.mts <out.png> --url=http://localhost:5191/?realmap=0 [--x0=-256 --z0=-768 --cols=2
//   --rows=2 --tile=512 --px=1024 --quality=high --host-map=<host>]
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { readPngRgb as decode, writePngRgb } from '../geo/png.ts';

const [out, ...rest] = process.argv.slice(2);
const opt = (k: string, d: string) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = opt('url', 'http://localhost:5191/');
const [x0, z0, cols, rows, L, px] = ['x0', 'z0', 'cols', 'rows', 'tile', 'px'].map((k, i) => Number(opt(k, ['-256', '-768', '2', '2', '512', '1024'][i])));
const quality = opt('quality', 'high');
const hostMap = opt('host-map', '');
mkdirSync(dirname(out), { recursive: true });
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', ...(hostMap ? [`--host-resolver-rules=MAP ${hostMap} 104.21.43.4`] : [])] });
const page = await (await browser.newContext({ viewport: { width: px, height: px } })).newPage();
await page.addInitScript(() => { try { localStorage.setItem('k3d.character', 'man'); } catch { /* */ } });
await page.goto(url);
await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 240000 });
await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
await page.evaluate((q) => (document.querySelector(`#quality-seg [data-q="${q}"]`) as HTMLElement).click(), quality);
await page.evaluate(() => { const k = (window as any).__k3d; k.setTime(12); k.setRain('off', 0); });
await page.addStyleTag({ content: '* { visibility: hidden !important } canvas#scene { visibility: visible !important }' });
// the fly camera clamps its FOV to 20..100 degrees: keep 30 and set the height from the tile size
const fov = 30, h = L / 2 / Math.tan((fov / 2) * Math.PI / 180);
await page.evaluate(() => {
  const k = (window as any).__k3d, r = k.renderer, orig = r.render.bind(r);
  k.driving.model.root.visible = false;
  r.render = (s: any, c: any) => {
    if (s.fog) { s.fog.near = 0; s.fog.far = 1e8; }
    if (c.isPerspectiveCamera && c.far < 12000) { c.far = 12000; c.updateProjectionMatrix(); }
    return orig(s, c);
  };
});
const W = cols * px, H = rows * px, all = new Uint8Array(W * H * 3), log: unknown[] = [];
for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
  const cx = x0 + (i + 0.5) * L, cz = z0 + (j + 0.5) * L;
  await page.evaluate(([cx, cz, h, fov]) => { (window as any).__k3d.fly.applyView({ name: 't', x: cx, y: h, z: cz, lat: 0, lon: 0, yaw: 0, pitch: -Math.PI / 2 + 1e-4, fov }); }, [cx, cz, h, fov]);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 120000 }).catch(() => log.push(`timeout ${i},${j}`));
  await page.waitForTimeout(3000);
  const t = decode(await page.screenshot());
  for (let y = 0; y < px; y++) all.set(t.rgb.subarray(y * t.w * 3, y * t.w * 3 + px * 3), ((j * px + y) * W + i * px) * 3);
  log.push({ i, j, cx, cz });
}
writePngRgb(out, all, W, H);
writeFileSync(out.replace(/\.png$/, '.json'), JSON.stringify({ url, x0, z0, cols, rows, L, px, h, quality, time: 12, rain: 0, log }, null, 1));
console.log(`${out}: ${W} x ${H}, ${L / px} m/px`);
await browser.close();
