// Street fix round 4, item 6 (trees): what a frame costs the graphics chip at given cameras, old against new.
// Both versions stand open side by side at the same camera, their loops held. Each in turn (a b b a ...) then draws its
// own frame many times back to back and waits for the last one (a pixel read back, as drive-bench.ts `--gpu` does): the
// chip is busy the whole time, so its clock does not wander, and a pair is a second or two apart. Timing single frames of
// a running game did not work for this: one version's own runs lay 20 to 40 % apart.
// Usage: node tools/dev/street-fix/tree-gpu.mts <base url> <views.json> <low|medium|high> "<query a>" "<query b>" [pairs=8] [res=2] [size=1280x720]
//   res: the pixel ratio is multiplied by this, so that shading weighs more. Life is off, the hour and the weather fixed.
// The whole is done twice with the two windows' places swapped, and the two results averaged: the same version against
// itself read 5 to 7 % quicker in the second window.
// Other work on the chip can only slow a burst down: where medians and fastest bursts disagree, or a place takes far
// longer than in another run, the run was disturbed and is to be repeated.
//   Give the same query twice to see the noise. The result includes the processor's share of drawing, the same for both.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import type { Page } from '@playwright/test';
import { angleArg, browserChannel } from '../browserChannel.ts';

const [base, viewsFile, quality, qa, qb, pairs = '8', res = '2', size = '1280x720'] = process.argv.slice(2);
const views = (JSON.parse(readFileSync(viewsFile, 'utf8')) as { name: string; cam: Record<string, number> }[]).filter((v) => v.cam && v.name !== '00-warm');
const [w, h] = size.split('x').map(Number);
const browser = await chromium.launch({ channel: browserChannel(), args: [angleArg(), '--enable-gpu', '--ignore-gpu-blocklist'] });
const med = (a: number[]): number => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
async function open(query: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }), page = await ctx.newPage();
  await ctx.addInitScript((q) => { try { localStorage.setItem('k3d.character', 'man'); localStorage.setItem('k3d.quality', q); } catch { /* ignore */ } }, quality);
  await page.goto(`${base}/?life=0&adapt=0&time=day&rain=off${query}`);
  await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 90000 });
  await page.click('#btn-start');
  await page.evaluate((q) => (document.querySelector(`#quality-seg [data-q="${q}"]`) as HTMLElement | null)?.click(), quality);
  await page.evaluate((f) => {
    const k = (window as any).__k3d, r = k.renderer, gl = r.getContext(), px = new Uint8Array(4);
    const set = r.setPixelRatio.bind(r); r.setPixelRatio = (p: number) => set(p * f); window.dispatchEvent(new Event('resize'));
    const owner = k.v5?.pipeline ?? r, draw = owner.render, T: any = (window as any).__tree = { hold: false, args: null };
    let inside = false;
    owner.render = function (...a: any[]) { if (inside) return draw.apply(this, a); if (T.hold) return undefined; T.args = a; inside = true; try { return draw.apply(this, a); } finally { inside = false; } };
    const sync = (): void => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    // n frames back to back (the sun's shadow map in every one), ms a frame
    T.burst = (n: number): number => {
      inside = true;
      try { sync(); const t = performance.now(); for (let i = 0; i < n; i++) { r.shadowMap.needsUpdate = true; draw.apply(owner, T.args); } sync(); return (performance.now() - t) / n; } finally { inside = false; }
    };
  }, +res);
  return page;
}
async function stand(page: Page, v: { name: string; cam: Record<string, number> }): Promise<{ calls: number; tris: number }> {
  await page.evaluate(() => { (window as any).__tree.hold = false; });
  await page.evaluate((v) => { const k = (window as any).__k3d, c = v.cam; if (k.driving.active) k.driving.exit(k.player, true); k.fly.applyView({ name: v.name, x: c.x, y: k.world.height.sample(c.x, c.z) + c.eye, z: c.z, lat: 0, lon: 0, yaw: c.yaw, pitch: c.pitch, fov: c.fov }); }, v as any);
  await page.waitForTimeout(500);
  await page.waitForFunction(() => (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 60000 }).catch(() => console.log('  chunk timeout', v.name));
  await page.evaluate((c) => { const k = (window as any).__k3d; k.fly.position.y = k.world.collision.groundAt(c.x, c.z, k.world.height.sample(c.x, c.z) + 0.5).h + c.eye; }, v.cam);
  // settled: the same triangle count three looks in a row (chunks and shadow maps still come in after `progress`)
  for (let same = 0, was = -1, n = 0; same < 3 && n < 40; n++) { await page.waitForTimeout(400); const t = await page.evaluate(() => (window as any).__k3d.renderer.info.render.triangles); same = Math.abs(t - was) <= was * 0.002 ? same + 1 : 0; was = t; }
  return page.evaluate(() => { const i = (window as any).__k3d.renderer.info.render; (window as any).__tree.hold = true; return { calls: i.calls, tris: i.triangles }; });
}
interface Row { a: number; b: number; fa: number; fb: number; d: number[]; ia: { calls: number; tris: number }; ib: { calls: number; tris: number } }
const rounds: Row[][] = [];
for (const swapped of [false, true]) {
const first = await open(swapped ? qb : qa), second = await open(swapped ? qa : qb), A = swapped ? second : first, B = swapped ? first : second, rows: Row[] = [];
for (const v of views) {
  const ia = await stand(A, v), ib = await stand(B, v);
  const burst = async (p: Page, n: number): Promise<number> => { await p.bringToFront(); return p.evaluate((n) => (window as any).__tree.burst(n), n); };
  const n = Math.max(20, Math.min(200, Math.round(500 / await burst(A, 20)))); await burst(B, 20);
  const a: number[] = [], b: number[] = [];
  for (let i = 0; i < +pairs; i++) for (const s of i % 2 ? ['b', 'a'] : ['a', 'b']) (s === 'a' ? a : b).push(await burst(s === 'a' ? A : B, n));
  const d = a.map((x, i) => (b[i] / x - 1) * 100);
  rows.push({ a: med(a), b: med(b), fa: Math.min(...a), fb: Math.min(...b), d, ia, ib });
}
rounds.push(rows); await A.context().close(); await B.context().close();
}
console.log(`${quality}, ${size} x${res}, 2 x ${pairs} pairs, windows swapped between; ms a frame: a "${qa}" | b "${qb}"`);
const rel: number[] = [], fast: number[] = [];
views.forEach((v, i) => {
  const [p, s] = rounds.map((r) => r[i]), m = (med(p.d) + med(s.d)) / 2, f = ((p.fb + s.fb) / (p.fa + s.fa) - 1) * 100; rel.push(m); fast.push(f);
  console.log(`${v.name.padEnd(22)} ${((p.a + s.a) / 2).toFixed(2)} | ${((p.b + s.b) / 2).toFixed(2)} | ${m >= 0 ? '+' : ''}${m.toFixed(1)} % (b in the second window ${med(p.d).toFixed(1)}, in the first ${med(s.d).toFixed(1)}; fastest bursts ${((p.fa + s.fa) / 2).toFixed(2)} | ${((p.fb + s.fb) / 2).toFixed(2)}, ${f >= 0 ? '+' : ''}${f.toFixed(1)} %) | calls ${p.ia.calls} ${p.ib.calls} | ktris ${(p.ia.tris / 1e3).toFixed(0)} ${(p.ib.tris / 1e3).toFixed(0)}`);
});
const mean = (x: number[]): string => (x.reduce((s, y) => s + y, 0) / x.length).toFixed(1);
console.log(`mean of the views      ${mean(rel)} %, of the fastest bursts ${mean(fast)} %`);
await browser.close();
