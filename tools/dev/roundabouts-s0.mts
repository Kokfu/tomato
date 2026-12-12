// S0 (PLAN_SOUTH.md): list every roundabout, shoot each one top-down and from a driver's seat, and lay out the contact
// sheet the owner marks. No game code is touched: the camera is taken over in the page through `__k3d.tpc.update`.
// Usage (from the repository root):
//   node tools/dev/roundabouts-s0.mts list  <outDir> --osm=<path to the kuching.json the data was built from>
//   node tools/dev/roundabouts-s0.mts shoot <outDir> --dist=<vite build> [--port=4187] [--only=1,9]
//   node tools/dev/roundabouts-s0.mts sheet <outDir> [--per=12]
// <outDir> gets list.json, shots/NN-top.jpg, shots/NN-eye.jpg and sheet-N.jpg.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { loadOsm, project, roadTypeOf, roadWidthTrue, overriddenTags, isTunnel, pointInRing, ringArea } from '../generate-world/osm.ts';
import type { Pt } from '../generate-world/osm.ts';
import { CHUNK_SIZE, QUANT, DATA_ROOT } from '../../src/world/config.ts';
import { worldToGeo } from '../../src/world/GeoProjection.ts';
import { ROAD_STYLE } from '../../src/world/types.ts';

const [mode, outDir, ...rest] = process.argv.slice(2);
const opt = (k: string, d: string) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
mkdirSync(`${outDir}/shots`, { recursive: true });
const listPath = `${outDir}/list.json`;
const OLD_SOUTH = 1.535, OLD_NORTH = 1.58; // the map's south and north edges before S2

interface Rb {
  n: number; ids: number[]; name: string; unnamed: boolean; streets: string[]; type: string; widthM: number; diamM: number;
  x: number; z: number; lat: number; lon: number; ex: number; ez: number; isNew: '' | 'S2 south' | 'S2 north' | 'newer OSM'; edge?: string;
  arms: number; approach: { x: number; z: number; street: string; backM: number } | null;
  islands: number; islandM2: number; splitters: number; giveWays: number;
}

