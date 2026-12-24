// N1-M6 part B: ambient traffic and walkers. They fill the streets away from Jalan China, stand on the ground, move,
// give way to the player, and cost no shader program after they have started (none when night falls either).
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch, start, frames, waitChunks, teleport, seedCharacter } from './helpers.ts';
import { drawCheck, drawCheckAround } from './life-helpers.ts';
import type { DrawCheck } from './life-helpers.ts';

/** Everything on screen is drawn, once, with its contact shadow; nothing else is. Night adds the driving ones' headlights. */
function expectDrawn(d: DrawCheck, night = false): void {
  expect(d.missing).toEqual([]);
  expect(d.noMesh).toEqual([]);
  expect(d.stray).toBe(0);
  expect(d.shadows).toBe(d.drawn.walkers.length + d.drawn.vehicles.length + d.drawn.parked.length);
  expect(d.headlights).toBe(night ? d.drawn.vehicles.length : 0);
}
/** How many different walkers and driving vehicles the checks saw drawn. */
const seenIn = (checks: DrawCheck[]) => ({ walkers: new Set(checks.flatMap((d) => d.drawn.walkers)).size, vehicles: new Set(checks.flatMap((d) => d.drawn.vehicles)).size });

const k3d = <T>(page: Page, fn: (k: any) => T): Promise<T> => page.evaluate(`(${fn.toString()})(window.__k3d)`) as Promise<T>;
const lifeReady = (page: Page) => page.waitForFunction(() => {
  const l = (window as any).__k3d.life;
  return l && l.active && l.render.walkerTriangles > 0 && l.render.group.children.every((o: any) => o.name === 'life-headlights' || o.visible || o.count === 0);
}, null, { timeout: 30_000 });
interface Seen { id: number; kind: number; x: number; z: number; v: number; dy: number; inside: boolean; stand: boolean; arcade: boolean }
interface Snapshot { programs: number; vehicles: Seen[]; walkers: Seen[]; drawn: Record<string, number>; player: [number, number]; parked: number }
const snapshot = (page: Page): Promise<Snapshot> => k3d(page, (k) => {
  const l = k.life, c = k.world.collision;
  return {
    programs: k.renderer.info.programs.length,
    vehicles: l.traffic.vehicles.map((v: any) => ({ id: v.id, kind: v.kind, x: v.x, z: v.z, v: v.v, dy: v.y - c.groundAt(v.x, v.z, v.y + 0.5).h, inside: c.insideBuilding(v.x, v.z, v.y + 0.5, false) })),
    walkers: l.walkers.list.map((w: any) => ({ id: w.id, x: w.x, z: w.z, stand: w.stand, arcade: w.arcade, dy: w.y - c.groundAt(w.x, w.z, w.y + 0.4).h, inside: c.insideBuilding(w.x, w.z, w.y + 0.5, false) })),
    drawn: Object.fromEntries(l.render.group.children.map((o: any) => [o.name, o.visible ? o.count : 0])),
    player: [k.player.position.x, k.player.position.z],
    parked: l.parked.length, // N1-M7: parked vehicles are drawn in the same meshes and get a shadow patch each
  };
});

