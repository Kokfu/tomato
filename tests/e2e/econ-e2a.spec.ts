// PLAN_ECONOMY.md E2a: fuel. A drive lowers the tank by the distance; an empty tank crawls (never stranded) and says so;
// a can ordered by phone comes after a wait in real seconds; at a mapped petrol station the tank fills and the money
// drops by the price (the button, then U); a hired vehicle has a tank of its own, kept when it is left and taken again.
import { expect, test } from '@playwright/test';
import { frames, start } from './helpers.ts';
import { k3d, openWith, startAtCar, walletLine, rm } from './econ-helpers.ts';
import { standBy, STARTER_KAPCAI } from './econ-helpers-e1b.ts';
import { driveRoute } from './driving-helpers.ts';
import { canPriceOf, FUEL, fillPrice, fuelState, getIn, save2Fuel, toForecourt } from './econ-e2a-helpers.ts';
import { CHINA } from '../../src/v5/geo.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

type Page = import('@playwright/test').Page;
const phone = async (page: Page) => {
  if (await page.locator('#phone.hidden').count()) await page.locator('#btn-phone').click();
  await expect(page.locator('#phone')).toBeVisible();
};
const closePhone = async (page: Page) => {
  if (!(await page.locator('#phone.hidden').count())) await page.locator('#phone .ph-close').click();
  await expect(page.locator('#phone')).toBeHidden();
};

test('after a drive the tank is lower, by the distance driven; the gauge shows it', async ({ page }) => {
  await openWith(page, { 'k3d.save2': save2Fuel(20, 0.8) });
  await startAtCar(page);
  await getIn(page);
  await expect(page.locator('#speedo-fuel')).toHaveAttribute('aria-valuenow', '80');
  const before = await k3d(page, (k) => ({ fuel: k.driving.fuel, odo: k.driving.car.odometer }));
  expect(before.fuel).toBeCloseTo(0.8, 6);
  for (const along of [80, 9]) expect((await driveRoute(page, [CHINA.toWorld(along, 0)], { speed: 5, tolerance: 2, speedup: 2 })).reached).toBe(true);
  await frames(page, 20);
  const after = await k3d(page, (k) => ({ fuel: k.driving.fuel, odo: k.driving.car.odometer, money: k.play.money }));
  const metres = after.odo - before.odo;
  expect(metres).toBeGreaterThan(80);
  // (a hatch's tank goes FUEL.hatch.rangeKm on a full tank)
  expect(after.fuel).toBeCloseTo(0.8 - metres / (FUEL.hatch.rangeKm * 1000), 4);
  expect(after.money).toBe(20);
  await expect(page.locator('#speedo-fuel')).toHaveAttribute('aria-valuenow', String(Math.round(after.fuel * 100)));
  // saved with the vehicle
  await k3d(page, (k) => k.play.save());
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('k3d.save2')!).owned[0].fuel);
  expect(saved).toBeCloseTo(after.fuel, 6);
});

