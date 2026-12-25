// PLAN_N3.md N3-M1 (flag `takecars`): the parked cars of the hand-built streets are taken like any other parked vehicle: hired
// for the same fee, driven out of their row through the normal input, and gone from the street, picture and wall, also after
// the street is built again. K3D_SHOTS=<folder> writes the picture of each place before and after.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, start, watch } from './helpers.ts';
import { k3d, loadAt, openWith, startAtCar } from './econ-helpers.ts';
import { save2With } from './econ-helpers-e1b.ts';
import { carState } from './driving-helpers.ts';
import { boxOverlap } from '../../src/play/crash.ts';
import { SIZE } from '../../src/life/traffic.ts';
import { unlockFee } from '../../src/play/hire.ts';
import type { DriveKind } from '../../src/vehicle/VehiclePhysics.ts';

interface Spot { key: string; x: number; y: number; z: number; heading: number; drive: DriveKind; paint: number; half: number; hw: number }
/** A place in each street, which cars of the list stand there, and their picture's name (India Street has no parked car). */
const PLACES: [string, string, [number, number], string, ((c: Spot) => boolean)?][] = [
  ['Jalan China', 'street:china', [187, -28], 'china'],
  ['Carpenter Street, east', 'street:carpenter', [205, 12], 'carpenter'],
  ['Carpenter Street, by the temple', 'street:temple', [120, 3], 'temple'],
  ['Jalan Main Bazaar', 'street:bazaar', [250, -50], 'bazaar'],
  ['Jalan Gambier, the shops\' kerb', 'street:gambier', [-90, -207], 'gambier', (c) => c.z > -216],
  ['Jalan Gambier, the riverside car park', 'street:gambier', [-80, -228], 'carpark', (c) => c.z < -216],
];
const listed = (page: Page, prefix: string): Promise<Spot[]> => page.evaluate((prefix) => (window as any).__k3d.world.streetCars.list.filter((c: any) => c.key.startsWith(prefix)).map((c: any) => ({ ...c })), prefix);

/** Triangles drawn inside a car's outline, in the visible meshes that may hold one. */
const drawnAt = (page: Page, c: Spot): Promise<number> => page.evaluate((c) => {
  const k = (window as any).__k3d, s = Math.sin(c.heading), co = Math.cos(c.heading);
  let n = 0;
  const look = (m: any) => {
    if (!m.isMesh || !m.visible || !(m.userData.cars || m.name === 'hero-near-props' || m.material === k.world.materials.furniture) || !m.geometry.index) return;
    const e = m.matrixWorld.elements, p = m.geometry.attributes.position, ix = m.geometry.index;
    const inside = (i: number) => { const dx = p.getX(i) + e[12] - c.x, dz = p.getZ(i) + e[14] - c.z, dy = p.getY(i) + e[13] - c.y; return Math.abs(dx * s + dz * co) < c.half + 0.1 && Math.abs(dx * co - dz * s) < c.hw + 0.1 && dy > -0.4 && dy < 2.3; };
    for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t), b = ix.getX(t + 1), d = ix.getX(t + 2); if ((a !== b || b !== d) && inside(a) && inside(b) && inside(d)) n++; }
  };
  k.world.chunks.group.traverse(look);
  if (k.v5.scene.group.parent) k.v5.scene.group.traverse(look);
  return n;
}, c);
const walled = (page: Page, c: Spot): Promise<boolean> => page.evaluate((c) => (window as any).__k3d.world.collision.insideBuilding(c.x, c.z, c.y + 0.3), c);

/** Stand the walker at the street side of a car, looking at it. */
const standBeside = (page: Page, c: Spot): Promise<boolean> => page.evaluate((c) => {
  const k = (window as any).__k3d, col = k.world.collision;
  for (const out of [0.8, 1.1]) for (const side of [1, -1]) for (const along of [0, 0.9, -0.9]) {
    const x = c.x + Math.cos(c.heading) * (c.hw + out) * side + Math.sin(c.heading) * along, z = c.z - Math.sin(c.heading) * (c.hw + out) * side + Math.cos(c.heading) * along;
    const [rx, rz] = col.resolve(x, z, 0.35, c.y);
    if (Math.hypot(rx - x, rz - z) > 0.05 || col.insideBuilding(x, z, c.y + 0.3)) continue;
    k.player.teleport(x, z); k.player.heading = Math.atan2(c.x - x, c.z - z); k.tpc.yaw = k.player.heading + Math.PI; k.tpc.snap();
    return true;
  }
  return false;
}, c);

