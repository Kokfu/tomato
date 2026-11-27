// PLAN_ECONOMY.md E0 on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// touch: a night-2 save is carried over, a taxi fare is taken and paid (no test played a fare by touch before), the
// Wallet shows it, the app grid fits the screen upright and sideways, nothing overlaps the HUD, and the walking place
// survives a reload. ?econ=0 gives the night-2 phone.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch, start, frames } from './helpers.ts';
import { V1, k3d, openWith, stored, startAtCar, standByCar, finishJob, walletLine, rm } from './econ-helpers.ts';

const HUD = ['location', 'wallet', 'minimap-wrap', 'topbar', 'minimap-ctl', 'nav-hint', 'speedo', 'gps-btn', 'steer-pad', 'btn-gas', 'btn-brake', 'btn-hb', 'btn-exit', 'btn-cam', 'btn-reset', 'btn-horn', 'joystick', 'btn-run', 'btn-jump', 'car-prompt', 'attribution'];
const overlaps = (page: Page) => page.evaluate((ids) => {
  const vw = innerWidth, vh = innerHeight, out: string[] = [];
  const els = ids.map((id) => {
    const el = document.getElementById(id);
    if (!el) return null;
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (r.width < 1 || r.height < 1 || s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return null;
    for (let p = el.parentElement; p; p = p.parentElement) if (getComputedStyle(p).display === 'none') return null;
    return { id, el, r };
  }).filter(Boolean) as { id: string; el: HTMLElement; r: DOMRect }[];
  for (const a of els) if (a.r.left < -0.5 || a.r.top < -0.5 || a.r.right > vw + 0.5 || a.r.bottom > vh + 0.5) out.push(`${a.id} off screen`);
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
    const a = els[i], b = els[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 1 && h > 1) out.push(`${a.id} x ${b.id} (${w.toFixed(0)}x${h.toFixed(0)})`);
  }
  return out;
}, HUD);

/**
 * The phone as it is now: inside the screen, nothing wider than it, its screen not needing to scroll (`all`), and every
 * listed button on top (nothing of the touch controls over it) and big enough for a finger.
 */
async function fits(page: Page, ids: string[]): Promise<void> {
  const got = await page.evaluate((ids) => {
    const phone = document.getElementById('phone')!, body = phone.querySelector('.ph-body') as HTMLElement, r = phone.getBoundingClientRect();
    return {
      inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
      sideways: body.scrollWidth - body.clientWidth, down: body.scrollHeight - body.clientHeight,
      buttons: ids.map((id) => { const b = document.getElementById(id)!.getBoundingClientRect(); return [id, document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('button')?.id ?? '', Math.min(b.width, b.height) >= 38]; }),
    };
  }, ids);
  expect(got).toEqual({ inside: true, sideways: 0, down: 0, buttons: ids.map((id) => [id, id, true]) });
}

const APPS = ['ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet', 'ph-save', 'ph-pause'];

