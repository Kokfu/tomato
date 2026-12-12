// S1 (PLAN_SOUTH.md): does ambient traffic still go round the fixed roundabouts? For each ring of
// docs/roundabouts/s0/list.json, stand the player by it, let the streets fill, and sample every driving vehicle once a
// second: count the vehicles that pass through the ring and those that stand still for STUCK_S or longer within
// 30 m of it (the N2-M3 entry rule lets a car wait up to 20 s).
// Usage: node tools/dev/roundabouts-s1-traffic.mts --dist=<vite build> [--port=4193] [--only=1,20] [--seconds=45]
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const rest = process.argv.slice(2);
const opt = (k: string, d: string) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const list = JSON.parse(readFileSync('docs/roundabouts/s0/list.json', 'utf8')) as { n: number; x: number; z: number; ex: number; ez: number; approach: { x: number; z: number } | null }[];
const only = opt('only', '').split(',').filter(Boolean).map(Number);
const port = +opt('port', '4193'), seconds = +opt('seconds', '45'), STUCK_S = 25;
const { preview } = await import('vite');
const server = await preview({ build: { outDir: opt('dist', 'dist') }, preview: { port, strictPort: true } });
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 720 } })).newPage();
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
try {
  await page.addInitScript(() => { try { localStorage.setItem('k3d.character', 'man'); } catch { /* ignore */ } });
  await page.goto(`http://localhost:${port}/?time=day&rain=off&date=2026-11-28`);
  await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 90000 });
  await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
  for (const r of list) {
    if (only.length && !only.includes(r.n)) continue;
    const R = Math.max(r.ex, r.ez) / 2;
    const at = r.approach ?? { x: r.x, z: r.z };
    await page.evaluate(([x, z]) => { const k = (window as any).__k3d; k.player.teleport(x, z); k.tpc.snap(); }, [at.x, at.z]);
    await page.waitForFunction(() => (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 90000 }).catch(() => errors.push('chunk load timeout'));
    await page.waitForTimeout(8000); // let the streets fill
    const track = new Map<number, { still: number; maxStill: number; lx: number; lz: number; through: boolean; near: boolean }>();
    for (let s = 0; s < seconds; s++) {
      const vs = await page.evaluate(() => (window as any).__k3d.life.traffic.vehicles.map((q: any) => [q.id, q.x, q.z]) as [number, number, number][]);
      for (const [id, x, z] of vs) {
        const d = Math.hypot(x - r.x, z - r.z);
        let t = track.get(id);
        if (!t) track.set(id, (t = { still: 0, maxStill: 0, lx: x, lz: z, through: false, near: false }));
        if (d < R + 30) t.near = true;
        if (d < R + 1) t.through = true;
        const moved = Math.hypot(x - t.lx, z - t.lz);
        t.still = moved < 1 && d < R + 30 ? t.still + 1 : 0;
        t.maxStill = Math.max(t.maxStill, t.still);
        t.lx = x; t.lz = z;
      }
      await page.waitForTimeout(1000);
    }
    const near = [...track.values()].filter((t) => t.near);
    const stuck = near.filter((t) => t.maxStill >= STUCK_S).length;
    console.log(JSON.stringify({ n: r.n, vehiclesNear: near.length, throughRing: near.filter((t) => t.through).length, stuck, longestWaitS: Math.max(0, ...near.map((t) => t.maxStill)) }));
  }
} finally {
  if (errors.length) console.log('ERRORS:', [...new Set(errors)].slice(0, 10).join('\n'));
  await browser.close();
  await new Promise<void>((res) => server.httpServer.close(() => res()));
}
process.exit(0);
