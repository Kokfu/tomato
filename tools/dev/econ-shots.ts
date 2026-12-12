// PLAN_ECONOMY.md: screenshots of the phone's economy screens (the grid of apps, Jobs, Vehicles, Wallet) from a running
// game, on the desktop and the emulated phone, with a version 1 save to carry over and some money in and out.
// Usage: node tools/dev/econ-shots.ts <outDir> [--url=http://localhost:5175/]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

const [outDir, ...rest] = process.argv.slice(2);
const url = rest.find((a) => a.startsWith('--url='))?.slice(6) ?? 'http://localhost:5175/';
mkdirSync(outDir, { recursive: true });
const v1 = JSON.stringify({ v: 1, money: 12.4, earned: 42.2, delivery: 2, taxi: 3, vehicle: { kind: 'taxi', x: CAR_START.x, z: CAR_START.z, heading: CAR_START.heading, damage: 0.28, paint: 0xcc2222 } });
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [name, options] of [
  ['phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
  ['desktop', { viewport: { width: 1366, height: 768 } }],
] as const) {
  const ctx = await browser.newContext(options);
  await ctx.addInitScript((v1) => { localStorage.setItem('k3d.character', 'man'); localStorage.setItem('k3d.save', v1); }, v1);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 90_000 });
  await page.click('#btn-start');
  await page.waitForFunction(() => (window as any).__k3d.driving.placed && (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 60_000 });
  await page.evaluate(() => { const p = (window as any).__k3d.play; p.credit('delivery', 7.1); p.credit('taxi', 8.7); p.debit('repair', 22.6); });
  await page.waitForTimeout(1500);
  const shot = async (screen: string) => { await page.waitForTimeout(400); await page.screenshot({ path: `${outDir}/${name}-${screen}.jpg`, type: 'jpeg', quality: 80, scale: 'css' }); };
  await page.click('#btn-phone');
  await shot('home');
  await page.click('#ph-app-wallet');
  await shot('wallet');
  await page.click('#phone .ph-back');
  await page.click('#ph-app-jobs');
  await shot('jobs');
  await page.click('#phone .ph-back');
  await page.click('#ph-garage');
  await shot('vehicles');
  if (errors.length) console.log(name, errors);
  await ctx.close();
}
await browser.close();
console.log('saved to', outDir);
