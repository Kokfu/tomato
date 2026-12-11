// The E6/E7 integration on the desktop (keyboard and mouse). With every economy flag on, the Jobs screen keeps seven rows
// and the airport, Kuching Sentral, tours and time trials sit on its "More work" screen (docs/economy/integration-e6-e7/
// NOTES.md): both fit the phone without scrolling; with only one of the four on (the others off by flag) it stays on the
// Jobs screen and there is no More work row; with all four off, none of it.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch } from './helpers.ts';
import { fits, openWith, startAtCar } from './econ-helpers.ts';
import { save2Tourist } from './econ-e6c-helpers.ts';

const rows = (page: Page) => page.locator('#phone .ph-body > .ph-row').evaluateAll((rs) => rs.map((r) => r.id));
async function jobs(page: Page, url: string): Promise<string[]> {
  await openWith(page, { 'k3d.save2': save2Tourist() }, url);
  await startAtCar(page);
  await page.keyboard.press('KeyT');
  await page.locator('#ph-app-jobs').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('Jobs');
  return rows(page);
}

test.describe('the E6/E7 integration on the desktop', () => {
  test('every flag on: seven rows on Jobs, four on More work, both without scrolling; back returns to More work', async ({ page }) => {
    test.setTimeout(180_000);
    const issues = watch(page);
    const got = await jobs(page, './?hotspots=0');
    expect(got).toEqual(['ph-delivery', 'ph-taxi', 'ph-express', 'ph-cargo', 'ph-courier', 'ph-ride', 'ph-more-work']);
    await fits(page, got);
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#phone .ph-title')).toHaveText('More work');
    // (E13: and the regulars)
    expect(await rows(page)).toEqual(['ph-airport', 'ph-sentral', 'ph-tour', 'ph-trials', 'ph-regulars']);
    await fits(page, ['ph-airport', 'ph-sentral', 'ph-tour', 'ph-trials', 'ph-regulars']);
    await page.locator('#ph-trials').click();
    await expect(page.locator('#phone .ph-title')).toHaveText('Time trials');
    await page.locator('#phone .ph-back').click();
    await expect(page.locator('#phone .ph-title')).toHaveText('More work');
    expect(issues.errors).toEqual([]);
  });

  test('one of the four on: it stays a Jobs row, no More work; all four off: none of them', async ({ page }) => {
    test.setTimeout(180_000);
    const issues = watch(page);
    const one = await jobs(page, './?hotspots=0&airportJobs=0&sentral=0&trials=0&regulars=0');
    expect(one).toEqual(['ph-delivery', 'ph-taxi', 'ph-express', 'ph-cargo', 'ph-courier', 'ph-ride', 'ph-tour']);
    await page.locator('#ph-tour').click();
    await expect(page.locator('#phone .ph-title')).toHaveText('Tours');
    await page.locator('#phone .ph-back').click();
    await expect(page.locator('#phone .ph-title')).toHaveText('Jobs');
    const none = await jobs(page, './?hotspots=0&airportJobs=0&sentral=0&tour=0&trials=0&regulars=0');
    expect(none).toEqual(['ph-delivery', 'ph-taxi', 'ph-express', 'ph-cargo', 'ph-courier', 'ph-ride']);
    expect(issues.errors).toEqual([]);
  });
});