/**
 * Drive out of the row as a player would, a little forward and back at walking pace through the normal input: the way with
 * the fewest changes of gear or lock is worked out from where the car stands (reads only), its first part is driven, and
 * so on until the car is 7 m from its place. `why` says what stopped it: '' when it is out.
 */
const pullOut = (page: Page, c: Spot): Promise<{ parts: number; why: string }> => page.evaluate(async (c) => {
  const k = (window as any).__k3d, car = k.driving.car, col = k.world.collision, sp = car.spec, STEP = 0.12;
  const free = (x: number, z: number, a: number, pad: number) => !col.boxContact(x, z, Math.sin(a), Math.cos(a), sp.halfLen + pad, sp.halfWid + pad, car.y) && car.canOccupy(x, z, a)
    && !k.play.parked.some((p: any) => Math.hypot(p.x - x, p.z - z) < 4);
  const far = (x: number, z: number) => Math.hypot(x - c.x, z - c.z) > 7;
  const plan = (pad: number): [number, number, number] | null => {
    const seen = new Set<string>();
    let level: any[] = [];
    for (const g of [1, -1]) for (const st of [0, 1, -1]) level.push({ x: car.x, z: car.z, a: car.heading, g, st, first: [g, st, 0] });
    for (let n = 0; n < 9 && level.length; n++) {
      const next: any[] = [];
      while (level.length) {
        let q = level.pop();
        for (;;) {
          const key = `${Math.round((q.x - c.x) * 9)},${Math.round((q.z - c.z) * 9)},${Math.round(q.a * 25)},${q.g},${q.st}`;
          if (seen.has(key)) break;
          seen.add(key);
          if (far(q.x, q.z)) return q.first;
          for (const g of [1, -1]) for (const st of [0, 1, -1]) if (g !== q.g || st !== q.st) next.push({ ...q, g, st, first: n || q.first[2] ? q.first : [g, st, 0], turned: true });
          const d = STEP * q.g, a = q.a + (d / sp.wheelBase) * Math.tan(-sp.maxSteer * q.st), m = (a + q.a) / 2, x = q.x + Math.sin(m) * d, z = q.z + Math.cos(m) * d;
          if (!free(x, z, a, pad)) break;
          q = { ...q, x, z, a, first: q.turned ? q.first : [q.g, q.st, q.first[2] + STEP] };
        }
      }
      level = next;
    }
    return null;
  };
  k.setSimulatedDt(1 / 60);
  const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
  let parts = 0;
  const log: string[] = [];
  const near = () => (k.life?.traffic?.vehicles ?? []).filter((v: any) => Math.hypot(v.x - car.x, v.z - car.z) < 9).map((v: any) => `${v.kind}@${(v.x - car.x).toFixed(1)},${(v.z - car.z).toFixed(1)} v${(v.v ?? v.speed ?? 0).toFixed(1)}`).join(' ');
  try {
    while (!far(car.x, car.z)) {
      const p = plan(0.05) ?? plan(0.01);
      log.push(`${p ? `${p[0]}/${p[1]} ${p[2].toFixed(2)}` : 'no way'} at ${(car.x - c.x).toFixed(2)},${(car.z - c.z).toFixed(2)},${(car.heading - c.heading).toFixed(2)} [${near()}]`);
      if (!p || ++parts > 24) return { parts, why: log.join('; ') };
      const [g, st, len] = p, x0 = car.x, z0 = car.z;
      // the wheels are turned first, standing; then the part is driven at walking pace, and the car stops
      for (let i = 0; i < 40; i++) { k.input.touchX = st || 1e-4; k.input.touchY = 0; await frame(); }
      let push = 0.35;
      for (let i = 0; i < 1200 && !far(car.x, car.z); i++) {
        const left = len - Math.hypot(car.x - x0, car.z - z0);
        if (left <= 0.02 + Math.abs(car.vf) * 0.05 || (i > 150 && Math.abs(car.vf) < 0.02)) break;
        const want = Math.min(0.9, 0.25 + left);
        k.input.touchX = st || 1e-4; // (more throttle while it does not pick up: off the carriageway a light one does not move a car)
        push = car.vf * g < want * 0.5 ? Math.min(1, push + 0.01) : 0.35;
        k.input.touchY = car.vf * g < want ? push * g : 0;
        await frame();
      }
      for (let i = 0; i < 60 && Math.abs(car.vf) > 0.02; i++) { k.input.touchX = st || 1e-4; k.input.touchY = Math.abs(car.vf) > 0.3 ? -0.7 * Math.sign(car.vf) : 0; await frame(); }
    }
    return { parts, why: '' };
  } finally { k.input.touchX = k.input.touchY = 0; k.setSimulatedDt(0); }
}, c);
const shot = async (page: Page, name: string) => { if (process.env.K3D_SHOTS) {
  await frames(page, 20);
  await page.screenshot({ path: `${process.env.K3D_SHOTS}/takecars-${name}.png` });
} };

