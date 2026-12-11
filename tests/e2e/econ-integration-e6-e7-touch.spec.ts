// The E6/E7 integration on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). With
// every economy flag on, the Jobs screen has ten kinds of work: ten rows do not fit a 360x800 phone without scrolling, so
// the airport, Kuching Sentral, tours and time trials sit on a "More work" screen (docs/economy/integration-e6-e7/NOTES.md).
// By taps: the Jobs screen's seven rows, the rating line and the totals fit upright with no scrolling and every row a
// full-size tap target; the More work screen's four rows the same; turned sideways nothing is cut off; back from a grouped
// screen returns to More work, and from there to Jobs; the phone home's six apps still fit. Screenshots with K3D_SHOTS.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { fits, k3d, openWith, standByCar, startAtCar } from './econ-helpers.ts';
import { save2Tourist } from './econ-e6c-helpers.ts';

/** Nothing on the phone's screen is wider than it, or cut off sideways; the phone is inside the window. */
const noSideways = (page: Page) => page.evaluate(() => {
  const phone = document.getElementById('phone')!, body = phone.querySelector('.ph-body') as HTMLElement, r = phone.getBoundingClientRect();
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sideways: body.scrollWidth - body.clientWidth, cut };
});
const OK = { inside: true, sideways: 0, cut: [] };
/** Each row's own height against its content: a row squeezed below its content overlaps the next (E6a's finding). */
const squeezed = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#phone .ph-body > .ph-row')].filter((r) => r.scrollHeight > r.clientHeight + 1).map((r) => r.id));

const JOBS = ['ph-delivery', 'ph-taxi', 'ph-express', 'ph-cargo', 'ph-courier', 'ph-ride', 'ph-more-work'];
// (E13: the regulars joined the group)
const WORK = ['ph-airport', 'ph-sentral', 'ph-tour', 'ph-trials', 'ph-regulars'];
const shot = async (page: Page, name: string) => { if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-${name}.png`, scale: 'css' }); };

test.describe('the E6/E7 integration by touch', () => {
  test('the Jobs screen with every kind of work fits the phone upright; More work holds the airport, Sentral, tours and trials; nothing cut off sideways', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Tourist() }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await k3d(page, (k) => k.setTime(12));
    await frames(page, 30);

    // the phone home: six apps, two rows of three, each a full-size target
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#phone .ph-app')).toHaveCount(6);
    await fits(page, ['ph-app-jobs', 'ph-app-camera']);
    await shot(page, 'home');

    // the Jobs screen: seven rows, the rating line and the totals, no scrolling, no row squeezed
    await page.locator('#ph-app-jobs').tap();
    await expect(page.locator('#phone .ph-body > .ph-row')).toHaveCount(JOBS.length);
    expect(await page.locator('#phone .ph-body > .ph-row').evaluateAll((rs) => rs.map((r) => r.id))).toEqual(JOBS);
    await expect(page.locator('#ph-more-work .ph-sub')).toHaveText('Airport · Kuching Sentral · Tours · Time trials · Regulars');
    await fits(page, JOBS);
    await expect(page.locator('#ph-standing')).toBeInViewport();
    expect(await squeezed(page)).toEqual([]);
    expect(await noSideways(page)).toEqual(OK);
    await shot(page, 'jobs');

    // More work: the four rows, the same checks; a grouped screen goes back to More work, and More work to Jobs
    await page.locator('#ph-more-work').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('More work');
    expect(await page.locator('#phone .ph-body > .ph-row').evaluateAll((rs) => rs.map((r) => r.id))).toEqual(WORK);
    await expect(page.locator('#ph-tour .ph-sub')).toHaveText('Three landmarks and back · any car');
    await fits(page, WORK);
    expect(await squeezed(page)).toEqual([]);
    await shot(page, 'more-work');
    await page.locator('#ph-tour').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Tours');
    await page.locator('#phone .ph-back').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('More work');
    await page.locator('#phone .ph-back').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Jobs');

    // turned sideways (and a 375x812 phone): nothing cut off on Jobs or More work (sideways the screens scroll down, as before)
    const upright = page.viewportSize()!;
    for (const size of [{ width: upright.height, height: upright.width }, { width: 375, height: 812 }]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      expect(await noSideways(page), `jobs ${size.width}x${size.height}`).toEqual(OK);
      if (size.width > size.height) await shot(page, 'jobs-sideways');
      await page.locator('#ph-more-work').tap();
      await frames(page, 2);
      expect(await noSideways(page), `more work ${size.width}x${size.height}`).toEqual(OK);
      if (size.width > size.height) await shot(page, 'more-work-sideways');
      await page.locator('#phone .ph-back').tap();
    }
    await page.setViewportSize(upright);
    await frames(page, 4);
    await fits(page, JOBS);
    expect(issues.errors).toEqual([]);
  });
});
