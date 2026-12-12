// PLAN_ECONOMY.md E5b, a home (desktop). E5's Done-when, the home half: with a room rented, a reload starts at the
// home; a game day passing takes the rent; sleeping moves the clock to 07:00. And the rest of E5b: the hatch brought
// home for a fee and standing on the home's parking place after the reload; a terrace house bought (once three game
// weeks of rent were paid on time), which ends the rent. `?home=0` leaves the game as it was.
import { expect, test } from '@playwright/test';
import { frames, start, watch } from './helpers.ts';
import { k3d, openWith, startAtCar } from './econ-helpers.ts';
import { HOME, homesNear, homeState, openHome, passMidnight, save2Home, takeOnScreen, toDoor } from './econ-e5b-helpers.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

const rm = (v: number) => `RM ${v.toFixed(2)}`;

test('a room rented at a block of flats: a game day takes the rent, sleep to 07:00, the hatch brought home, a reload starts at home', async ({ page }) => {
  test.setTimeout(300_000);
  const issues = watch(page);
  await openWith(page, { 'k3d.save2': save2Home(100) }, './?hotspots=0');
  await startAtCar(page);
  const flats = homesNear('flats', CAR_START.x, CAR_START.z)[0];
  await toDoor(page, flats);
  await expect(page.locator('#toast')).toContainText('rooms to let');
  // the Home app: no home yet; rent a room here, by two presses
  await openHome(page);
  await expect(page.locator('#phone .ph-note').first()).toContainText('No home yet');
  await expect(page.locator('#phone h3')).toHaveText(flats.street ? `A block of flats, ${flats.street}` : 'A block of flats');
  await expect(page.locator('#ph-find-flats')).toHaveCount(0);
  await expect(page.locator('#ph-find-terrace .ph-sub')).toHaveText('Terrace houses: 0 of 21 game days of rent paid on time (three game weeks).');
  await expect(page.locator('#ph-take-rent')).toContainText(`Rent a room here · ${rm(HOME.roomPerDay)}`);
  await expect(page.locator('#ph-take-buy')).toHaveCount(0);
  await takeOnScreen(page, 'rent');
  let s = await homeState(page);
  expect(s).toMatchObject({ money: 100 - HOME.roomPerDay, spent: HOME.roomPerDay, day: 0, rentOnTime: 1 });
  expect(s.home).toMatchObject({ site: flats.i, tier: 'room', owned: false, paidTo: 0 });
  expect(s.home.parking).toHaveLength(1);
  // (the door is where the player stood; the parking place on clear ground near it)
  const p = await k3d(page, (k) => k.player.position);
  expect(Math.hypot(s.home.x - p.x, s.home.z - p.z)).toBeLessThan(1);
  expect(Math.hypot(s.home.parking[0].x - s.home.x, s.home.parking[0].z - s.home.z)).toBeLessThanOrEqual(70);
  expect(await k3d(page, (k) => k.play.clear(k.play.book.home.parking[0], 'hatch'))).toBe(true);
  await expect(page.locator('#ph-home-mine')).toContainText('A room, rented');
  await expect(page.locator('#ph-home-mine')).toContainText('here');
  // (by day it is too early to sleep)
  await expect(page.locator('#ph-sleep')).toBeDisabled();
  await expect(page.locator('#ph-sleep .ph-sub')).toHaveText('Too early to sleep: from 20:00, through the night.');

  // a game day passing takes the rent (the clock runs over midnight)
  await page.locator('#phone .ph-close').click();
  await passMidnight(page);
  await expect(page.locator('#toast')).toContainText(`Day 2: rent paid, ${rm(HOME.roomPerDay)}`);
  s = await homeState(page);
  expect(s).toMatchObject({ money: 100 - 2 * HOME.roomPerDay, spent: 2 * HOME.roomPerDay, day: 1, rentOnTime: 2 });
  expect(s.home.paidTo).toBe(1);

  // sleeping at home: the clock moves to 07:00; from 22:00 a game day passes and its rent is taken
  await page.evaluate(() => (window as any).__k3d.setTime(22));
  await openHome(page);
  await expect(page.locator('#ph-sleep .ph-sub')).toHaveText('Wake at 07:00 tomorrow (a game day passes).');
  await page.locator('#ph-sleep').click();
  await expect(page.locator('#ph-note')).toContainText('You slept until 07:00. Day 3: rent paid');
  s = await homeState(page);
  expect(s.hour).toBe(HOME.wakeHour);
  expect(s).toMatchObject({ money: 100 - 3 * HOME.roomPerDay, day: 2 });
  await expect(page.locator('#ph-home-clock')).toHaveText('Day 3 · 07:00');
  // the hatch, a kilometre off in Jalan China, brought home for a fee by distance
  await page.locator('#phone .ph-back').click();
  await page.locator('#ph-garage').click();
  const fee = HOME.bringBase + HOME.bringPerKm * Math.hypot(CAR_START.x - s.home.x, CAR_START.z - s.home.z) / 1000;
  const want = Math.round(fee * 10) / 10;
  await expect(page.locator('#ph-bring-hatch')).toContainText(`Bring the Car home · ${rm(want)}`);
  await page.locator('#ph-bring-hatch').click();
  await expect(page.locator('#ph-note')).toContainText(`has been brought home for ${rm(want)}`);
  await expect(page.locator('#ph-bring-hatch')).toHaveCount(0);
  await expect(page.locator('#ph-owned-hatch .ph-sub')).toContainText('At home', { timeout: 15_000 });
  s = await homeState(page);
  expect(s.money).toBeCloseTo(100 - 3 * HOME.roomPerDay - want, 2);
  expect(s.owned[0].at).toEqual(s.home.parking[0]);
  await page.waitForFunction(() => (window as any).__k3d.driving.placed, null, { timeout: 30_000 });
  const car = await k3d(page, (k) => ({ x: k.driving.car.x, z: k.driving.car.z }));
  expect(Math.hypot(car.x - s.home.parking[0].x, car.z - s.home.parking[0].z)).toBeLessThan(3.5);
  const before = await homeState(page);

  // walk away, then reload: the game starts at the home's door, the hatch on its parking place
  await page.locator('#phone .ph-close').click();
  await page.evaluate(([x, z]) => { const k = (window as any).__k3d; k.player.teleport(x, z); k.tpc.snap(); }, [CAR_START.x, CAR_START.z]);
  await frames(page, 10);
  await page.evaluate(() => (window as any).__k3d.play.save());
  await page.reload(); await start(page, { navigate: false });
  await page.waitForFunction(() => (window as any).__k3d.driving.placed, null, { timeout: 60_000 });
  const back = await homeState(page);
  expect(back).toMatchObject({ money: before.money, day: before.day, rentOnTime: before.rentOnTime, home: before.home });
  const at = await k3d(page, (k) => ({ p: k.player.position, car: { x: k.driving.car.x, z: k.driving.car.z } }));
  expect(Math.hypot(at.p.x - before.home.x, at.p.z - before.home.z)).toBeLessThan(2);
  expect(Math.hypot(at.car.x - before.home.parking[0].x, at.car.z - before.home.parking[0].z)).toBeLessThan(3.5);
  await openHome(page);
  await expect(page.locator('#ph-home-mine')).toContainText('here');
  await expect(page.locator('#ph-sleep')).toBeVisible();
  expect(issues.errors).toEqual([]);
});

