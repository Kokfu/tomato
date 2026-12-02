// MAP-REALISM-03: aggregate validation of a straight-down render (tools/dev/map3-topdown.mts) against the Sentinel-2
// composite (data-src/sentinel2), class by class. It never judges one pixel or one roof: it compares means over the
// land-cover classes of the `lc` nodes, and over all footprint pixels (roofs), and the per-node correlation of
// brightness and greenness between the render and the satellite.
// node tools/dev/map3-compare.mts <render.png> [<render2.png> ...] [--out=report.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { CHUNK_SIZE, QUANT } from '../../src/world/config.ts';
import type { ChunkData } from '../../src/world/types.ts';
import { classOf, decodeLandCover, LC_NODES, LC_STEP, type LandCoverClass } from '../../src/world/landcover.ts';
import { readPngRgb } from '../geo/png.ts';

const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const outPath = process.argv.find((a) => a.startsWith('--out='))?.slice(6);
const meta = JSON.parse(readFileSync('data-src/sentinel2/s2_world.json', 'utf8'));
const s2 = new Uint16Array(readFileSync('data-src/sentinel2/s2_world.bin').buffer.slice(0));
const toSrgb = (v: number) => 255 * Math.pow(Math.max(0, Math.min(1, v * 3.2)), 1 / 2.2);
function s2Rgb(x: number, z: number): [number, number, number] | null {
  const i = Math.floor((x - meta.x0) / meta.res), j = Math.floor((z - meta.z0) / meta.res), W = meta.width;
  if (i < 0 || j < 0 || i >= W || j >= meta.height) return null;
  const v = (b: number) => s2[(j * 4 + b) * W + i] / 10000;
  return v(0) ? [toSrgb(v(2)), toSrgb(v(1)), toSrgb(v(0))] : null;
}
const chunkCache = new Map<string, ChunkData | null>();
const chunk = (cx: number, cz: number) => {
  const k = `${cx}_${cz}`;
  if (!chunkCache.has(k)) { try { chunkCache.set(k, JSON.parse(readFileSync(`public/data/kuching/chunks/${k}.json`, 'utf8'))); } catch { chunkCache.set(k, null); } }
  return chunkCache.get(k)!;
};
const lcCache = new Map<string, ReturnType<typeof decodeLandCover>>();
function classAt(x: number, z: number): LandCoverClass | null {
  const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE), k = `${cx}_${cz}`;
  if (!lcCache.has(k)) lcCache.set(k, decodeLandCover(chunk(cx, cz)?.lc));
  const n = lcCache.get(k);
  if (!n) return null;
  const i = Math.round((x - cx * CHUNK_SIZE) / LC_STEP), j = Math.round((z - cz * CHUNK_SIZE) / LC_STEP);
  return classOf(n[j * LC_NODES + i]);
}
/** Footprint mask over a render: true where a building's footprint covers the pixel's ground point. */
function roofMask(x0: number, z0: number, mpp: number, W: number, H: number): Uint8Array {
  const m = new Uint8Array(W * H);
  for (let cz = Math.floor(z0 / CHUNK_SIZE) - 1; cz <= Math.floor((z0 + H * mpp) / CHUNK_SIZE) + 1; cz++)
    for (let cx = Math.floor(x0 / CHUNK_SIZE) - 1; cx <= Math.floor((x0 + W * mpp) / CHUNK_SIZE) + 1; cx++) {
      const d = chunk(cx, cz);
      if (!d) continue;
      for (const b of d.buildings) {
        if (b.lm) continue; // landmarks have their own models
        const r = b.r[0].map((v, i) => (i % 2 ? cz : cx) * CHUNK_SIZE + v / QUANT);
        let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
        for (let i = 0; i < r.length; i += 2) { a0 = Math.min(a0, r[i]); a1 = Math.max(a1, r[i]); b0 = Math.min(b0, r[i + 1]); b1 = Math.max(b1, r[i + 1]); }
        for (let py = Math.max(0, Math.floor((b0 - z0) / mpp)); py <= Math.min(H - 1, Math.ceil((b1 - z0) / mpp)); py++)
          for (let px = Math.max(0, Math.floor((a0 - x0) / mpp)); px <= Math.min(W - 1, Math.ceil((a1 - x0) / mpp)); px++) {
            const x = x0 + (px + 0.5) * mpp, z = z0 + (py + 0.5) * mpp;
            let inside = false;
            for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
            if (inside) m[py * W + px] = 1;
          }
      }
    }
  return m;
}
const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const green = (c: number[]) => c[1] - (c[0] + c[2]) / 2;
function corr(a: number[], b: number[]): number {
  const n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
  return +(sab / Math.sqrt(saa * sbb)).toFixed(3);
}
/** Roof colour family of an sRGB colour (as the eye names it from above). */
function family(c: number[]): string {
  const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0, l = lum(c);
  if (sat < 0.14) return l > 170 ? 'white/light grey' : l > 95 ? 'grey' : 'dark grey';
  if (b > r && b >= g) return 'blue';
  if (r > g * 1.18 && r > b * 1.3) return 'red/terracotta';
  if (g >= r && g > b) return 'green';
  return 'brown/rust';
}

