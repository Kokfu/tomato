// PLAN_ECONOMY.md E5a, the dealer (desktop). E5's Done-when, the dealer half: a used kapcai is bought at a motorcycle
// dealer without hiring first; after a reload it is in the owned list, with where it stands, and costs no hire. The taxi
// with its permit at a car dealer, reached by "Find the nearest...": bought, taken with no hire, and its fares offered.
// `?dealer=0` leaves the game as it was.
import { expect, test } from '@playwright/test';
import { frames, start, watch } from './helpers.ts';
import { k3d, openWith, standByCar, startAtCar } from './econ-helpers.ts';
import { save2With, standBy } from './econ-helpers-e1b.ts';
import { buyOnScreen, dealersNear, fleetState, toForecourt, VEHICLES } from './econ-e5a-helpers.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

type Page = import('@playwright/test').Page;
const phone = async (page: Page) => {
  if (await page.locator('#phone.hidden').count()) await page.locator('#btn-phone').click();
  await expect(page.locator('#phone')).toBeVisible();
};
const PLACE = /^(.+ · )?(here|\d+ m|\d+\.\d km)( · walk to it to switch)?$/;

test('a used kapcai bought at a motorcycle dealer without hiring; after a reload it is owned, placed and costs no hire', async ({ page }) => {
  test.setTimeout(240_000);
  const issues = watch(page);
  await openWith(page, { 'k3d.save2': save2With(300) }, './?hotspots=0');
  await startAtCar(page);
  const moto = dealersNear('moto_dealer', CAR_START.x, CAR_START.z)[0];
  // on foot, on the forecourt: the toast, the Dealer button (B) opens the phone's Dealer screen
  await toForecourt(page, moto);
  const btn = page.locator('#dealer-open');
  await expect(btn).toBeVisible();
  await expect(btn).toContainText('Dealer');
  await expect(page.locator('#toast')).toContainText('motorcycle dealer');
  await page.keyboard.press('KeyB');
  await expect(page.locator('#phone .ph-title')).toHaveText('Motorcycle dealer');
  await expect(page.locator('#phone .ph-step')).toHaveText(moto.street ? `a motorcycle dealer, ${moto.street}` : 'a motorcycle dealer');
  await expect(page.locator('#ph-deal-kapcai')).toContainText(`Kapcai · RM ${VEHICLES.usedKapcai.toFixed(2)}`);
  await expect(page.locator('[id^="ph-deal-"]')).toHaveCount(1);
  await buyOnScreen(page, 'kapcai');
  await expect(page.locator('#ph-note')).toContainText(`Kapcai bought for RM ${VEHICLES.usedKapcai.toFixed(2)}`);
  const after = await fleetState(page);
  expect(after).toMatchObject({ money: 300 - VEHICLES.usedKapcai, using: 'hatch', hire: null, vehicles: VEHICLES.usedKapcai });
  const kapcai = after.owned.find((o: any) => o.id === 'kapcai-owned')!;
  expect(kapcai.kind).toBe('kapcai');
  // handed over on the forecourt: parked at a kerb near the dealer, drawn as the player's own, a walking route to it
  expect(Math.hypot(kapcai.at.x - moto.x, kapcai.at.z - moto.z)).toBeLessThanOrEqual(70);
  expect(await k3d(page, (k) => k.play.parked.filter((q: any) => q.owned === 'kapcai-owned').length)).toBe(1);
  // (the walking route is found a moment later: wait for it; E5b found the instant check failing 2 runs in 5 on the base too)
  await page.waitForFunction(() => { const n = (window as any).__k3d.minimap.nav; return n?.target.id === 'owned-kapcai-owned' && n.mode === 'walk'; }, null, { timeout: 20_000 });
  expect(await k3d(page, (k) => k.play.clear(k.play.book.owned[1].at, 'kapcai'))).toBe(true);
  await page.locator('#phone .ph-back').click();
  // the owned list says where each stands
  await expect(page.locator('#ph-owned-kapcai-owned .ph-sub')).toHaveText(PLACE);
  await expect(page.locator('#ph-owned-hatch .ph-sub')).toHaveText(/^Current vehicle · .+$/);
  const where = (await page.locator('#ph-owned-kapcai-owned .ph-sub').textContent())!;

  // reload: owned, where it was handed over, listed with its place; taken with no hire (once the place names have loaded:
  // a reload while jobs.json is on its way is a failed request, seen by E5b on the base too)
  await page.waitForFunction(() => !!(window as any).__k3d.play.graph, null, { timeout: 30_000 });
  await page.reload(); await start(page, { navigate: false });
  // (the game starts where the player stood, at the dealer; the hatch is a kilometre off and not placed: wait for the kapcai)
  await page.waitForFunction(() => (window as any).__k3d.play.parked.some((q: any) => q.owned === 'kapcai-owned'), null, { timeout: 60_000 });
  const back = await fleetState(page);
  expect(back.owned).toEqual(after.owned);
  expect(back).toMatchObject({ money: 300 - VEHICLES.usedKapcai, hire: null });
  await standBy(page, { owned: 'kapcai-owned' });
  await expect(page.locator('#car-prompt')).not.toContainText('Hire');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.active && k.driving.kind === 'kapcai'; });
  await frames(page, 30);
  expect(await fleetState(page)).toMatchObject({ money: 300 - VEHICLES.usedKapcai, using: 'kapcai-owned', hire: null });
  await phone(page);
  await page.locator('#ph-garage').click();
  await expect(page.locator('#ph-owned-kapcai-owned .ph-sub')).toContainText('Current vehicle');
  await expect(page.locator('#ph-hire')).toHaveCount(0);
  // (the street it stood on before the reload is the street it stands on now)
  const street = PLACE.exec(where)?.[1]?.replace(/ · $/, '');
  if (street) await expect(page.locator('#ph-owned-kapcai-owned .ph-sub')).toHaveText(`Current vehicle · ${street}`);
  expect(issues.errors).toEqual([]);
});