test('three game weeks of rent paid on time: a terrace house bought, the rent ends, a reload starts there', async ({ page }) => {
  test.setTimeout(240_000);
  const issues = watch(page);
  await openWith(page, { 'k3d.save2': save2Home(HOME.house + 20, { rentOnTime: 21, day: 30 }) }, './?hotspots=0');
  await startAtCar(page);
  const terrace = homesNear('terrace', CAR_START.x, CAR_START.z)[0];
  await toDoor(page, terrace);
  await openHome(page);
  await expect(page.locator('#ph-take-rent')).toContainText(`Rent this terrace house · ${rm(HOME.housePerDay)}`);
  await expect(page.locator('#ph-take-buy')).toContainText(`Buy this terrace house · ${rm(HOME.house)}`);
  await takeOnScreen(page, 'buy');
  let s = await homeState(page);
  expect(s).toMatchObject({ money: 20, spent: HOME.house });
  expect(s.home).toMatchObject({ site: terrace.i, tier: 'house', owned: true });
  expect(s.home.parking.length).toBeGreaterThanOrEqual(1);
  expect(s.home.parking.length).toBeLessThanOrEqual(HOME.houseParking);
  await expect(page.locator('#ph-home-mine')).toContainText('Your terrace house');
  await expect(page.locator('#ph-home-rent')).toHaveText('Yours: no rent.');
  // a game day: no rent any more
  await page.locator('#phone .ph-close').click();
  await passMidnight(page);
  s = await homeState(page);
  expect(s).toMatchObject({ money: 20, spent: HOME.house, day: 31 });
  // a reload starts at the house
  await page.evaluate(() => (window as any).__k3d.play.save());
  await page.reload(); await start(page, { navigate: false });
  await page.waitForFunction(() => (window as any).__k3d.play.homeDesk?.home === true, null, { timeout: 60_000 });
  expect((await homeState(page)).home).toEqual(s.home);

  expect(issues.errors).toEqual([]);
});

