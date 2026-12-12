// Street fix round 2: where does the ambient traffic drive on Jalan Ewe Hai? Stands the player near the street, samples
// every vehicle on the street for a while and reports how far each sample is from the redrawn centre line (EH_LINE).
// Positive = left of the direction of travel (north). The lane between the parking bays is +-1.7 m.
// Usage: node tools/dev/street-fix/eh-traffic.mts [--url=http://localhost:5183/] [--secs=90] [--shot=out.jpg]
import { chromium } from '@playwright/test';
import { EH_BAY, EH_LINE, EH_WIDTH } from '../../../src/world/district/eweHai.ts';

const opt = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = opt('url', 'http://localhost:5183/'), secs = +opt('secs', '90'), shot = opt('shot', '');
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1024, height: 768 } })).newPage();
const host = new URL(url).host;
await page.addInitScript(([host]) => { if (location.host !== host) return; try { localStorage.setItem('k3d.character', 'man'); } catch { /* ignore */ } }, [host] as const);
await page.goto(url);
await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 90000 });
await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
await page.evaluate(() => (window as any).__k3d.player.teleport(330, 150)); // Carpenter Street side, 60 m south of the street
await page.waitForFunction(() => { const l = (window as any).__k3d.life; return l?.active && l.traffic; }, null, { timeout: 60000 });
const samples: { id: number; x: number; z: number; kind: number }[] = [];
let shotDone = !shot;
for (let t = 0; t < secs * 2; t++) {
  await page.waitForTimeout(500);
  const got = await page.evaluate(() => {
    const k = (window as any).__k3d, tr = k.life.traffic, g = tr.g;
    return tr.vehicles.filter((v: any) => g.names[g.ename[v.cur.e]] === 'Jalan Ewe Hai').map((v: any) => ({ id: v.id ?? tr.vehicles.indexOf(v), x: v.x, z: v.z, kind: v.kind }));
  });
  samples.push(...got);
  if (!shotDone && got.some((v: any) => v.x > 300 && v.x < 350)) {
    // look straight down on the first car seen in the middle of the street
    const v = got.find((v: any) => v.x > 300 && v.x < 350)!;
    await page.evaluate(([x, z]) => { const k = (window as any).__k3d; k.setInspect?.({ x, z, eye: 26, yaw: 0, pitch: -1.5, fov: 50 }); }, [v.x, v.z] as const);
    await page.waitForTimeout(250);
    await page.screenshot({ path: shot, type: 'jpeg', quality: 85 });
    shotDone = true;
  }
}
await browser.close();
const off = (x: number, z: number): number => {
  let best = Infinity, sign = 0;
  for (let i = 1; i < EH_LINE.length; i++) {
    const [ax, az] = EH_LINE[i - 1], [bx, bz] = EH_LINE[i], vx = bx - ax, vz = bz - az, l = Math.hypot(vx, vz);
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (l * l))), dx = x - ax - vx * t, dz = z - az - vz * t, d = Math.hypot(dx, dz);
    if (d < best) { best = d; sign = (dx * vz - dz * vx) / l; } // left of west -> east is north
  }
  return sign;
};
const offs = samples.filter((s) => s.x > 280 && s.x < 380).map((s) => off(s.x, s.z)).sort((a, b) => a - b);
const lane = EH_WIDTH / 2 - EH_BAY;
console.log(JSON.stringify({ url, secs, samples: samples.length, onStraight: offs.length, min: +(offs[0] ?? NaN).toFixed(2), median: +(offs[offs.length >> 1] ?? NaN).toFixed(2), max: +(offs[offs.length - 1] ?? NaN).toFixed(2), laneHalf: lane, outsideLane: offs.filter((o) => Math.abs(o) > lane).length }));
