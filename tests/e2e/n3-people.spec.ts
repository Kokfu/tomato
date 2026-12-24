// PLAN_N3.md N3-M1 "People where the player looks" in the browser: people in India Street and the hand-built five-foot
// ways, traffic in view on a trunk road, a person at each end of a job, and places called by their mapped category.
// (The rules themselves: tests/unit/n3-m1-*.)
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, start, teleport, waitChunks, watch } from './helpers.ts';
import { k3d, openWith, startAtCar } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';
import { siteText } from './place-words.ts';

const shot = async (page: Page, name: string) => { if (process.env.K3D_SHOTS) await page.screenshot({ path: `${process.env.K3D_SHOTS}/${name}.png` }); };
const folk = (page: Page) => k3d(page, (k) => (k.life.jobPeople?.list ?? []).map((w: any) => ({ x: w.x, z: w.z, look: w.look, v: w.v })));

/** People and vehicles near the player with no wall between, wherever the camera looks. */
const near = (page: Page) => page.evaluate(() => {
  const k = (window as any).__k3d, P = k.player.position, c = k.world.collision, eye = P.y + 1.6;
  const open = (q: any, r: number) => Math.hypot(q.x - P.x, q.z - P.z) < r && c.rayWalls(P.x, eye, P.z, (q.x - P.x) * 0.98, q.y + 1.4 - eye, (q.z - P.z) * 0.98) >= 1;
  return { people: k.life.walkers.list.filter((q: any) => open(q, 60)).length, vehicles: k.life.traffic.vehicles.filter((q: any) => open(q, 130)).length, inside: k.life.walkers.list.filter((q: any) => c.insideBuilding(q.x, q.z, q.y + 0.5)).length };
});

test.describe('N3-M1 people where the player looks', () => {
  test('people in India Street, Carpenter Street and Main Bazaar; vehicles on the trunk road', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await start(page);
    await page.waitForFunction(() => { const l = (window as any).__k3d.life; return l && l.active && l.render.walkerTriangles > 0; }, null, { timeout: 30_000 });
    for (const [name, x, z, people, vehicles] of [['india', -134.1, -110.1, 3, 0], ['carpenter', 166.4, 28.4, 2, 0], ['bazaar', 285.5, -8.9, 2, 0], ['openg', -321, 1290, 0, 3]] as const) {
      await teleport(page, x, z);
      await waitChunks(page);
      const seen: { people: number; vehicles: number; inside: number }[] = [];
      for (let i = 0; i < 10; i++) { await frames(page, 60); seen.push(await near(page)); }
      const mid = (f: (s: (typeof seen)[number]) => number) => seen.map(f).sort((a, b) => a - b)[5];
      expect(mid((s) => s.people), `${name}: people`).toBeGreaterThanOrEqual(people);
      expect(mid((s) => s.vehicles), `${name}: vehicles`).toBeGreaterThanOrEqual(vehicles);
      expect(Math.max(...seen.map((s) => s.inside)), `${name}: nobody in a wall`).toBe(0);
    }
    expect(issues.errors).toEqual([]);
  });

  for (const kind of ['ride', 'delivery'] as const) {
    test(`a ${kind}: called by its mapped places, a person at the pick-up and at the drop-off`, async ({ page }) => {
      test.setTimeout(240_000);
      const issues = watch(page);
      await openWith(page, { 'k3d.save2': save2Rider('hatch', 20, 30) }, './?hotspots=0&durian=0');
      await startAtCar(page);
      await getIn(page);
      await k3d(page, (k) => { k.setTime(12); k.play.seed(7); });
      await page.keyboard.press('KeyT');
      await page.locator('#ph-app-jobs').click();
      await page.locator(`#ph-${kind}`).click();
      await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
      const offers = await k3d(page, (k) => k.play.offersShown.map((o: any) => ({ id: o.id, from: o.from, to: o.to, via: o.via ?? null })));
      for (const o of offers) {
        const card = page.locator(`.ph-offer[data-id="${o.id}"]`);
        await expect(card.locator('.ph-from')).toHaveText(await siteText(o.from));
        await expect(card.locator('.ph-to')).toHaveText(`to ${o.via ? `${await siteText(o.via)} → ` : ''}${await siteText(o.to)}`);
      }
      await shot(page, `offers-${kind}`);
      // (one with a single drop-off)
      await page.locator(`.ph-offer[data-id="${offers.find((o: any) => !o.via).id}"]`).click();
      const before = await k3d(page, (k) => JSON.stringify([k.play.money, k.play.job.offer.fare, k.play.job.offer.trip, k.play.stats]));
      let first = 0;
      for (const stage of ['pickup', 'dropoff'] as const) {
        await page.waitForFunction((stage) => { const k = (window as any).__k3d, n = k.minimap.nav; return k.play.job?.stage === stage && n?.target.id === 'job-goal' && !!n.route && n.target.name.startsWith(stage === 'pickup' ? 'pick-up' : 'drop-off'); }, stage, { timeout: 20_000 });
        // some way before the stop: who waits there is seen already
        const at = await k3d(page, (k) => { const r = k.minimap.nav.route.points; let i = r.length - 2, d = 0; while (i >= 2 && d < 24) { d += Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]); i -= 2; } return [r[i], r[i + 1], Math.atan2(r[i + 2] - r[i], r[i + 3] - r[i + 1]), r[r.length - 2], r[r.length - 1]]; });
        await carTo(page, at[0], at[1], at[2]);
        await frames(page, 90);
        const wait = await folk(page), left = await k3d(page, (k) => k.play.job?.stage ?? 'done');
        // (a stop within reach of here is made already)
        if (left === stage) {
          expect(wait.length, `${stage}: who waits`).toBe(kind === 'ride' && stage === 'dropoff' ? 0 : 1);
          if (wait.length) expect(Math.hypot(wait[0].x - at[3], wait[0].z - at[4])).toBeLessThan(14);
          await shot(page, `${kind}-${stage}-wait`);
          await finishStage(page, stage);
        }
        await frames(page, 20);
        const now = await folk(page);
        if (stage === 'pickup' && kind === 'ride') first = now[0]?.look ?? wait[0]?.look ?? 0;
        if (stage === 'dropoff') { expect(now.length, 'someone at the end of the job').toBe(1); if (kind === 'ride' && first) expect(now[0].look).toBe(first); }
        await frames(page, 60);
        await shot(page, `${kind}-${stage}-done`);
      }
      const paid = await k3d(page, (k) => ({ money: k.play.money, stats: k.play.stats }));
      expect(paid.stats[kind]).toBe(JSON.parse(before)[3][kind] + 1);
      expect(paid.money).toBeGreaterThanOrEqual(JSON.parse(before)[0] + JSON.parse(before)[1] - 1e-6);
      expect(issues.errors).toEqual([]);
    });
  }

  test('?jobpeople=0 and ?people=0: nobody waits, the words of before', async ({ page }) => {
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 20, 30) }, './?hotspots=0&durian=0&jobpeople=0&people=0');
    await startAtCar(page);
    expect(await k3d(page, (k) => [k.life.jobPeople, k.life.walkers.peopled])).toEqual([null, false]);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await page.locator('#ph-delivery').click();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    for (const t of await page.locator('.ph-offer .ph-from').allTextContents()) expect(t).toMatch(/^a restaurant(, .+)?$/);
  });
});
