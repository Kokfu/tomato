// Merge check (docs/south/merge/NOTES.md): with and without the chunk worker, at night, do the same places get the same
// night lights (N3-M3's `userData.lights`), the N3-M2 and icons landmark models, and no "could not build" fallback?
// Usage: node tools/dev/merge-probe.mts <dist> [--quality=low|medium] [--port=4199]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';

const dist = process.argv[2];
const opt = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const quality = opt('quality', 'low'), port = +opt('port', '4199');
const server = spawn('npx', ['vite', 'preview', '--outDir', dist, '--port', String(port), '--strictPort'], { shell: true, stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${port}/`); break; } catch { await new Promise((r) => setTimeout(r, 500)); } }

const PLACES: [string, number, number, string[]][] = [
  ['satok', -2597.8, 390.8, ['satok-market']],
  ['the-spring', 1519.7, 2528.3, ['the-spring']],
  ['waterfront-crocs', 136, -226, ['bronze-crocodiles']], // (icons round 3: the steps by the Darul Hana Bridge, chunk 0_-1; no jets),
  ['india-street', -134.1, -110.1, []],
  ['main-bazaar', 285.5, -8.9, []],
];
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const out: Record<string, unknown> = {};
for (const q of ['worker=0', '']) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((ql) => { try { localStorage.setItem('k3d.quality', ql); localStorage.setItem('k3d.character', 'man'); } catch { /* */ } }, quality);
  const page = await ctx.newPage();
  const warns: string[] = [];
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') warns.push(m.text().slice(0, 160)); });
  await page.goto(`http://localhost:${port}/?time=21&rain=off${q ? `&${q}` : ''}`);
  await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 120_000 });
  const rows: unknown[] = [];
  for (const [name, x, z, objs] of PLACES) {
    await page.evaluate(([x, z]) => (window as any).__k3d.player.teleport(x, z), [x, z]);
    await page.waitForTimeout(600);
    await page.waitForFunction(() => { const k = (window as any).__k3d, p = k.player.position; return k.world.chunks.isReady(p.x, p.z) && k.world.chunks.progress() >= 0.999; }, null, { timeout: 120_000 });
    await page.waitForTimeout(1500); // the fixed lights are gathered twice a second
    rows.push(await page.evaluate(([name, objs]) => {
      const k = (window as any).__k3d, nl = k.world.nightLights;
      const found: Record<string, number> = {};
      for (const n of objs as string[]) { let c = 0; k.world.chunks.group.traverse((o: any) => { if (o.name === n) c++; }); found[n] = c; }
      // fixed lights held by the loaded chunks, by kind
      const kinds = [0, 0, 0];
      for (const g of k.world.chunks.group.children) for (const o of g.children) { const L = o.userData.lights as number[] | undefined; if (L) for (let i = 5; i < L.length; i += 6) kinds[L[i]]++; }
      return { name, gathered: nl?.gathered ?? null, lit: nl?.lit ?? null, lampsShopsFestoons: kinds, found };
    }, [name, objs] as [string, string[]]));
  }
  out[q || 'worker'] = { rows, warns: warns.filter((w) => /worker|could not|fall/i.test(w)), allWarns: warns.length };
  await ctx.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.kill();
// (npx with a shell survives the kill of its shell: free the port)
try { const { execSync } = await import('node:child_process'); const pid = execSync(`netstat -ano | findstr :${port} | findstr LISTENING`).toString().trim().split(/\s+/).pop(); if (pid) execSync(`taskkill /PID ${pid} /F`); } catch { /* gone */ }
