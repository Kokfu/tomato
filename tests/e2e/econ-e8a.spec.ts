// PLAN_ECONOMY.md E8a: fines (desktop, keyboard and mouse). The Done-when through the real game: the player's own car,
// driven through the mapped signal junction of Jalan Tun Abang Haji Openg and Jalan Badruddin (N2-M3's test junction)
// on green, gets no summons; driven through it on red, exactly one, on the street of its approach; it is listed on the
// Wallet app and paying it there clears it (the money in the Wallet's Fines line). A summons not paid in time has
// doubled, and while it is unpaid no dealer sells: paid on the dealer's screen, the vehicle can be bought. With
// `?fines=0` a red light run is no summons. Nobody is fined for walking or flying through the red light, or for stopping
// at the line and going on green; a summons is still there, once, after the page is loaded again.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, start, teleport, walk, watch } from './helpers.ts';
import { k3d, loadAt, openWith, startAtCar } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';
import { buyOnScreen, dealersNear, toForecourt } from './econ-e5a-helpers.ts';
import { driveRoute, placeCar } from './driving-helpers.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';
import { readFileSync } from 'node:fs';

const FINES = JSON.parse(readFileSync('src/play/economy.json', 'utf8')).fines;
const fines = (page: Page) => k3d(page, (k) => JSON.parse(JSON.stringify(k.play.book.fines)) as { kind: string; amount: number; day: number; street: string }[]);
const money = (page: Page) => k3d(page, (k) => k.play.money as number);

/**
 * Set up a run through the signal junction: the traffic cleared (and kept clear: nothing queues ahead or crosses), the
 * junction's clock pinned so the approach has just turned `light` (red: 2 s into its red; green: its first second), and
 * the car stood 45 m before the node on the approach. Returns the road to drive: the rest of the approach, then 45 m
 * of the straightest road out.
 */
async function junctionRun(page: Page, light: 'red' | 'green'): Promise<{ path: [number, number][]; street: string; state: string; sig: number; app: number }> {
  const run = await page.evaluate((light) => {
    const k = (window as any).__k3d, t = k.life.traffic, g = t.g;
    let sig = -1, app = -1, out = -1;
    for (let n = 0; n < g.nodeCount; n++) if (Math.hypot(g.nx[n] - (-329.95), g.nz[n] - 1116.61) < 2.8) { sig = n; break; }
    if (sig < 0) return null;
    for (const e of g.edgesAt(sig)) if (t.ok[e] && g.eb[e] === sig && g.elen[e] > 50) { app = e; break; }
    if (app < 0) return null;
    const ap = g.epts[app], n = ap.length, dir = [ap[n - 2] - ap[n - 4], ap[n - 1] - ap[n - 3]];
    let best = -2;
    for (const e of g.edgesAt(sig)) {
      if (e === app || !t.ok[e] || g.ea[e] !== sig) continue;
      const p = g.epts[e], d = [p[2] - p[0], p[3] - p[1]], c = (d[0] * dir[0] + d[1] * dir[1]) / Math.hypot(...d) / Math.hypot(...dir);
      if (c > best) { best = c; out = e; }
    }
    if (out < 0) return null;
    // the road: points of the approach from 45 m before the node, then the road out to 45 m
    const along = (pts: number[], from: number, to: number) => {
      const res: [number, number][] = [];
      let s = 0;
      for (let i = 0; i + 3 < pts.length; i += 2) {
        const l = Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]);
        for (const q of [from, to]) if (q >= s && q <= s + l && l > 0) res.push([pts[i] + ((pts[i + 2] - pts[i]) * (q - s)) / l, pts[i + 1] + ((pts[i + 3] - pts[i + 1]) * (q - s)) / l]);
        if (s + l > from && s + l < to) res.push([pts[i + 2], pts[i + 3]]);
        s += l;
      }
      return res;
    };
    const path = [...along(ap, g.elen[app] - 45, g.elen[app]), ...along(g.epts[out], 1, 45)];
    // the clock: just into red (2 s) or just turned green
    let prev = '';
    for (let sec = 0; sec < 72; sec += 0.05) {
      t.time = sec;
      const st = t.signalState(sig, app);
      if (light === 'red' ? st === 'red' && t.redFor > 1.9 && t.redFor < 2.1 : st === 'green' && prev && prev !== 'green') break;
      prev = st;
    }
    // no other traffic, no walkers: the car runs the light (or not) on its own
    t.clear();
    k.life.fresh = 0;
    if (!t.__e8a) {
      t.__e8a = true;
      const update = t.update.bind(t);
      t.update = (...a: unknown[]) => { update(...a); t.vehicles.length = 0; k.life.walkers?.clear(); };
    }
    return { path, street: g.names[g.ename[app]] ?? '', state: t.signalState(sig, app), sig, app };
  }, light);
  expect(run, 'the signal junction, its approach and a road out').not.toBeNull();
  const [a, b] = run!.path;
  await placeCar(page, a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1]));
  await page.waitForFunction(([x, z]) => { const k = (window as any).__k3d; return k.world.collision.isLoaded(x, z) && k.world.chunks.isReady(x, z); }, a, { timeout: 60_000 });
  await frames(page, 5);
  return run!;
}