if (mode === 'list') {
  const { elements } = loadOsm(opt('osm', 'data-src/osm/kuching.json'));
  const manifest = JSON.parse(readFileSync(`public/${DATA_ROOT}/manifest.json`, 'utf8'));
  const bbox = manifest.bbox as { south: number; north: number; west: number; east: number };
  const ways = elements.filter((e) => e.type === 'way' && e.tags?.highway && e.geometry && e.nodes).map((e) => {
    const tags = overriddenTags(e.id, e.tags!), type = roadTypeOf(tags);
    if (!type) return null;
    const rb = tags.junction === 'roundabout' || tags.junction === 'circular';
    const ow = tags.oneway;
    const dir = ow === '-1' || ow === 'reverse' ? -1 : ow === 'yes' || ow === '1' || ow === 'true' || (ow !== 'no' && rb) ? 1 : 0;
    return { id: e.id, type, tags, pts: project(e.geometry!), nodes: e.nodes!, rw: roadWidthTrue(tags, type).w, rb, dir };
  }).filter((w) => w !== null && w.pts.length === w.nodes.length && w.pts.length > 1) as NonNullable<any>[];
  const rbWays = ways.filter((w) => w.rb && !isTunnel(w.tags));

  // Same grouping as build-roads-true.ts: ring ways that share a node are one roundabout.
  const parent = new Map<any, any>(rbWays.map((w) => [w, w]));
  const find = (w: any): any => { while (parent.get(w) !== w) w = parent.get(w); return w; };
  const byNode = new Map<number, any>();
  for (const w of rbWays) for (const n of w.nodes) { const o = byNode.get(n); if (o) parent.set(find(w), find(o)); else byNode.set(n, w); }
  const groups = new Map<any, any[]>();
  for (const w of rbWays) { const g = find(w); if (!groups.has(g)) groups.set(g, []); groups.get(g)!.push(w); }

  const atNode = new Map<number, any[]>();
  for (const w of ways) {
    if (ROAD_STYLE[w.type as keyof typeof ROAD_STYLE].group < 2 || isTunnel(w.tags)) continue;
    for (const n of w.nodes) { let l = atNode.get(n); if (!l) atNode.set(n, (l = [])); if (!l.includes(w)) l.push(w); }
  }

  // The audit's numbers (docs/night2/audit/AUDIT.md §2).
  const audit = new Map<number, number>();
  for (const line of readFileSync('docs/night2/audit/AUDIT.md', 'utf8').split('\n')) {
    const m = /^\| (\d+) \|[^|]*\| `([\d, ]+)` \|/.exec(line);
    if (m && +m[1] <= 39) for (const id of m[2].split(',')) audit.set(+id.trim(), +m[1]);
  }

  // Built geometry of the same data, per chunk.
  const built = { rbi: [] as Pt[][], spl: [] as Pt[][], gwl: [] as Pt[] };
  for (const f of readdirSync(`public/${DATA_ROOT}/chunks`)) {
    const d = JSON.parse(readFileSync(`public/${DATA_ROOT}/chunks/${f}`, 'utf8'));
    const ring = (r: number[]) => { const p: Pt[] = []; for (let i = 0; i < r.length; i += 2) p.push([d.cx * CHUNK_SIZE + r[i] / QUANT, d.cz * CHUNK_SIZE + r[i + 1] / QUANT]); return p; };
    for (const poly of d.rbi ?? []) built.rbi.push(ring(poly[0]));
    for (const poly of d.spl ?? []) built.spl.push(ring(poly[0]));
    for (let i = 0; i < (d.gwl?.length ?? 0); i += 4) built.gwl.push([d.cx * CHUNK_SIZE + (d.gwl[i] + d.gwl[i + 2]) / 2 / QUANT, d.cz * CHUNK_SIZE + (d.gwl[i + 1] + d.gwl[i + 3]) / 2 / QUANT]);
  }
  const centroid = (r: Pt[]): Pt => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];

  const out: Rb[] = [];
  for (const grp of groups.values()) {
    const pts: Pt[] = grp.flatMap((w) => w.pts);
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2;
    const [lat, lon] = worldToGeo(x, z);
    const inside = pts.some(([px, pz]) => { const [la, lo] = worldToGeo(px, pz); return la >= bbox.south - 1e-4 && la <= bbox.north + 1e-4 && lo >= bbox.west && lo <= bbox.east; });
    if (!inside) continue;
    const ids = grp.map((w) => w.id).sort((a, b) => a - b);
    const ex = Math.max(...xs) - Math.min(...xs), ez = Math.max(...zs) - Math.min(...zs);
    const hw = Math.max(...grp.map((w) => w.rw)) / 2;
    const ringNodes = new Set<number>(grp.flatMap((w) => w.nodes));
    // Stitched ring (angle order is enough for point-in-ring tests on a roundabout).
    const ring = [...pts].sort((a, b) => Math.atan2(a[1] - z, a[0] - x) - Math.atan2(b[1] - z, b[0] - x));
    const streets = new Set<string>();
    const arms: { w: any; pts: Pt[]; nodes: number[]; rank: number; len: number }[] = [];
    let armCount = 0;
    for (const nd of ringNodes) for (const w of atNode.get(nd) ?? []) {
      if (w.rb) continue;
      const i = w.nodes.indexOf(nd);
      for (const fwd of [true, false]) {
        if (fwd ? i >= w.pts.length - 1 : i <= 0) continue;
        let p: Pt[] = fwd ? w.pts.slice(i) : w.pts.slice(0, i + 1).reverse();
        let nodes: number[] = fwd ? w.nodes.slice(i) : w.nodes.slice(0, i + 1).reverse();
        const far = p[Math.min(p.length - 1, 2)];
        if (Math.abs(ringArea(ring)) > 800 && pointInRing(far[0], far[1], ring)) continue;
        armCount++;
        if (w.tags.name) streets.add(w.tags.name);
        const entry = w.dir === 0 || (fwd ? w.dir === -1 : w.dir === 1);
        if (!entry) continue;
        // Carry the approach on past short ways: the straightest continuation that traffic could have come from.
        let cur = w;
        const length = () => p.reduce((s, q, k) => (k ? s + Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]) : 0), 0);
        for (let hop = 0; hop < 6 && length() < 60; hop++) {
          const end = nodes[nodes.length - 1], a = p[p.length - 2], b = p[p.length - 1];
          let best: { w: any; p: Pt[]; nodes: number[]; dot: number } | null = null;
          for (const o of atNode.get(end) ?? []) {
            if (o === cur || o.rb) continue;
            const j = o.nodes.indexOf(end);
            for (const f2 of [true, false]) {
              if (f2 ? j >= o.pts.length - 1 : j <= 0) continue;
              if (o.dir !== 0 && (f2 ? o.dir !== -1 : o.dir !== 1)) continue;
              const op: Pt[] = f2 ? o.pts.slice(j) : o.pts.slice(0, j + 1).reverse();
              const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, l2 = Math.hypot(op[1][0] - b[0], op[1][1] - b[1]) || 1;
              const dot = ((b[0] - a[0]) * (op[1][0] - b[0]) + (b[1] - a[1]) * (op[1][1] - b[1])) / l1 / l2;
              if (dot > 0.3 && (!best || dot > best.dot)) best = { w: o, p: op, nodes: f2 ? o.nodes.slice(j) : o.nodes.slice(0, j + 1).reverse(), dot };
            }
          }
          if (!best) break;
          p = p.concat(best.p.slice(1)); nodes = nodes.concat(best.nodes.slice(1)); cur = best.w;
        }
        const bridge = w.tags.bridge && w.tags.bridge !== 'no';
        arms.push({ w, pts: p, nodes, rank: ROAD_STYLE[w.type as keyof typeof ROAD_STYLE].group * 100 + w.rw - (bridge ? 1000 : 0), len: length() });
      }
    }
    // The driver: on the biggest entry road long enough, a car length or two back from the give-way line, on the left.
    const back = hw + Math.min(34, Math.max(20, Math.max(ex, ez) * 0.3));
    arms.sort((a, b) => Number(b.len >= back) - Number(a.len >= back) || b.rank - a.rank || b.len - a.len);
    let approach: Rb['approach'] = null;
    const arm = arms[0];
    if (arm) {
      let left = Math.min(back, arm.len);
      for (let i = 1; i < arm.pts.length; i++) {
        const dx = arm.pts[i][0] - arm.pts[i - 1][0], dz = arm.pts[i][1] - arm.pts[i - 1][1], l = Math.hypot(dx, dz);
        if (l < 1e-3) continue;
        if (left <= l || i === arm.pts.length - 1) {
          const t = Math.min(1, left / l), ox = dx / l, oz = dz / l;
          const off = arm.w.dir === 0 ? arm.w.rw / 4 : 0; // two-way: the middle of the left-hand lane
          approach = { x: arm.pts[i - 1][0] + dx * t - oz * off, z: arm.pts[i - 1][1] + dz * t + ox * off, street: arm.w.tags.name ?? `unnamed ${arm.w.type}`, backM: +Math.min(back, arm.len).toFixed(0) };
          break;
        }
        left -= l;
      }
    }
    const own = [...new Set(grp.map((w) => w.tags.name).filter(Boolean))] as string[];
    const biggest = grp.reduce((a, b) => (ROAD_STYLE[b.type as keyof typeof ROAD_STYLE].group > ROAD_STYLE[a.type as keyof typeof ROAD_STYLE].group ? b : a));
    const inRing = (p: Pt) => pointInRing(p[0], p[1], ring);
    const near = (p: Pt) => Math.hypot(p[0] - x, p[1] - z) < Math.max(ex, ez) / 2 + hw + 25;
    const isl = built.rbi.filter((r) => inRing(centroid(r)));
    out.push({
      n: 0, ids, name: own.join(' / ') || [...streets].slice(0, 3).join(' × ') || 'no named road', unnamed: !own.length, streets: [...streets],
      type: biggest.type, widthM: +(hw * 2).toFixed(1), diamM: +((ex + ez) / 2).toFixed(1), x: +x.toFixed(1), z: +z.toFixed(1), lat: +lat.toFixed(5), lon: +lon.toFixed(5),
      ex: +ex.toFixed(1), ez: +ez.toFixed(1), isNew: '', arms: armCount, approach,
      islands: isl.length, islandM2: Math.round(isl.reduce((s, r) => s + Math.abs(ringArea(r)), 0)),
      splitters: built.spl.filter((r) => near(centroid(r))).length, giveWays: built.gwl.filter(near).length,
    });
  }
  // Numbers: the audit's 1-39 first, then the new ones from north to south.
  const used = new Set<number>();
  for (const r of out.sort((a, b) => b.lat - a.lat)) {
    const n = r.ids.map((i) => audit.get(i)).find((v) => v !== undefined && !used.has(v));
    if (n !== undefined) { r.n = n; used.add(n); }
  }
  let next = 40;
  for (const r of out) if (!r.n) { r.n = next++; r.isNew = r.lat < OLD_SOUTH ? 'S2 south' : r.lat > OLD_NORTH ? 'S2 north' : 'newer OSM'; }
  // Rings the built chunk grid does not (wholly) cover.
  const chunkSet = new Set<string>(manifest.chunks);
  for (const r of out) {
    const hit = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => chunkSet.has(`${Math.floor((r.x + (sx * r.ex) / 2) / CHUNK_SIZE)}_${Math.floor((r.z + (sz * r.ez) / 2) / CHUNK_SIZE)}`)));
    r.edge = hit.every(Boolean) ? '' : hit.some(Boolean) ? 'cut by the map edge' : 'outside the built map';
  }
  out.sort((a, b) => a.n - b.n);
  writeFileSync(listPath, JSON.stringify(out, null, 1));
  const missing = [...new Set(audit.values())].filter((v) => !used.has(v));
  const mini = elements.filter((e) => e.type === 'node' && e.tags?.highway === 'mini_roundabout').length;
  console.log(`${out.length} roundabouts (${used.size} audited, ${next - 40} new); audit numbers not found: ${missing.join(',') || 'none'}; mini_roundabout nodes: ${mini}`);
  for (const r of out) console.log(r.n, r.ids[0], r.ids.length > 1 ? `(+${r.ids.length - 1})` : '', r.diamM, r.type, `isl ${r.islands}/${r.islandM2}m2 spl ${r.splitters} gw ${r.giveWays} arms ${r.arms}`, r.isNew, r.name, r.approach ? '' : 'NO APPROACH');
}

