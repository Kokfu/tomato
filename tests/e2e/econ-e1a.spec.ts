// PLAN_ECONOMY.md E1a in the real game (desktop). Done when: "Find the nearest petrol station" routes the GPS to a mapped
// one and its minimap icon shows; ?econ=0 shows none of it. Also: services.json is fetched with the build's data hash,
// icons show near the start, and no phone action compiles a shader program.
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { k3d, openWith, startAtCar, standByCar } from './econ-helpers.ts';
import { checkFuelGoal, gpsGoal, iconAtGoal, noneOfIt, watchServices } from './econ-helpers-e1a.ts';

test.describe('E1a places to spend on', () => {
  test('Find the nearest petrol station routes the GPS to a mapped one; its icon shows on the minimap', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    const urls = watchServices(page);
    await openWith(page, {});
    await startAtCar(page);
    // icons of the places near the start (the old town), from a file fetched once with the data hash
    // (the minimap zoomed out to the lookup's 400 m: at its usual 160 m the nearest may be off the disc)
    await k3d(page, (k) => { k.minimap.range = 400; });
    await page.waitForFunction(() => { const k = (window as any).__k3d; return k.play.nearPlaces.length > 0 && k.minimap.servicesDrawn.length > 0; }, null, { timeout: 30_000 });
    const hash = await k3d(page, (k) => k.world.manifest.hash);
    expect(urls).toHaveLength(1);
    expect(urls[0]).toMatch(/\/services\.json\?v=[0-9a-f]+$/);
    expect(urls[0]).not.toContain(`v=${hash}`);
    const near = await k3d(page, (k) => { const p = k.player.position; return k.play.nearPlaces.map((q: any) => [Math.hypot(q.x - p.x, q.z - p.z), q.group]); });
    for (const [d, group] of near) { expect(d).toBeLessThanOrEqual(400); expect(group).not.toBe('terrace'); }
    expect(near.length).toBeLessThanOrEqual(24);

    // at the wheel: phone, Map, Find the nearest..., Petrol station
    expect(await standByCar(page)).toBe(true);
    await frames(page, 4);
    await page.keyboard.press('KeyE');
    await frames(page, 20);
    expect(await k3d(page, (k) => k.driving.active)).toBe(true);
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);
    const routes = await k3d(page, (k) => k.minimap.routeCount);
    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-app-map')).toContainText('Map, GPS, places');
    await page.locator('#ph-app-map').click();
    await page.locator('#ph-find').click();
    await expect(page.locator('#phone .ph-title')).toHaveText('Find the nearest…');
    await expect(page.locator('#ph-kinds .ph-kind')).toHaveCount(12); // (car rental offices since E8b)
    await expect(page.locator('#ph-find-fuel .ph-sub')).toHaveText(/^about \d/, { timeout: 15_000 });
    // (opening the list searched no route)
    expect(await k3d(page, (k) => k.minimap.routeCount)).toBe(routes);
    await page.locator('#ph-find-fuel').click();
    await expect(page.locator('#phone')).toBeHidden({ timeout: 30_000 });
    const goal = await gpsGoal(page);
    checkFuelGoal(goal);
    expect(goal.mode).toBe('drive');
    await expect(page.locator('#nav-hint')).toBeVisible();
    await expect(page.locator('#nav-hint')).toContainText('petrol station');
    // back in the list, Back returns to the Map app
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-map').click();
    await page.locator('#ph-find').click();
    await page.locator('#phone .ph-back').click();
    await expect(page.locator('#phone .ph-title')).toHaveText('Map');
    await page.keyboard.press('KeyT');
    await expect(page.locator('#phone')).toBeHidden();
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);

    // the place's icon, at the end of the route (drawn larger: it is the GPS's goal)
    // (no program check after this: the far place's chunks hold other materials than the start's)
    await iconAtGoal(page, goal);
    expect(urls).toHaveLength(1);
    expect(issues.errors).toEqual([]);
  });

  test('?econ=0 and ?services=0: no place data, no icons, no Find the nearest', async ({ page }) => {
    const issues = watch(page);
    const urls = watchServices(page);
    await openWith(page, {}, './?econ=0');
    await startAtCar(page);
    await noneOfIt(page, urls);
    await page.keyboard.press('KeyT');
    await expect(page.locator('#phone')).toBeVisible();
    await expect(page.locator('#phone .ph-app')).toHaveCount(0);
    await expect(page.locator('#ph-find')).toHaveCount(0);
    await page.keyboard.press('KeyT');

    // the economy on, this system off
    await page.goto('./?services=0');
    await startAtCar(page);
    await noneOfIt(page, urls);
    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-app-map')).toContainText('Map and GPS');
    await page.locator('#ph-app-map').click();
    await expect(page.locator('#ph-gps')).toBeVisible();
    await expect(page.locator('#ph-find')).toHaveCount(0);
    expect(issues.errors).toEqual([]);
  });
});
