// EP: do the Jobs, Vehicles and Wallet screens fit the real phone and answer a finger? Opens a production build in the
// phone's Chrome over --cdp with a player who owns a lorry and a hatchback, walks the screens by real touches
// (`adb shell input tap`, through the phone's own touch input), and records for each: did the tap arrive on the button and
// open the screen, is the panel inside the display, does anything spill sideways or get cut, are the buttons on top and
// at least 38 CSS px to a finger (the area that answers a touch, which may be larger than what is drawn).
// Without --cdp it runs in an emulated phone on this machine (a test of this script, not of a phone).
// Usage: node tools/dev/phone-ui-check.ts --dist=<build> --out=<dir> [--port=4180] [--cdp=http://localhost:9222 --adb=<serial> [--cdp-page]]
// --size=360x495: the emulated phone's page (without --cdp). ui.json keeps every button's place, to compare two builds.
// --cdp-page: use the page that is already open (an Android WebView opens no new tabs) and leave it blank at the end.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { START_PAINT } from '../../src/vehicle/VehiclePhysics.ts';
import { angleArg, browserChannel } from './browserChannel.ts';

const opt = (k: string, d = '') => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIST = resolve(opt('dist', 'dist')), OUT = opt('out', 'test-results/phone-ui'), PORT = +opt('port', '4180'), CDP = opt('cdp'), ADB = opt('adb');
if (CDP && !ADB) throw new Error('--cdp needs --adb=<serial> for the touches');
const CDP_PAGE = process.argv.includes('--cdp-page');
const SIZE = opt('size', '360x700').split('x').map(Number); // (without --cdp: the emulated phone's page)
const HOST = `localhost:${PORT}`;
const SAVE = JSON.stringify({ v: 2, money: 120, earned: 300, spent: 180, ledger: { in: { delivery: 300 }, out: {} }, jobs: { delivery: 12 }, clean: { delivery: 6 }, rating: 4.5, owned: ['lorry', 'hatch'].map((kind) => ({ id: kind, kind, paint: START_PAINT, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: null })), using: 'lorry', hire: null, home: null, day: 0, photos: [], trials: {}, fines: [], outfit: {}, walker: null });
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const server = createServer((req, res) => {
  const file = resolve(DIST, decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!file.startsWith(DIST + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(readFileSync(file));
});
await new Promise<void>((r, rej) => { server.once('error', rej); server.listen(PORT, () => r()); });
mkdirSync(OUT, { recursive: true });
const browser = CDP ? await chromium.connectOverCDP(CDP, { noDefaults: CDP_PAGE }) : await chromium.launch({ channel: browserChannel(), args: [angleArg(), '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = CDP ? browser.contexts()[0] : await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
const page = CDP_PAGE ? ctx.pages()[0] : await ctx.newPage();
const steps: any[] = [], errors: string[] = [];
let ok = true;
try {
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(([save, host]) => {
    if (location.host !== host) return;
    localStorage.removeItem('k3d.save'); localStorage.setItem('k3d.save2', save); localStorage.setItem('k3d.quality', 'low');
    if (!localStorage.getItem('k3d.character')) localStorage.setItem('k3d.character', 'man');
  }, [SAVE, HOST]);
  await page.goto(`http://${HOST}/?time=day&rain=off&hotspots=0&durian=0`);
  if (CDP && !CDP_PAGE) await page.bringToFront();
  await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 180_000 });
  await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
  await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.placed && k.life?.active; }, null, { timeout: 120_000 });
  await page.evaluate(() => {
    const k = (window as any).__k3d, s = k.driving.standSpot(); if (s) { k.player.teleport(s[0], s[1]); k.tpc.snap(); }
    (window as any).__touches = [];
    addEventListener('touchstart', (e) => { const t = e.touches[0]; (window as any).__touches.push({ x: t.clientX, y: t.clientY, id: (e.target as Element).closest?.('button')?.id ?? '' }); }, { capture: true, passive: true });
  });
  // Where the page lies on the display (address bar, status bar): one touch on a cover over the page, read back.
  let ox = 0, oy = 0, dpr = 1;
  const press = (x: number, y: number) => execFileSync('adb', ['-s', ADB, 'shell', 'input', 'tap', String(Math.round(x * dpr + ox)), String(Math.round(y * dpr + oy))]);
  if (CDP) {
    dpr = await page.evaluate(() => { const d = document.createElement('div'); d.id = 'ep-cover'; d.style.cssText = 'position:fixed;inset:0;z-index:2147483647'; document.body.append(d); return devicePixelRatio; });
    // (the display's middle, by its size override when it has one)
    const [w, h] = [...execFileSync('adb', ['-s', ADB, 'shell', 'wm', 'size']).toString().matchAll(/(\d+)x(\d+)/g)].pop()!.slice(1).map((v) => Math.round(+v / 2));
    execFileSync('adb', ['-s', ADB, 'shell', 'input', 'tap', String(w), String(h)]);
    await page.waitForFunction(() => (window as any).__touches.length > 0, null, { timeout: 10_000 });
    const t = await page.evaluate(() => { document.getElementById('ep-cover')!.remove(); return (window as any).__touches.pop(); });
    ox = w - t.x * dpr; oy = h - t.y * dpr;
  }
  const tap = async (sel: string) => {
    await page.locator(sel).first().scrollIntoViewIfNeeded({ timeout: 10_000 }); // (a low screen scrolls, as a finger would)
    const b = await page.locator(sel).first().boundingBox();
    if (!b) throw new Error(`${sel} is not on the screen`);
    const at: [number, number] = [b.x + b.width / 2, b.y + b.height / 2];
    await page.evaluate(() => { (window as any).__touches.length = 0; });
    if (CDP) press(...at); else await page.touchscreen.tap(...at);
    await page.waitForTimeout(700);
    return page.evaluate((sel) => { const t = (window as any).__touches[0]; return { arrived: !!t, on: t?.id ?? '', want: document.querySelector(sel)?.id ?? sel }; }, sel);
  };
  const step = async (name: string, sel: string, title: string) => {
    const touch = await tap(sel);
    const s = await page.evaluate(() => {
      const ph = document.getElementById('phone')!, body = ph.querySelector('.ph-body') as HTMLElement, r = ph.getBoundingClientRect(), v = body.getBoundingClientRect();
      const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.id || e.className);
      const buttons = [...ph.querySelectorAll<HTMLElement>('button')].map((e) => ({ e, r: e.getBoundingClientRect() })).filter((q) => q.r.width > 0 && q.r.top + q.r.height / 2 >= r.top && q.r.top + q.r.height / 2 <= Math.min(r.bottom, innerHeight) && (!body.contains(q.e) || (q.r.top + q.r.height / 2 >= v.top && q.r.top + q.r.height / 2 <= v.bottom)));
      // what answers a touch: from the button's middle outward, as far as the button (or its ::after) is on top
      const reach = (e: HTMLElement, b: DOMRect, dx: number, dy: number) => { let n = 0; for (; n < 60; n++) { const t = document.elementFromPoint(b.left + b.width / 2 + dx * n, b.top + b.height / 2 + dy * n); if (t !== e && !e.contains(t)) break; } return n; };
      const touchArea = (q: { e: HTMLElement; r: DOMRect }) => [q.r.width > 100 ? q.r.width : reach(q.e, q.r, 1, 0) + reach(q.e, q.r, -1, 0) - 1, reach(q.e, q.r, 0, 1) + reach(q.e, q.r, 0, -1) - 1].map(Math.round);
      return {
        buttons: buttons.map((q) => [q.e.id || q.e.className, ...[q.r.x, q.r.y, q.r.width, q.r.height].map((v) => Math.round(v * 10) / 10)]),
        shown: r.width > 0 && getComputedStyle(ph).visibility !== 'hidden', title: ph.querySelector('.ph-title')?.textContent ?? '', css: [innerWidth, innerHeight],
        inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sideways: body.scrollWidth - body.clientWidth, scrollDown: body.scrollHeight - body.clientHeight, cut,
        small: buttons.map((q) => ({ q, a: touchArea(q) })).filter((t) => Math.min(...t.a) < 38).map((t) => `${t.q.e.id || t.q.e.className} ${t.a.join('x')}`),
        covered: buttons.filter((q) => { const top = document.elementFromPoint(q.r.left + q.r.width / 2, q.r.top + q.r.height / 2); return top !== q.e && !q.e.contains(top); }).map((q) => q.e.id || q.e.className),
        highlight: [...body.querySelectorAll<HTMLElement>('.ph-row.primary .ph-sub')].map((e) => [getComputedStyle(e).color, getComputedStyle(e.closest('button')!).backgroundColor]), // (the highlighted row's description on its row)
        text: body.innerText.replace(/\s+/g, ' ').slice(0, 400),
      };
    });
    const pass = touch.arrived && s.shown && s.title === title && s.inside && s.sideways === 0 && !s.cut.length && !s.covered.length;
    ok &&= pass;
    steps.push({ name, pass, touch, ...s });
    await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 80 }).catch((e) => steps.push({ name: `${name} picture`, error: String(e).slice(0, 120) }));
    console.log(pass ? 'ok  ' : 'FAIL', name, JSON.stringify({ touch, title: s.title, inside: s.inside, sideways: s.sideways, scrollDown: s.scrollDown, cut: s.cut, small: s.small, covered: s.covered }));
  };
  const prompt = await tap('#car-prompt');
  await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.active && k.driving.kind === 'lorry'; }, null, { timeout: 10_000 });
  console.log('in the lorry by touch', JSON.stringify(prompt));
  await step('home', '#btn-phone', 'Phone');
  await step('jobs', '#ph-app-jobs', 'Jobs');
  await step('back', '#phone .ph-back', 'Phone');
  await step('jobs-2', '#ph-app-jobs', 'Jobs');
  await step('more-work', '#ph-more-work', 'More work');
  await step('freight', '#ph-freight', 'Lorry freight');
  await tap('#phone .ph-close'); await step('home-2', '#btn-phone', 'Phone');
  await step('vehicles', '#ph-garage', 'Vehicles');
  await tap('#phone .ph-close'); await step('home-3', '#btn-phone', 'Phone');
  await step('wallet', '#ph-app-wallet', 'Wallet');
} catch (e) { ok = false; console.error('check failed:', e); }
finally {
  writeFileSync(`${OUT}/ui.json`, JSON.stringify({ when: new Date().toISOString(), dist: DIST, real: !!CDP, ok, errors, steps }, null, 1));
  console.log(ok ? 'all screens ok' : 'NOT all ok', 'page errors:', errors.length);
  if (CDP_PAGE) await page.goto('about:blank').catch(() => undefined); else await page.close().catch(() => undefined);
  await browser.close();
  server.close();
  process.exit(ok ? 0 : 1);
}
