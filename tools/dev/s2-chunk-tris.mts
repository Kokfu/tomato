// S2: triangles and meshes of every chunk of the map at full detail (the "worst chunk triangles" budget).
// Teleports the player over a grid of chunk centres `step` chunks apart (so every chunk falls in some full-detail
// ring), waits until the ring is built, and records each full-detail chunk's triangles (instances counted).
// Usage: node tools/dev/s2-chunk-tris.mts <url> <out.json> [--quality=medium] [--step=3] [--z=-11..34] [--x=-12..14]
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';

const [url, outPath, ...rest] = process.argv.slice(2);
const opt = (k: string, d: string) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const quality = opt('quality', 'medium'), step = +opt('step', '3');
const range = (s: string) => s.split('..').map(Number);
const [z0, z1] = range(opt('z', '-11..34')), [x0, x1] = range(opt('x', '-12..14'));
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => { try { if (!localStorage.getItem('k3d.character')) localStorage.setItem('k3d.character', 'man'); } catch { /* ignore */ } });
const page = await ctx.newPage();
await page.goto(url);
await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 120000 });
await page.click('#btn-start');
await page.evaluate((q) => (document.querySelector(`#quality-seg [data-q="${q}"]`) as HTMLElement | null)?.click(), quality);
const out: Record<string, { tris: number; meshes: number }> = {};
const t0 = Date.now();
const half = Math.floor(step / 2);
for (let cz = z0 + half; cz <= z1 + half; cz += step) {
  for (let cx = x0 + half; cx <= x1 + half; cx += step) {
    const x = Math.min(cx, x1) * 256 + 128, z = Math.min(cz, z1) * 256 + 128;
    await page.evaluate(([px, pz]) => (window as any).__k3d.player.teleport(px, pz), [x, z]);
    // wait until every chunk of the full-detail ring that exists is built at high detail (at most 20 s)
    await page.waitForFunction(([px, pz]) => {
      const k = (window as any).__k3d, ch = k.world.chunks, r = ch.quality.highRadius;
      const ccx = Math.floor(px / 256), ccz = Math.floor(pz / 256);
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        const key = `${ccx + dx}_${ccz + dz}`;
        if (!ch.available.has(key)) continue;
        const c = ch.chunks.get(key);
        if (!c || c.built !== 'high' || c.decor) return false;
      }
      return true;
    }, [x, z], { timeout: 20000, polling: 250 }).catch(() => console.log(`  ${x},${z}: ring not complete after 20 s`));
    await page.waitForTimeout(400);
    const got = await page.evaluate(() => {
      const k = (window as any).__k3d, res: Record<string, { tris: number; meshes: number }> = {};
      for (const [key, c] of k.world.chunks.chunks as Map<string, any>) {
        if (!c?.group || c.built !== 'high' || c.decor) continue;
        let tris = 0, meshes = 0;
        c.group.traverse((o: any) => { if (o.isMesh && o.geometry) { meshes++; const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; tris += (n / 3) * (o.isInstancedMesh ? o.count : 1); } });
        res[key] = { tris: Math.round(tris), meshes };
      }
      return res;
    });
    for (const [key, v] of Object.entries(got)) if (!out[key] || v.tris > out[key].tris) out[key] = v;
  }
  console.log(`row ${cz}: ${Object.keys(out).length} chunks so far, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
const list = Object.entries(out).sort((a, b) => b[1].tris - a[1].tris);
writeFileSync(outPath, JSON.stringify({ url, quality, when: new Date().toISOString(), chunks: Object.fromEntries(list) }, null, 1));
console.log(`${list.length} chunks; worst: ${list.slice(0, 10).map(([k, v]) => `${k} ${v.tris}`).join(', ')}`);
await browser.close();