/** The point `m` metres along a polyline. */
function pointAt(path: [number, number][], m: number): [number, number] {
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1], l = Math.hypot(bx - ax, bz - az);
    if (m <= l && l > 0) return [ax + ((bx - ax) * m) / l, az + ((bz - az) * m) / l];
    m -= l;
  }
  return path[path.length - 1];
}
const lightNow = (page: Page, j: { sig: number; app: number }) => page.evaluate(({ sig, app }) => (window as any).__k3d.life.traffic.signalState(sig, app) as string, j);

test.describe('E8a fines', () => {
  test('Done when: a red light run issues one summons (a green one none); it is on the Wallet, and paying it clears it', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 5, 60) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => k.setTime(12));

    // through on green: no summons
    const green = await junctionRun(page, 'green');
    expect(green.state).toBe('green');
    const g = await driveRoute(page, green.path.slice(1), { speed: 8, maxSeconds: 40 });
    expect(g.reached, JSON.stringify(g)).toBe(true);
    expect(await fines(page)).toEqual([]);

    // through on red: one summons, on the approach's street
    const red = await junctionRun(page, 'red');
    expect(red.state).toBe('red');
    expect(red.street).toBeTruthy();
    const r = await driveRoute(page, red.path.slice(1), { speed: 8, maxSeconds: 40 });
    expect(r.reached, JSON.stringify(r)).toBe(true);
    await frames(page, 20);
    const day = await k3d(page, (k) => k.play.book.day as number);
    expect(await fines(page)).toEqual([{ kind: 'redLight', amount: FINES.redLight, day, street: red.street }]);
    await expect(page.locator('#toast')).toContainText(`Summons: red light, ${red.street}. RM ${FINES.redLight.toFixed(2)}`);

    // on the Wallet app: its line, the summons with its Pay button; paid by one click
    const before = await money(page);
    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-app-wallet .ph-sub')).toContainText('1 summons');
    await page.locator('#ph-app-wallet').click();
    await expect(page.locator('#ph-summons-head')).toHaveText('Summonses');
    await expect(page.locator('#ph-summons-0')).toContainText(`Pay: red light · RM ${FINES.redLight.toFixed(2)}`);
    await expect(page.locator('#ph-summons-0')).toContainText(`${red.street} · Pay within ${FINES.dueDays} game days, or it doubles`);
    await expect(page.locator('#ph-summons-all')).toHaveCount(0);
    await page.locator('#ph-summons-0').click();
    await expect(page.locator('#ph-note')).toHaveText(`Summons paid: RM ${FINES.redLight.toFixed(2)}. Nothing more is owed.`);
    expect(await fines(page)).toEqual([]);
    expect(await money(page)).toBeCloseTo(before - FINES.redLight, 2);
    await expect(page.locator('#ph-summons-head')).toHaveCount(0);
    await expect(page.locator('#ph-wallet tr[data-cat="spending:fines"]')).toContainText(`RM ${FINES.redLight.toFixed(2)}`);
    expect(issues.errors).toEqual([]);
  });

  test('a summons not paid in time has doubled; while it is unpaid no dealer sells, and paid at the dealer the vehicle can be bought', async ({ page }) => {
    test.setTimeout(180_000);
    const issues = watch(page);
    const save = JSON.parse(save2Rider('hatch', 5, 400));
    save.day = FINES.dueDays + 1;
    save.fines = [{ kind: 'oneWay', amount: FINES.oneWay, day: 0, street: 'Jalan Carpenter' }];
    await openWith(page, { 'k3d.save2': JSON.stringify(save) }, './?hotspots=0');
    await startAtCar(page);
    const late = FINES.oneWay * FINES.lateFactor;
    const dealer = dealersNear('moto_dealer', CAR_START.x, CAR_START.z)[0];
    await toForecourt(page, dealer);
    await page.keyboard.press('KeyB');
    await expect(page.locator('#phone .ph-title')).toHaveText('Motorcycle dealer');
    await expect(page.locator('#ph-summons-head')).toHaveText(`Unpaid summonses · RM ${late.toFixed(2)}`);
    await expect(page.locator('#ph-deal-kapcai')).toBeDisabled();
    await expect(page.locator('#ph-deal-kapcai')).toContainText(`Pay your summons first (RM ${late.toFixed(2)}).`);
    const before = await money(page);
    await page.locator('#ph-summons-all').click();
    await expect(page.locator('#ph-note')).toHaveText(`Summons paid: RM ${late.toFixed(2)}. Nothing more is owed.`);
    expect(await money(page)).toBeCloseTo(before - late, 2);
    await expect(page.locator('#ph-summons-head')).toHaveCount(0);
    await expect(page.locator('#ph-deal-kapcai')).toBeEnabled();
    await buyOnScreen(page, 'kapcai');
    expect(issues.errors).toEqual([]);
  });

  test('?fines=0: a red light run is no summons, and the Wallet has no summonses', async ({ page }) => {
    test.setTimeout(180_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 5, 60) }, './?hotspots=0&fines=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => k.setTime(12));
    expect(await k3d(page, (k) => k.play.finesDesk)).toBeNull();
    const red = await junctionRun(page, 'red');
    const r = await driveRoute(page, red.path.slice(1), { speed: 8, maxSeconds: 40 });
    expect(r.reached, JSON.stringify(r)).toBe(true);
    await frames(page, 20);
    expect(await fines(page)).toEqual([]);
    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-app-wallet .ph-sub')).not.toContainText('summons');
    expect(issues.errors).toEqual([]);
  });

  test('no summons for walking or flying through a red light, nor for stopping at the line and going on green', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 5, 60) }, './?hotspots=0');
    await startAtCar(page);
    await k3d(page, (k) => k.setTime(12));

    // on foot, from 9 m before the node to 9 m after it, on red all the way (the world streams round the walker)
    await loadAt(page, -329.95, 1116.61);
    const foot = await junctionRun(page, 'red');
    await teleport(page, ...pointAt(foot.path, 36));
    await walk(page, [pointAt(foot.path, 45), pointAt(foot.path, 54)], { run: true, maxSeconds: 30 });
    expect(await lightNow(page, foot)).toBe('red');
    expect(await k3d(page, (k) => k.driving.active)).toBe(false);
    expect(await fines(page)).toEqual([]);

    // flying from the wheel, over the junction
    await getIn(page);
    const air = await junctionRun(page, 'red');
    await page.keyboard.press('KeyP');
    await page.waitForFunction(() => (window as any).__k3d.fly.active === true, null, { timeout: 10_000 });
    for (const m of [30, 40, 50, 60]) {
      await page.evaluate(([x, z]) => { const f = (window as any).__k3d.fly; f.position.x = x; f.position.z = z; }, pointAt(air.path, m));
      await frames(page, 20);
    }
    expect(await lightNow(page, air)).toBe('red');
    expect(await fines(page)).toEqual([]);
    await page.keyboard.press('KeyP');
    await page.waitForFunction(() => (window as any).__k3d.fly.active === false, null, { timeout: 10_000 });

    // up to the line on red, a wait there, and on when it turns green
    const stop = await junctionRun(page, 'red');
    const r = await driveRoute(page, [pointAt(stop.path, 20), pointAt(stop.path, 34)], { speed: 8, maxSeconds: 40 });
    expect(r.reached, JSON.stringify(r)).toBe(true);
    await frames(page, 90);
    expect(await lightNow(page, stop), 'the car stands at the red light').toBe('red');
    expect(await fines(page)).toEqual([]);
    await page.evaluate(({ sig, app }) => { const t = (window as any).__k3d.life.traffic; for (let i = 0; i < 2000 && t.signalState(sig, app) !== 'green'; i++) t.time += 0.05; }, stop);
    expect(await lightNow(page, stop)).toBe('green');
    const on = await driveRoute(page, [pointAt(stop.path, 45), pointAt(stop.path, 60), pointAt(stop.path, 88)], { speed: 8, maxSeconds: 40 });
    expect(on.reached, JSON.stringify(on)).toBe(true);
    await frames(page, 20);
    expect(await fines(page)).toEqual([]);
    expect(issues.errors).toEqual([]);
  });

  test('a summons is still there, once, after the page is loaded again, and can be paid then', async ({ page }) => {
    test.setTimeout(240_000);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 5, 60) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => k.setTime(12));
    const red = await junctionRun(page, 'red');
    const r = await driveRoute(page, red.path.slice(1), { speed: 8, maxSeconds: 40 });
    expect(r.reached, JSON.stringify(r)).toBe(true);
    await frames(page, 20);
    const issued = await fines(page);
    expect(issued.map((f) => f.kind)).toEqual(['redLight']);

    await page.reload();
    await start(page, { navigate: false });
    await page.waitForFunction(() => (window as any).__k3d.driving.placed, null, { timeout: 60_000 });
    expect(await fines(page)).toEqual(issued);
    const before = await money(page);
    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-app-wallet .ph-sub')).toContainText('1 summons');
    await page.locator('#ph-app-wallet').click();
    await page.locator('#ph-summons-0').click();
    await expect(page.locator('#ph-note')).toContainText('Nothing more is owed.');
    expect(await fines(page)).toEqual([]);
    expect(await money(page)).toBeCloseTo(before - FINES.redLight, 2);
  });
});