test('an empty tank crawls (never stranded) and says so; a can by phone fills a quarter tank after a wait; a reload keeps the tank', async ({ page }) => {
  test.setTimeout(240_000);
  await openWith(page, { 'k3d.save2': save2Fuel(20, 0) });
  await startAtCar(page);
  await getIn(page);
  await expect(page.locator('#speedo-fuel')).toHaveAttribute('data-level', 'empty');
  await expect(page.locator('#speedo-note')).toHaveText('OUT OF FUEL');
  // flat out along Jalan China: it gets there, at a crawl
  const crawl = await driveRoute(page, [CHINA.toWorld(80, 0)], { speed: 12, tolerance: 2, maxSeconds: 120 });
  expect(crawl.reached).toBe(true);
  expect(crawl.maxKmh).toBeLessThanOrEqual(FUEL.limpKmh + 0.6);
  expect(crawl.maxKmh).toBeGreaterThan(FUEL.limpKmh * 0.6);
  // the phone: the home screen says so; Vehicles offers a can
  const price = canPriceOf('hatch');
  await phone(page);
  await expect(page.locator('#ph-garage .ph-sub')).toHaveText('Out of fuel');
  await page.locator('#ph-garage').click();
  await expect(page.locator('#ph-fuel')).toContainText('Fuel 0%');
  await expect(page.locator('#ph-find-fuel')).toBeVisible();
  await expect(page.locator('#ph-can')).toContainText(rm(price));
  const t0 = Date.now();
  await page.locator('#ph-can').click();
  await expect(page.locator('#ph-note')).toContainText('on its way');
  await expect(page.locator('#ph-can-coming')).toBeVisible();
  let s = await fuelState(page);
  expect(s.money).toBeCloseTo(20 - price, 5);
  expect([s.session, s.all]).toEqual([price, price]);
  expect(s.fuel).toBe(0);
  // a second can is refused while one is on its way (no second charge)
  expect(await k3d(page, (k) => k.play.orderCan())).toContain('already on its way');
  expect((await fuelState(page)).money).toBeCloseTo(20 - price, 5);
  await closePhone(page);
  await page.waitForFunction(() => (window as any).__k3d.driving.fuel > 0, null, { timeout: (FUEL.can.seconds + 15) * 1000 });
  expect((Date.now() - t0) / 1000).toBeGreaterThan(FUEL.can.seconds * 0.8);
  s = await fuelState(page);
  expect(s.fuel).toBeCloseTo(FUEL.can.share, 6);
  expect(s.money).toBeCloseTo(20 - price, 5);
  await expect(page.locator('#speedo-note')).not.toHaveText('OUT OF FUEL');
  // the crawl is over: back to the start of the lane at speed
  const free = await driveRoute(page, [CHINA.toWorld(9, 0)], { speed: 6, tolerance: 2, maxSeconds: 120 });
  expect(free.reached).toBe(true);
  expect(await k3d(page, (k) => [k.driving.car.cap, k.driving.car.power])).toEqual([Infinity, 1]);
  expect(free.maxKmh).toBeGreaterThan(FUEL.limpKmh + 1);
  // a reload keeps the tank as it is now
  const now = (await fuelState(page)).fuel;
  await k3d(page, (k) => k.play.save());
  await page.reload(); await start(page, { navigate: false });
  await page.waitForFunction(() => (window as any).__k3d.driving.placed);
  // (to about a metre of fuel: the car may still roll a hair between the reading and the save)
  expect((await fuelState(page)).fuel).toBeCloseTo(now, 4);
});

test('at a petrol station the tank fills and the money drops by the price (the button, then U); the Wallet shows Fuel', async ({ page }) => {
  test.setTimeout(240_000);
  await openWith(page, { 'k3d.save2': save2Fuel(30, 0.25) });
  await startAtCar(page);
  const station = await toForecourt(page, CAR_START);
  await getIn(page);
  const price = fillPrice('hatch', 0.25);
  const fill = page.locator('#fuel-fill');
  await expect(fill).toBeVisible({ timeout: 10_000 });
  await expect(fill).toContainText(`Fill up · ${rm(price)}`);
  await expect(page.locator('#toast')).toContainText('At the pumps');
  expect(await k3d(page, (k) => k.play.pumps && [k.play.pumps.x, k.play.pumps.z])).toEqual([station.x, station.z]);
  await fill.click();
  let s = await fuelState(page);
  expect(s.fuel).toBe(1);
  expect(s.money).toBeCloseTo(30 - price, 5);
  expect([s.session, s.all]).toEqual([price, price]);
  await expect(page.locator('#toast')).toContainText(`Filled up for ${rm(price)}`);
  await expect(fill).toBeHidden();
  // a full tank: U fills nothing and takes nothing
  await page.keyboard.press('KeyU');
  await expect(page.locator('#toast')).toContainText('The tank is full');
  expect((await fuelState(page)).money).toBeCloseTo(30 - price, 5);
  // half a tank later, U fills it again; a short wallet buys what it holds, in 10-sen steps
  await k3d(page, (k) => { k.driving.setFuel(0.5); k.play.money = 1.3; });
  await expect(fill).toContainText(`Fill ${rm(1.3)} of ${rm(fillPrice('hatch', 0.5))}`);
  await page.keyboard.press('KeyU');
  s = await fuelState(page);
  expect(s.money).toBe(0);
  expect(s.fuel).toBeCloseTo(0.5 + 1.3 / (FUEL.hatch.rangeKm * FUEL.hatch.perKm), 6);
  // the Wallet: Fuel under spending
  await phone(page);
  await page.locator('#ph-app-wallet').click();
  expect(await walletLine(page, '[data-cat="spending:fuel"]')).toEqual(['Fuel', rm(price + 1.3), rm(price + 1.3)]);
  await closePhone(page);
  // driving off the forecourt: no button
  expect((await driveRoute(page, [[station.x + 400, station.z]], { speed: 6, maxSeconds: 4 })).frames).toBeGreaterThan(0);
  await expect(fill).toBeHidden();
});

