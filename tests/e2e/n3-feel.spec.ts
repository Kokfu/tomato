// PLAN_N3.md N3-M4 "Feel" in the browser: walkers make way for the player's vehicle, a kerb is felt and harms nothing,
// and the camera behind the player stays out of columns and upper floors. (The rules themselves: tests/unit/n3-m4-*.)
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, start, teleport, waitChunks, watch } from './helpers.ts';
import { placeCar } from './driving-helpers.ts';
import { standByCar } from './econ-helpers.ts';

const shot = async (page: Page, name: string) => { if (process.env.K3D_SHOTS) await page.screenshot({ path: `${process.env.K3D_SHOTS}/${name}.png` }); };
const suburb = async (page: Page) => {
  await start(page);
  await page.waitForFunction(() => { const l = (window as any).__k3d.life; return l && l.active && l.render.walkerTriangles > 0; }, null, { timeout: 30_000 });
  await teleport(page, -1610, 1003); // Jalan Nanas Barat, as m6-life.spec.ts
  await waitChunks(page);
  await frames(page, 300);
};
/** The player's own vehicle is brought to them, and they get in. */
const atTheWheel = async (page: Page) => {
  const at = await page.evaluate(() => {
    const k = (window as any).__k3d, P = k.player.position, car = k.driving.car;
    for (let r = 4; r < 40; r += 2) for (let a = 0; a < 16; a++) for (let b = 0; b < 8; b++) {
      const x = P.x + Math.sin((a * Math.PI) / 8) * r, z = P.z + Math.cos((a * Math.PI) / 8) * r, h = (b * Math.PI) / 8;
      if (car.canOccupy(x, z, h, k.world.height.sample(x, z))) return [x, z, h];
    }
    return null;
  });
  expect(at).not.toBeNull();
  await placeCar(page, at![0], at![1], at![2]);
  expect(await standByCar(page)).toBe(true);
  await frames(page, 5);
  await page.keyboard.press('KeyE');
  await expect.poll(() => page.evaluate(() => (window as any).__k3d.driving.active)).toBe(true);
};

/** At the wheel, straight at a walker who is on a clear line, at `speed` m/s, until 3 s after passing. */
const driveAt = (page: Page, speed: number) => page.evaluate((speed) => new Promise<any>((resolve) => {
  const k = (window as any).__k3d, car = k.driving.car, L = car.spec.halfLen, W = car.spec.halfWid, back = Math.max(11, speed * 2.2) + L;
  let w: any = null, h = 0, tries = 0, t = 0, gap = 99, dodged = false, ran = false, passed = -1;
  const find = () => {
    for (const q of k.life.walkers.list) {
      if (q.stand || q.arcade || q.dodge || Math.hypot(q.x - k.player.position.x, q.z - k.player.position.z) > 70) continue;
      for (let a = 0; a < 16; a++) {
        const hd = (a * Math.PI) / 8, fx = Math.sin(hd), fz = Math.cos(hd);
        let ok = true;
        for (let d = -back; d <= 10 && ok; d += 1) ok = car.canOccupy(q.x + fx * d, q.z + fz * d, hd);
        if (ok) { w = q; h = hd; return; }
      }
    }
  };
  const tick = () => {
    if (!w) {
      find();
      if (!w) return ++tries > 900 ? resolve(null) : void requestAnimationFrame(tick);
      car.place(w.x - Math.sin(h) * back, w.z - Math.cos(h) * back, h);
      k.driving.camera.snap(car);
    }
    t++;
    if (passed < 0) car.vf = speed;
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading), dx = w.x - car.x, dz = w.z - car.z, ahead = dx * fx + dz * fz, left = dx * fz - dz * fx;
    gap = Math.min(gap, Math.max(Math.abs(ahead) - L, Math.abs(left) - W));
    if (w.dodge) { dodged = true; if (w.dodge.run) ran = true; }
    if (passed < 0 && ahead < -L - 1) passed = t;
    if (passed >= 0) car.vf = 0;
    if ((passed >= 0 && t > passed + 480) || t > 1500) return resolve({ gap, dodged, ran, passed: passed >= 0, dodging: !!w.dodge, alive: k.life.walkers.list.includes(w) });
    requestAnimationFrame(tick);
  };
  tick();
}), speed);

test('N3-M4: walkers step aside for the player\'s vehicle, run from a speeding one, and walk on afterwards', async ({ page }) => {
  const issues = watch(page);
  await suburb(page);
  await atTheWheel(page);
  const slow = await driveAt(page, 4.5);
  expect(slow).not.toBeNull();
  expect(slow).toMatchObject({ dodged: true, ran: false, passed: true, dodging: false });
  expect(slow.gap).toBeGreaterThan(0.1);
  const fast = await driveAt(page, 11);
  expect(fast).not.toBeNull();
  expect(fast).toMatchObject({ dodged: true, ran: true, passed: true });
  expect(fast.gap).toBeGreaterThan(0.1);
  expect(issues.errors).toEqual([]);
});

