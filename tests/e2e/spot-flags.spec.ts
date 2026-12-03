// "Flag this spot": flag in fly mode and on foot, reload, see both in the list, send them to the project (a temporary
// folder: playwright.config.ts sets K3D_FLAGS_DIR), go to one, clear. Typing a note must not move or toggle anything.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { watch, start, state, frames, waitChunks } from './helpers.ts';

const flyPose = (page: Page) => page.evaluate(() => {
  const f = (window as any).__k3d.fly;
  return { active: f.active as boolean, x: f.position.x as number, y: f.position.y as number, z: f.position.z as number, yaw: f.yaw as number, pitch: f.pitch as number };
});
const spots = (page: Page) => page.evaluate(() => {
  const s = (window as any).__k3d.spots;
  return { flags: s.flags.map((f: any) => ({ note: f.note, category: f.category, mode: f.mode, x: f.view.x, y: f.view.y, z: f.view.z, link: f.link })) as { note: string; category: string; mode: string; x: number; y: number; z: number; link: string }[] };
});
/** How different the pixels of a picture are: a black or empty capture gives (almost) zero. */
const pictureStats = (page: Page, src: string) => page.evaluate(async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let sum = 0, sq = 0;
  const n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += v; sq += v * v; }
  return { width: img.width, height: img.height, spread: Math.sqrt(sq / n - (sum / n) ** 2) };
}, src);

