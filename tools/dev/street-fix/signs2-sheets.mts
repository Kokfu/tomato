// Street fix round 4 (`signs2`): blind sheets of a matrix (signs2-matrix.mts) in one browser, under the bench lock.
// Usage: node tools/dev/street-fix/signs2-sheets.mts <matrixDir> <outDir> <keyFile> <seed> [--arms=off,on]
//   One folder per half (day, night) and size (desktop, phone): <outDir>/<half>/<nn>.jpg, sides and order shuffled, half
//   of each folder's sheets with the new arm on the left. The key goes to <keyFile>, apart from the sheets.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
const [dir, out, keyFile, seedArg, ...rest] = process.argv.slice(2), LOCK = 'D:/Projects/tomato-builds/bench.lock';
const [offArm, onArm] = (rest.find((x) => x.startsWith('--arms='))?.slice(7) ?? 'off,on').split(',');
let a = +seedArg >>> 0;
const rand = (): number => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = <T,>(l: T[]): T[] => l.map((v) => [rand(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const groups = new Map<string, { set: string; view: string }[]>();
for (const set of readdirSync(dir).filter((s) => /^[dp][hl]-(day|night)$/.test(s))) {
  const g = `${set.endsWith('night') ? 'night' : 'day'}-${set[0] === 'p' ? 'phone' : 'desktop'}`;
  for (const f of readdirSync(`${dir}/${set}/${onArm}`)) if (!f.startsWith('00-') && existsSync(`${dir}/${set}/${offArm}/${f}`)) groups.set(g, [...(groups.get(g) ?? []), { set, view: f.slice(0, -4) }]);
}
const from = Date.now();
for (;;) { try { mkdirSync(LOCK); break; } catch { if (Date.now() - from > 40 * 60_000) throw new Error('lock still held'); await new Promise((r) => { setTimeout(r, 300); }); } }
writeFileSync(`${LOCK}/owner.txt`, `street-signs: blind sheets, about 1 min, ${new Date().toString()}\n`);
const key: Record<string, Record<string, { set: string; view: string; A: string; B: string }>> = {};
try {
  const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge' });
  const page = await browser.newPage();
  for (const [g, list] of groups) {
    mkdirSync(`${out}/${g}`, { recursive: true });
    key[g] = {};
    const W = g.endsWith('phone') ? 480 : 860, sides = shuffle(list.map((_, i) => i % 2 === 0));
    await page.setViewportSize({ width: 2 * W + 8, height: 400 });
    let n = 0;
    for (const s of shuffle(list)) {
      const nn = String(n + 1).padStart(2, '0'), onLeft = sides[n++], [A, B] = onLeft ? [onArm, offArm] : [offArm, onArm];
      const img = (arm: string): string => `data:image/jpeg;base64,${readFileSync(`${dir}/${s.set}/${arm}/${s.view}.jpg`).toString('base64')}`;
      await page.setContent(`<body style="margin:0;background:#000;display:flex;gap:8px">${[A, B].map((arm, i) => `<div style="position:relative"><img style="width:${W}px;display:block" src="${img(arm)}"><b style="position:absolute;left:6px;top:6px;color:#fff;background:#000;padding:0 5px;font:bold 22px sans-serif">${i ? 'B' : 'A'}</b></div>`).join('')}</body>`);
      await page.evaluate(() => Promise.all([...document.images].map((q) => q.decode())));
      await page.screenshot({ path: `${out}/${g}/${nn}.jpg`, type: 'jpeg', quality: 86, fullPage: true });
      key[g][nn] = { ...s, A, B };
    }
    console.log(g, n, 'sheets');
  }
  await browser.close();
} finally { try { unlinkSync(`${LOCK}/owner.txt`); rmdirSync(LOCK); } catch (e) { console.log('lock release:', String(e)); } }
writeFileSync(keyFile, JSON.stringify(key, null, 1));
