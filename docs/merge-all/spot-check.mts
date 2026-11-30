// merge-all spot check of the economy UI on the merged production build (desktop Edge, 1366x768):
// hire the starter kapcai (fee taken, meter shown on the phone), then stand in the strips S1 added (one row north,
// one column west) and at the airport, and check that the minimap draws the places to spend on there.
// Usage: node docs/merge-all/spot-check.mts <outDir> --url=http://localhost:4937/
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';

const [outDir, ...rest] = process.argv.slice(2);
const url = rest.find((a) => a.startsWith('--url='))?.slice(6) ?? 'http://localhost:4937/';
mkdirSync(outDir, { recursive: true });
const START_PAINT = 0x2b6cb0; // any paint: the hatch is not drawn from the save's paint in this check
const save2 = JSON.stringify({
  v: 2, money: 10, earned: 10, spent: 0, ledger: { in: { delivery: 10 }, out: {} }, jobs: { delivery: 1 }, rating: 4.5,
  owned: [{ id: 'hatch', kind: 'hatch', paint: START_PAINT, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: null }],
  using: 'hatch', hire: null, home: null, day: 0, photos: [], trials: {}, fines: [], outfit: {}, walker: null,
});
const svc = JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8')) as { groups: string[]; sites: number[] };
const sites: { x: number; z: number; g: string }[] = [];
for (let i = 0; i < svc.sites.length; i += 4) if (svc.groups[svc.sites[i + 2]] !== 'terrace') sites.push({ x: svc.sites[i], z: svc.sites[i + 1], g: svc.groups[svc.sites[i + 2]] });

const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
await ctx.addInitScript((s) => { localStorage.setItem('k3d.character', 'man'); localStorage.setItem('k3d.save2', s); }, save2);
const page = await ctx.newPage();
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
const k3d = <T,>(fn: string): Promise<T> => page.evaluate(`(${fn})(window.__k3d)`) as Promise<T>;
const frames = (n: number) => page.evaluate((n) => new Promise<void>((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const out: Record<string, unknown> = {};

await page.goto(url);
await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 90_000 });
await page.click('#btn-start');
await page.waitForFunction(() => (window as any).__k3d.driving.placed && (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 90_000 });
await page.waitForFunction(() => (window as any).__k3d.play.services, null, { timeout: 30_000 });
out.services = await k3d<number>('(k) => k.play.services.places.length');

// ---- hire the starter kapcai (parked.ts STARTERS[1]) ----
const key = 'start:1';
await page.waitForFunction((key) => (window as any).__k3d.play.parked.some((q: any) => q.key === key), key, { timeout: 60_000 });
let near = false;
for (let side = 0; side < 4 && !near; side++) {
  await page.evaluate(([key, side]) => {
    const k = (window as any).__k3d, q = k.play.parked.find((p: any) => p.key === key);
    const s = Math.sin(q.heading), c = Math.cos(q.heading);
    const [ox, oz] = side < 2 ? [c * 1.6 * (side ? -1 : 1), -s * 1.6 * (side ? -1 : 1)] : [s * 2.6 * (side === 2 ? 1 : -1), c * 2.6 * (side === 2 ? 1 : -1)];
    k.player.teleport(q.x + ox, q.z + oz); k.tpc.snap();
  }, [key, side] as const);
  await frames(6);
  near = await page.evaluate((key) => (window as any).__k3d.play.near?.key === key, key);
}
out.prompt = await page.locator('#car-prompt').innerText();
await page.screenshot({ path: `${outDir}/hire-prompt.jpg`, type: 'jpeg', quality: 80 });
await page.keyboard.press('KeyE');
await frames(10);
out.afterHire = await k3d('(k) => ({ money: k.play.money, active: k.driving.active, kind: k.driving.kind, hire: k.play.book.hire?.kind ?? null })');
await page.keyboard.press('KeyT');
await page.waitForTimeout(500);
out.phoneHire = await page.locator('#ph-hire').innerText().catch(() => null);
await page.screenshot({ path: `${outDir}/hire-phone.jpg`, type: 'jpeg', quality: 80 });
await page.keyboard.press('KeyT');
await page.keyboard.press('KeyE');
await frames(10);

// ---- minimap icons in the new strips and at the airport ----
const pick = (pred: (s: { x: number; z: number }) => boolean) => sites.find(pred)!;
const spots = {
  'west-column': pick((s) => s.x < -3113),
  'north-row': pick((s) => s.z < -2729),
  'airport': sites.filter((s) => Math.hypot(s.x + 440, s.z - 7858) < 2500).sort((a, b) => Math.hypot(a.x + 440, a.z - 7858) - Math.hypot(b.x + 440, b.z - 7858))[0],
};
for (const [name, s] of Object.entries(spots)) {
  if (!s) { out[name] = 'no place there'; continue; }
  await page.evaluate(([x, z]) => { const k = (window as any).__k3d; k.player.teleport(x + 25, z + 25); k.tpc.snap(); k.minimap.range = 400; }, [s.x, s.z]);
  await page.waitForFunction(([x, z]) => { const k = (window as any).__k3d; return k.world.chunks.isReady(x + 25, z + 25); }, [s.x, s.z], { timeout: 90_000 });
  await page.evaluate(([x, z]) => { const k = (window as any).__k3d; k.player.teleport(x + 25, z + 25); k.tpc.snap(); }, [s.x, s.z]);
  await page.waitForTimeout(1500);
  out[name] = { place: s, ...(await k3d<object>('(k) => ({ near: k.play.nearPlaces.length, drawn: k.minimap.servicesDrawn.length })')) };
  await page.screenshot({ path: `${outDir}/icons-${name}.jpg`, type: 'jpeg', quality: 80 });
}
out.errors = errors;
console.log(JSON.stringify(out, null, 1));
await browser.close();
