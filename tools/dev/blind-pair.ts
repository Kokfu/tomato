// S3a: put two shots side by side for a blind critique, with the HUD (place name, coordinates, money, minimap, buttons,
// key hints, loading toast) blacked out on both. Usage: node tools/dev/blind-pair.ts <left.jpg> <right.jpg> <out.jpg>
// The caller shuffles the sides and keeps the key. Shots of 1366x768 (desktop) or any phone size: the boxes scale.
// Portrait phone shots (the real phone's tour): add --portrait to black out only what tells the place (its name and
// coordinates, the minimap); the buttons and joystick are the same on both sides. Each side is then 600 px wide.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const [a, b, out] = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const portrait = process.argv.includes('--portrait');
const W = portrait ? 600 : 900;
// Street fix round 2: --clean for shots taken with shots.ts --clean (no HUD in them): nothing is blacked out.
const boxes = process.argv.includes('--clean') ? [] : portrait
  ? ['left:0;top:0;width:46%;height:8%', 'right:0;top:0;width:33%;height:17.5%']
  : ['left:0;top:0;width:15%;height:15%', 'right:0;top:0;width:18%;height:35%', 'left:0;bottom:0;width:52%;height:12%',
    'right:0;bottom:0;width:36%;height:4%', 'left:44%;top:0;width:12%;height:6%'];
const img = (f: string) => `data:image/jpeg;base64,${readFileSync(f).toString('base64')}`;
const html = `<body style="margin:0;background:#000"><div style="display:flex;gap:8px">${[a, b].map((f, i) => `
<div style="position:relative;width:${W}px"><img id="i${i}" style="width:${W}px;display:block" src="${img(f)}">
${boxes.map((q) => `<div class="m" style="${q}"></div>`).join('')}
<div style="position:absolute;left:6px;top:6px;color:#fff;font:bold 22px sans-serif">${i ? 'B' : 'A'}</div></div>`).join('')}</div>
<style>.m{position:absolute;background:#000}</style></body>`;
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 2 * W + 8, height: 400 } });
await page.setContent(html);
await page.waitForTimeout(400);
await page.screenshot({ path: out, type: 'jpeg', quality: 85, fullPage: true });
await browser.close();
