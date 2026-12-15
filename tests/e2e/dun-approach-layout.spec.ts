import { expect, test } from '@playwright/test';
import { frames, start, state, teleport, watch } from './helpers.ts';

test('DUN map card routes to the exterior bridge viewpoint, not the building pin', async ({ page }, info) => {
  const issues = watch(page);
  await start(page);
  await page.keyboard.press('m');
  await page.evaluate(() => (window as any).__k3d.minimap.selectLandmark('dun'));
  await expect(page.locator('.fm-info-name')).toHaveText('Sarawak State Legislative Assembly (DUN)');
  await expect(page.locator('.fm-approach-note')).toContainText('north landing of Darul Hana Bridge');
  await page.locator('.fm-route-btn').click();
  await expect(page.locator('.fm-route')).toContainText('Walking route');
  const route = await page.evaluate(() => {
    const { target, approach, route, mode } = (window as any).__k3d.minimap.nav;
    return {
      landmark: [target.x, target.z],
      end: route.points.slice(-2),
      approach: [approach.x, approach.z],
      mode, length: route.length,
    };
  });
  expect(route.mode).toBe('walk');
  expect(route.length).toBeGreaterThan(450);
  expect(route.length).toBeLessThan(485);
  expect(route.landmark).toEqual([377.05, -359.38]);
  expect(route.end).toEqual([269.4, -389.2]);
  expect(route.approach).toEqual(route.end);
  await page.screenshot({ path: info.outputPath('dun-view-map.png') });
  await page.keyboard.press('m');
  // Position the real character near the final leg. A bridge point ~10 m away is not arrival.
  await teleport(page, 259.7, -389.47);
  await frames(page, 3);
  expect(await page.evaluate(() => (window as any).__k3d.minimap.nav.arrivedAt)).toBe(0);
  await teleport(page, 269.4, -389.2);
  await expect(page.locator('#nav-hint .nav-main')).toHaveText('Arrived: Sarawak DUN viewpoint');
  const landing = await state(page);
  expect(landing.inBuilding || landing.inWater).toBe(false);
  expect(issues.errors).toEqual([]);
});