for (const quality of ['high', 'low'] as const) test(`a car is taken and driven away in every hand-built street (${quality})`, async ({ page }) => {
  test.setTimeout(600_000);
  const issues = watch(page);
  await openWith(page, { 'k3d.save2': save2With(500), 'k3d.quality': quality });
  await startAtCar(page);
  await page.waitForFunction(() => (window as any).__k3d.play.kerbCars.length > 0);
  const gone: Spot[] = [];
  for (const [name, prefix, at, label, here] of PLACES) {
    await loadAt(page, at[0], at[1]);
    await page.waitForFunction((p) => (window as any).__k3d.play.kerbCars.some((c: any) => c.key.startsWith(p)) && (window as any).__k3d.world.chunks.progress() >= 0.999, prefix, { timeout: 60_000 });
    let done = false;
    const skipped: string[] = [], cars = (await listed(page, prefix)).filter(here ?? (() => true)).sort((a, b) => Math.hypot(a.x - at[0], a.z - at[1]) - Math.hypot(b.x - at[0], b.z - at[1]));
    for (const c of cars) {
      // (not beside one that was taken and had no way forward: the player's own vehicle comes first)
      if (gone.some((g) => Math.hypot(g.x - c.x, g.z - c.z) < 9) || !(await standBeside(page, c))) { skipped.push(`${c.key} no standing room`); continue; }
      const pose = await k3d(page, (k) => ({ x: k.player.position.x, z: k.player.position.z, heading: k.player.heading, yaw: k.tpc.yaw }));
      await page.waitForFunction((key) => (window as any).__k3d.play.near?.key === key, c.key, { timeout: 5_000 });
      await expect(page.locator('#car-prompt')).toContainText('Hire this');
      expect(await drawnAt(page, c), `${name}: drawn before`).toBeGreaterThan(60);
      if (prefix !== 'street:temple') expect(await walled(page, c), `${name}: a wall before`).toBe(true);
      const tag = `${quality}-${label}`;
      await shot(page, `${tag}-1-before`);
      const money = await k3d(page, (k) => k.play.money);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => (window as any).__k3d.driving.active);
      const got = await k3d(page, (k) => ({ kind: k.driving.kind, paint: k.driving.paint, hire: k.play.book.hire?.kind, money: k.play.money, x: k.driving.car.x, z: k.driving.car.z }));
      expect(got).toMatchObject({ kind: c.drive, paint: c.paint, hire: c.drive });
      expect(money - got.money, `${name}: the fee of a ${c.drive}`).toBeCloseTo(unlockFee(c.drive), 5);
      expect(Math.hypot(got.x - c.x, got.z - c.z)).toBeLessThan(0.3);
      expect(await drawnAt(page, c), `${name}: its picture is gone`).toBe(0);
      expect(await walled(page, c), `${name}: its wall is gone`).toBe(false);
      gone.push(c);
      // (what a knock came from: told apart in the message)
      const damage = await k3d(page, (k) => {
        const hit = Object.getPrototypeOf(k.play).hit, c = k.driving.car;
        const t = k.life.traffic; // (this driver does not look: a passing car ran into it one time in four)
        t.close('takecars', Array.from({ length: t.g.edgeCount }, (_, e) => e));
        k.knocks = [];
        k.play.hit = function (speed: number, v: any, p: any) { if (speed >= 1.5) k.knocks.push(`${v ? `traffic ${v.kind} at ${v.v.toFixed(1)} m/s` : p ? `parked ${p.key}` : 'a wall'}, ${speed.toFixed(1)} m/s, own ${c.vf.toFixed(1)}`); hit.call(this, speed, v, p); };
        return k.driving.damage;
      }), out = await pullOut(page, c), s = await carState(page);
      expect(out.why, `${name}: ${c.key} drives out of its place`).toBe('');
      console.log(`${name}: ${c.key} (${c.drive}) out in ${out.parts} moves`);
      expect(Math.hypot(s.x - c.x, s.z - c.z), `${name}: driven away`).toBeGreaterThan(6.9);
      expect(s.inBuilding || s.inWater).toBe(false);
      expect(await k3d(page, (k) => k.driving.damage), `${name}: out without a knock (${await k3d(page, (k) => k.knocks.join('; '))})`).toBe(damage);
      await k3d(page, (k) => { k.driving.car.vf = 0; k.driving.car.vl = 0; k.driving.exit(k.player, true); k.life.traffic.open('takecars'); });
      await page.evaluate((p) => { const k = (window as any).__k3d; k.player.teleport(p.x, p.z); k.player.heading = p.heading; k.tpc.yaw = p.yaw; k.tpc.snap(); }, pose);
      await shot(page, `${tag}-2-after`);
      expect(await drawnAt(page, c)).toBe(0);
      if (skipped.length) console.log(`${name}: ${skipped.join(', ')}`);
      done = true;
      break;
    }
    expect(done, `${name}: a car was driven out (${skipped.join(', ')})`).toBe(true);
  }
  // away until the streets are unloaded, and back: they stay gone, and nothing else stands in their places
  await loadAt(page, 2600, 300);
  await page.waitForFunction(() => !(window as any).__k3d.world.chunks.dataAt(0, -1), null, { timeout: 60_000 });
  for (const c of gone) {
    await loadAt(page, c.x + 3, c.z);
    await page.waitForFunction(() => (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 60_000 });
    await frames(page, 90);
    expect(await drawnAt(page, c), `${c.key} after coming back`).toBe(0);
    expect(await k3d(page, (k) => k.play.kerbCars.map((q: any) => q.key))).not.toContain(c.key);
    expect(await page.evaluate((c) => (window as any).__k3d.play.parked.filter((q: any) => q.key && Math.hypot(q.x - c.x, q.z - c.z) < 1.5).length, c)).toBe(0);
  }
  // the section is built again for another preset
  await page.evaluate((q) => document.querySelector<HTMLElement>(`#quality-seg [data-q=${q}]`)!.click(), quality === 'low' ? 'high' : 'low');
  await k3d(page, (k) => k.v5.setRealAssets(k.v5.scene.realAssets));
  await frames(page, 30);
  for (const c of gone.filter((c) => /china|carpenter|temple/.test(c.key))) expect(await drawnAt(page, c), `${c.key} after a rebuild`).toBe(0);
  expect(issues.errors).toEqual([]);
});

