// Do fine cut-outs flicker while the view moves? Turns the camera in steps of a quarter pixel and measures how much each
// pixel's brightness jumps back and forth (the mean second difference of three frames in a row, 0 to 255, over the pixels
// that change at all, and the share of pixels that jump by more than 24). Old against new at the same cameras.
// Usage: node tools/dev/street-fix/shimmer.mts <base url> <views.json> <low|medium|high> "<query a>" "<query b>" [size=1280x720]
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { angleArg, browserChannel } from '../browserChannel.ts';

const [base, file, quality, qa, qb, size = '1280x720'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const views = (JSON.parse(readFileSync(file, 'utf8')) as { name: string; cam: Record<string, number> }[]).filter((v) => v.name !== '00-warm');
const browser = await chromium.launch({ channel: browserChannel(), args: [angleArg(), '--enable-gpu', '--ignore-gpu-blocklist'] });
const out: Record<string, string[]> = {};
for (const query of [qa, qb]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }), page = await ctx.newPage();
  await ctx.addInitScript((q) => { try { localStorage.setItem('k3d.character', 'man'); localStorage.setItem('k3d.quality', q); } catch { /* ignore */ } }, quality);
  await page.goto(`${base}/?life=0&adapt=0&time=day&rain=off${query}`);
  await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 90000 });
  await page.click('#btn-start');
  for (const v of views) {
    await page.evaluate((v) => { const k = (window as any).__k3d, c = v.cam; if (k.driving.active) k.driving.exit(k.player, true); k.fly.applyView({ name: v.name, x: c.x, y: k.world.height.sample(c.x, c.z) + c.eye, z: c.z, lat: 0, lon: 0, yaw: c.yaw, pitch: c.pitch, fov: c.fov }); }, v as any);
    await page.waitForTimeout(500);
    await page.waitForFunction(() => (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 60000 }).catch(() => console.log('  chunk timeout', v.name));
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => {
      const k = (window as any).__k3d, r = k.renderer, gl = r.getContext(), own = k.v5?.usesPipeline ? k.v5.pipeline : null, cam = own?.camera ?? k.camera, scene = k.world.scene;
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, buf = new Uint8Array(W * H * 4), frames: Uint8Array[] = [];
      const step = (cam.fov * Math.PI / 180) / H / 4, q = cam.quaternion.clone();
      for (let i = 0; i < 16; i++) {
        cam.rotateY(step); cam.updateMatrixWorld(true);
        if (own) own.render(); else r.render(scene, cam);
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        const g = new Uint8Array(W * H); for (let j = 0; j < g.length; j++) g[j] = (buf[j * 4] * 77 + buf[j * 4 + 1] * 150 + buf[j * 4 + 2] * 29) >> 8;
        frames.push(g);
      }
      cam.quaternion.copy(q); cam.updateMatrixWorld(true);
      let sum = 0, n = 0, big = 0;
      for (let i = 1; i < 15; i++) for (let j = 0; j < W * H; j++) { const d = Math.abs(frames[i - 1][j] - 2 * frames[i][j] + frames[i + 1][j]); if (d > 1) { sum += d; n++; if (d > 24) big++; } }
      return { mean: sum / n, big: big / (14 * W * H) * 100 };
    });
    (out[v.name] ??= []).push(`${r.mean.toFixed(1)} (${r.big.toFixed(2)} % jump)`);
  }
  await ctx.close();
}
console.log(`${quality} ${size}: a "${qa}" | b "${qb}"`);
for (const [n, r] of Object.entries(out)) console.log(n.padEnd(22), r.join(' | '));
await browser.close();