test('flag two spots, reload, send both to the project, go there, clear', async ({ page }, info) => {
  const issues = watch(page);
  await start(page);
  await waitChunks(page);
  await page.evaluate(() => (window as any).__k3d.setSimulatedDt(1 / 60));

  // 1. In fly mode: F, a note full of game keys, Enter.
  await page.keyboard.press('KeyP');
  await expect(page.locator('#help')).toContainText('flag spot');
  await page.evaluate(() => { const f = (window as any).__k3d.fly; f.position.y += 14; f.pitch = -0.25; f.yaw = 0.6; });
  await frames(page, 5);
  const posed = await flyPose(page);
  await page.keyboard.press('KeyF');
  const note = page.locator('#spot-note-text');
  await expect(note).toBeFocused();
  const text = 'wasd keys: mpv e r l t 1 2 3 [ ] - three storeys, not two';
  await page.keyboard.type(text, { delay: 15 });
  await frames(page, 10);
  await expect(note).toHaveValue(text);
  await expect(page.locator('#fullmap')).toBeHidden();
  await expect(page.locator('#pause')).toBeHidden();
  await expect(page.locator('#phone')).toBeHidden();
  const still = await flyPose(page);
  expect(still).toEqual(posed);
  await page.keyboard.press('Enter');
  await expect(page.locator('#spot-flags')).toBeHidden();
  await expect(page.locator('#op-flags')).toContainText('· 1');

  // 2. Esc cancels (and opens no pause menu).
  await page.locator('#op-flag').click();
  await expect(note).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#spot-flags')).toBeHidden();
  await expect(page.locator('#pause')).toBeHidden();
  expect((await spots(page)).flags).toHaveLength(1);

  // 3. On foot: F, the Road category, a note, Save. The character does not walk while the note is typed.
  await page.keyboard.press('KeyP');
  await waitChunks(page);
  await frames(page, 30);
  const stood = await state(page);
  await page.keyboard.press('KeyF');
  await expect(note).toBeFocused();
  await page.locator('#spot-flags [data-category="road"]').click();
  await expect(note).toBeFocused();
  await page.keyboard.down('KeyW');
  await frames(page, 30);
  await page.keyboard.up('KeyW');
  await note.fill('kerb in the wrong place');
  const after = await state(page);
  expect(Math.hypot(after.x - stood.x, after.z - stood.z)).toBeLessThan(0.01);
  await page.locator('#spot-save').click();
  await expect(page.locator('#spot-flags')).toBeHidden();
  const saved = await spots(page);
  expect(saved.flags.map((f) => [f.note, f.category, f.mode])).toEqual([[text, 'building', 'fly'], ['kerb in the wrong place', 'road', 'walk']]);
  expect(saved.flags[0].x).toBeCloseTo(posed.x, 2);
  expect(saved.flags[0].y).toBeCloseTo(posed.y, 2);
  expect(saved.flags[0].z).toBeCloseTo(posed.z, 2);
  expect(saved.flags[0].link).toContain('?view=');

  // The game runs again.
  await page.evaluate(() => { (window as any).__k3d.tpc.yaw = Math.PI / 2; });
  await page.keyboard.down('KeyW');
  await frames(page, 60);
  await page.keyboard.up('KeyW');
  const walked = await state(page);
  expect(Math.hypot(walked.x - after.x, walked.z - after.z)).toBeGreaterThan(0.5);

  // 4. Reload: both are there, with real pictures.
  await page.reload();
  await start(page, { navigate: false });
  await waitChunks(page);
  await page.keyboard.press('KeyL');
  const items = page.locator('#spot-flags .spot-item');
  await expect(items).toHaveCount(2);
  await expect(page.locator('#spot-count')).toContainText('2 (2 to send)');
  await expect(items.nth(0).locator('.spot-note-edit')).toHaveValue(text);
  await expect(items.nth(1).locator('select')).toHaveValue('road');
  for (const i of [0, 1]) {
    const p = await pictureStats(page, await items.nth(i).locator('img').getAttribute('src') as string);
    expect(p.width).toBe(480);
    expect(p.height).toBe(270);
    expect(p.spread).toBeGreaterThan(8);
  }
  // Edit a note in the list.
  await items.nth(1).locator('.spot-note-edit').fill('kerb 2 m too far out');
  await items.nth(1).locator('.spot-note-edit').press('Enter');
  await page.screenshot({ path: info.outputPath('list-panel.png') });

  // 5. Send: files in the temporary folder.
  const response = page.waitForResponse((r) => r.url().endsWith('/__flags'));
  await page.locator('#spot-send').click();
  const body = await (await response).json() as { dir: string; folder: string; count: number };
  expect(body.count).toBe(2);
  expect(body.dir.toLowerCase().startsWith(join(tmpdir(), 'k3d-e2e-flags-').toLowerCase())).toBe(true);
  await expect(page.locator('#spot-status')).toContainText('Sent 2 to ');
  await expect(page.locator('#spot-count')).toContainText('2 (0 to send)');
  const sent = JSON.parse(readFileSync(join(body.dir, 'flags.json'), 'utf8'));
  expect(sent.flags.map((f: any) => [f.number, f.note, f.category, f.image])).toEqual([[1, text, 'building', '01.jpg'], [2, 'kerb 2 m too far out', 'road', '02.jpg']]);
  for (const f of ['01.jpg', '02.jpg', 'README.md', 'points.json']) expect(existsSync(join(body.dir, f)), f).toBe(true);
  expect(readFileSync(join(body.dir, '01.jpg')).subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
  expect(readFileSync(join(body.dir, 'README.md'), 'utf8')).toContain('kerb 2 m too far out');
  rmSync(body.dir, { recursive: true, force: true });

  // 6. The fallbacks: one HTML file, and text on the clipboard.
  const download = page.waitForEvent('download');
  await page.locator('#spot-download').click();
  const file = info.outputPath('flags.html');
  await (await download).saveAs(file);
  const html = readFileSync(file, 'utf8');
  expect(html).toContain('data:image/jpeg;base64,');
  expect(html).toContain('kerb 2 m too far out');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#spot-copy').click();
  await expect(page.locator('#spot-status')).toContainText('Copied 2');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('Kuching 3D: 2 flagged spots');
  expect(copied).toContain('?view=');

  // 7. Go there: the fly camera is at the first flag's pose.
  await items.nth(0).locator('.spot-go').click();
  await expect(page.locator('#spot-flags')).toBeHidden();
  const there = await flyPose(page);
  expect(there.active).toBe(true);
  expect(there.x).toBeCloseTo(posed.x, 2);
  expect(there.z).toBeCloseTo(posed.z, 2);
  expect(there.pitch).toBeCloseTo(posed.pitch, 3);

  // 8. Delete one (two clicks), then clear the sent ones; the empty list survives a reload.
  await page.locator('#op-flags').click();
  await items.nth(0).locator('.spot-delete').click();
  await expect(items).toHaveCount(2);
  await items.nth(0).locator('.spot-delete').click();
  await expect(items).toHaveCount(1);
  await page.locator('#spot-clear-sent').click();
  await expect(items).toHaveCount(0);
  await page.keyboard.press('KeyL');
  await expect(page.locator('#spot-flags')).toBeHidden();
  await page.reload();
  await start(page, { navigate: false });
  await page.keyboard.press('KeyL');
  await expect(page.locator('#spot-flags .spot-empty')).toBeVisible();
  expect(issues.errors).toEqual([]);
});
