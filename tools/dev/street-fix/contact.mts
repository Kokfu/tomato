// A contact sheet of a folder's JPEGs. Usage: node tools/dev/street-fix/contact.mts <out.jpg> <columns> <cell width> <file.jpg> ...
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
const [out, cols, cw, ...files] = process.argv.slice(2);
const html = `<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:4px">${files.map((f) => `<div style="position:relative"><img style="width:${cw}px;display:block" src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}"><b style="position:absolute;left:3px;top:2px;font:12px sans-serif;color:#fff;background:#000a">${basename(dirname(f))}/${basename(f, '.jpg')}</b></div>`).join('')}</body>`;
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: +cols * (+cw + 4) - 4, height: 300 } });
await page.setContent(html);
await page.waitForTimeout(300);
await page.screenshot({ path: out, type: 'jpeg', quality: 88, fullPage: true });
await browser.close();
