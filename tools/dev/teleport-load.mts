// P1: how long until the world around the player is complete after a teleport (every wanted chunk built and
// decorated), per build, at the tour's places. Usage: node tools/dev/teleport-load.mts <dist> [<dist> ...]
//   [--quality=low] [--cdp=http://localhost:9222] [--port=4201]
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (k: string, d: string) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const dists = args.filter((a) => !a.startsWith('--'));
const QUALITY = opt('quality', 'low'), CDP = opt('cdp', ''), PORT = +opt('port', '4201');
const views = JSON.parse(readFileSync('tools/dev/city-tour.json', 'utf8')) as { name: string; x?: number; z?: number }[];
const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream' };

for (const [i, dist] of dists.entries()) {
  const root = resolve(dist);
  const server = createServer((req, res) => {
    let rel = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/+/, '') || 'index.html';
    const file = resolve(root, rel);
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(readFileSync(file));
  });
  const port = PORT + i;
  await new Promise<void>((r) => server.listen(port, () => r()));
  const browser = CDP ? await chromium.connectOverCDP(CDP) : await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const ctx = CDP ? browser.contexts()[0] : await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  await page.addInitScript(([q, host]) => { if (location.host !== host) return; localStorage.setItem('k3d.quality', q); localStorage.setItem('k3d.character', 'man'); }, [QUALITY, `localhost:${port}`]);
  await page.goto(`http://localhost:${port}/`);
  await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 300_000 });
  await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
  const out: string[] = [];
  for (const v of views) {
    if (v.x === undefined) continue;
    const ms = await page.evaluate(async ([x, z]) => {
      const k = (window as any).__k3d, ch = k.world.chunks;
      k.player.teleport(x, z);
      const t0 = performance.now();
      // two frames, so the wanted set follows the new position, then until every wanted chunk is complete
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      while (ch.progress() < 0.999) await new Promise((r) => requestAnimationFrame(r));
      return Math.round(performance.now() - t0);
    }, [v.x, v.z!]);
    out.push(`${v.name} ${ms}`);
  }
  console.log(dist, out.join(' | '));
  await page.close();
  if (!CDP) await browser.close(); else await browser.close().catch(() => {});
  server.close();
}
process.exit(0);
