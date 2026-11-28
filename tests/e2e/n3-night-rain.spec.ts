// N3-M3: night and rain done properly. Lamps, lit shops and headlights light the scene at night through a handful of
// shader uniforms; a roof mask keeps rain off under the India Street canopy and the five-foot ways. None of it may
// compile a shader program when night falls or rain starts (a stall on a phone), and `?nightlight=0` is night 2.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch, start, frames, waitChunks } from './helpers.ts';

const k3d = <T>(page: Page, fn: (k: any) => T): Promise<T> => page.evaluate(`(${fn.toString()})(window.__k3d)`) as Promise<T>;
const state = (page: Page) => k3d(page, (k) => ({
  programs: k.renderer.info.programs.length, lit: k.world.nightLights?.lit ?? null, gathered: k.world.nightLights?.gathered ?? null,
  mask: k.roofMask?.state ?? null, renders: k.roofMask?.renders ?? null, pools: k.world.materials.pools.visible, dark: k.world.dark,
}));
const lookRound = (page: Page) => page.evaluate(() => new Promise<void>((resolve) => {
  const k = (window as any).__k3d, y0 = k.tpc.yaw;
  let i = 0;
  const tick = () => { k.tpc.yaw = y0 + (i / 60) * Math.PI * 2; if (++i > 60) resolve(); else requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}));

test.describe('N3-M3 night and rain', () => {
  test('lamps, shops and headlights light the street at night; rain is kept off under roofs; no program is compiled', async ({ page }) => {
    const issues = watch(page);
    await start(page);
    await waitChunks(page);
    await frames(page, 30);
    // India Street: shophouse rows with five-foot ways on both sides under the canopy (tour view 04)
    await k3d(page, (k) => { k.player.teleport(-134.1, -110.1); k.tpc.yaw = -0.219; });
    await waitChunks(page);
    await frames(page, 30);
    const day = await state(page);
    expect(day.lit!.total).toBe(0); // by day every light slot is empty
    expect(day.mask!.on).toBe(false); // and the mask is off in dry weather
    expect(day.pools).toBe(false);

    await k3d(page, (k) => k.setTime('night'));
    await frames(page, 40); // (the lights are gathered twice a second)
    await lookRound(page);
    const night = await state(page);
    expect(night.gathered!).toBeGreaterThan(20);
    expect(night.lit!.shops).toBeGreaterThan(0);
    expect(night.lit!.total).toBeLessThanOrEqual(8);
    expect(night.pools).toBe(true);
    expect(night.programs).toBe(day.programs);

    // the player's car at night: its own headlights take the first slot
    await k3d(page, (k) => { k.driving.adopt(-134.1, -110.1, Math.PI); k.driving.enter(k.player); });
    await frames(page, 10);
    const car = await state(page);
    expect(car.lit!.heads).toBeGreaterThanOrEqual(1);
    expect(car.programs).toBe(day.programs);
    await k3d(page, (k) => k.driving.exit(k.player, true));

    // rain: the mask is drawn round the camera, not every frame, and compiles nothing new
    await k3d(page, (k) => k.setRain('on', 1));
    await frames(page, 10);
    const rain = await state(page);
    expect(rain.mask!.on).toBe(true);
    expect(Math.hypot(rain.mask!.x + 134.1, rain.mask!.z + 110.1)).toBeLessThan(15);
    await lookRound(page);
    expect((await state(page)).programs).toBe(day.programs); // rain, its mask and the wet roads: no new program
    await frames(page, 60);
    const still = await state(page);
    expect(still.renders! - rain.renders!).toBeLessThanOrEqual(1); // standing still: at most one redraw (every 4 s)
    await k3d(page, (k) => k.player.teleport(-134.1, -70));
    await waitChunks(page);
    await frames(page, 5);
    const moved = await state(page);
    expect(moved.renders!).toBeGreaterThan(still.renders!);
    // (no program check after this move: looking round there compiles one shadow-pass depth program in night 2 too,
    // `?nightlight=0`; a gap in the start-up shadow warm-up, not this milestone's)

    // the Low preset (phones): a smaller mask, drawn without a WebGL error, still no new program for the lights
    const gl: string[] = [];
    page.on('console', (m) => { if (/GL_INVALID|incomplete/i.test(m.text())) gl.push(m.text()); });
    await page.evaluate(() => (document.querySelector('#quality-seg [data-q="low"]') as HTMLElement).click());
    await frames(page, 30);
    await k3d(page, (k) => k.player.teleport(-134.1, -110.1));
    await waitChunks(page);
    await frames(page, 10);
    const low = await state(page);
    expect(low.mask!.size).toBe(128);
    expect(low.mask!.on).toBe(true);
    expect(low.lit!.total).toBeLessThanOrEqual(4);
    expect(gl).toEqual([]);

    // and back to a dry day: nothing lit, the mask off
    await k3d(page, (k) => { k.setRain('off', 0); k.setTime('day'); });
    await frames(page, 10);
    const after = await state(page);
    expect(after.lit!.total).toBe(0);
    expect(after.mask!.on).toBe(false);
    expect(issues.errors).toEqual([]);
  });

  test('a rainy day: lamps glow but throw no light; ?nightlight=0 is night 2 (pools by day in rain)', async ({ page }) => {
    await start(page);
    await waitChunks(page);
    await k3d(page, (k) => { k.setTime('day'); k.setRain('on', 1); });
    await frames(page, 10);
    const on = await state(page);
    expect(on.pools).toBe(false);
    expect(on.dark).toBe(0);

    await page.goto('./?nightlight=0');
    await start(page, { navigate: false });
    await waitChunks(page);
    await k3d(page, (k) => { k.setTime('day'); k.setRain('on', 1); });
    await frames(page, 10);
    const off = await state(page);
    expect(off.lit).toBeNull();
    expect(off.mask).toBeNull();
    expect(off.pools).toBe(true);
  });
});