test.describe('E0 economy core by touch', () => {
  test('a night-2 save is carried over; a taxi fare by touch shows in the Wallet; the walking place survives a reload', async ({ page }) => {
    test.setTimeout(300_000);
    const issues = watch(page);
    const v1 = JSON.stringify(V1);
    await openWith(page, { 'k3d.save': v1 });
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(JSON.parse((await stored(page, 'k3d.save2'))!)).toMatchObject({ v: 2, money: 12.4, jobs: { delivery: 2, taxi: 3 }, using: 'taxi', owned: [{ kind: 'taxi', damage: 0.28 }] });
    expect(await stored(page, 'k3d.save')).toBe(v1);
    await expect(page.locator('#wallet-money')).toHaveText('RM 12.40');
    expect(await overlaps(page)).toEqual([]);

    expect(await standByCar(page)).toBe(true);
    await expect(page.locator('#car-prompt')).toContainText('Enter Taxi');
    await page.locator('#car-prompt').tap();
    await frames(page, 20);
    expect(await k3d(page, (k) => [k.driving.active, k.driving.kind])).toEqual([true, 'taxi']);
    expect(await overlaps(page)).toEqual([]);

    // the grid of apps, upright and sideways
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);
    await page.locator('#btn-phone').tap();
    await fits(page, APPS);
    const upright = page.viewportSize()!;
    await page.setViewportSize({ width: upright.height, height: upright.width });
    await frames(page, 4);
    await fits(page, APPS);
    await page.setViewportSize(upright);
    await frames(page, 4);
    await page.locator('#ph-app-wallet').tap();
    await expect(page.locator('#ph-wallet')).toBeVisible();
    await fits(page, []);
    expect(await walletLine(page, '[data-cat="income:earlier"]')).toEqual(['Before the Wallet', 'RM 0.00', 'RM 42.20']);
    await page.locator('#phone .ph-back').tap();
    await page.locator('#ph-app-map').tap();
    await fits(page, ['ph-map', 'ph-gps']);
    await page.locator('#phone .ph-back').tap();
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);

    // a taxi fare, by taps
    await k3d(page, (k) => k.play.seed(7));
    await page.locator('#ph-app-jobs').tap();
    await fits(page, ['ph-delivery', 'ph-taxi']);
    await page.locator('#ph-taxi').tap();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    await page.locator('.ph-offer').first().tap();
    await expect(page.locator('#phone')).toBeHidden();
    await expect(page.locator('#wallet-job')).toContainText('Taxi fare: collect at');
    expect(await overlaps(page)).toEqual([]);
    // (the job in hand shows on the home screen above the apps)
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job')).toBeVisible();
    await fits(page, ['ph-route', 'ph-cancel', ...APPS]);
    await page.locator('#phone .ph-close').tap();
    await finishJob(page);
    expect(await overlaps(page)).toEqual([]);
    const paid = await k3d(page, (k) => ({ total: k.play.paid[0].total, money: k.play.money }));
    await expect(page.locator('#wallet-money')).toHaveText(rm(paid.money));
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-wallet').tap();
    expect(await walletLine(page, '[data-cat="income:taxi"]')).toEqual(['Taxi fares', rm(paid.total), rm(paid.total)]);
    await fits(page, []);
    await page.locator('#phone .ph-back').tap();
    await page.locator('#ph-save').tap();
    await expect(page.locator('#ph-note')).toHaveText('Saved on this device.');
    await page.locator('#phone .ph-close').tap();

    // out by the touch EXIT button, and a reload: the player and the taxi are where they were left
    await page.locator('#btn-exit').tap();
    await frames(page, 20);
    const left = await k3d(page, (k) => ({ active: k.driving.active, x: k.player.position.x, z: k.player.position.z }));
    expect(left.active).toBe(false);
    expect(await overlaps(page)).toEqual([]);
    await page.reload();
    await start(page, { navigate: false });
    await frames(page, 10);
    const back = await k3d(page, (k) => ({ x: k.player.position.x, z: k.player.position.z, money: k.play.money, kind: k.driving.kind, taxi: k.play.stats.taxi }));
    expect(Math.hypot(back.x - left.x, back.z - left.z)).toBeLessThan(0.5);
    expect(back).toMatchObject({ money: paid.money, kind: 'taxi', taxi: 4 });
    expect(await overlaps(page)).toEqual([]);
    expect(await stored(page, 'k3d.save')).toBe(v1);
    expect(issues.errors).toEqual([]);
  });

  test('?econ=0: the night-2 phone, and the new save is left alone', async ({ page }) => {
    const issues = watch(page);
    const v2 = '{"v":2,"money":999,"earned":999,"spent":0}';
    await openWith(page, { 'k3d.save': JSON.stringify(V1), 'k3d.save2': v2 }, './?econ=0');
    await startAtCar(page);
    await expect(page.locator('#wallet-money')).toHaveText('RM 12.40');
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#phone .ph-app')).toHaveCount(0);
    await expect(page.locator('#ph-delivery')).toBeVisible();
    await page.locator('#ph-save').tap();
    await expect(page.locator('#ph-note')).toHaveText('Saved on this device.');
    await page.reload();
    await start(page, { navigate: false });
    expect(await stored(page, 'k3d.save2')).toBe(v2);
    expect(JSON.parse((await stored(page, 'k3d.save'))!)).toMatchObject({ v: 1, money: 12.4 });
    expect(issues.errors).toEqual([]);
  });
});