const report: Record<string, unknown> = {};
const satDone = { classes: false };
for (const f of files) {
  const info = JSON.parse(readFileSync(f.replace(/\.png$/, '.json'), 'utf8'));
  const img = readPngRgb(readFileSync(f)), mpp = info.L / info.px;
  const mask = roofMask(info.x0, info.z0, mpp, img.w, img.h);
  const acc = new Map<string, number[]>(), sat = new Map<string, number[]>();
  const add = (m: Map<string, number[]>, k: string, c: number[]) => { const a = m.get(k) ?? [0, 0, 0, 0]; a[0] += c[0]; a[1] += c[1]; a[2] += c[2]; a[3]++; m.set(k, a); };
  const fam = new Map<string, number>(), famSat = new Map<string, number>();
  // per 8 m block: mean render and satellite colour of the ground (no roofs), for the correlations
  const blocks = new Map<string, number[]>();
  for (let py = 0; py < img.h; py++) for (let px = 0; px < img.w; px++) {
    const x = info.x0 + (px + 0.5) * mpp, z = info.z0 + (py + 0.5) * mpp, p = (py * img.w + px) * 3;
    const c = [img.rgb[p], img.rgb[p + 1], img.rgb[p + 2]], s = s2Rgb(x, z);
    if (mask[py * img.w + px]) {
      add(acc, 'roofs', c); fam.set(family(c), (fam.get(family(c)) ?? 0) + 1);
      if (s) { add(sat, 'roofs', s); famSat.set(family(s), (famSat.get(family(s)) ?? 0) + 1); }
      continue;
    }
    const k = classAt(x, z);
    if (!k || k === 'water') continue;
    add(acc, k, c);
    if (s) add(sat, k, s);
    const bk = `${Math.floor(x / 8)}_${Math.floor(z / 8)}`, bb = blocks.get(bk) ?? [0, 0, 0, 0, 0, 0, 0];
    if (s) { bb[0] += c[0]; bb[1] += c[1]; bb[2] += c[2]; bb[3] += s[0]; bb[4] += s[1]; bb[5] += s[2]; bb[6]++; }
    blocks.set(bk, bb);
  }
  const mean = (m: Map<string, number[]>) => Object.fromEntries([...m].map(([k, a]) => [k, a.slice(0, 3).map((v) => Math.round(v / a[3]))]));
  const share = (m: Map<string, number>) => { const t = [...m.values()].reduce((s, v) => s + v, 0); return Object.fromEntries([...m].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / t).toFixed(3)])); };
  const L: number[] = [], Ls: number[] = [], G: number[] = [], Gs: number[] = [];
  for (const b of blocks.values()) if (b[6] > 20) { const c = [b[0] / b[6], b[1] / b[6], b[2] / b[6]], s = [b[3] / b[6], b[4] / b[6], b[5] / b[6]]; L.push(lum(c)); Ls.push(lum(s)); G.push(green(c)); Gs.push(green(s)); }
  const m = mean(acc), ms = mean(sat);
  const contrast = (a: Record<string, number[]>) => a.woodland && a.built ? +(lum(a.built) - lum(a.woodland)).toFixed(1) : null;
  report[f] = {
    renderMean: m, renderShare: Object.fromEntries([...acc].map(([k, a]) => [k, a[3]])),
    groundBlocks: L.length, corrLuminance: corr(L, Ls), corrGreenness: corr(G, Gs),
    builtMinusWoodlandLum: contrast(m), roofFamilies: share(fam),
  };
  if (!satDone.classes) { report.sentinel2 = { mean: ms, builtMinusWoodlandLum: contrast(ms), roofFamilies: share(famSat) }; satDone.classes = true; }
}
console.log(JSON.stringify(report, null, 1));
if (outPath) writeFileSync(outPath, JSON.stringify(report, null, 1));
