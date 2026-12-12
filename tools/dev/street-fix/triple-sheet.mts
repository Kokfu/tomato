// Street fix: before | after | reference photograph, one strip per camera, and one sheet of all the strips.
// Usage: node tools/dev/street-fix/triple-sheet.mts <beforeDir> <afterDir> <outDir> <map.json> [--cell=440] [--sheet=pairs.jpg]
//   map.json: { "<view name>": "<path of the reference photograph>" | null }   (null: no photograph, two cells)
// Writes <outDir>/<view>.jpg for every view in the map and <outDir>/<sheet> with all of them.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';

const [before, after, outDir, mapFile, ...rest] = process.argv.slice(2);
const opt = (k: string, d: string) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const cell = +opt('cell', '440'), sheet = opt('sheet', 'pairs.jpg');
const map = JSON.parse(readFileSync(mapFile, 'utf8')) as Record<string, string | null>;
mkdirSync(outDir, { recursive: true });
const h = Math.round((cell * 3) / 4);
const img = (f: string, label: string) => existsSync(f)
  ? `<div style="position:relative;width:${cell}px;height:${h}px;background:#000"><img style="width:${cell}px;height:${h}px;object-fit:cover;display:block" src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}"><span style="position:absolute;left:4px;top:3px;background:#000a;padding:1px 6px">${label}</span></div>`
  : `<div style="width:${cell}px;height:${h}px;background:#222;display:flex;align-items:center;justify-content:center">${label}: none</div>`;
const strip = (name: string) => `<figure id="f-${name}" style="margin:0;display:inline-block"><figcaption style="padding:3px 6px">${name}</figcaption><div style="display:flex;gap:3px">${img(`${before}/${name}.jpg`, 'before')}${img(`${after}/${name}.jpg`, 'after')}${map[name] ? img(map[name]!, 'photo') : ''}</div></figure>`;
const names = Object.keys(map).filter((n) => existsSync(`${after}/${n}.jpg`));
const html = `<body style="margin:0;background:#111;font:13px sans-serif;color:#fff"><div style="display:flex;flex-direction:column;gap:10px;width:${cell * 3 + 6}px">${names.map(strip).join('')}</div></body>`;
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: cell * 3 + 6, height: 400 } });
await page.setContent(html);
await page.waitForTimeout(600);
for (const n of names) await page.locator(`#f-${n}`).screenshot({ path: `${outDir}/${n}.jpg`, type: 'jpeg', quality: 82 });
await page.screenshot({ path: `${outDir}/${sheet}`, type: 'jpeg', quality: 72, fullPage: true });
await browser.close();
console.log(`${outDir}: ${names.length} strips + ${sheet}`);
