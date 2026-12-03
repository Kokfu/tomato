import type { Page } from '@playwright/test';

export async function walkToTarget(page: Page, reach: number, followStreets = false) {
  // Walk with camera-relative WASD. Read position and bearing only. No positioning helpers on this leg.
  const path:[number,number][] = followStreets ? await page.evaluate(() => {
    const coords = (window as any).__k3d.minimap.nav.route.points;
    const points:[number,number][] = [];
    for (let i=0;i<coords.length;i+=2) points.push([coords[i],coords[i+1]]);
    return points;
  }) : [];
  let waypoint=0;
  await page.keyboard.down('Shift');
  for (let i=0;i<(followStreets ? 500 : 100);i++) {
    const keys = await page.evaluate(({reach,point}) => {
      const k = (window as any).__k3d, p = k.player.position, target = k.minimap.nav?.target;
      if (!target) return [];
      const dx = (point?.[0] ?? target.x)-p.x, dz = (point?.[1] ?? target.z)-p.z, d = Math.hypot(dx,dz), yaw = k.tpc.yaw;
      if (Math.hypot(target.x-p.x,target.z-p.z) < reach) return [];
      if (point && d < 3) return ['next'];
      const forward = (-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/d, right = (Math.cos(yaw)*dx-Math.sin(yaw)*dz)/d;
      return [forward>.38?'w':forward<-.38?'s':'',right>.38?'d':right<-.38?'a':''].filter(Boolean);
    }, {reach,point:path[waypoint]});
    if (keys[0] === 'next') { waypoint++; continue; }
    if (!keys.length) break;
    for (const key of keys) await page.keyboard.down(key);
    await page.waitForTimeout(350);
    for (const key of keys) await page.keyboard.up(key);
  }
  await page.keyboard.up('Shift');
  await page.waitForTimeout(600);
}