if (mode === 'shoot') {
  const list = JSON.parse(readFileSync(listPath, 'utf8')) as Rb[];
  const only = opt('only', '').split(',').filter(Boolean).map(Number);
  const port = +opt('port', '4187');
  const { preview } = await import('vite');
  const server = await preview({ build: { outDir: opt('dist', 'dist') }, preview: { port, strictPort: true } });
  const url = `http://localhost:${port}/?time=day&rain=off&date=2026-11-28&life=0`;
  const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const W = 960, H = 720;
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
  const errors: string[] = [];
  try {
    await page.addInitScript(() => { try { localStorage.setItem('k3d.character', 'man'); } catch { /* ignore */ } });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
    await page.goto(url);
    await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 90000 });
    await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
    // No HUD: only the 3D canvas stays visible.
    await page.addStyleTag({ content: 'body * { visibility: hidden !important } canvas#scene { visibility: visible !important }' });
    await page.evaluate(() => {
      const k = (window as any).__k3d, orig = k.tpc.update.bind(k.tpc);
      k.tpc.update = (...a: unknown[]) => {
        orig(...a);
        const c = (window as any).__cam;
        if (!c) return;
        k.player.visual.root.visible = false;
        const cam = k.camera;
        cam.up.set(0, c.top ? 0 : 1, c.top ? -1 : 0); // top-down: north up
        cam.position.set(...c.pos);
        cam.lookAt(...c.at);
        if (cam.fov !== c.fov) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
        cam.updateMatrixWorld(true);
        // (the haze would wash out a camera a few hundred metres up; eye-level shots keep the game's own)
        const fog = k.world.scene.fog;
        if (c.top) { fog.userDensity ??= fog.density; fog.density = 0; fog.reach = 100000; } else { if (fog.userDensity !== undefined) fog.density = fog.userDensity; fog.reach = c.reach; }
        k.world.sky.position.copy(cam.position);
      };
    });
    const reach = await page.evaluate(() => (window as any).__k3d.world.scene.fog.reach);
    const settle = async () => {
      await page.waitForTimeout(500);
      await page.waitForFunction(() => (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 90000 }).catch(() => errors.push('chunk load timeout'));
      await page.waitForFunction(() => (window as any).__k3d.world.landmarkModels?.settled !== false, null, { timeout: 30000 }).catch(() => errors.push('landmark load timeout'));
      await page.waitForTimeout(1500);
    };
    for (const r of list) {
      if (only.length && !only.includes(r.n)) continue;
      const nn = String(r.n).padStart(2, '0');
      // Top: frame the ring and about 40 m of every approach.
      const fov = 35, half = Math.max(r.ez / 2 + 40, (r.ex / 2 + 40) / (W / H), 50);
      await page.evaluate(([x, z, half, fov, reach]) => {
        const k = (window as any).__k3d;
        k.player.teleport(x, z); k.tpc.snap();
        const g = k.world.height.sample(x, z), h = half / Math.tan((fov * Math.PI) / 360);
        (window as any).__cam = { top: true, pos: [x, g + h, z], at: [x, g, z], fov, reach };
      }, [r.x, r.z, half, fov, reach]);
      await settle();
      await page.screenshot({ path: `${outDir}/shots/${nn}-top.jpg`, type: 'jpeg', quality: 85 });
      if (!r.approach) { console.log(r.n, 'top only'); continue; }
      await page.evaluate(([ax, az, x, z, reach]) => {
        const k = (window as any).__k3d;
        k.player.teleport(ax, az); k.tpc.snap();
        const eye = k.world.height.sample(ax, az) + 1.5;
        (window as any).__cam = { top: false, pos: [ax, eye, az], at: [x, k.world.height.sample(x, z) + 0.8, z], fov: 62, reach };
      }, [r.approach.x, r.approach.z, r.x, r.z, reach]);
      await settle();
      // (the deck or terrain under a driver is only known once the chunk is in: stand on the collision ground)
      await page.evaluate(() => { const k = (window as any).__k3d, c = (window as any).__cam; const g = k.world.collision.groundAt(c.pos[0], c.pos[2], k.player.position.y).h; if (g + 1.5 > c.pos[1]) c.pos[1] = g + 1.5; });
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${outDir}/shots/${nn}-eye.jpg`, type: 'jpeg', quality: 85 });
      console.log(r.n, 'ok');
    }
  } finally {
    if (errors.length) console.log('CONSOLE:', [...new Set(errors)].slice(0, 20).join('\n'));
    await browser.close();
    await new Promise<void>((res) => server.httpServer.close(() => res()));
  }
  process.exit(0);
}

if (mode === 'sheet') {
  const list = JSON.parse(readFileSync(listPath, 'utf8')) as Rb[];
  const per = +opt('per', '12'), cw = 480, ch = 360;
  const img = (f: string) => (existsSync(f) ? `<img style="width:${cw}px;height:${ch}px;display:block" src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}">` : `<div style="width:${cw}px;height:${ch}px">no shot</div>`);
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const pages = Math.ceil(list.length / per);
  const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge' });
  const page = await browser.newPage({ viewport: { width: cw * 4 + 2 * 3 + 14, height: 400 } });
  for (let p = 0; p < pages; p++) {
    const cells = list.slice(p * per, (p + 1) * per).map((r) => {
      const nn = String(r.n).padStart(2, '0');
      const label = `<b style="font-size:26px;color:#ffd400">#${r.n}-${r.ids[0]}</b> &nbsp;${esc(r.unnamed ? `(unnamed: ${r.name})` : r.name)}${r.isNew ? ' <span style="color:#7fd4ff">NEW</span>' : ''} <span style="color:#aaa">· ${r.diamM} m</span>${r.edge ? ` <span style="color:#ff8f6b">· ${r.edge}</span>` : ''}`;
      return `<figure style="margin:0;background:#1b1b1b"><figcaption style="padding:5px 8px;height:34px;line-height:34px;white-space:nowrap;overflow:hidden;width:${cw * 2 - 16}px">${label}</figcaption><div style="display:flex;gap:2px">${img(`${outDir}/shots/${nn}-top.jpg`)}${img(`${outDir}/shots/${nn}-eye.jpg`)}</div></figure>`;
    }).join('');
    await page.setContent(`<body style="margin:0;padding:4px;background:#000;font:17px sans-serif;color:#fff"><div style="font-size:20px;padding:4px 8px 8px">Roundabouts, sheet ${p + 1} of ${pages} &nbsp;·&nbsp; left: from above, north up &nbsp;·&nbsp; right: driver's eye on one approach &nbsp;·&nbsp; name the bad ones by the yellow number</div><div style="display:grid;grid-template-columns:repeat(2,${cw * 2 + 2}px);gap:6px">${cells}</div></body>`);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${outDir}/sheet-${p + 1}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
    console.log(`sheet-${p + 1}.jpg`);
  }
  await browser.close();
}
