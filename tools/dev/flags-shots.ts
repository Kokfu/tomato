// Re-render every flagged spot of a sent batch at full size, for a building-fix session.
//   node tools/dev/flags-shots.ts docs/flags/<run> [--size=1920x1080] [--quality=high|medium|low|flag] [--url=http://localhost:3000/]
// Writes <run>/full/NN.jpg (gitignored): the flag's exact camera, hour and rain, without the HUD. Without --url a dev
// server is started inside this process. See docs/flags/README.md.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer as netServer } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SpotFlag } from '../../src/spotflags/record.ts';

const argv = process.argv.slice(2);
const runArg = argv.find((a) => !a.startsWith('--'));
const opt = (k: string, d: string) => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
if (!runArg) { console.error('Usage: node tools/dev/flags-shots.ts docs/flags/<run> [--size=1920x1080] [--quality=high] [--url=...]'); process.exit(1); }
// (the run may be given as its folder or as its flags.json)
const runDir = resolve(runArg.replace(/[/\\]flags\.json$/, ''));
const flags = (JSON.parse(readFileSync(`${runDir}/flags.json`, 'utf8')) as { flags: (SpotFlag & { number: number })[] }).flags;
const [width, height] = opt('size', '1920x1080').split('x').map(Number);
const quality = opt('quality', 'high');
process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), '../..'));

let url = opt('url', ''), server: { close(): Promise<void> } | null = null;
if (!url) {
  const port = await new Promise<number>((res) => { const s = netServer().listen(0, '127.0.0.1', () => { const p = (s.address() as { port: number }).port; s.close(() => res(p)); }); });
  const { createServer } = await import('vite');
  process.env.PUBLIC_PORT = String(port); // the config points the reload socket at this port
  const vite = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, watch: null } });
  await vite.listen();
  server = vite;
  url = `http://127.0.0.1:${port}/`;
}

const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.addInitScript(() => { try { if (!localStorage.getItem('k3d.character')) localStorage.setItem('k3d.character', 'man'); } catch { /* ignore */ } });
  await page.goto(url);
  await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 90_000 });
  await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
  await page.waitForFunction(() => { const l = (window as any).__k3d.life; return !l || (l.active && l.render.walkerTriangles > 0); }, null, { timeout: 30_000 }).catch(() => console.log('  traffic not started'));
  await page.addStyleTag({ content: '* { visibility: hidden !important } canvas#scene { visibility: visible !important }' });
  mkdirSync(`${runDir}/full`, { recursive: true });
  let preset = '';
  for (const f of flags) {
    const name = String(f.number).padStart(2, '0');
    const want = quality === 'flag' ? f.quality : quality;
    if (want !== preset) {
      preset = want;
      await page.evaluate((q) => (document.querySelector(`#quality-seg [data-q="${q}"]`) as HTMLElement).click(), want);
    }
    const ok = await page.evaluate((f) => {
      const k = (window as any).__k3d;
      k.setTime('day', f.hour);
      k.setRain(f.rain > 0.005 ? 'on' : 'off', f.rain);
      if (!k.fly.active) k.player.teleport(f.view.x, f.view.z);
      return k.fly.applyView(f.view) as boolean;
    }, f);
    if (!ok) { console.log(`${name}: the camera could not be moved, skipped`); continue; }
    await page.waitForTimeout(800); // the world starts streaming around the camera on the next frames
    await page.waitForFunction((m) => !m || (window as any).__k3d.v5?.mode === m, f.view.mode, { timeout: 60_000 }).catch(() => console.log(`  ${name}: rendering ${f.view.mode} not reached`));
    await page.waitForFunction(() => (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 90_000 }).catch(() => console.log(`  ${name}: chunk load timeout`));
    await page.waitForFunction(() => (window as any).__k3d.world.landmarkModels?.settled !== false, null, { timeout: 30_000 }).catch(() => console.log(`  ${name}: landmark model load timeout`));
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${runDir}/full/${name}.jpg`, type: 'jpeg', quality: 92 });
    console.log(`${name} ${f.category}: ${f.note || '(no note)'} -> full/${name}.jpg`);
  }
} finally {
  await browser.close();
  await server?.close();
}
