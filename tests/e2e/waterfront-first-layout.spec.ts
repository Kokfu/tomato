// Fresh contexts, default graphics and actual game input. No teleports or simulated time.
// Run only this file: tests/e2e/waterfront-first-layout.spec.ts. Screenshots use the run's output dir.
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { seedCharacter, state } from './helpers.ts';

const shot = (p: Page, info: TestInfo, name: string) =>
  p.screenshot({ path: info.outputPath(name + '.png'), scale: 'css' });

async function ready(page: Page) {
  await expect(page.locator('#btn-guided')).toBeEnabled({ timeout: 90_000 });
  await expect(page.locator('#btn-start')).toBeEnabled();
  await expect(page.locator('#btn-retry')).toBeHidden();
}

async function activate(page: Page, id: string, touch: boolean) {
  const control = page.locator(id);
  if (touch) await control.tap();
  else await control.click();
}

// Use Chromium's real touch input path: moving a mouse across the joystick doesn't exercise it.
async function touchWalk(page: Page) {
  const pad = (await page.locator('#joystick').boundingBox())!;
  const x = pad.x + pad.width / 2, y = pad.y + pad.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const start = (x: number, y: number) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  const move = (x: number, y: number) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] });
  const end = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  try {
    await start(x, y);
    await move(x, y - 54);
    await expect(page.locator('#first-walk')).toHaveAttribute('data-step', 'look', { timeout: 30_000 });
    await end();
    const row = page.viewportSize()!.height * 0.52;
    await start(112, row);
    for (let i = 1; i <= 10; i++) await move(112 + 10 * i, row);
    await end();
  } finally {
    await cdp.detach();
  }
}

test('a first-time player can find the river view with normal controls', async ({ page, hasTouch }, info) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const walk = page.locator('#first-walk');
  await page.goto('./');
  await ready(page);
  const hints = page.locator('#start').getByText(hasTouch ? /left stick/i : /WASD/).filter({ visible: true });
  await expect(hints).toHaveCount(1);
  for (const id of ['#btn-start', '#btn-guided']) await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
  await shot(page, info, 'title');
  if (hasTouch) await page.locator('#btn-guided').tap();
  else await page.locator('#btn-guided').press('Space');
  await expect(page.locator('#char-picker')).toBeVisible();
  await expect(walk).toBeHidden();
  await activate(page, '#char-picker [data-id="man"]', !!hasTouch);
  await activate(page, '#pk-confirm', !!hasTouch);
  await expect(walk).toBeVisible({ timeout: 45_000 });
  await expect(walk).toHaveAttribute('data-step', 'walk');
  await expect(page.locator('#first-walk-skip')).toBeInViewport({ ratio: 1 });
  const atStart = await state(page);
  await shot(page, info, 'walk');
  if (hasTouch) await touchWalk(page);
  else {
    await page.keyboard.down('w');
    await expect(walk).toHaveAttribute('data-step', 'look', { timeout: 30_000 });
    await page.keyboard.up('w');
    await page.mouse.move(510, 415);
    await page.mouse.down();
    await page.mouse.move(725, 415, { steps: 16 });
    await page.mouse.up();
  }
  await expect(walk).toHaveAttribute('data-step', 'done');
  await shot(page, info, 'view');
  const goal = await state(page);
  expect(Math.hypot(goal.x - atStart.x, goal.z - atStart.z)).toBeGreaterThan(5);
  expect(goal.inBuilding || goal.inWater).toBe(false);
  expect(errors).toEqual([]);
});

test('a returning player can pause, resume and leave the walk early', async ({ page, hasTouch }) => {
  await seedCharacter(page);
  await page.goto('./');
  await ready(page);
  await activate(page, '#btn-guided', !!hasTouch);
  const walk = page.locator('#first-walk');
  await expect(walk).toBeVisible();
  await activate(page, '#btn-pause', !!hasTouch);
  await expect(walk).toBeHidden();
  await activate(page, '#pause-resume', !!hasTouch);
  await expect(walk).toBeVisible();
  if (hasTouch) await page.locator('#first-walk-skip').tap();
  else await page.keyboard.press('q');
  await expect(walk).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#location')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).__k3d.input.enabled)).toBe(true);
});

test('unavailable WebGL gives a recovery action; retry can open free roam', async ({ page, hasTouch }, info) => {
  await seedCharacter(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem('webgl-test')) return;
    sessionStorage.setItem('webgl-test', 'tried');
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(this: HTMLCanvasElement, id: string, ...args: unknown[]) {
      return id.includes('webgl') ? null : Reflect.apply(get, this, [id, ...args]);
    } as typeof get;
  });
  await page.goto('./');
  await expect(page.locator('#load-text')).toContainText(/WebGL|graphics/i);
  await expect(page.locator('#btn-guided')).toBeDisabled();
  await expect(page.locator('#btn-start')).toBeDisabled();
  await expect(page.locator('#btn-retry')).toBeInViewport({ ratio: 1 });
  await shot(page, info, 'recovery');
  await activate(page, '#btn-retry', !!hasTouch);
  await ready(page);
  await activate(page, '#btn-start', !!hasTouch);
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#first-walk')).toBeHidden();
  await expect(page.locator('#location')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).__k3d.input.enabled)).toBe(true);
});