test('rent the wallet cannot pay is owed, gently (no fail screen), and paid as soon as money comes in', async ({ page }) => {
  test.setTimeout(180_000);
  const issues = watch(page);
  await openWith(page, { 'k3d.save2': save2Home(HOME.roomPerDay) }, './?hotspots=0');
  await startAtCar(page);
  const flats = homesNear('flats', CAR_START.x, CAR_START.z)[0];
  await toDoor(page, flats);
  await openHome(page);
  await takeOnScreen(page, 'rent');
  expect((await homeState(page)).money).toBe(0);
  await page.locator('#phone .ph-close').click();
  await passMidnight(page);
  await expect(page.locator('#toast')).toContainText('could not be paid. 1 day owed');
  await openHome(page);
  await expect(page.locator('#ph-home-rent')).toContainText(`1 day of rent owed: ${rm(HOME.roomPerDay)}`);
  await page.evaluate(() => (window as any).__k3d.play.credit('delivery', 10));
  await page.waitForFunction(() => { const k = (window as any).__k3d; return k.play.book.home.paidTo === k.play.book.day; }, null, { timeout: 5_000 });
  expect(await homeState(page)).toMatchObject({ money: 10 - HOME.roomPerDay, rentOnTime: 1 });
  expect(issues.errors).toEqual([]);
});

test('?home=0: no Home app, the game starts where the player stood, "bring it home" says there is no home', async ({ page }) => {
  const flats = homesNear('flats', CAR_START.x, CAR_START.z)[0];
  const held = { site: flats.i, x: flats.x, y: 0, z: flats.z, heading: 0, tier: 'room', owned: false, paidTo: 0, parking: [{ x: flats.x + 8, z: flats.z, heading: 0 }] };
  await openWith(page, { 'k3d.save2': save2Home(50, { home: held }) }, './?hotspots=0&home=0');
  await startAtCar(page);
  expect(await k3d(page, (k) => k.play.homeDesk)).toBeNull();
  // (the usual start in the old town, not the saved home a kilometre off)
  const p = await k3d(page, (k) => k.player.position);
  expect(Math.hypot(p.x - held.x, p.z - held.z)).toBeGreaterThan(500);
  await page.locator('#btn-phone').click();
  await expect(page.locator('#ph-app-home')).toHaveCount(0);
  await page.locator('#ph-garage').click();
  await expect(page.locator('[id^="ph-bring-"]')).toHaveCount(0);
  expect(await k3d(page, (k) => k.play.bringHome('hatch'))).toBe('You have no home to bring it to yet.');
  // a game day passing takes nothing
  await page.locator('#phone .ph-close').click();
  await page.evaluate(() => { const k = (window as any).__k3d; k.setTime(23.97); k.setTime('auto'); });
  await page.waitForFunction(() => (window as any).__k3d.world.hour < 1, null, { timeout: 20_000 });
  expect(await k3d(page, (k) => [k.play.money, k.play.book.day])).toEqual([50, 0]);
});
