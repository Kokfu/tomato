// PLAN_ECONOMY.md E12a, the city's calendar (desktop). E12's Done-when for events: with `?date=` on a Food Fair day, at
// its hours, rides there show the event surge and Food Fair deliveries are offered; the event's closed streets are in no
// route and no ambient vehicle drives them (the Food Fair closes none: New Year's Eve's countdown, whose closures are
// published, is driven for that); on the automated browser's date (no event) the offers are as before.
import { test, expect } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { k3d, openWith, startAtCar } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { COUNTDOWN, EVENTS, FAIR, FAIR_DAY, atHour, deliveryFare, jobRows, offersOf, save2Rider, tenSen, watchClosed, watched } from './econ-e12a-helpers.ts';

/** Stand the car on the road nearest (x, z), along it. */
const carOnRoad = (page: import('@playwright/test').Page, x: number, z: number) => page.evaluate(async ([x, z]) => {
  const k = (window as any).__k3d, g = k.play.graph, s = g.snap(x, z, 200)[0], p = g.epts[s.edge];
  return [s.x, s.z, Math.atan2(p[2] - p[0], p[3] - p[1])] as [number, number, number];
}, [x, z]);

test.describe('E12a the city\'s calendar', () => {
  test('a Food Fair day at 19:00: Food Fair deliveries first at x1.25, rides to and from the fair surged, the Jobs screen as before', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 3) }, `./?hotspots=0&date=${FAIR_DAY}&time=19`);
    await startAtCar(page);
    await getIn(page);
    await k3d(page, async (k) => { await k.play.load(); k.play.seed(5); });
    await atHour(page, 19);
    expect(await k3d(page, (k) => k.play.eventsDesk.running.map((e: any) => e.id))).toEqual(['food-fair']);
    expect(await k3d(page, (k) => k.play.eventsDesk.closedEdges())).toEqual([]);
    await expect(page.locator('#toast')).toContainText('Kuching Festival Food Fair is on');
    await carTo(page, ...(await carOnRoad(page, FAIR.x, FAIR.z)));
    await frames(page, 5);

    // deliveries: the fair's two first, from a stall, x1.25 the delivery fare; the others as on any day
    const del = await offersOf(page, 'delivery');
    const fair = del.filter((o) => o.event === 'food-fair');
    expect(fair.length).toBe(EVENTS.fairOffers);
    expect(del.slice(0, fair.length).every((o) => o.event === 'food-fair')).toBe(true);
    for (const o of fair) {
      expect(o.from.name).toBe('a stall, Kuching Festival Food Fair');
      expect(o.fare).toBeCloseTo(tenSen(deliveryFare(o.trip) * EVENTS.factor), 5);
    }

    // rides: every one to or from the fair's place takes the event surge, the rest none (a few draws, one at least near)
    let near = 0;
    for (let seed = 1; seed <= 6 && near < 1; seed++) {
      await page.evaluate((s) => (window as any).__k3d.play.seed(s), seed);
      for (const o of await offersOf(page, 'ride')) {
        const at = await page.evaluate((o) => !!(window as any).__k3d.play.eventsDesk.rideEvent(o), o);
        expect(o.why.includes('event'), `ride ${o.id}: the event surge if and only if it is to or from the fair`).toBe(at);
        if (at) { near++; expect(o.surge).toBeGreaterThanOrEqual(EVENTS.factor); }
      }
    }
    expect(near).toBeGreaterThan(0);

    // the phone: the Jobs screen keeps its rows; the delivery list says Food Fair, the ride list the surge's reason
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    const rows = await jobRows(page);
    expect(rows.length).toBeLessThanOrEqual(7);
    await page.locator('#ph-delivery').click();
    await expect(page.locator('.ph-offer').first()).toContainText(`Food Fair x${EVENTS.factor}`, { timeout: 30_000 });
    await expect(page.locator('.ph-offer').first()).toContainText('Kuching Festival Food Fair');
    const firstId = await k3d(page, (k) => k.play.offersShown[0].id as number);
    await page.locator('.ph-offer').first().click();
    // (parked at the fair, the pick-up can happen within a frame of taking the job, and the wallet then names the drop:
    // check the job in hand, then a wallet line of that job)
    expect(await k3d(page, (k) => { const o = k.play.job?.offer; return o ? { id: o.id, event: o.event, from: o.from.name } : null; }))
      .toEqual({ id: firstId, event: 'food-fair', from: 'a stall, Kuching Festival Food Fair' });
    await expect(page.locator('#wallet-job')).toContainText(/Kuching Festival Food Fair|take to/);
    expect(issues.errors).toEqual([]);
  });

  test('New Year\'s Eve at 20:00: the countdown\'s streets are in no route (offers, the GPS) and no ambient vehicle drives them', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 3) }, `./?hotspots=0&date=${COUNTDOWN}&time=20`);
    await startAtCar(page);
    await getIn(page);
    await k3d(page, async (k) => { await k.play.load(); k.play.seed(3); });
    await atHour(page, 20);
    const shut: number[] = await k3d(page, (k) => k.play.eventsDesk.closedEdges());
    expect(shut.length).toBeGreaterThanOrEqual(8);
    const names = await page.evaluate((shut) => [...new Set(shut.map((e) => (window as any).__k3d.play.graph.nameOf(e)))].sort(), shut);
    expect(names).toEqual(['Jalan Gambier', 'Jalan Main Bazaar', 'Jalan Market', 'Lebuh Jawa']);
    expect(await k3d(page, (k) => k.life.traffic.closed)).toContain('event:new-year-countdown');
    expect(await k3d(page, (k) => k.play.graph.blockedIds)).toEqual(['event:new-year-countdown']);
    // the traffic of the old town, watched for 600 frames: nothing on the closed streets, none spawned there
    await watchClosed(page, shut);
    await frames(page, 600);
    const w = await watched(page);
    expect(w.frames).toBeGreaterThanOrEqual(600);
    expect(w.vehicles).toBeGreaterThan(5);
    expect(w.bad).toEqual([]);
    expect(await k3d(page, (k) => k.life.traffic.intrusions)).toBe(0);
    // from the east of the old town: the offers' routes and the GPS keep off them
    await carTo(page, ...(await carOnRoad(page, 300, 100)));
    await frames(page, 5);
    for (const kind of ['delivery', 'taxi']) {
      const list = await offersOf(page, kind);
      expect(list.length).toBeGreaterThan(0);
      const used = await page.evaluate(([list, shut]) => {
        const g = (window as any).__k3d.play.graph, set = new Set(shut as number[]), p = (window as any).__k3d.driving.car, bad: number[] = [];
        for (const o of list as any[]) for (const r of [g.route(p.x, p.z, o.from.x, o.from.z, { maxSnapStart: 250, maxSnap: 160 }), g.route(o.from.x, o.from.z, o.to.x, o.to.z, { maxSnapStart: 250, maxSnap: 160 })]) if (r) bad.push(...r.edges.slice(1).filter((e: number) => set.has(e)));
        return bad;
      }, [list, shut] as const);
      expect(used, `${kind}: no closed street in an offer's route`).toEqual([]);
    }
    const first = (await offersOf(page, 'delivery'))[0];
    await page.evaluate((id) => { const p = (window as any).__k3d.play; p.accept(p.offersShown.find((o: any) => o.id === id)); }, first.id);
    await page.waitForFunction(() => !!(window as any).__k3d.minimap.nav?.route, null, { timeout: 20_000 });
    const gps: number[] = await k3d(page, (k) => k.minimap.nav.route.edges);
    expect(gps.length).toBeGreaterThan(0);
    expect(gps.slice(1).filter((e) => shut.includes(e))).toEqual([]);
    // 02:00 the next day is another page date; at noon on the 31st nothing is closed yet
    await atHour(page, 12);
    expect(await k3d(page, (k) => k.play.eventsDesk.closedEdges())).toEqual([]);
    expect(await k3d(page, (k) => k.play.graph.blockedIds)).toEqual([]);
    expect(await k3d(page, (k) => k.life.traffic.closed)).toEqual([]);
    expect(issues.errors).toEqual([]);
  });

  test('the automated browser\'s date (no event): the same offers as with events off', async ({ page }) => {
    test.setTimeout(240_000);
    const take = async (url: string) => {
      await openWith(page, { 'k3d.save2': save2Rider('hatch', 3) }, url);
      await startAtCar(page);
      await getIn(page);
      await k3d(page, async (k) => { await k.play.load(); });
      await atHour(page, 19);
      const out: unknown[] = [];
      for (const kind of ['delivery', 'ride', 'taxi']) {
        await k3d(page, (k) => k.play.seed(7));
        out.push((await offersOf(page, kind)).map((o) => [o.kind, o.trip, o.fare, o.surge, o.why.join(','), o.event]));
      }
      return { out, running: await k3d(page, (k) => k.play.eventsDesk?.running.length ?? -1), date: await k3d(page, (k) => k.play.eventsDesk?.date ?? '') };
    };
    const on = await take('./?hotspots=0&time=19');
    expect(on.date).toBe('2026-11-28');
    expect(on.running).toBe(0);
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    const off = await take('./?hotspots=0&time=19&events=0');
    expect(off.running).toBe(-1);
    expect(on.out).toEqual(off.out);
    expect(JSON.stringify(on.out)).not.toContain('event');
  });
});
