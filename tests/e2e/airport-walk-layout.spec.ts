import { expect, test } from '@playwright/test';
import { frames, start, watch } from './helpers.ts';

test('Arrivals is a walk-only map shortcut; boarding and cancelled requests cannot change a later route', async ({ page }) => {
  const issues = watch(page);
  await start(page);
  await page.waitForFunction(() => (window as any).__k3d.driving.placed);
  await page.keyboard.press('m');
  const item = page.locator('.fm-item[data-id="kch-arrivals-walk"]');
  if (!(await item.isVisible())) await page.locator('.fm-list-btn').click();
  await item.click();
  await expect(page.locator('.fm-approach-note')).toContainText('ground level');
  await expect(page.locator('.fm-route-btn')).toHaveText('Walk to Arrivals');
  await page.locator('.fm-route-btn').click();
  await expect(page.locator('.fm-route')).toContainText('Walking route');
  const route = await page.evaluate(async () => {
    const m = (window as any).__k3d.minimap, n = m.nav;
    return { mode: n.mode, gap: n.route.end.dist, selected: n.target === m.selected,
      declined: await m.routeTo(n.target, 'drive') === null, unchanged: n === m.nav };
  });
  expect(route).toEqual({ mode: 'walk', gap: expect.any(Number), selected: true, declined: true, unchanged: true });
  expect(route.gap).toBeLessThan(0.01);

  // Enter the real car via the same input as a player, not a mocked mode switch.
  await page.keyboard.press('m');
  await page.evaluate(() => {
    const k = (window as any).__k3d, c = k.driving.car;
    k.player.teleport(c.x - Math.cos(c.heading) * 1.9, c.z + Math.sin(c.heading) * 1.9);
    k.tpc.snap();
  });
  await frames(page, 3);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window as any).__k3d.driving.active);
  await page.keyboard.press('m');
  await expect(item).toHaveCount(0);
  expect(await page.evaluate(async () => {
    const m = (window as any).__k3d.minimap;
    return m.fullOpen && !m.selected && !m.nav && !await m.routeTo('kch-arrivals-walk', 'walk');
  })).toBe(true);
  await page.keyboard.press('m');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => !(window as any).__k3d.driving.active);
  await page.keyboard.press('m');
  await expect(item).toHaveCount(1);

  // Reproduce the same well-connected start for each request, not the
  // potentially disconnected pavement beside the parked car.
  await page.locator('.fm-reset').click();
  await frames(page, 3);
  // Force request order, including a delayed failure after exit. Test the open
  // list as well: normal player input closes the map before boarding.
  const cases = await page.evaluate(async () => {
    const m = (window as any).__k3d.minimap;
    const loader = m.loadGraphs, isDriving = m.deps.isDriving;
    const results: boolean[] = [];
    try {
      for (const board of [false, true]) for (const fail of [false, true]) for (const busy of [false, true]) {
        m.clearRoute();
        m.selectLandmark('kch-arrivals-walk');
        let finish!: () => void;
        m.loadGraphs = () => new Promise<void>((resolve, reject) => {
          finish = () => fail ? reject(new Error('cancelled walk')) : resolve();
        });
        const stale = m.routeTo('kch-arrivals-walk');
        if (board) {
          m.deps.isDriving = () => true;
          m.setDriving(true);
          if (m.selected || document.querySelector('.fm-item[data-id="kch-arrivals-walk"]')) throw Error('stale shortcut');
          m.deps.isDriving = isDriving;
          m.setDriving(false);
          if (!document.querySelector('.fm-item[data-id="kch-arrivals-walk"]')) throw Error('shortcut not restored');
        } else m.clearRoute();
        m.selectLandmark('dun');
        let release!: () => void;
        m.loadGraphs = busy ? () => new Promise<void>(resolve => { release = resolve; }) : loader;
        const next = m.routeTo('dun');
        if (!busy) await next;
        const before = m.nav;
        finish();
        const ignored = await stale === null && m.nav === before && m.routeBusy === busy && m.routeNote === '';
        if (busy) release();
        const current = await next;
        results.push(ignored && current?.target.id === 'dun' && m.nav === current && !!current.route && !m.routeBusy);
      }
    } finally {
      m.loadGraphs = loader;
      m.deps.isDriving = isDriving;
    }
    return results;
  });
  expect(cases).toEqual(Array(8).fill(true));
  expect(issues.errors).toEqual([]);
});