test('the traffic does not touch the cars that stand there', async ({ page }) => {
  test.setTimeout(300_000);
  await openWith(page, { 'k3d.save2': save2With(500) });
  await startAtCar(page);
  // (Jalan China is closed to it; a lane of Carpenter Street has its cars in bays)
  for (const [name, x, z] of [['Jalan Main Bazaar', 250, -50], ['Jalan Gambier', -90, -207]] as const) {
    await loadAt(page, x, z);
    await page.waitForFunction(() => (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 60_000 });
    const rows = await page.evaluate(async () => {
      const k = (window as any).__k3d, out: [number, number, number, number, number, any][] = [];
      k.setSimulatedDt(1 / 30);
      for (let i = 0; i < 1200; i++) {
        await new Promise<void>((r) => requestAnimationFrame(() => r()));
        for (const v of k.life.traffic.vehicles) for (const c of k.world.streetCars.list) if (Math.abs(v.x - c.x) < 6 && Math.abs(v.z - c.z) < 6) out.push([v.id, v.kind, v.x, v.z, v.heading, c.key]);
      }
      k.setSimulatedDt(0);
      return { out, cars: k.world.streetCars.list.map((c: any) => ({ key: c.key, x: c.x, z: c.z, heading: c.heading, half: c.half, hw: c.hw })) };
    });
    const touched = new Set<string>(), passed = new Set(rows.out.map((r) => r[0])), cars = new Map<string, any>(rows.cars.map((c: any) => [c.key, c]));
    for (const [id, kind, vx, vz, heading, key] of rows.out) {
      const o = boxOverlap({ x: vx, z: vz, heading, ...SIZE[kind] }, cars.get(key));
      if (o && o.depth > 0.03) touched.add(`${id} (kind ${kind}) ${key} ${o.depth.toFixed(1)} m`);
    }
    console.log(`${name}: ${passed.size} vehicles passed`);
    expect([...touched], name).toEqual([]);
    expect(passed.size, name).toBeGreaterThan(5);
  }
});

