// Before / after contact sheet of two tour capture sets: one cell per view, the two shots side by side, labelled.
// Usage: node tools/dev/pair-sheet.ts <beforeDir> <afterDir> <out.jpg> [--cell=420] [--cols=2] [--only=a,b] [--skip=00-warm]
import { chromium } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const [before, after, out, ...rest] = process.argv.slice(2);
const opt = (k: string, d: string) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const cell = +opt('cell', '420'), cols = +opt('cols', '2'), only = opt('only', ''), skip = opt('skip', '00-warm');
const files = readdirSync(before).filter((f) => f.endsWith('.jpg') && existsSync(`${after}/${f}`) && !skip.split(',').includes(f.replace('.jpg', '')) && (!only || only.split(',').includes(f.replace('.jpg', '')))).sort();
const img = (f: string) => `<img style="width:${cell}px;display:block" src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}">`;
const html = `<body style="margin:0;background:#111;font:14px sans-serif;color:#fff"><div style="display:grid;grid-template-columns:repeat(${cols},${2 * cell + 4}px);gap:14px">${files.map((f) => `<figure style="margin:0"><figcaption style="padding:2px 4px">${f.replace('.jpg', '')} &nbsp; before | after</figcaption><div style="display:flex;gap:4px">${img(`${before}/${f}`)}${img(`${after}/${f}`)}</div></figure>`).join('')}</div></body>`;
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: cols * (2 * cell + 4) + (cols - 1) * 14, height: 400 } });
await page.setContent(html);
await page.waitForTimeout(500);
await page.screenshot({ path: out, type: 'jpeg', quality: 80, fullPage: true });
await browser.close();
console.log(`${out}: ${files.length} pairs`);
