// PLAN_ECONOMY.md E9: the tambang river ferry (desktop, keyboard). On foot at Batu Jetty the moored tambang offers
// "Take the tambang"; E takes the helm (the car stays parked where it was), passengers board for a jetty across the
// river, and the HUD names it and the fare. Steered across through the normal input path (the helmsman's water route
// is worked out on the shipped chunks), the boat lies wholly on the water on every frame; brought alongside the far
// jetty the passengers pay, into the Wallet's River ferry line, and the next passengers board for the way back. Driven
// at the bank it stops there. E steps ashore only alongside a jetty. The tambang is drawn with the traffic's program.
// `?ferry=0` has none of it.
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { k3d, openWith, rm, startAtCar, stored, walletLine } from './econ-helpers.ts';
import { atJetty, jetty, routeBetween, sail } from './econ-e9-helpers.ts';

test.describe('E9 tambang river ferry', () => {
  test('Done when: boarded at a jetty, crossed to the jetty across and paid; the boat never leaves the water', async ({ page }) => {
    test.setTimeout(420_000);
    const issues = watch(page);
    await openWith(page, {}, './?hotspots=0');
    await startAtCar(page);
    await k3d(page, (k) => k.setTime(12));
    const car0 = await k3d(page, (k) => ({ x: k.driving.car.x, z: k.driving.car.z }));

    // 1. on foot at Batu Jetty: the moored tambang, its prompt and the controls line; the jetty says what it is for
    const from = jetty('Batu Jetty');
    // (a new game starts 14 m from Batu Jetty: the hint is for walking up to a jetty, so first step out of its range)
    await k3d(page, (k) => k.player.teleport(185, -100));
    await frames(page, 30);
    await atJetty(page, from);
    await frames(page, 10);
    await expect(page.locator('#car-prompt')).toBeVisible();
    await expect(page.locator('#car-prompt')).toContainText('Take the tambang');
    await expect(page.locator('#car-prompt')).toContainText(`Passengers pay ${rm(1.5)} each`);
    await expect(page.locator('#help')).toHaveAttribute('data-context', 'walk-boat');
    await expect(page.locator('#toast')).toContainText('Batu Jetty: a tambang waits at the jetty');
    const moored = await k3d(page, (k) => ({ count: k.play.ferry.mesh.count, visible: k.play.ferry.mesh.visible, boats: k.play.ferry.boats.length }));
    expect(moored.boats).toBe(9);
    expect(moored.count).toBeGreaterThan(0);
    expect(moored.visible).toBe(true);
    // (one instanced mesh, drawn with the traffic's own program: no new shader program)
    const program = await k3d(page, (k) => {
      const r = k.renderer, own = r.properties.get(k.play.ferry.mesh.material).currentProgram;
      let traffic: any = null;
      k.life.render.group.traverse((o: any) => { if (!traffic && o.isInstancedMesh && o !== k.play.ferry.mesh && /^life-vehicle/.test(o.material?.customProgramCacheKey?.() ?? '')) traffic = r.properties.get(o.material).currentProgram; });
      return { own: own?.cacheKey ?? null, same: !!own && own === traffic, key: k.play.ferry.mesh.material.customProgramCacheKey() };
    });
    expect(program.key).toMatch(/^life-vehicle(-nl)?$/);
    expect(program.same, `the tambang shares the traffic's program (${program.own?.slice(0, 40)})`).toBe(true);

    // 2. E: at the helm, passengers aboard for a jetty across, the HUD and the marker (the same passengers each run)
    await k3d(page, (k) => k.play.seed(9));
    await page.keyboard.press('KeyE');
    await expect.poll(() => k3d(page, (k) => k.play.ferry.active)).toBe(true);
    const c = await k3d(page, (k) => { const c = k.play.ferry.crossing; return { to: c.to.name, bank: c.to.bank, passengers: c.passengers, fare: c.fare }; });
    expect(c.bank).not.toBe(from.bank);
    expect(c.passengers).toBeGreaterThanOrEqual(1);
    expect(c.passengers).toBeLessThanOrEqual(6);
    expect(c.fare).toBeCloseTo(c.passengers * 1.5, 2);
    await expect(page.locator('#wallet-job')).toHaveText(`Tambang: ${c.passengers} passenger${c.passengers === 1 ? '' : 's'} to ${c.to} · ${rm(c.fare)}`);
    await expect(page.locator('#speedo')).toBeVisible();
    await expect(page.locator('#help')).toHaveAttribute('data-context', 'boat-ashore');
    const helm = await k3d(page, (k) => ({ body: k.player.visual.root.visible, driving: k.driving.active, car: { x: k.driving.car.x, z: k.driving.car.z }, beacon: k.play.beacon.visible, at: k.play.beaconAt }));
    expect(helm.body).toBe(false);
    expect(helm.driving).toBe(false);
    expect(helm.car).toEqual(car0);
    const to = jetty(c.to);
    expect(helm.beacon).toBe(true);
    expect(helm.at).toEqual({ x: to.stand[0], z: to.stand[2] });
    const money0 = await k3d(page, (k) => k.play.money);

    // 3. halfway over, E does not put anyone ashore in the river
    const pts = routeBetween(from, to), half = Math.floor(pts.length / 2);
    const out = await sail(page, pts.slice(0, half), { until: 'reached' });
    expect(out.arrived, 'halfway').toBe(true);
    await page.keyboard.press('KeyE');
    await frames(page, 3);
    expect(await k3d(page, (k) => k.play.ferry.active)).toBe(true);
    await expect(page.locator('#toast')).toContainText(/alongside a jetty to step ashore|Slow down to come alongside/);

    // 4. on across: alongside the far jetty the passengers pay, and the next board for the way back
    const across = await sail(page, pts, { until: 'paid' });
    console.log(`  ${from.name} -> ${to.name}: ${(out.seconds + across.seconds).toFixed(0)} s, ${c.passengers} passengers, ${rm(c.fare)}; top ${across.maxKmh.toFixed(1)} km/h; blocked ${JSON.stringify(across.blocked)}`);
    expect(across.arrived, 'paid at the far jetty').toBe(true);
    for (const r of [out, across]) { expect(r.aground, 'frames with the hull off the water').toBe(0); expect(r.offWater).toBe(0); }
    const paid = await k3d(page, (k) => ({ money: k.play.money, jobs: k.play.book.jobs.ferry, done: k.play.ferry.done, session: k.play.session.in.ferry, next: k.play.ferry.crossing && { from: k.play.ferry.crossing.from.name, to: k.play.ferry.crossing.to.bank } }));
    expect(paid.money).toBeCloseTo(money0 + c.fare, 2);
    expect(paid.jobs).toBe(1);
    expect(paid.session).toBeCloseTo(c.fare, 2);
    expect(paid.done).toEqual([{ from: from.name, to: to.name, passengers: c.passengers, fare: c.fare }]);
    expect(paid.next).toEqual({ from: to.name, to: to.bank === 0 ? 1 : 0 });
    await expect(page.locator('#toast')).toContainText(`paid ${rm(c.fare)} at ${to.name}`);

    // 5. full ahead at the bank: it stops there, still afloat on every frame
    // (aimed 40 m inland, past the boarding place, from the mooring)
    const ix = to.stand[0] - to.dock[0], iz = to.stand[2] - to.dock[1], il = Math.hypot(ix, iz) || 1;
    const inland: [number, number] = [to.stand[0] + (ix / il) * 40, to.stand[2] + (iz / il) * 40];
    const bank = await sail(page, [inland], { until: 'reached', maxSeconds: 20, noRecover: true });
    console.log(`  at the bank: blocked ${JSON.stringify(bank.blocked)}`);
    expect(bank.arrived).toBe(false);
    expect(bank.aground).toBe(0);
    expect(bank.offWater).toBe(0);
    expect((bank.blocked.bank ?? 0) + (bank.blocked.deck ?? 0) + (bank.blocked.wall ?? 0)).toBeGreaterThan(0);

    // 6. back alongside, E steps ashore at the jetty's boarding place; the money is saved
    const back = await sail(page, [[to.dock[0], to.dock[1]]], { until: 'alongside', dock: [to.dock[0], to.dock[1]], maxSeconds: 90 });
    expect(back.arrived, 'alongside again').toBe(true);
    await page.keyboard.press('KeyE');
    await expect.poll(() => k3d(page, (k) => k.play.ferry.active)).toBe(false);
    const ashore = await k3d(page, (k) => ({ x: k.player.position.x, z: k.player.position.z, body: k.player.visual.root.visible, speedo: document.getElementById('speedo')!.classList.contains('hidden'), job: k.play.ferry.hud() }));
    expect(Math.hypot(ashore.x - to.stand[0], ashore.z - to.stand[2])).toBeLessThan(0.6);
    expect(ashore.body).toBe(true);
    expect(ashore.speedo).toBe(true);
    expect(ashore.job).toBeNull();
    await frames(page, 5);
    await expect(page.locator('#car-prompt')).toContainText('Take the tambang');
    expect(await k3d(page, (k) => k.play.save())).toBe(true);
    expect(JSON.parse((await stored(page, 'k3d.save2'))!).jobs.ferry).toBe(1);

    // 7. the Wallet: the fare under River ferry
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="income:ferry"]')).toEqual(['River ferry', rm(c.fare), rm(c.fare)]);
    await page.keyboard.press('KeyT');
    expect(issues.errors).toEqual([]);
  });

  test('?ferry=0: no tambang at the jetty', async ({ page }) => {
    test.setTimeout(180_000);
    const issues = watch(page);
    await openWith(page, {}, './?hotspots=0&ferry=0');
    await startAtCar(page);
    await atJetty(page, jetty('Batu Jetty'));
    await frames(page, 20);
    const got = await k3d(page, (k) => { let n = 0; k.world.scene.traverse((o: any) => { if (o.name === 'tambang') n++; }); return { ferry: k.play.ferry, meshes: n }; });
    expect(got).toEqual({ ferry: null, meshes: 0 });
    await expect(page.locator('#car-prompt')).toBeHidden();
    await page.keyboard.press('KeyE');
    await frames(page, 3);
    expect(await k3d(page, (k) => k.driving.active)).toBe(false);
    expect(issues.errors).toEqual([]);
  });
});
