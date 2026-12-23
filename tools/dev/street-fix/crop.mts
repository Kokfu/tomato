// Street fix round 4: cut a rectangle out of a shot and enlarge it, to look at a detail (a parked car, a sign) closely.
// Usage: node tools/dev/street-fix/crop.mts <in.jpg|png> <out.jpg> <x> <y> <w> <h> [scale=2]
//   x, y, w, h in the picture's own pixels. Needs K3D_CHANNEL=chrome on a PC without Edge.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [src, out, xs, ys, ws, hs, ss] = process.argv.slice(2);
const x = +xs, y = +ys, w = +ws, h = +hs, k = +(ss ?? 2);
const mime = src.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
const data = `data:${mime};base64,${readFileSync(src).toString('base64')}`;
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: Math.round(w * k), height: Math.round(h * k) } });
await page.setContent(`<body style="margin:0;overflow:hidden"><img id="i" src="${data}" style="position:absolute;transform-origin:0 0;transform:scale(${k}) translate(${-x}px,${-y}px);image-rendering:auto">`);
await page.waitForFunction(() => (document.getElementById('i') as HTMLImageElement).complete);
await page.screenshot({ path: out, type: 'jpeg', quality: 92 });
await browser.close();
