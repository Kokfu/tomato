// S1 (PLAN_SOUTH.md): before/after sheets of the fixed roundabouts. The shots come from tools/dev/roundabouts-s0.mts
// `shoot` (same framing as S0) run once on the S0 build (`<dir>/before`) and once on S1's (`<dir>/after`).
// Usage: node tools/dev/roundabouts-s1-sheets.mts <dir> --cells=<json file: [{ n, what }]> [--per=6] [--start=1] [--title=...]
// --start numbers the first sheet written (a later set of cells as sheet-5, ...); --title replaces the heading's first words.
// Each row: #n and what was fixed, then before / after from above, then before / after at a driver's eye.
import { chromium } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';

const [dir, ...rest] = process.argv.slice(2);
const opt = (k: string, d: string) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const cells = JSON.parse(readFileSync(opt('cells', `${dir}/cells.json`), 'utf8')) as { n: number; what: string }[];
const list = JSON.parse(readFileSync('docs/roundabouts/s0/list.json', 'utf8')) as { n: number; ids: number[]; name: string; unnamed: boolean; diamM: number }[];
const per = +opt('per', '6'), start = +opt('start', '1'), title = opt('title', 'S1 roundabouts, before / after'), cw = 400, ch = 300;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const img = (f: string, tag: string) => `<div style="position:relative">${existsSync(f) ? `<img style="width:${cw}px;height:${ch}px;display:block" src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}">` : `<div style="width:${cw}px;height:${ch}px">no shot</div>`}<span style="position:absolute;left:6px;top:4px;background:${tag === 'BEFORE' ? '#7a1f1f' : '#1f5e2a'};padding:1px 6px;font-size:14px">${tag}</span></div>`;
const pages = Math.ceil(cells.length / per);
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: cw * 4 + 6 + 8, height: 400 } });
for (let p = 0; p < pages; p++) {
  const rows = cells.slice(p * per, (p + 1) * per).map((c) => {
    const r = list.find((q) => q.n === c.n)!, nn = String(c.n).padStart(2, '0');
    const label = `<b style="font-size:22px;color:#ffd400">#${c.n}</b> <span style="color:#aaa">${esc(r.unnamed ? '(unnamed)' : r.name)} · way ${r.ids[0]} · ${r.diamM} m</span> &nbsp;${esc(c.what)}`;
    return `<figure style="margin:0 0 6px;background:#1b1b1b"><figcaption style="padding:4px 8px;line-height:26px">${label}</figcaption><div style="display:flex;gap:2px">${img(`${dir}/before/shots/${nn}-top.jpg`, 'BEFORE')}${img(`${dir}/after/shots/${nn}-top.jpg`, 'AFTER')}${img(`${dir}/before/shots/${nn}-eye.jpg`, 'BEFORE')}${img(`${dir}/after/shots/${nn}-eye.jpg`, 'AFTER')}</div></figure>`;
  }).join('');
  await page.setContent(`<body style="margin:0;padding:4px;background:#000;font:16px sans-serif;color:#fff"><div style="font-size:19px;padding:4px 8px 8px">${esc(title)}, sheet ${start + p}${start === 1 ? ` of ${pages}` : ''} · from above (north up), then a driver's eye on one approach · same camera, S0 build vs S1 build</div>${rows}</body>`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/sheet-${start + p}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
  console.log(`sheet-${start + p}.jpg`);
}
await browser.close();