test('a hired vehicle has a tank of its own, part full; it is kept when it is left and taken again; the owned car keeps its own', async ({ page }) => {
  await openWith(page, { 'k3d.save2': save2Fuel(50, 0.9) });
  await startAtCar(page);
  await standBy(page, { key: STARTER_KAPCAI });
  const parked = await k3d(page, (k) => k.play.near.fuel);
  expect(parked).toBeGreaterThanOrEqual(FUEL.hireMin - 1e-9);
  expect(parked).toBeLessThanOrEqual(FUEL.hireMax + 1e-9);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window as any).__k3d.driving.active && (window as any).__k3d.driving.kind === 'kapcai');
  expect(await k3d(page, (k) => [k.driving.fuel, k.play.book.hire.fuel, k.play.book.owned[0].fuel])).toEqual([parked, parked, 0.9]);
  // ridden a little: the kapcai's tank drops, the car's does not
  await k3d(page, (k) => { k.driving.car.odometer += 700; });
  await frames(page, 30);
  const ridden = await k3d(page, (k) => k.driving.fuel);
  expect(ridden).toBeCloseTo(parked - 700 / (FUEL.kapcai.rangeKm * 1000), 6);
  // off, and on again: the same tank
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => !(window as any).__k3d.driving.active);
  await frames(page, 4);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window as any).__k3d.driving.active);
  expect(await k3d(page, (k) => k.driving.fuel)).toBeCloseTo(ridden, 6);
  // the phone shows this vehicle's tank
  await phone(page);
  await page.locator('#ph-garage').click();
  await expect(page.locator('#ph-fuel')).toContainText(`Fuel ${Math.round(ridden * 100)}%`);
  await closePhone(page);
  expect(await k3d(page, (k) => k.play.book.owned[0].fuel)).toBe(0.9);
});

test('?fuel=0: no gauge, no Fill up, no can; a saved empty tank does not limp, and is left as saved', async ({ page }) => {
  await openWith(page, { 'k3d.save2': save2Fuel(30, 0) }, './?fuel=0');
  await startAtCar(page);
  // (stopped on a forecourt: nothing offers to fill)
  await toForecourt(page, CAR_START);
  await getIn(page);
  await frames(page, 20);
  await expect(page.locator('#speedo-fuel')).toHaveCount(0);
  await expect(page.locator('#fuel-fill')).toHaveCount(0);
  await expect(page.locator('#speedo-note')).not.toHaveText('OUT OF FUEL');
  expect(await k3d(page, (k) => [k.driving.car.cap, k.driving.car.power, k.play.pumps])).toEqual([Infinity, 1, null]);
  await phone(page);
  await page.locator('#ph-garage').click();
  await expect(page.locator('#ph-fuel, #ph-can, #ph-fill')).toHaveCount(0);
  await closePhone(page);
  await k3d(page, (k) => k.play.save());
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('k3d.save2')!).owned[0].fuel)).toBe(0);
});
