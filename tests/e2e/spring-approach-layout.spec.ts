import { expect, test } from '@playwright/test';
import { start, state, teleport, waitChunks, walk, watch } from './helpers.ts';

test('The Spring walking card leaves the mall pin alone and the player can reach the outdoor path', async ({ page }, info) => {
  const issues = watch(page);
  await start(page);
  await page.keyboard.press('m');
  await page.evaluate(() => (window as any).__k3d.minimap.selectLandmark('the-spring'));
  await expect(page.locator('.fm-info-name')).toHaveText('The Spring');
  await expect(page.locator('.fm-approach-note')).toContainText('not an entrance');
  const routeButton = page.locator('.fm-route-btn');
  await expect(routeButton).toHaveText('Walk to footpath');
  await routeButton.click();
  await expect(page.locator('.fm-route')).toContainText('Walking route');
  const route = await page.evaluate(() => {
    const { target, route, mode } = (window as any).__k3d.minimap.nav;
    return { pin: [target.x, target.z], end: route.points.slice(-2), gap: route.end.dist, mode, length: route.length };
  });
  expect(route.mode).toBe('walk');
  expect(route.length).toBeGreaterThan(3200);
  expect(route.length).toBeLessThan(3300);
  expect(route.pin).toEqual([1519.71, 2528.31]);
  expect(route.end).toEqual([1404.3, 2467.5]);
  expect(route.gap).toBeLessThan(0.01);
  await page.screenshot({ path: info.outputPath('spring-route.png') });
  await page.keyboard.press('m');

  // Position on the mapped western path, re-route, then steer the real character over the last 35 m.
  await teleport(page, 1372.3, 2482.6);
  await waitChunks(page);
  const last = await page.evaluate(async () => {
    const nav = await (window as any).__k3d.minimap.routeTo('the-spring');
    return { end: nav.route.points.slice(-2), length: nav.route.length, arrived: nav.arrivedAt };
  });
  expect(last.arrived).toBe(0);
  expect(last.end).toEqual(route.end);
  expect(last.length).toBeCloseTo(35.38, 1);
  const result = await walk(page, [[1404.3, 2467.5]], { run: true, speedup: 3, maxSeconds: 15 });
  expect(result.reached).toBe(true);
  expect(result.everInBuilding || result.everInWaterOffDeck || result.sawEdge).toBe(false);
  await expect(page.locator('#nav-hint .nav-main')).toHaveText('Arrived: The Spring footpath');
  const landing = await state(page);
  expect(landing.inBuilding || landing.inWater).toBe(false);
  await page.screenshot({ path: info.outputPath('spring-arrival.png') });
  expect(issues.errors).toEqual([]);
});
