// PLAN_ECONOMY.md E2b: workshops. Away from a workshop the phone's mobile mechanic repairs the vehicle after a wait, dearer;
// stopped in a mapped car workshop's bay the repair costs the plan's formula, less; there an owned vehicle takes a tier-1
// engine (the measured 0-50 km/h time falls by the factor in economy.json) and a new colour, both kept after a reload; a
// hired vehicle is repaired but never upgraded or painted, and an owned one's upgrades stay with it, not with its kind;
// `?workshops=0&paint=0` keeps the phone's old repair and shows no workshop.
import { expect, test } from '@playwright/test';
import { start } from './helpers.ts';
import { k3d, loadAt, openWith, rm, startAtCar, stored, walletLine } from './econ-helpers.ts';
import { save2With, standBy } from './econ-helpers-e1b.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { carTo, mobilePrice, REPAIR, save2Damaged, shopState, toBay, UPGRADES, PAINT, workshopPrice, zeroToFifty } from './econ-e2b-helpers.ts';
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
const BLUE = 0x1f4f8a;

test('a workshop repair costs less than the mobile mechanic; the mechanic comes after a wait; the Wallet shows Repairs', async ({ page }) => {
  test.setTimeout(240_000);
  const dmg = 0.4, work = workshopPrice('hatch', dmg), mobile = mobilePrice('hatch', dmg);
  expect(work).toBeLessThan(mobile);
  await openWith(page, { 'k3d.save2': save2Damaged(200, dmg) });
  await startAtCar(page);
  await getIn(page);
  // away from a workshop: the mobile mechanic, and the GPS to the nearest car workshop
  await phone(page);
  await page.locator('#ph-garage').click();
  await expect(page.locator('#ph-mechanic')).toContainText(rm(mobile));
  await expect(page.locator('#ph-mechanic')).toContainText(`a workshop charges ${rm(work)}`);
  await expect(page.locator('#ph-repair-here')).toHaveCount(0);
  await expect(page.locator('#ph-repair')).toHaveCount(0);
  await expect(page.locator('#ph-find-workshop')).toContainText('car workshop');
  const t0 = Date.now();
  await page.locator('#ph-mechanic').click();
  await expect(page.locator('#ph-note')).toContainText('on the way');
  await expect(page.locator('#ph-mechanic-coming')).toBeVisible();
  let s = await shopState(page);
  expect(s.money).toBeCloseTo(200 - mobile, 5);
  expect(s.damage).toBeCloseTo(dmg, 5);
  // one at a time, no second charge; a game saved while it is on the way keeps the repair paid for
  expect(await k3d(page, (k) => k.play.desk.callMechanic())).toContain('already on the way');
  expect((await shopState(page)).money).toBeCloseTo(200 - mobile, 5);
  await k3d(page, (k) => k.play.save());
  expect(JSON.parse((await stored(page, 'k3d.save2'))!).owned[0].damage).toBe(0);
  await closePhone(page);
  await page.waitForFunction(() => (window as any).__k3d.driving.damage === 0, null, { timeout: (REPAIR.mobileSeconds + 20) * 1000 });
  expect((Date.now() - t0) / 1000).toBeGreaterThan(REPAIR.mobileSeconds * 0.8);
  expect((await shopState(page)).money).toBeCloseTo(200 - mobile, 5);

  // hit again; stopped in the bay of the nearest car workshop: the button (O) opens the Workshop, the repair costs less
  await k3d(page, (k) => k.driving.hurt(0.4));
  await toBay(page, 'car_workshop', CAR_START);
  await expect(page.locator('#workshop-open')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#workshop-open')).toContainText('Workshop');
  await page.keyboard.press('KeyO');
  await expect(page.locator('#phone')).toBeVisible();
  await expect(page.locator('#phone .ph-title')).toHaveText('Workshop');
  await expect(page.locator('#phone .ph-step')).toContainText('a car workshop');
  await expect(page.locator('#ph-repair-here')).toContainText(rm(work));
  await expect(page.locator('#ph-repair-here')).toContainText(rm(mobile));
  await page.locator('#ph-repair-here').click();
  await expect(page.locator('#ph-note')).toContainText(`Repaired at the workshop for ${rm(work)}`);
  s = await shopState(page);
  expect(s.damage).toBe(0);
  expect(s.money).toBeCloseTo(200 - mobile - work, 5);
  expect(s.repair).toBeCloseTo(mobile + work, 5);
  await expect(page.locator('#ph-repair-here')).toHaveCount(0);
  // the Wallet: Repairs
  await page.locator('#phone .ph-back').click();
  await page.locator('#phone .ph-back').click();
  await page.locator('#ph-app-wallet').click();
  expect(await walletLine(page, '[data-cat="spending:repair"]')).toEqual(['Repairs', rm(mobile + work), rm(mobile + work)]);
});

test('a tier-1 engine cuts the measured 0-50 km/h time by the factor in the file; a repainted vehicle keeps its colour after a reload', async ({ page }) => {
  test.setTimeout(240_000);
  const f = UPGRADES.effect.engine[0], price = UPGRADES.engine[0];
  await openWith(page, { 'k3d.save2': save2With(300) });
  await startAtCar(page);
  await getIn(page);
  // measured on the player's own hatch, from rest along Jalan China
  const base = await zeroToFifty(page);
  const before = await shopState(page);
  expect(before.upgrades).toEqual({ engine: 0, brakes: 0, tyres: 0 });
  await toBay(page, 'car_workshop', CAR_START);
  await expect(page.locator('#workshop-open')).toBeVisible({ timeout: 10_000 });
  await page.locator('#workshop-open').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('Workshop');
  await expect(page.locator('#ph-up-engine')).toContainText(`Engine · tier 1 · ${rm(price)}`);
  await expect(page.locator('#ph-up-brakes')).toContainText(rm(UPGRADES.brakes[0]));
  await expect(page.locator('#ph-up-tyres')).toContainText(rm(UPGRADES.tyres[0]));
  // a first click asks; the second buys
  await page.locator('#ph-up-engine').click();
  await expect(page.locator('#ph-up-engine')).toContainText(`Confirm: Engine tier 1 · ${rm(price)}`);
  expect((await shopState(page)).money).toBe(300);
  await page.locator('#ph-up-engine').click();
  await expect(page.locator('#ph-note')).toContainText(`Engine tier 1 fitted for ${rm(price)}`);
  let s = await shopState(page);
  expect(s.money).toBeCloseTo(300 - price, 5);
  expect(s.upgrades).toEqual({ engine: 1, brakes: 0, tyres: 0 });
  expect(s.engine).toBeCloseTo(before.engine * f, 6);
  expect(s.upgrade).toBeCloseTo(price, 5);
  await expect(page.locator('#ph-up-engine')).toContainText(`tier 2 · ${rm(UPGRADES.engine[1])}`);
  await expect(page.locator('#ph-ws-line')).toContainText('Engine 1 · Brakes 0 · Tyres 0');
  // paint: pick river blue, then confirm
  await expect(page.locator('#ph-paint-f2b632')).toHaveAttribute('aria-label', /\(now\)/);
  await page.locator('#ph-paint-1f4f8a').click();
  await expect(page.locator('#ph-paint-confirm')).toContainText(`Paint it river blue · ${rm(PAINT.vehicle)}`);
  await page.locator('#ph-paint-confirm').click();
  await expect(page.locator('#ph-note')).toContainText('Painted river blue');
  s = await shopState(page);
  expect(s.paint).toBe(BLUE);
  expect(s.money).toBeCloseTo(300 - price - PAINT.vehicle, 5);
  expect(s.painted).toBeCloseTo(PAINT.vehicle, 5);
  expect(await k3d(page, (k) => k.driving.model.paintColor.getHex())).toBe(BLUE);
  await expect(page.locator('#ph-paint-1f4f8a')).toHaveAttribute('aria-label', /\(now\)/);
  await closePhone(page);

  // back on Jalan China, from the same place: measured again
  await carTo(page, CAR_START.x, CAR_START.z, CAR_START.heading);
  const up = await zeroToFifty(page), gain = base / up;
  // (the unit test pins the model on the flat: 1.3-1.7 % above the factor at tier 1, as the rolling resistance stays; in
  // the street the slope and surface add their own constant resistance: 2.6 % above it in Jalan China, 2026-12-04)
  test.info().annotations.push({ type: '0-50 km/h', description: `${base.toFixed(3)} s -> ${up.toFixed(3)} s, x${gain.toFixed(4)} for factor ${f}` });
  expect(gain).toBeGreaterThanOrEqual(f - 0.005);
  expect(gain).toBeLessThanOrEqual(f * 1.04);

  // a reload: the colour and the engine stay with the vehicle
  await k3d(page, (k) => k.play.save());
  await page.reload();
  await start(page, { navigate: false });
  await page.waitForFunction(() => (window as any).__k3d.driving.placed, null, { timeout: 60_000 });
  s = await shopState(page);
  expect(s.paint).toBe(BLUE);
  expect(s.upgrades).toEqual({ engine: 1, brakes: 0, tyres: 0 });
  expect(s.engine).toBeCloseTo(before.engine * f, 6);
  expect(await k3d(page, (k) => k.driving.model.paintColor.getHex())).toBe(BLUE);
  const saved = JSON.parse((await stored(page, 'k3d.save2'))!).owned[0];
  expect([saved.paint, saved.upgrades.engine]).toEqual([BLUE, 1]);
});

test('a hired hatch is repaired but never upgraded or painted, and drives stock beside an upgraded own hatch', async ({ page }) => {
  test.setTimeout(240_000);
  // the own hatch has a tier-2 engine and stands in Jalan China; a hired hatch is in use further along the street
  const save = JSON.parse(save2With(300));
  save.owned[0].upgrades.engine = 2;
  const [hx, hz] = CHINA.toWorld(60, 0);
  save.using = null;
  save.hire = { kind: 'hatch', paint: 0x334455, damage: 0.2, fuel: 0.6, minutes: 0, at: { x: hx, z: hz, heading: CAR_START.heading } };
  await openWith(page, { 'k3d.save2': JSON.stringify(save) });
  await startAtCar(page);
  const stock = await k3d(page, (k) => k.driving.car.spec.engine);
  expect(await k3d(page, (k) => [k.play.book.using, !!k.play.book.hire, k.driving.upgrades.engine])).toEqual([null, true, 0]);
  await getIn(page);
  await toBay(page, 'car_workshop', CAR_START);
  await expect(page.locator('#workshop-open')).toBeVisible({ timeout: 10_000 });
  await page.keyboard.press('KeyO');
  await expect(page.locator('#ph-ws-notyours')).toBeVisible();
  await expect(page.locator('#ph-up-engine')).toBeDisabled();
  await page.locator('#ph-paint-1f4f8a').click();
  await expect(page.locator('#ph-paint-confirm')).toBeDisabled();
  // asked directly, the game refuses too, and takes nothing
  expect(await k3d(page, (k) => k.play.desk.upgrade('engine', 60))).toContain('not yours');
  expect(await k3d(page, (k) => k.play.desk.repaint(0x1f4f8a))).toContain('not yours');
  let s = await shopState(page);
  expect([s.money, s.paint, s.engine]).toEqual([300, 0x334455, stock]);
  // a repair is for any vehicle
  await expect(page.locator('#ph-repair-here')).toContainText(rm(workshopPrice('hatch', 0.2)));
  await page.locator('#ph-repair-here').click();
  s = await shopState(page);
  expect(s.damage).toBe(0);
  expect(s.money).toBeCloseTo(300 - workshopPrice('hatch', 0.2), 5);
  await closePhone(page);
  // the own hatch, taken: its tier-2 engine comes with it (the kind is the same; the upgrades are the vehicle's)
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => !(window as any).__k3d.driving.active, null, { timeout: 10_000 });
  await loadAt(page, CAR_START.x, CAR_START.z);
  await standBy(page, { owned: 'hatch' });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
  s = await shopState(page);
  expect([s.using, s.upgrades?.engine]).toEqual(['hatch', 2]);
  expect(s.engine).toBeCloseTo(stock * UPGRADES.effect.engine[1], 6);
});

test('?workshops=0&paint=0: no workshop button or screen, no mechanic; the phone repairs at once as before', async ({ page }) => {
  test.setTimeout(180_000);
  const dmg = 0.4;
  await openWith(page, { 'k3d.save2': save2Damaged(100, dmg) }, './?workshops=0&paint=0');
  await startAtCar(page);
  await getIn(page);
  expect(await k3d(page, (k) => k.play.desk)).toBe(null);
  await toBay(page, 'car_workshop', CAR_START);
  await page.keyboard.press('KeyO');
  await expect(page.locator('#workshop-open')).toHaveCount(0);
  await phone(page);
  await page.locator('#ph-garage').click();
  await expect(page.locator('#ph-mechanic')).toHaveCount(0);
  await expect(page.locator('#ph-workshop')).toHaveCount(0);
  // the old repair: the hatch's formula, on the spot
  await expect(page.locator('#ph-repair')).toContainText(rm(workshopPrice('hatch', dmg)));
  await page.locator('#ph-repair').click();
  const s = await shopState(page);
  expect(s.damage).toBe(0);
  expect(s.money).toBeCloseTo(100 - workshopPrice('hatch', dmg), 5);
});
