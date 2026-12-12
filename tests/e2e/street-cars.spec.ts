// Street cars (docs/street-cars/NOTES.md): the hire prompt and minimap squares, hire -> buy -> reload, calling your car,
// and borrowing a stopped traffic car from its driver.
import { expect, test } from '@playwright/test';
import { frames, landmarks, start } from './helpers.ts';
import { k3d, loadAt, openWith, startAtCar } from './econ-helpers.ts';
import { save2With, standBy } from './econ-helpers-e1b.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

/** The starter pickup on the riverside footpath of Jalan Main Bazaar (parked.ts STARTERS[2]). */
const STARTER_PICKUP = 'start:2';

type Page = import('@playwright/test').Page;
const phone = async (page: Page) => {
  if (await page.locator('#phone.hidden').count()) await page.locator('#btn-phone').click();
  await expect(page.locator('#phone')).toBeVisible();
};
const closePhone = async (page: Page) => {
  if (!(await page.locator('#phone.hidden').count())) await page.locator('#phone .ph-close').click();
  await expect(page.locator('#phone')).toBeHidden();
};

test('a parked vehicle for hire says so, with its price; the minimap shows the parked ones (and can stop)', async ({ page }) => {
  await openWith(page, { 'k3d.save2': save2With(50) });
  await startAtCar(page);
  await standBy(page, { key: STARTER_PICKUP });
  const prompt = page.locator('#car-prompt');
  await expect(prompt).toContainText('Hire this pickup');
  await expect(prompt.locator('.price')).toHaveText('RM 2.00 + RM 0.30 a minute');
  // the minimap draws the play loop's own list: the starters, the player's car
  await page.waitForFunction(() => (window as any).__k3d.minimap.vehiclesDrawn >= 3, null, { timeout: 10_000 });
  await phone(page);
  await page.locator('#ph-garage').click();
  await expect(page.locator('#ph-map-cars')).toContainText('on');
  await page.locator('#ph-map-cars').click();
  await expect(page.locator('#ph-map-cars')).toContainText('off');
  await closePhone(page);
  await page.waitForFunction(() => (window as any).__k3d.minimap.vehicles === null && (window as any).__k3d.minimap.vehiclesDrawn === 0, null, { timeout: 10_000 });
  expect(await page.evaluate(() => localStorage.getItem('k3d.mapCars'))).toBe('0');
});

test('hire -> buy from the hire card -> reload keeps it; charged once; no duplicate', async ({ page }) => {
  await openWith(page, { 'k3d.save2': save2With(1200) });
  await startAtCar(page);
  await standBy(page, { key: STARTER_PICKUP });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window as any).__k3d.driving.active && (window as any).__k3d.play.book.hire?.kind === 'pickup');
  const paint = await k3d(page, (k) => k.driving.paint);
  expect(await k3d(page, (k) => k.play.money)).toBeCloseTo(1198, 5);
  await phone(page);
  await page.locator('#ph-hire-buy').click();
  const confirm = page.locator('#ph-confirm-hire');
  await expect(confirm).toContainText('RM 450'); // (the pickup: RM 450 since E8b's balance pass)
  await confirm.click();
  await expect(page.locator('#ph-money')).toHaveText('RM 748.00');
  await expect(page.locator('#ph-buy-hire')).toHaveCount(0);
  const after = await k3d(page, (k) => ({ hire: k.play.book.hire, using: k.play.book.using, owned: k.play.book.owned.map((o: any) => [o.id, o.kind, o.paint]), vehicles: k.play.book.ledger.out.vehicles }));
  expect(after).toEqual({ hire: null, using: 'pickup-owned', owned: [['hatch', 'hatch', expect.any(Number)], ['pickup-owned', 'pickup', paint]], vehicles: 450 });
  await page.reload(); await start(page, { navigate: false });
  await page.waitForFunction(() => (window as any).__k3d.driving.placed);
  const back = await k3d(page, (k) => ({ money: k.play.money, kind: k.driving.kind, paint: k.driving.paint, using: k.play.book.using, n: k.play.book.owned.length, hire: k.play.book.hire }));
  expect(back).toEqual({ money: 748, kind: 'pickup', paint, using: 'pickup-owned', n: 2, hire: null });
  await phone(page);
  await page.locator('#ph-garage').click();
  await expect(page.locator('#ph-owned-pickup-owned')).toContainText('Current vehicle');
  await expect(page.locator('#ph-buy-hire')).toHaveCount(0);
});

