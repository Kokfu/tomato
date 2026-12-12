// PLAN_ECONOMY.md E0 in the real game (desktop). Done when: a version 1 save in localStorage loads with the same money
// and vehicle and is written back under k3d.save2; ?econ=0 plays as night 2 and leaves k3d.save2 alone; the Wallet shows
// a paid job under its category. And the walking player's place is saved.
import { test, expect } from '@playwright/test';
import { watch, start, frames } from './helpers.ts';
import { V1, k3d, openWith, stored, startAtCar, standByCar, finishJob, walletLine, rm } from './econ-helpers.ts';
import { mobilePrice } from './econ-e2b-helpers.ts';

test.describe('E0 economy core', () => {
  test('a night-2 save is carried over; a fare shows in the Wallet; the walking place survives a reload', async ({ page }) => {
    test.setTimeout(300_000);
    const issues = watch(page);
    const v1 = JSON.stringify(V1);
    await openWith(page, { 'k3d.save': v1 });
    await startAtCar(page);
    // written back as version 2 at once, with the vehicle owned; version 1 is left as it was
    const moved = JSON.parse((await stored(page, 'k3d.save2'))!);
    expect(moved).toMatchObject({ v: 2, money: 12.4, earned: 42.2, spent: 29.8, jobs: { delivery: 2, taxi: 3 }, using: 'taxi', owned: [{ id: 'taxi', kind: 'taxi', damage: 0.28, paint: 0xcc2222, fuel: 1 }] });
    expect(await stored(page, 'k3d.save')).toBe(v1);
    await expect(page.locator('#wallet-money')).toHaveText('RM 12.40');
    const car = await k3d(page, (k) => ({ kind: k.driving.kind, paint: k.driving.paint, damage: k.driving.damage, x: k.driving.car.x, z: k.driving.car.z }));
    expect(car).toMatchObject({ kind: 'taxi', paint: 0xcc2222, damage: 0.28 });
    expect(Math.hypot(car.x - V1.vehicle.x, car.z - V1.vehicle.z)).toBeLessThan(0.5);

    // into the taxi: the phone is a grid of apps
    expect(await standByCar(page)).toBe(true);
    await frames(page, 4);
    await page.keyboard.press('KeyE');
    await frames(page, 20);
    expect(await k3d(page, (k) => [k.driving.active, k.driving.kind])).toEqual([true, 'taxi']);
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);
    await page.keyboard.press('KeyT');
    await expect(page.locator('#phone .ph-app')).toHaveText([/Jobs/, /Vehicles/, /Map/, /Wallet/, /Home/, /Camera/] /* E5b: Home, the fifth app; E6b: Camera, the sixth */);
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="income:earlier"]')).toEqual(['Before the Wallet', 'RM 0.00', 'RM 42.20']);
    expect(await walletLine(page, '[data-side="spending"]')).toEqual(['Spent', 'RM 0.00', 'RM 29.80']);
    await page.locator('#phone .ph-back').click();
    await page.locator('#ph-app-map').click();
    await expect(page.locator('#ph-map')).toBeVisible();
    await expect(page.locator('#ph-gps')).toBeVisible();
    await page.locator('#phone .ph-back').click();
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);

    // a taxi fare from the Jobs app, paid and listed under its category
    await k3d(page, (k) => k.play.seed(7));
    await page.locator('#ph-app-jobs').click();
    await page.locator('#ph-taxi').click();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    await page.locator('#phone .ph-back').click(); // from the offers back to the Jobs app
    await expect(page.locator('#phone .ph-title')).toHaveText('Jobs');
    await page.locator('#ph-taxi').click();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    await page.locator('.ph-offer').first().click();
    await finishJob(page);
    const paid = await k3d(page, (k) => ({ total: k.play.paid[0].total, money: k.play.money }));
    expect(paid.money).toBeCloseTo(12.4 + paid.total, 5);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="income:taxi"]')).toEqual(['Taxi fares', rm(paid.total), rm(paid.total)]);
    expect(await walletLine(page, '[data-side="income"]')).toEqual(['Earned', rm(paid.total), rm(42.2 + paid.total)]);
    // a repair, in the Vehicles app, is money out under its category (E2b: away from a workshop the phone calls the
    // mobile mechanic, at the workshop price x1.5 + RM 10, paid when called)
    await page.locator('#phone .ph-back').click();
    await page.locator('#ph-garage').click();
    await expect(page.locator('#phone .ph-title')).toHaveText('Vehicles');
    // (the economy's repair price, from economy.json: E8b retuned it; ?econ=0 keeps night 2's RM 8 + 52)
    const cost = mobilePrice('hatch', await k3d(page, (k) => { k.play.money += 50; return k.driving.damage as number; }));
    await page.locator('#phone .ph-back').click();
    await page.locator('#ph-garage').click();
    await page.locator('#ph-mechanic').click();
    await page.locator('#phone .ph-back').click();
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="spending:repair"]')).toEqual(['Repairs', rm(cost), rm(cost)]);
    await page.keyboard.press('KeyT');

    // out of the taxi, far from the start; leaving the page saves where the player stands
    await page.keyboard.press('KeyE');
    await frames(page, 20);
    const left = await k3d(page, (k) => ({ active: k.driving.active, x: k.player.position.x, z: k.player.position.z, car: [k.driving.car.x, k.driving.car.z], money: k.play.money }));
    expect(left.active).toBe(false);
    await page.reload();
    await start(page, { navigate: false });
    await frames(page, 10);
    const back = await k3d(page, (k) => ({ x: k.player.position.x, z: k.player.position.z, money: k.play.money, kind: k.driving.kind, damage: k.driving.damage, session: k.play.session, taxi: k.play.stats.taxi }));
    expect(Math.hypot(back.x - left.x, back.z - left.z)).toBeLessThan(0.5);
    expect(Math.hypot(back.x - 214, back.z + 60)).toBeGreaterThan(30); // not the usual start
    expect(back).toMatchObject({ money: left.money, kind: 'taxi', damage: 0, session: { in: {}, out: {} }, taxi: 4 });
    await page.waitForFunction(() => (window as any).__k3d.driving.placed, null, { timeout: 60_000 });
    const parked = await k3d(page, (k) => [k.driving.car.x, k.driving.car.z] as [number, number]);
    expect(Math.hypot(parked[0] - left.car[0], parked[1] - left.car[1])).toBeLessThan(0.5);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="income:taxi"]')).toEqual(['Taxi fares', 'RM 0.00', rm(paid.total)]);
    expect(await stored(page, 'k3d.save')).toBe(v1);
    expect(issues.errors).toEqual([]);
  });

  test('?econ=0 plays and saves as night 2 did, and leaves the new save alone', async ({ page }) => {
    const issues = watch(page);
    // (a version 2 save of some other progress, with a walking place far off: none of it may show or change)
    const v2 = '{"v":2,"money":999,"earned":999,"spent":0,"walker":{"x":-400,"y":5,"z":40,"heading":1}}';
    await openWith(page, { 'k3d.save': JSON.stringify(V1), 'k3d.save2': v2 }, './?econ=0');
    await startAtCar(page);
    await expect(page.locator('#wallet-money')).toHaveText('RM 12.40');
    expect(await k3d(page, (k) => [k.driving.kind, k.driving.damage])).toEqual(['taxi', 0.28]);
    const at = await k3d(page, (k) => [k.player.position.x, k.player.position.z] as [number, number]);
    expect(Math.hypot(at[0] + 400, at[1] - 40)).toBeGreaterThan(100);
    await page.keyboard.press('KeyT');
    await expect(page.locator('#phone .ph-app')).toHaveCount(0);
    for (const id of ['ph-delivery', 'ph-taxi', 'ph-garage', 'ph-gps', 'ph-map', 'ph-save', 'ph-pause']) await expect(page.locator(`#${id}`)).toBeVisible();
    await page.locator('#ph-save').click();
    await expect(page.locator('#ph-note')).toHaveText('Saved on this device.');
    const v1 = JSON.parse((await stored(page, 'k3d.save'))!);
    expect(Object.keys(v1)).toEqual(['v', 'money', 'earned', 'delivery', 'taxi', 'vehicle']);
    expect(v1).toMatchObject({ v: 1, money: 12.4, taxi: 3, vehicle: { kind: 'taxi' } });
    await page.reload();
    await start(page, { navigate: false });
    expect(await stored(page, 'k3d.save2')).toBe(v2);
    expect(issues.errors).toEqual([]);
  });
});
