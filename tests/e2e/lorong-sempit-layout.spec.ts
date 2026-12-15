import { expect, test } from '@playwright/test';
import { start, teleport, waitChunks, walk, watch } from './helpers.ts';

test('India Street: GPS follows the playable Lorong Sempit passage from Gambier', async ({ page }, info) => {
  const issues = watch(page);
  await start(page);
  await teleport(page, -107.1, -212.4);
  await waitChunks(page);
  await page.keyboard.press('m');
  await page.evaluate(() => (window as any).__k3d.minimap.selectLandmark('india-street'));
  await expect(page.locator('.fm-info-name')).toHaveText('India Street');
  await page.locator('.fm-route-btn').click();
  await expect(page.locator('.fm-route')).toContainText('Walking route');
  const planned = await page.evaluate(() => {
    const { route, mode } = (window as any).__k3d.minimap.nav;
    const points: [number, number][] = [];
    for (let i = 2; i < route.points.length; i += 2) points.push([route.points[i], route.points[i + 1]]);
    return { points, mode, length: route.length };
  });
  expect(planned.mode).toBe('walk');
  expect(planned.length).toBeGreaterThan(95);
  expect(planned.length).toBeLessThan(99);
  expect(planned.points).toContainEqual([-110.7, -164.9]);
  await page.screenshot({ path: info.outputPath('lorong-india-map.png') });
  await page.keyboard.press('m');
  const result = await walk(page, planned.points, { speedup: 4, tolerance: 0.35, maxSeconds: 70 });
  expect(result.everInBuilding || result.everInWaterOffDeck).toBe(false);
  expect(result.reached).toBe(true);
  expect(issues.errors).toEqual([]);
});
