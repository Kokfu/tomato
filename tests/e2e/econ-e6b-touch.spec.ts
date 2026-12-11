// PLAN_ECONOMY.md E6b on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, on foot: the Camera app is a full-size tap target among the home screen's apps and its screen has nothing wider
// than the phone; "Open the camera" lays the viewfinder over the game, its shutter, close button, count, subject line and
// result inside the window and over none of the touch controls or the HUD, upright and turned sideways, on foot and at
// the wheel; a tap on the shutter at Tua Pek Kong Temple collects it (RM 5); no new shader program.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { HUD, k3d, loadAt, openWith, rm, standByCar, startAtCar } from './econ-helpers.ts';
import { ECON, TPK, VALID, aimFrom, album, landmarkAt, money, save2Walker } from './econ-e6b-helpers.ts';

const VF = ['vf-shutter', 'vf-close', 'vf-count', 'vf-subject'];

/** The viewfinder's parts: inside the window, and over none of the HUD and touch controls that are showing. */
const vfClear = (page: Page) => page.evaluate(([vf, hud]) => {
  const shown = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return null;
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (r.width < 1 || r.height < 1 || s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return null;
    for (let p = el.parentElement; p; p = p.parentElement) if (getComputedStyle(p).display === 'none') return null;
    return r;
  };
  const out: string[] = [];
  for (const id of vf) {
    const a = shown(id);
    if (!a) continue;
    if (a.left < -0.5 || a.top < -0.5 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5) out.push(`${id} off screen`);
    for (const h of hud) {
      const b = shown(h);
      if (!b) continue;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), t = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 1 && t > 1) out.push(`${id} x ${h}`);
    }
  }
  // the shutter and the close button take the tap themselves, and are big enough for a finger
  for (const id of ['vf-shutter', 'vf-close']) {
    const r = shown(id);
    if (!r) { out.push(`${id} hidden`); continue; }
    if (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button')?.id !== id) out.push(`${id} covered`);
    if (Math.min(r.width, r.height) < 38) out.push(`${id} small`);
  }
  return out;
}, [VF, HUD] as const);

/** Nothing on the phone's screen wider than it, the phone inside the window. */
const noSideways = (page: Page) => page.evaluate(() => {
  const phone = document.getElementById('phone')!, body = phone.querySelector('.ph-body') as HTMLElement, r = phone.getBoundingClientRect();
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sideways: body.scrollWidth - body.clientWidth, cut };
});
const OK = { inside: true, sideways: 0, cut: [] };

async function turn(page: Page): Promise<void> {
  const v = page.viewportSize()!;
  await page.setViewportSize({ width: v.height, height: v.width });
  await frames(page, 8);
}

test.describe('E6b the photo hunt by touch', () => {
  test('the Camera app and the viewfinder by taps: on screen, over no control, upright and sideways, on foot and at the wheel; a landmark collected', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Walker(20) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    await k3d(page, (k) => { k.setTime(12); k.setRain('off'); k.play.invited = true; /* (the one-time Nearby activities invitation would cover the shot's toast) */ });

    // the home screen: the Camera app among the others, a full-size tap target
    await page.locator('#btn-phone').tap();
    const app = page.locator('#ph-app-camera');
    await expect(app).toBeVisible();
    const box = (await app.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => { const b = document.getElementById('ph-app-camera')!.getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('button')?.id; })).toBe('ph-app-camera');
    expect(await noSideways(page)).toEqual(OK);
    await turn(page);
    await page.screenshot({ path: `docs/economy/e6/shots/${test.info().project.name}-home-sideways.png` });
    expect(await noSideways(page)).toEqual(OK);
    expect(await page.evaluate(() => { const b = document.getElementById('ph-app-camera')!.getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('button')?.id; })).toBe('ph-app-camera');
    await turn(page);
    await app.tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Camera');
    expect(await noSideways(page)).toEqual(OK);
    await expect(page.locator('#ph-shoot .ph-sub')).toHaveText('Aim at a landmark, then press the shutter');
    await turn(page);
    expect(await noSideways(page)).toEqual(OK);
    await turn(page);

    // the viewfinder on foot: a tap on the shutter at the temple collects it (no new shader program)
    await page.locator('#ph-shoot').tap();
    await expect(page.locator('#viewfinder')).toBeVisible();
    const tpk = await landmarkAt(page, TPK.id);
    await aimFrom(page, VALID.x, VALID.z, tpk.x, tpk.z);
    await expect(page.locator('#vf-subject')).toHaveText(/^Tua Pek Kong Temple · \d+ m$/);
    await frames(page, 30);
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);
    const before = await money(page);
    await page.locator('#vf-shutter').tap();
    await expect(page.locator('#toast')).toContainText(`Photo of Tua Pek Kong Temple: +${rm(ECON.photo.landmark)}.`);
    expect(await money(page)).toBeCloseTo(before + ECON.photo.landmark, 5);
    expect((await album(page)).shots).toEqual([TPK.id]);
    await page.screenshot({ path: `docs/economy/e6/shots/${test.info().project.name}-viewfinder.png` });
    expect(await vfClear(page)).toEqual([]);
    await turn(page);
    await page.locator('#vf-shutter').tap();
    await expect(page.locator('#toast')).toHaveText('Tua Pek Kong Temple is already in the album: nothing paid.');
    expect(await vfClear(page)).toEqual([]);
    await page.screenshot({ path: `docs/economy/e6/shots/${test.info().project.name}-viewfinder-sideways.png` });
    await turn(page);
    await page.locator('#vf-close').tap();
    await expect(page.locator('#viewfinder')).toBeHidden();
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);

    // at the wheel: the viewfinder clear of the driving controls
    await k3d(page, (k) => { k.tpc.firstPerson = false; k.tpc.autoFollow = true; });
    const car = await k3d(page, (k) => [k.driving.car.x, k.driving.car.z] as [number, number]);
    await loadAt(page, car[0], car[1]);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await frames(page, 30);
    const driving = await k3d(page, (k) => k.renderer.info.programs.length);
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-camera').tap();
    await page.locator('#ph-shoot').tap();
    await expect(page.locator('#viewfinder')).toBeVisible();
    await page.locator('#vf-shutter').tap();
    await expect(page.locator('#toast')).toBeVisible();
    await page.screenshot({ path: `docs/economy/e6/shots/${test.info().project.name}-viewfinder-driving.png` });
    expect(await vfClear(page)).toEqual([]);
    await turn(page);
    expect(await vfClear(page)).toEqual([]);
    await turn(page);

    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(driving);
    expect(issues.errors).toEqual([]);
  });
});