test('a saved vehicle standing in a taken car\'s place finds that place free after a reload', async ({ page }) => {
  await openWith(page, { 'k3d.save2': save2With(500) });
  await startAtCar(page);
  await page.waitForFunction(() => (window as any).__k3d.play.kerbCars.length > 0);
  const c = (await listed(page, 'street:china'))[3];
  expect(await standBeside(page, c)).toBe(true);
  await page.waitForFunction((key) => (window as any).__k3d.play.near?.key === key, c.key);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window as any).__k3d.driving.active);
  await page.keyboard.press('KeyE'); // got out again where it stands: this saves
  await page.waitForFunction(() => !(window as any).__k3d.driving.active);
  await page.reload();
  await start(page, { navigate: false });
  await page.waitForFunction(() => (window as any).__k3d.driving.placed);
  const at = await carState(page);
  expect(Math.hypot(at.x - c.x, at.z - c.z)).toBeLessThan(0.3);
  expect(at.inBuilding).toBe(false);
  expect(await drawnAt(page, c)).toBe(0);
  expect((await listed(page, 'street:china')).length).toBe(18);
});

test('in the five-foot way behind the row E still belongs to the shop; with ?takecars=0 no such car can be taken', async ({ page }) => {
  await openWith(page, { 'k3d.save2': save2With(500) });
  await startAtCar(page);
  await page.waitForFunction(() => (window as any).__k3d.play.kerbCars.length > 0);
  // 1 m behind the frontage, level with a car: past its kerb side, the frontage line and the columns
  const c = (await listed(page, 'street:china')).find((q) => q.key === 'street:china:12')!;
  const inside = await page.evaluate((c) => {
    const k = (window as any).__k3d, col = k.world.collision;
    for (const side of [1, -1]) {
      const x = c.x + Math.cos(c.heading) * (c.hw + 2) * side, z = c.z - Math.sin(c.heading) * (c.hw + 2) * side;
      if (!col.extraFloors.some((f: any) => x > f.minX && x < f.maxX && z > f.minZ && z < f.maxZ)) continue;
      k.player.teleport(x, z); k.tpc.snap(); return true;
    }
    return false;
  }, c);
  expect(inside).toBe(true);
  await frames(page, 30);
  expect(await k3d(page, (k) => k.play.near)).toBeNull();
  await openWith(page, {}, './?takecars=0');
  await startAtCar(page);
  expect(await k3d(page, (k) => k.world.streetCars)).toBeNull();
  await standBeside(page, c);
  await frames(page, 30);
  expect(await k3d(page, (k) => [k.play.near, k.play.kerbCars.length])).toEqual([null, 0]);
  expect(await walled(page, c)).toBe(true);
});