test.describe('N1-M6 traffic and walkers', () => {
  test('the streets of a suburb fill with vehicles and walkers; no program is compiled for them later, by day or night', async ({ page }) => {
    const issues = watch(page);
    await start(page);
    await lifeReady(page);
    await teleport(page, -1610, 1003); // Jalan Nanas Barat (tour view 11): 1.9 km from Jalan China
    await waitChunks(page);
    await frames(page, 300);
    const a = await snapshot(page);
    expect(a.vehicles.length).toBeGreaterThanOrEqual(10);
    expect(a.walkers.length).toBeGreaterThanOrEqual(12);
    for (const v of a.vehicles) { expect(Math.abs(v.dy)).toBeLessThan(0.35); expect(v.inside).toBe(false); expect(Math.hypot(v.x - a.player[0], v.z - a.player[1])).toBeLessThan(260); }
    for (const w of a.walkers) { expect(Math.abs(w.dy)).toBeLessThan(0.35); expect(w.inside).toBe(false); expect(Math.hypot(w.x - a.player[0], w.z - a.player[1])).toBeLessThan(100); }
    expect(new Set(a.vehicles.map((v) => v.kind)).size).toBeGreaterThanOrEqual(3);
    expectDrawn(await drawCheck(page)); // (no headlights by day)

    // they move
    await frames(page, 240);
    const b = await snapshot(page);
    const moved = b.vehicles.filter((v) => { const o = a.vehicles.find((q) => q.id === v.id); return o && Math.hypot(v.x - o.x, v.z - o.z) > 8; }).length;
    const walked = b.walkers.filter((w) => { const o = a.walkers.find((q) => q.id === w.id); return o && Math.hypot(w.x - o.x, w.z - o.z) > 1.5; }).length;
    expect(moved).toBeGreaterThanOrEqual(4);
    expect(walked).toBeGreaterThanOrEqual(5);
    expect(b.programs).toBe(a.programs);

    // night: lamps and headlight patches, still no new program
    await k3d(page, (k) => k.world.setTime('night'));
    await frames(page, 90);
    const n = await snapshot(page);
    expect(n.programs).toBe(a.programs);
    // looking all round, by night and by day: whatever comes on screen is drawn, and most of the neighbourhood does
    const dark = await drawCheckAround(page);
    for (const d of dark) expectDrawn(d, true);
    expect(seenIn(dark).vehicles).toBeGreaterThanOrEqual(5); // (fewer drive at night)
    await k3d(page, (k) => k.world.setTime('day'));
    await frames(page, 90);
    const light = await drawCheckAround(page);
    for (const d of light) expectDrawn(d);
    expect(seenIn(light).vehicles).toBeGreaterThanOrEqual(10);
    expect(seenIn(light).walkers).toBeGreaterThanOrEqual(12);
    expect(issues.errors).toEqual([]);
  });

  test('a vehicle stops for the player standing in the road and drives on when they step away', async ({ page }) => {
    const issues = watch(page);
    await start(page);
    await lifeReady(page);
    await teleport(page, -1610, 1003);
    await waitChunks(page);
    await frames(page, 240);
    // stand 16 m ahead of a vehicle that is driving freely on a long clear stretch
    const id = await page.evaluate(() => new Promise<number>((resolve) => {
      const k = (window as any).__k3d, t = k.life.traffic, P = { x: 0, z: 0, tx: 0, tz: 1 };
      let tries = 0;
      const tick = () => {
        const v = t.vehicles.find((q: any) => q.v > 5 && q.why === '' && q.cur.len - q.s > 45 && Math.hypot(q.x - k.player.position.x, q.z - k.player.position.z) < 150);
        if (v) { t.pathPoint(v, 16, P); k.player.teleport(P.x, P.z); return resolve(v.id); }
        if (++tries > 900) return resolve(-1);
        requestAnimationFrame(tick);
      };
      tick();
    }));
    expect(id).toBeGreaterThan(0);
    await frames(page, 240);
    const stopped = await page.evaluate((id) => {
      const k = (window as any).__k3d, v = k.life.traffic.vehicles.find((q: any) => q.id === id);
      return v ? { v: v.v, d: Math.hypot(v.x - k.player.position.x, v.z - k.player.position.z), braking: v.braking } : null;
    }, id);
    expect(stopped).not.toBeNull();
    expect(stopped!.v).toBeLessThan(0.1);
    expect(stopped!.braking).toBe(true);
    expect(stopped!.d).toBeGreaterThan(2.5);
    expect(stopped!.d).toBeLessThan(12);
    await k3d(page, (k) => k.player.teleport(k.player.position.x + 30, k.player.position.z + 30));
    await frames(page, 200);
    const after = await page.evaluate((id) => (window as any).__k3d.life.traffic.vehicles.find((q: any) => q.id === id)?.v ?? 99, id);
    expect(after).toBeGreaterThan(2);
    expect(issues.errors).toEqual([]);
  });

  test('Low preset: fewer of them, two vehicle kinds; ?life=0: none at all', async ({ page }) => {
    const issues = watch(page);
    await start(page);
    await lifeReady(page);
    await teleport(page, 1075, 239); // Jalan Padungan
    await waitChunks(page);
    await frames(page, 300);
    const medium = await snapshot(page);
    expect(medium.vehicles.length).toBeGreaterThan(10);
    // The preset changes where the player stands: what Low does not draw (saloons, SUVs, the vehicles and walkers over
    // its number) leaves the simulation at once, so nothing unseen stays on the road.
    await page.evaluate(() => (document.querySelector('#quality-seg [data-q="low"]') as HTMLElement).click());
    await page.waitForFunction(() => (window as any).__k3d.life.budget.vehicles === 8 && (window as any).__k3d.life.active, null, { timeout: 30_000 });
    const atOnce = await snapshot(page);
    expect(atOnce.vehicles.length).toBeLessThanOrEqual(8);
    expect(atOnce.walkers.length).toBeLessThanOrEqual(9);
    for (const v of atOnce.vehicles) expect([0, 3]).toContain(v.kind);
    await lifeReady(page);
    await frames(page, 300);
    const low = await snapshot(page);
    const around = await drawCheckAround(page);
    for (const d of around) expectDrawn(d);
    expect(seenIn(around).vehicles).toBeGreaterThanOrEqual(4);
    expect(seenIn(around).walkers).toBeGreaterThanOrEqual(5);
    expect(low.vehicles.length).toBeGreaterThanOrEqual(4);
    expect(low.vehicles.length).toBeLessThanOrEqual(10);
    expect(low.walkers.length).toBeLessThanOrEqual(11);
    expect(low.walkers.length).toBeGreaterThanOrEqual(5);
    for (const v of low.vehicles) expect([0, 3]).toContain(v.kind);
    // (Every kind that stands parked to be hired has a mesh on Low too: the taxi and the pickup since N1-M7, the saloon and
    // the SUV since "Street cars 4", 2fef6fd8, docs/street-cars/NOTES.md. The traffic itself is still two kinds, checked above.)
    expect(Object.keys(low.drawn).sort()).toEqual(['life-headlights', 'life-shadows', 'life-vehicles-0', 'life-vehicles-1', 'life-vehicles-2', 'life-vehicles-3', 'life-vehicles-4', 'life-vehicles-5', 'life-walkers']);
    expect(issues.errors).toEqual([]);

    await seedCharacter(page);
    await page.goto('./?life=0');
    await start(page, { navigate: false });
    await frames(page, 60);
    expect(await k3d(page, (k) => [k.life, !!k.world.scene.getObjectByName('life')])).toEqual([null, false]);
  });
});
