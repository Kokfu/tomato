// N3-M2: can a walker step through an open shopfront of the hand-built streets into the hollow building?
// A walk-in test with the walker's own collision (`world.resolve`, radius 0.28 m, as PlayerController): start in the
// middle of the five-foot way in front of a lot, push straight in 0.1 m at a time for 6 m, and record how far behind
// the drawn shopfront line the walker's centre ends up. Over 0.45 m (radius plus slack) the shop is walkable.
// Row ends are skipped (2.5 m on the V5 rows, 3 m on the others): there a straight walk "in" turns down the side lane.
// Covers the Jalan China section (china.ts lots), the other hand-built V5 rows (Carpenter Street, Upper China), and the
// street frontages (`a.f`) of the generic heritage rows round Main Bazaar, India Street, Jalan Gambier and Padungan.
// Dev server only (the V5 row tables are imported from the source).
// Usage: node tools/dev/shopfront-probe.mts <url> [out.json]   (url with or without ?places=0)
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5178/';
const out = process.argv[3];
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => { try { localStorage.setItem('k3d.character', 'man'); } catch { /* ignore */ } });
const page = await ctx.newPage();
await page.goto(url);
await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: 90000 });
await page.click('#btn-start');

/** In-page: walk from (x, z) along (nx, nz) and return the furthest progress (metres) along that direction. */
const WALK = `(k, x, z, nx, nz) => {
  let y = k.world.collision.groundAt(x, z, k.world.height.sample(x, z) + 1.2).h, best = 0;
  for (let i = 0; i < 60; i++) {
    let [px, pz] = k.world.collision.resolve(x + nx * 0.1, z + nz * 0.1, 0.28, y);
    x = px; z = pz;
    y = k.world.collision.groundAt(x, z, y + 0.4).h;
  }
  return { x, z };
}`;

const spots: [string, number, number][] = [['china', 150, 20], ['main-bazaar', 280, -10], ['india', -120, -120], ['gambier', -50, -220], ['padungan', 1060, 240]];
const result: Record<string, any> = {};
for (const [name, px, pz] of spots) {
  await page.evaluate(([x, z]) => (window as any).__k3d.player.teleport(x, z), [px, pz]);
  await page.waitForFunction(() => (window as any).__k3d.world.chunks.progress() >= 0.999, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  result[name] = await page.evaluate(async ([px, pz, walkSrc, name]) => {
    const k = (window as any).__k3d, walk = eval(walkSrc as string);
    const tests: { what: string; x: number; z: number; past: number }[] = [];
    /** One lot: frontage point (fx, fz), inward unit normal, drawn shopfront depth behind the frontage. */
    const test = (what: string, fx: number, fz: number, nx: number, nz: number, shop: number) => {
      const sx = fx + nx * 1.15, sz = fz + nz * 1.15, e = walk(k, sx, sz, nx, nz);
      const depth = (e.x - fx) * nx + (e.z - fz) * nz;
      tests.push({ what, x: +sx.toFixed(1), z: +sz.toFixed(1), past: +(depth - shop).toFixed(2) });
    };
    if (name === 'china') {
      const geoUrl = '/src/v5/geo.ts', geo: any = await import(/* @vite-ignore */ geoUrl);
      const S = geo.CHINA;
      // Jalan China lots, both sides, every 1.5 m of street (china.ts: frontage at o = +-half, shopfront ARCADE behind it)
      for (const side of [-1, 1]) for (let s = 3; s < S.len - 3; s += 1.5) {
        const [fx, fz] = S.toWorld(s, side * S.half);
        test(`china:${side}`, fx, fz, S.nx * side, S.nz * side, 2.3);
      }
      // the other hand-built rows: frontage = row line, outward normal (nx, nz), shopfront ARCADE behind it
      for (const def of geo.ROWS as any[]) {
        if (def.lod !== 0) continue;
        let row = def;
        if (def.skip) { const l = Math.hypot(def.b[0] - def.a[0], def.b[1] - def.a[1]); row = { ...def, a: [def.a[0] + ((def.b[0] - def.a[0]) * def.skip) / l, def.a[1] + ((def.b[1] - def.a[1]) * def.skip) / l] }; }
        const fr = geo.rowFrame(row);
        for (let u = 2.5; u < fr.len - 2.5; u += 1) test(`v5:${def.id}`, fr.ox + fr.dx * u, fr.oz + fr.dz * u, -fr.nx, -fr.nz, 2.3);
      }
      return tests;
    }
    for (const c of (k.world.chunks.chunks as Map<string, any>).values()) {
      const d = c.data;
      if (!d) continue;
      const ox = d.cx * 256, oz = d.cz * 256;
      for (const b of d.buildings) {
        if (!b.a?.f?.length || b.lm !== undefined) continue;
        const r = b.r[0], n = r.length / 2;
        let a2 = 0;
        for (let i = 0, j = n - 1; i < n; j = i, i++) a2 += r[j * 2] * r[i * 2 + 1] - r[i * 2] * r[j * 2 + 1];
        for (const e of b.a.f) {
          const j = (e + 1) % n;
          const ax = ox + r[e * 2] / 100, az = oz + r[e * 2 + 1] / 100, bx = ox + r[j * 2] / 100, bz = oz + r[j * 2 + 1] / 100;
          const L = Math.hypot(bx - ax, bz - az);
          if (L < 4 || Math.hypot((ax + bx) / 2 - (px as number), (az + bz) / 2 - (pz as number)) > 200) continue;
          const ux = (bx - ax) / L, uz = (bz - az) / L, s = a2 > 0 ? 1 : -1;
          for (let t = 3; t < L - 3; t += 1.5) test(`row:${b.id}:${e}`, ax + ux * t, az + uz * t, -uz * s, ux * s, 2.3);
        }
      }
    }
    return tests;
  }, [px, pz, WALK, name]);
}
const summary: Record<string, unknown> = {};
for (const [name, tests] of Object.entries(result) as [string, { what: string; x: number; z: number; past: number }[]][]) {
  const groups = new Map<string, { n: number; open: number; worst: number; at?: [number, number] }>();
  for (const t of tests) {
    const key = t.what.split(':').slice(0, 2).join(':');
    const g = groups.get(key) ?? { n: 0, open: 0, worst: -9 };
    g.n++;
    if (t.past > 0.45) { g.open++; if (t.past > g.worst) { g.worst = t.past; g.at = [t.x, t.z]; } }
    groups.set(key, g);
  }
  const open = [...groups].filter(([, g]) => g.open > 0);
  summary[name] = { tests: tests.length, walkable: tests.filter((t) => t.past > 0.45).length, open: Object.fromEntries(open) };
  console.log(name, JSON.stringify(summary[name]));
}
if (out) writeFileSync(out, JSON.stringify({ summary, result }, null, 1));
await browser.close();