/** Roll the vehicle off a carriageway over its edge at `speed` m/s: what the body did, and what it cost. */
const overKerb = (page: Page, speed: number) => page.evaluate((speed) => new Promise<any>((resolve) => {
  const k = (window as any).__k3d, d = k.driving, car = d.car, px = k.player.position.x, pz = k.player.position.z, lane = car.spec.halfLen + 1;
  let spot: [number, number, number] | null = null;
  // a place on a road from which the way over its edge is clear
  for (let r = 0; r < 60 && !spot; r += 3) for (let a = 0; a < 16 && !spot; a++) {
    const x = px + Math.sin((a * Math.PI) / 8) * r, z = pz + Math.cos((a * Math.PI) / 8) * r;
    for (let b = 0; b < 16 && !spot; b++) {
      const h = (b * Math.PI) / 8, fx = Math.sin(h), fz = Math.cos(h);
      let ok = true, top = 0;
      for (let q = 0; q <= 9 && ok; q += 0.5) ok = car.canOccupy(x + fx * q, z + fz * q, h);
      if (ok) {
        const kerb = car.env.kerb;
        ok = !!kerb;
        for (let q = -lane; q <= lane && ok; q += 0.25) ok = kerb(x + fx * q, z + fz * q) === 0;
        for (let q = lane; q < 9 && ok; q += 0.1) top = Math.max(top, kerb(x + fx * q, z + fz * q));
        ok &&= top > 0.05;
      }
      if (ok) spot = [x, z, h];
    }
  }
  if (!spot) return resolve(null);
  car.place(spot[0], spot[1], spot[2]);
  const before = d.damage, thumps = k.play.sfx.thumps;
  let rise = 0, tilt = 0, blocked = '', t = 0;
  const tick = () => {
    if (t < 90) car.vf = speed * Math.max(0, 1 - Math.max(0, t - 60) / 30);
    rise = Math.max(rise, car.kerbY); tilt = Math.max(tilt, Math.abs(car.kerbPitch));
    if (car.blocked) blocked = car.blocked;
    if (++t > 200) return resolve({ rise, tilt, blocked, thumps: k.play.sfx.thumps - thumps, before, after: d.damage });
    requestAnimationFrame(tick);
  };
  tick();
}), speed);

test('N3-M4: rolling over a kerb lifts and rocks the vehicle with a thump, and is no crash', async ({ page }) => {
  const issues = watch(page);
  await suburb(page);
  await atTheWheel(page);
  const r = await overKerb(page, 4);
  expect(r).not.toBeNull();
  expect(r.rise).toBeGreaterThan(0.02);
  expect(r.rise).toBeLessThan(0.25);
  expect(r.tilt).toBeGreaterThan(0.005);
  expect(r.tilt).toBeLessThan(0.2);
  expect(r.thumps).toBeGreaterThan(0);
  expect(r.blocked).toBe('');
  expect(r.after).toEqual(r.before);
  expect(issues.errors).toEqual([]);
});

test('N3-M4: on a five-foot way the camera stays out of the columns and the floor above, whichever way it looks', async ({ page }) => {
  const issues = watch(page);
  await start(page);
  await teleport(page, 1075, 239); // Jalan Padungan
  await waitChunks(page);
  await frames(page, 30);
  const r = await page.evaluate(() => new Promise<any>((resolve) => {
    const k = (window as any).__k3d, s = k.tpc.solids, P = k.player.position;
    s.limit(P.x, P.y + 1.5, P.z, 0, 0, 1, 40, 4);
    const o = s.overhangs.filter((q: any) => s.columns.some((c: any) => c.of === q.of) && Math.hypot(q.bx - q.ax, q.bz - q.az) > 12)
      .sort((a: any, b: any) => Math.hypot(a.ax - P.x, a.az - P.z) - Math.hypot(b.ax - P.x, b.az - P.z))[0];
    if (!o) return resolve(null);
    const mx = (o.ax + o.bx) / 2 + o.nx * 1.1, mz = (o.az + o.bz) / 2 + o.nz * 1.1;
    k.player.teleport(mx, mz); k.tpc.snap();
    let t = 0, column = 0, floor = 0, wall = 0, short = 9;
    const tick = () => {
      k.tpc.yaw = t / 40; k.tpc.pitch = 0.15 + 0.4 * Math.sin(t / 53);
      const c = k.camera.position;
      if (t > 5) {
        if (s.columns.some((q: any) => Math.hypot(q.x - c.x, q.z - c.z) < 0.18 && c.y < q.y1)) column++;
        const len = Math.hypot(o.bx - o.ax, o.bz - o.az), u = ((c.x - o.ax) * (o.bx - o.ax) + (c.z - o.az) * (o.bz - o.az)) / len, v = (c.x - o.ax) * o.nx + (c.z - o.az) * o.nz;
        if (u > 0.05 && u < len - 0.05 && v > 0.02 && v < 2.25 && c.y > o.y0 && c.y < o.y1) floor++;
        if (k.world.collision.insideBuilding(c.x, c.z, c.y)) wall++;
        short = Math.min(short, Math.hypot(c.x - P.x, c.z - P.z));
      }
      if (++t > 520) return resolve({ column, floor, wall, short });
      requestAnimationFrame(tick);
    };
    tick();
  }));
  expect(r).not.toBeNull();
  expect(r).toMatchObject({ column: 0, floor: 0, wall: 0 });
  await shot(page, 'camera-five-foot-way');
  expect(issues.errors).toEqual([]);
});
