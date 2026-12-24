// PLAN_N3.md N3-M4 on the emulated phone: nothing on the HUD overlaps at 375x812 and 360x800 (Chromium touch emulation,
// not a real phone). The states a player meets: on foot, beside a vehicle (the prompt, with a hire price), at the wheel
// with a job, a next turn, a low tank and damage, the loading note, a long message, and the phone open over it all.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { HUD, k3d, openWith, standByCar, startAtCar, V1 } from './econ-helpers.ts';

const SIZES: [number, number][] = [[375, 812], [360, 800]];
const ALL = [...HUD, 'gps-panel', 'toast', 'chunk-loading', 'place-prompt', 'speedo-exit'];

/** Every pair of visible HUD elements that overlap, everything cut off by the screen, and text cut inside its box. */
export const clashes = (page: Page, ids = ALL) => page.evaluate((ids) => {
  const out: string[] = [], els: { id: string; el: HTMLElement; r: DOMRect }[] = [];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (!el || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    els.push({ id, el, r });
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push(`${id} off screen`);
  }
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
    const a = els[i], b = els[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 1 && h > 1) out.push(`${a.id} x ${b.id} (${w.toFixed(0)}x${h.toFixed(0)})`);
  }
  return out;
}, ids);

test('N3-M4: nothing on the phone HUD overlaps at 375x812 and 360x800', async ({ page }, info) => {
  test.setTimeout(240_000);
  const issues = watch(page), found: Record<string, string[]> = {};
  const look = async (state: string) => {
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await frames(page, 3);
      const bad = await clashes(page);
      if (bad.length) found[`${state} ${width}x${height}`] = bad;
      if (process.env.K3D_SHOTS) await page.screenshot({ path: `${process.env.K3D_SHOTS}/hud-${state.replace(/\W+/g, '-')}-${width}.png`, scale: 'css' });
    }
  };
  await openWith(page, { 'k3d.save': JSON.stringify(V1) });
  await startAtCar(page);
  await look('on foot');
  // (the game sets the note anew every frame: held on for the look)
  const loading = () => page.evaluate(() => { const c = document.getElementById('chunk-loading')!.classList; c.remove('hidden'); c.toggle = () => false; c.add = () => undefined; });
  expect(await standByCar(page)).toBe(true);
  await expect(page.locator('#car-prompt')).toBeVisible();
  await look('by the car');
  // a vehicle for hire: the prompt's second line (worded as Play words it)
  await page.evaluate(() => { const p = document.getElementById('car-prompt')!; p.dataset.was = p.innerHTML; p.innerHTML = '<kbd>E</kbd>Ask to borrow this saloon<small class="price">RM 12.00 + RM 0.30 a minute</small>'; });
  await look('hire prompt');
  await k3d(page, (k) => k.menu.toast('Your saloon is wrecked: it limps. Repair it from the phone, or take another vehicle.', 60));
  await look('prompt and message');
  await page.evaluate(() => { const p = document.getElementById('car-prompt')!; p.innerHTML = p.dataset.was!; });
  await page.locator('#car-prompt').tap();
  await expect.poll(() => k3d(page, (k) => k.driving.active)).toBe(true);
  await k3d(page, (k) => { k.driving.setFuel(0.05); k.driving.hurt(0.4); });
  await look('at the wheel, a message');
  await k3d(page, (k) => k.play.seed(7));
  await page.locator('#btn-phone').tap();
  await look('phone home');
  await page.locator('#ph-app-jobs').tap();
  await page.locator('#ph-taxi').tap();
  await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
  await look('phone offers');
  await page.locator('.ph-offer').first().tap();
  await expect(page.locator('#phone')).toBeHidden();
  await expect(page.locator('#nav-hint')).toBeVisible({ timeout: 20_000 });
  await k3d(page, (k) => k.menu.toast('The load took a knock: 82 % of it is whole. It pays by what arrives.', 60));
  await look('a job, a turn, a message');
  await loading();
  await look('loading the area');
  await expect(page.locator('#chunk-loading')).toBeVisible();
  await page.locator('#gps-btn').tap();
  await expect(page.locator('#gps-panel')).toBeVisible();
  await expect(page.locator('#toast')).toBeVisible();
  await look('GPS list');
  await page.locator('#gps-panel .gps-close').tap();
  info.annotations.push({ type: 'overlaps', description: JSON.stringify(found) });
  expect(found).toEqual({});
  expect(issues.errors).toEqual([]);
});
