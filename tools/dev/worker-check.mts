// P1: is the chunk worker running on a page? Opens the URL in Edge, waits for the game, starts it, moves the player
// once, and prints the worker's state, its per-stage time and the main thread's largest build slice.
// Usage: node tools/dev/worker-check.mts <url>   (a running dev server, by default `npm run dev` on port 3000)
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:3000/';
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => { if (m.type() !== 'log' && m.type() !== 'debug') console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
await page.addInitScript(() => { localStorage.setItem('k3d.character', 'man'); });
await page.goto(url);
await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 180_000 });
await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
await page.evaluate(() => (window as any).__k3d.player.teleport(900, 300));
await page.waitForTimeout(500);
await page.waitForFunction(() => { const k = (window as any).__k3d, p = k.player.position; return k.world.chunks.isReady(p.x, p.z) && k.world.chunks.progress() >= 0.999; }, null, { timeout: 180_000 });
console.log(JSON.stringify(await page.evaluate(() => {
  const ch = (window as any).__k3d.world.chunks;
  return { worker: ch.worker ? (ch.worker.ok ? 'on' : 'failed') : 'off', profile: ch.worker?.profile, maxBuildMs: ch.stats.maxBuildMs, buildProfile: ch.buildProfile };
})));
await browser.close();
