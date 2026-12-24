// The phone's screens after EP's check (docs/phone-polish/NOTES.md), on the emulated phone (Chromium touch emulation, not a real
// phone): a highlighted row's description can be read, the back and close buttons answer a finger over at least 38 px and
// take nothing from their neighbours, and home fits a page that is both low and narrow (a split screen), with and
// without a job in hand, while a sideways phone keeps the activities beside the apps.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { V1, k3d, openWith, startAtCar, fits } from './econ-helpers.ts';

const HOME = ['ph-nearby', 'ph-shops', 'ph-passport', 'ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet', 'ph-app-home', 'ph-app-camera', 'ph-save', 'ph-pause'];

/** How far the button answers a touch from its middle: [width, height]. */
const touchArea = (page: Page, sel: string) => page.evaluate((sel) => {
  const e = document.querySelector(sel)!, r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const reach = (dx: number, dy: number) => { let n = 0; while (n < 60 && document.elementFromPoint(x + dx * n, y + dy * n)?.closest('button') === e) n++; return n; };
  return [reach(1, 0) + reach(-1, 0) - 1, reach(0, 1) + reach(0, -1) - 1];
}, sel);

/** Contrast (WCAG) of an element's text on the background of the button it stands in. */
const contrast = (page: Page, sel: string) => page.evaluate((sel) => {
  const e = document.querySelector(sel)!;
  const lum = (c: string) => { const [r, g, b] = c.match(/[\d.]+/g)!.map((v) => +v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const [a, b] = [lum(getComputedStyle(e).color), lum(getComputedStyle(e.closest('button')!).backgroundColor)].sort((p, q) => q - p);
  return (a + 0.05) / (b + 0.05);
}, sel);

/** The tops of the activities' and the apps' grids: one under the other, or side by side. */
const tops = (page: Page) => page.evaluate(() => ['.ph-activities', '.ph-apps'].map((s) => Math.round(document.querySelector(`#phone ${s}`)!.getBoundingClientRect().top)));

test('phone screens by touch: readable highlight, 38 px back and close, home on a low narrow page', async ({ page }) => {
  test.setTimeout(240_000);
  const issues = watch(page);
  await openWith(page, { 'k3d.save': JSON.stringify(V1) });
  await startAtCar(page);
  const upright = page.viewportSize()!;

  for (const size of [upright, { width: 360, height: 495 }]) {
    await page.setViewportSize(size);
    await frames(page, 4);
    await page.locator('#btn-phone').tap();
    await fits(page, HOME);
    const [act, apps] = await tops(page);
    expect(apps, 'the apps stand under the activities').toBeGreaterThan(act + 40);
    for (const v of await touchArea(page, '#phone .ph-close')) expect(v).toBeGreaterThanOrEqual(38);

    await page.locator('#ph-app-jobs').tap();
    await expect(page.locator('#phone .ph-row.primary')).toBeVisible();
    expect(await contrast(page, '#phone .ph-row.primary .ph-sub')).toBeGreaterThan(4.5);
    // (the first row under the head keeps its whole height, up to its top edge)
    expect(await page.evaluate(() => { const e = document.querySelector('#phone .ph-body button')!, r = e.getBoundingClientRect(); return [r.left + 20, r.right - 20].map((x) => document.elementFromPoint(x, r.top + 2)?.closest('button') === e); })).toEqual([true, true]);
    for (const sel of ['#phone .ph-back', '#phone .ph-close']) for (const v of await touchArea(page, sel)) expect(v, sel).toBeGreaterThanOrEqual(38);
    // a finger 3 px outside the drawn button still goes back
    const b = (await page.locator('#phone .ph-back').boundingBox())!;
    await page.touchscreen.tap(b.x + b.width / 2, b.y - 3);
    await expect(page.locator('#ph-app-jobs')).toBeVisible();
    await page.locator('#phone .ph-close').tap();
    await expect(page.locator('#phone')).toBeHidden();
  }

  // a job in hand: its card stands above, nothing is cut or too wide (the screen may scroll)
  await k3d(page, (k) => k.play.seed(7));
  await page.locator('#btn-phone').tap();
  await page.locator('#ph-app-jobs').tap();
  await page.locator('#ph-delivery').tap();
  await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
  await page.locator('.ph-offer').first().tap();
  await expect(page.locator('#phone')).toBeHidden();
  await page.locator('#btn-phone').tap();
  await expect(page.locator('#ph-job')).toBeVisible();
  expect(await page.evaluate(() => {
    const body = document.querySelector('#phone .ph-body')!;
    return { sideways: body.scrollWidth - body.clientWidth, cut: [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.id || e.className) };
  })).toEqual({ sideways: 0, cut: [] });

  // sideways: the activities stay beside the apps
  await page.setViewportSize({ width: upright.height, height: upright.width });
  await frames(page, 4);
  const [act, apps] = await tops(page);
  expect(Math.abs(apps - act)).toBeLessThanOrEqual(1);
  expect(issues.errors).toEqual([]);
});
