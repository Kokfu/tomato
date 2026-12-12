// Street fix round 2: contact sheets of a survey: game | photograph for every view of a photo map, two pairs to a row,
// ten pairs to a sheet (small enough to read at a glance). For choosing the next place, not for the record.
// Usage: node tools/dev/street-fix/survey-sheet.mts <shotsDir> <photo-map.json> <outDir> [--cell=256] [--per=10]
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';

const [shots, mapFile, outDir, ...rest] = process.argv.slice(2);
const opt = (k: string, d: string) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const cell = +opt('cell', '256'), per = +opt('per', '10'), h = Math.round((cell * 3) / 4);
const map = JSON.parse(readFileSync(mapFile, 'utf8')) as Record<string, string | null>;
mkdirSync(outDir, { recursive: true });
const img = (f: string | null) => f && existsSync(f)
  ? `<img style="width:${cell}px;height:${h}px;object-fit:cover;display:block" src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}">`
  : `<div style="width:${cell}px;height:${h}px;background:#222"></div>`;
const names = Object.keys(map).filter((n) => existsSync(`${shots}/${n}.jpg`));
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: cell * 4 + 6, height: 400 } });
for (let s = 0; s * per < names.length; s++) {
  const part = names.slice(s * per, (s + 1) * per);
  const html = `<body style="margin:0;background:#111;font:12px sans-serif;color:#fff"><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;width:${cell * 4 + 6}px">${part.map((n) => `<figure style="margin:0"><figcaption style="padding:2px 4px">${n}</figcaption><div style="display:flex">${img(`${shots}/${n}.jpg`)}${img(map[n])}</div></figure>`).join('')}</div></body>`;
  await page.setContent(html);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${outDir}/survey-${s + 1}.jpg`, type: 'jpeg', quality: 74, fullPage: true });
  console.log(`${outDir}/survey-${s + 1}.jpg: ${part[0]} .. ${part[part.length - 1]}`);
}
await browser.close();