test('the taxi with its permit, at a car dealer found by "Find the nearest...": bought at the wheel, taken with no hire, fares offered', async ({ page }) => {
  test.setTimeout(240_000);
  const issues = watch(page);
  await openWith(page, { 'k3d.save2': save2With(VEHICLES.taxi + 100) }, './?hotspots=0');
  await startAtCar(page);
  // "Find the nearest..." routes to a car dealer and says how to reach its stock there
  await phone(page);
  await page.locator('#ph-app-map').click();
  await page.locator('#ph-find').click();
  await page.locator('#ph-find-car_dealer').click();
  await expect(page.locator('#toast')).toContainText('press B for its stock', { timeout: 20_000 });
  // the nearest car dealer that sells taxis, at the wheel of the own hatch
  const car = dealersNear('car_dealer', CAR_START.x, CAR_START.z).find((p) => p.stock.includes('taxi'))!;
  expect(await standByCar(page)).toBe(true);
  await frames(page, 3);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window as any).__k3d.driving.active);
  await toForecourt(page, car);
  await expect(page.locator('#dealer-open')).toBeVisible();
  await page.locator('#dealer-open').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('Car dealer');
  for (const kind of car.stock) await expect(page.locator(`#ph-deal-${kind}`)).toBeVisible();
  await expect(page.locator('#ph-deal-taxi')).toContainText(`RM ${VEHICLES.taxi.toFixed(2)}`);
  await expect(page.locator('#ph-deal-taxi')).toContainText('permit');
  await buyOnScreen(page, 'taxi');
  // what the wallet no longer holds cannot be pressed
  await expect(page.locator('#ph-deal-hatch')).toBeDisabled();
  await expect(page.locator('#ph-note')).toContainText('Its permit comes with it');
  expect(await fleetState(page)).toMatchObject({ money: 100, using: 'hatch', hire: null, vehicles: VEHICLES.taxi });
  // out of the hatch, into the taxi: no hire fee, no meter; taxi fares are offered
  await page.locator('#phone .ph-close').click();
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => !(window as any).__k3d.driving.active);
  await standBy(page, { owned: 'taxi-owned' });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.active && k.driving.kind === 'taxi'; });
  expect(await fleetState(page)).toMatchObject({ money: 100, using: 'taxi-owned', hire: null });
  await phone(page);
  await page.locator('#ph-app-jobs').click();
  await expect(page.locator('#ph-taxi .ph-sub')).toHaveText('Collect a passenger, drive them there.');
  await page.locator('#ph-taxi').click();
  await expect(page.locator('#phone .ph-offer').first()).toBeVisible({ timeout: 30_000 });
  expect(issues.errors).toEqual([]);
});

test('?dealer=0: no Dealer button or screen, the owned list and "Find the nearest..." as before', async ({ page }) => {
  await openWith(page, { 'k3d.save2': save2With(300) }, './?hotspots=0&dealer=0&home=0'); // E5b: home also shows where each vehicle stands
  await startAtCar(page);
  expect(await k3d(page, (k) => k.play.dealer)).toBeNull();
  await expect(page.locator('#dealer-open')).toHaveCount(0);
  const moto = dealersNear('moto_dealer', CAR_START.x, CAR_START.z)[0];
  await page.evaluate(([x, z]) => { const k = (window as any).__k3d; k.player.teleport(x, z); k.tpc.snap(); }, [moto.x, moto.z]);
  await page.waitForFunction(([x, z]) => (window as any).__k3d.world.collision.isLoaded(x, z), [moto.x, moto.z], { timeout: 60_000 });
  await frames(page, 20);
  await page.keyboard.press('KeyB');
  await expect(page.locator('#phone')).toBeHidden();
  await phone(page);
  await page.locator('#ph-garage').click();
  await expect(page.locator('#ph-owned-hatch .ph-sub')).toHaveText('Current vehicle');
  await expect(page.locator('#ph-dealer')).toHaveCount(0);
  await page.locator('#phone details summary').click();
  await expect(page.locator('#phone details .ph-sub').first()).toHaveText('Hire the vehicle and park it to buy.');
  await page.locator('#phone .ph-back').click();
  await page.locator('#ph-app-map').click();
  await page.locator('#ph-find').click();
  await page.locator('#ph-find-moto_dealer').click();
  await expect(page.locator('#toast')).toContainText('GPS: a motorcycle dealer', { timeout: 20_000 });
  await expect(page.locator('#toast')).not.toContainText('press B');
});
