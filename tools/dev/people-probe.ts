// N3-M1: how many people and vehicles a player really sees at the city tour's views. At each view the streets fill, then
// the walkers, standing people and driving vehicles on screen are counted once a second (nearer than --people=60 m and
// --cars=130 m, with no wall of the collision world between them and the camera), and one picture is taken.
// Usage: node tools/dev/people-probe.ts <outDir> [--url=http://localhost:4180/] [--views=01,02,12] [--quality=medium]
//        [--seconds=20] [--mobile] [--time=night]   (under the bench lock, like every shot)
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { angleArg } from './browserChannel.ts';

const [outDir, ...rest] = process.argv.slice(2);
const opt = (k: string, d: string) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const mobile = rest.includes('--mobile'), only = opt('views', '01,02,03,04,05,06,12,13').split(','), seconds = +opt('seconds', '20');
const views = (JSON.parse(readFileSync('tools/dev/city-tour.json', 'utf8')) as { name: string; x: number; z: number; yaw: number; pitch: number }[]).filter((v) => only.includes(v.name.slice(0, 2)));
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: [angleArg(), '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => { try { if (!localStorage.getItem('k3d.character')) localStorage.setItem('k3d.character', 'man'); } catch { /* ignore */ } });
const page = await ctx.newPage(), errors: string[] = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(opt('url', 'http://localhost:4180/'));
await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 60000 });
await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
const quality = opt('quality', ''), time = opt('time', '');
if (quality) await page.evaluate((q) => (document.querySelector(`#quality-seg [data-q="${q}"]`) as HTMLElement).click(), quality);
if (time) await page.evaluate((t) => (window as any).__k3d.setTime(t), time);
await page.waitForFunction(() => { const l = (window as any).__k3d.life; return l && l.active && l.render.walkerTriangles > 0; }, null, { timeout: 30000 });
const out: Record<string, unknown> = {};
for (const v of views) {
  await page.evaluate((v) => {
    const k = (window as any).__k3d;
    if (k.driving.active) k.driving.exit(k.player, true);
    k.player.teleport(v.x, v.z); k.tpc.yaw = v.yaw; k.tpc.pitch = v.pitch; k.tpc.firstPerson = true; k.player.visual.root.visible = false;
  }, v);
  await page.waitForFunction(() => (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 60000 });
  await page.waitForTimeout(4000);
  const people: number[] = [], cars: number[] = [];
  let shot = -1, last: unknown = null;
  for (let i = 0; i < seconds; i++) {
    const s = await page.evaluate(([dp, dc]) => {
      const k = (window as any).__k3d, l = k.life, c = k.world.collision, e = k.camera.position, q = e.clone();
      const seen = (o: any, h: number, far: number) => {
        const d = Math.hypot(o.x - e.x, o.z - e.z);
        if (d > far) return false;
        q.set(o.x, o.y + h, o.z).project(k.camera);
        return Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && q.z < 1 && c.rayWalls(e.x, e.y, e.z, (o.x - e.x) * 0.98, o.y + h - e.y, (o.z - e.z) * 0.98) >= 1;
      };
      const all = [...l.walkers.list, ...l.queue, ...l.travellers, ...(l.jobPeople?.list ?? [])];
      const p = all.filter((w: any) => seen(w, 1.4, dp)), t = l.traffic.vehicles.filter((w: any) => seen(w, 1.1, dc));
      return { people: p.length, cars: t.length, dist: p.map((w: any) => Math.round(Math.hypot(w.x - e.x, w.z - e.z))).sort((a: number, b: number) => a - b), total: [l.walkers.list.length, l.traffic.vehicles.length], built: l.walkers.built, costMs: +l.cost.toFixed(3) };
    }, [+opt('people', '60'), +opt('cars', '130')] as const);
    people.push(s.people); cars.push(s.cars); last = s;
    // (the picture is taken half-way through: what a player sees on an ordinary moment, not the best one)
    if (i === seconds >> 1) { shot = s.people; await page.screenshot({ path: `${outDir}/${v.name}.jpg`, type: 'jpeg', quality: 85 }); }
    await page.waitForTimeout(1000);
  }
  const mid = (a: number[]) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  out[v.name] = { people: { median: mid(people), min: Math.min(...people), max: Math.max(...people), inShot: shot }, cars: { median: mid(cars), min: Math.min(...cars), max: Math.max(...cars), atLeast3: +(cars.filter((n) => n >= 3).length / cars.length).toFixed(2) }, last };
  console.log(v.name, JSON.stringify(out[v.name]));
}
writeFileSync(`${outDir}/people.json`, JSON.stringify(out, null, 1));
if (errors.length) console.log('CONSOLE:', [...new Set(errors)].slice(0, 12).join('\n'));
await browser.close();