test('call your car: it is brought to a kerb near you, free; it never vanishes', async ({ page }) => {
  await openWith(page, { 'k3d.save2': save2With(5) });
  await startAtCar(page);
  // a landmark 150-400 m from the car, on foot
  const far = landmarks().map((l) => ({ ...l, d: Math.hypot(l.x - CAR_START.x, l.z - CAR_START.z) })).filter((l) => l.d > 150 && l.d < 400).sort((a, b) => a.d - b.d);
  let ok = false;
  for (const l of far.slice(0, 6)) {
    await loadAt(page, l.x, l.z);
    await frames(page, 10);
    await phone(page);
    await page.locator('#ph-garage').click();
    await page.locator('#ph-call-hatch').click();
    const note = await page.locator('.ph-note').first().textContent();
    const r = await k3d(page, (k) => ({ placed: k.driving.placed, d: Math.hypot(k.driving.car.x - k.player.position.x, k.driving.car.z - k.player.position.z), called: k.play.called, money: k.play.money }));
    await closePhone(page);
    if (r.called) {
      expect(note).toContain('parked at the kerb');
      expect(r.placed).toBe(true);
      expect(r.d).toBeLessThanOrEqual(72);
      expect(r.money).toBe(5);
      // the car stands clear: walk up and get in
      await page.waitForFunction(() => (window as any).__k3d.minimap.nav?.target.id === 'owned-hatch');
      const inside = await k3d(page, (k) => ({ water: k.world.collision.inWater(k.driving.car.x, k.driving.car.z), building: k.world.collision.insideBuilding(k.driving.car.x, k.driving.car.z, k.driving.car.y + 0.3, false) }));
      expect(inside).toEqual({ water: false, building: false });
      ok = true;
      break;
    }
    // no place: the car must still be where it was
    expect(note).toContain('stays where it is');
  }
  expect(ok).toBe(true);
  // saved where it now stands
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('k3d.save2')!).owned[0].at);
  const car = await k3d(page, (k) => ({ x: k.driving.car.x, z: k.driving.car.z }));
  expect(Math.hypot(saved.x - car.x, saved.z - car.z)).toBeLessThan(0.5);
});

test('borrow a stopped traffic car from its driver: tip once, same kind and paint, out of the traffic, kept across a reload', async ({ page }) => {
  test.setTimeout(240_000);
  await openWith(page, { 'k3d.save2': save2With(20) });
  await startAtCar(page);
  let done: { id: number; kind: number; tint: number } | null = null;
  for (let attempt = 0; attempt < 40 && !done; attempt++) {
    // a stopped, borrowable vehicle somewhere in the ring (a red light, a queue, a give-way)
    const v = await k3d(page, (k) => {
      const t = k.life?.traffic;
      const q = t?.vehicles.find((w: any) => w.v < 0.05 && w.kind !== 4 && w.halt <= 0 && w.past <= 0 && w.ghost <= 0 && (w.why === 'signal' || w.why === 'follow' || w.why === 'yield'));
      if (!q) return null;
      // stand beside its door, 1.7 m out from its middle on the kerb side
      const s = Math.sin(q.heading), c = Math.cos(q.heading);
      k.player.teleport(q.x + c * 1.7, q.z - s * 1.7);
      k.tpc.snap();
      return { id: q.id, kind: q.kind, tint: q.tint };
    });
    if (!v) { await frames(page, 30); continue; }
    await frames(page, 4);
    const near = await k3d(page, (k) => k.play.nearTraffic?.id ?? null);
    if (near !== v.id) continue;
    await expect(page.locator('#car-prompt')).toContainText('Ask to borrow this');
    await expect(page.locator('#car-prompt .price')).toHaveText('RM 3.00 tip · no meter');
    await page.keyboard.press('KeyE');
    await frames(page, 6);
    if (await k3d(page, (k) => k.play.borrowed)) done = v;
  }
  expect(done, 'found a stopped traffic vehicle and borrowed it').not.toBeNull();
  const kinds = ['hatch', 'saloon', 'suv', 'kapcai', 'taxi', 'pickup'];
  const s = await k3d(page, (k) => ({
    active: k.driving.active, kind: k.driving.kind, paint: k.driving.paint, money: k.play.money,
    hire: k.play.book.hire && { borrowed: k.play.book.hire.borrowed, kind: k.play.book.hire.kind }, ids: k.life.traffic.vehicles.map((w: any) => w.id),
  }));
  expect(s.active).toBe(true);
  expect(s.kind).toBe(kinds[done!.kind]);
  expect(s.money).toBeCloseTo(17, 5);
  expect(s.hire).toEqual({ borrowed: true, kind: kinds[done!.kind] });
  expect(s.ids).not.toContain(done!.id);
  // no meter: a minute at the wheel costs nothing
  await page.evaluate(() => { (window as any).__k3d.play.book.hire.minutes = 0.9; });
  await frames(page, 30);
  expect(await k3d(page, (k) => k.play.money)).toBeCloseTo(17, 5);
  await phone(page);
  await expect(page.locator('#ph-hire')).toContainText('borrowed');
  await expect(page.locator('#ph-hire-buy')).toBeVisible();
  await closePhone(page);
  // kept across a reload, still borrowed, still no charge
  await k3d(page, (k) => k.play.save());
  await page.reload(); await start(page, { navigate: false });
  await page.waitForFunction(() => (window as any).__k3d.driving.placed);
  expect(await k3d(page, (k) => ({ kind: k.driving.kind, borrowed: k.play.book.hire?.borrowed, money: k.play.money }))).toEqual({ kind: kinds[done!.kind], borrowed: true, money: 17 });
});
