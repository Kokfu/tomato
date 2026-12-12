// PLAN_ECONOMY.md E8b: renting out an owned vehicle (desktop, keyboard and mouse). At a mapped car rental office the
// Vehicles app offers to rent out the player's second vehicle (never the one in use): rented out, it leaves the world;
// a game day passing pays its kind's price into the Wallet ("Vehicles rented out") and wears it 3 %; after a reload it
// is still rented out and not drawn; taken back from anywhere, it is parked at a kerb near the player, worn. The Find
// app lists car rental offices. With `?rental=0` there is no rental row and no office on the Find list.
import { test, expect } from '@playwright/test';
import { frames, start, watch } from './helpers.ts';
import { k3d, loadAt, openWith, startAtCar, walletLine } from './econ-helpers.ts';
import { passMidnight } from './econ-e5b-helpers.ts';
import { RENTAL, officesNear, openVehicles, save2Saloon, saloonState, toOffice } from './econ-e8b-helpers.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

const rm = (v: number) => `RM ${v.toFixed(2)}`;

test('a saloon rented out at a car rental office: it leaves the world, a game day pays its price and wears it, a reload keeps it out, taken back to the kerb', async ({ page }) => {
  test.setTimeout(300_000);
  const issues = watch(page);
  const office = officesNear(CAR_START.x, CAR_START.z)[0];
  await openWith(page, { 'k3d.save2': save2Saloon({ x: office.x + 6, z: office.z + 6, heading: 0 }) }, './?hotspots=0');
  await startAtCar(page);
  expect(await k3d(page, (k) => k.play.rentalOffice())).toBeNull();

  // the Find app lists car rental offices
  await page.locator('#btn-phone').click();
  await page.locator('#ph-app-map').click();
  await page.locator('#ph-find').click();
  await expect(page.locator('#ph-find-car_rental')).toContainText('Car rental office');
  await expect(page.locator('#ph-find-car_rental .ph-sub')).toHaveText(/^about \d/, { timeout: 15_000 });
  await page.locator('#phone .ph-close').click();

  // away from an office: no rental row
  await openVehicles(page);
  await expect(page.locator('[id^="ph-rentout-"]')).toHaveCount(0);
  await page.locator('#phone .ph-close').click();

  // at the office: the saloon can be rented out, the hatch (in use) cannot
  await toOffice(page, office);
  await page.waitForFunction(() => (window as any).__k3d.play.parked.some((q: any) => q.owned === 'saloon-owned'), null, { timeout: 15_000 });
  await openVehicles(page);
  await expect(page.locator('#ph-rentout-saloon-owned')).toContainText(`Rent out the Saloon · ${rm(RENTAL.saloon)} a game day`);
  await expect(page.locator('#ph-rentout-saloon-owned')).toBeEnabled();
  await expect(page.locator('#ph-rentout-saloon-owned .ph-sub')).toContainText('a car rental office');
  await expect(page.locator('#ph-rentout-hatch')).toBeDisabled();
  await expect(page.locator('#ph-rentout-hatch .ph-sub')).toHaveText('Not the vehicle you are using: switch to another first.');
  await page.locator('#ph-rentout-saloon-owned').click();
  await expect(page.locator('#ph-note')).toContainText(`Your saloon is rented out: ${rm(RENTAL.saloon)} at the start of each game day`);
  const day = await k3d(page, (k) => k.play.book.day);
  expect(await saloonState(page)).toEqual({ rented: day, damage: 0, at: null, drawn: false });
  await expect(page.locator('#ph-owned-saloon-owned .ph-sub')).toHaveText(`Rented out · ${rm(RENTAL.saloon)} a game day`);
  await expect(page.locator('#ph-owned-saloon-owned')).toBeDisabled();
  await expect(page.locator('#ph-call-saloon-owned')).toHaveCount(0);
  await expect(page.locator('#ph-takeback-saloon-owned')).toBeEnabled();
  await page.locator('#phone .ph-close').click();

  // a game day: paid into the Wallet, and 3 % wear
  const before = await k3d(page, (k) => k.play.money as number);
  await passMidnight(page);
  await expect(page.locator('#toast')).toContainText(`Rental: ${rm(RENTAL.saloon)} for your vehicle rented out.`);
  expect(await k3d(page, (k) => k.play.money as number)).toBeCloseTo(before + RENTAL.saloon, 2);
  expect((await saloonState(page)).damage).toBeCloseTo(RENTAL.wear, 5);
  await page.locator('#btn-phone').click();
  await page.locator('#ph-app-wallet').click();
  expect(await walletLine(page, '[data-cat="income:rental"]')).toEqual(['Vehicles rented out', rm(RENTAL.saloon), rm(RENTAL.saloon)]);
  await page.locator('#phone .ph-close').click();

  // a reload: still rented out, not drawn where it stood
  await page.reload();
  // (the game starts where the player stood, by the office: the hatch at Jalan China is not streamed in there)
  await start(page, { navigate: false });
  await page.waitForFunction(() => !!(window as any).__k3d.play?.book, null, { timeout: 60_000 });
  await loadAt(page, office.x, office.z);
  await frames(page, 30);
  expect(await saloonState(page)).toMatchObject({ rented: day, at: null, drawn: false });

  // taken back, from away from the office: parked at a kerb near the player, still worn
  await loadAt(page, CAR_START.x, CAR_START.z);
  await frames(page, 10);
  await openVehicles(page);
  await page.locator('#ph-takeback-saloon-owned').click();
  await expect(page.locator('#ph-note')).toContainText('Your saloon is back, parked at the kerb');
  const back = await saloonState(page);
  expect(back).toMatchObject({ rented: null, drawn: true });
  expect(back.damage).toBeCloseTo(RENTAL.wear, 5);
  const p = await k3d(page, (k) => k.player.position);
  expect(Math.hypot(back.at.x - p.x, back.at.z - p.z)).toBeLessThan(80);
  await expect(page.locator('#ph-takeback-saloon-owned')).toHaveCount(0);
  await expect(page.locator('#ph-call-saloon-owned')).toBeVisible();
  expect(issues.errors).toEqual([]);
});

test('?rental=0: no rental row at the office, and no office on the Find list', async ({ page }) => {
  test.setTimeout(180_000);
  const issues = watch(page);
  const office = officesNear(CAR_START.x, CAR_START.z)[0];
  await openWith(page, { 'k3d.save2': save2Saloon({ x: office.x + 6, z: office.z + 6, heading: 0 }) }, './?hotspots=0&rental=0');
  await startAtCar(page);
  await toOffice(page, office, false);
  await frames(page, 10);
  expect(await k3d(page, (k) => k.play.rentalOffice())).toBeNull();
  await openVehicles(page);
  await expect(page.locator('#ph-owned-saloon-owned')).toBeVisible();
  await expect(page.locator('[id^="ph-rentout-"]')).toHaveCount(0);
  await page.locator('#phone .ph-back').click();
  await page.locator('#ph-app-map').click();
  await page.locator('#ph-find').click();
  await expect(page.locator('#ph-find-fuel .ph-sub')).toHaveText(/^about \d/, { timeout: 15_000 });
  await expect(page.locator('#ph-find-car_rental')).toHaveCount(0);
  expect(issues.errors).toEqual([]);
});
