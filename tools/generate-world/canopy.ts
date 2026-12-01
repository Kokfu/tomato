// R2: tree crowns from a canopy height grid. Pure (no files, no map data): build-canopy.ts prepares the grid of one
// chunk in world metres and calls findCrowns(); the unit tests call it with synthetic grids.
//
// A canopy height raster gives a height per metre, not a list of trees. The crowns are found the usual way (local
// maxima of the smoothed height, taken tallest first, none closer than a spacing that grows with height), which also
// packs a continuous canopy (a wood, riverside scrub) with crowns instead of finding only its few highest points.
import { crownRadius } from '../../src/world/canopy.ts';

export const CANOPY_RULES = {
  /** Canopy under this height is no tree (metres). */
  minHeight: 3,
  /** At least this share of the (2 x coverRadius + 1)^2 cells round a candidate is canopy: no single noisy pixels. */
  coverRadius: 2, minCover: 0.45,
  /** A candidate lower than this share of the highest smoothed value within `coverRadius` is on a taller crown's flank. */
  flank: 0.7,
  /** Trees at least `spacing` apart, taken from the taller of the two: spacingPerRadius x crown radius, clamped. */
  spacingPerRadius: 1.35, minSpacing: 3.5, maxSpacing: 9,
};

/** Least distance from a crown of height h to the next one (metres), before any thinning. */
export const spacing = (h: number): number => Math.max(CANOPY_RULES.minSpacing, Math.min(CANOPY_RULES.maxSpacing, CANOPY_RULES.spacingPerRadius * crownRadius(h)));

export interface CanopyGrid {
  /** Cells per side (square grid, 1 m cells; cell (i, j) is column i, row j). */
  n: number;
  /** Canopy height per cell in metres, row-major; 0 where there is none or nothing was observed. */
  h: Uint8Array;
  /** 1 where a trunk may stand (off roads, buildings, water and the hand-built places). */
  allowed: Uint8Array;
}

export interface Crown { i: number; j: number; h: number }

const hash2 = (a: number, b: number): number => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * The crowns of a grid: those inside the window [lo, hi) x [lo, hi) (the chunk; the margin around it only keeps trees
 * apart across the border). At most `cap` of them: a denser canopy is thinned evenly by widening every spacing, and
 * `spread` says by how much (the game widens those crowns to keep the canopy closed). Returned in priority order: first
 * an evenly spaced skeleton (tallest first, twice the spacing apart), then the rest in a fixed random order, so any
 * prefix of the list covers the chunk evenly (the lower presets and far chunks draw a prefix).
 * `seed` offsets the random order (the grid's world position), so equal grids elsewhere do not repeat it.
 */
export function findCrowns(grid: CanopyGrid, lo: number, hi: number, cap: number, seed: [number, number] = [0, 0]): { crowns: Crown[]; spread: number; candidates: number } {
  const { n, h, allowed } = grid, R = CANOPY_RULES.coverRadius, MIN = CANOPY_RULES.minHeight;
  const smooth = new Float32Array(n * n), cover = new Uint16Array((n + 1) * (n + 1));
  for (let j = 0; j < n; j++) {
    let row = 0;
    for (let i = 0; i < n; i++) {
      row += h[j * n + i] >= MIN ? 1 : 0;
      cover[(j + 1) * (n + 1) + i + 1] = cover[j * (n + 1) + i + 1] + row;
      let s = 0, c = 0;
      for (let b = Math.max(0, j - 1); b <= Math.min(n - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(n - 1, i + 1); a++) { s += h[b * n + a]; c++; }
      smooth[j * n + i] = s / c;
    }
  }
  const cand: { i: number; j: number; s: number; k: number }[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const at = j * n + i, s = smooth[at];
    if (!allowed[at] || h[at] < MIN || s < MIN) continue;
    const a0 = Math.max(0, i - R), a1 = Math.min(n, i + R + 1), b0 = Math.max(0, j - R), b1 = Math.min(n, j + R + 1);
    const area = (2 * R + 1) ** 2, inside = cover[b1 * (n + 1) + a1] - cover[b0 * (n + 1) + a1] - cover[b1 * (n + 1) + a0] + cover[b0 * (n + 1) + a0];
    if (inside < CANOPY_RULES.minCover * area) continue;
    let top = 0;
    for (let b = b0; b < b1; b++) for (let a = a0; a < a1; a++) top = Math.max(top, smooth[b * n + a]);
    if (s < CANOPY_RULES.flank * top) continue;
    cand.push({ i, j, s, k: hash2(seed[0] + i, seed[1] + j) });
  }
  cand.sort((p, q) => q.s - p.s || p.k - q.k);
  // the height of a crown: the highest raw value within a metre of its centre (the raster's value, not the smoothed one)
  const heightAt = (i: number, j: number): number => {
    let m = 0;
    for (let b = Math.max(0, j - 1); b <= Math.min(n - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(n - 1, i + 1); a++) m = Math.max(m, h[b * n + a]);
    return m;
  };
  type Pick = { i: number; j: number; h: number; d: number; k: number };
  /** Take from `list` in order every crown at least `scale` x spacing from those taken (the taller one's spacing). */
  const take = <T extends { i: number; j: number; d: number }>(list: T[], scale: number): { yes: T[]; no: T[] } => {
    const BIN = 12, bins = new Map<number, T[]>(), yes: T[] = [], no: T[] = [];
    const reach = Math.ceil((CANOPY_RULES.maxSpacing * scale) / BIN);
    for (const c of list) {
      const bx = Math.floor(c.i / BIN), bz = Math.floor(c.j / BIN);
      let ok = true;
      for (let z = bz - reach; ok && z <= bz + reach; z++) for (let x = bx - reach; ok && x <= bx + reach; x++) {
        for (const o of bins.get(z * 4096 + x) ?? []) {
          const d = Math.max(c.d, o.d) * scale;
          if ((o.i - c.i) ** 2 + (o.j - c.j) ** 2 < d * d) { ok = false; break; }
        }
      }
      if (!ok) { no.push(c); continue; }
      yes.push(c);
      const key = bz * 4096 + bx, bin = bins.get(key);
      if (bin) bin.push(c); else bins.set(key, [c]);
    }
    return { yes, no };
  };
  const all: Pick[] = cand.map((c) => { const t = heightAt(c.i, c.j); return { i: c.i, j: c.j, h: t, d: spacing(t), k: c.k }; });
  const inWindow = (c: Pick) => c.i >= lo && c.i < hi && c.j >= lo && c.j < hi;
  let spread = 1, chosen = take(all, spread).yes;
  const candidates = chosen.filter(inWindow).length;
  for (let pass = 0; pass < 8 && chosen.filter(inWindow).length > cap; pass++) {
    spread *= Math.sqrt(chosen.filter(inWindow).length / cap) * 1.02;
    chosen = take(all, spread).yes;
  }
  const inside = chosen.filter(inWindow);
  const { yes, no } = take(inside, 2 * spread);
  no.sort((p, q) => p.k - q.k);
  return { crowns: [...yes, ...no].slice(0, cap).map(({ i, j, h: t }) => ({ i, j, h: t })), spread, candidates };
}

// ---- rasterising exclusions -------------------------------------------------------------------------------------

/** A square grid of `n` 1 m cells whose cell (0, 0) has its corner at world (x0, z0); cell centres are tested. */
export class Mask {
  readonly n: number;
  readonly x0: number;
  readonly z0: number;
  readonly allowed: Uint8Array;
  constructor(n: number, x0: number, z0: number) {
    this.n = n; this.x0 = x0; this.z0 = z0;
    this.allowed = new Uint8Array(n * n).fill(1);
  }
  /** Forbid every cell within `r` metres of a polyline (flat [x, z, ...] in world metres; `closed` joins the ends). */
  line(p: ArrayLike<number>, r: number, closed = false): void {
    const m = p.length / 2;
    for (let k = 0; k < (closed ? m : m - 1); k++) {
      const ax = p[k * 2] - this.x0, az = p[k * 2 + 1] - this.z0, j = (k + 1) % m;
      const bx = p[j * 2] - this.x0, bz = p[j * 2 + 1] - this.z0, dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const i0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), i1 = Math.min(this.n - 1, Math.ceil(Math.max(ax, bx) + r));
      const j0 = Math.max(0, Math.floor(Math.min(az, bz) - r)), j1 = Math.min(this.n - 1, Math.ceil(Math.max(az, bz) + r));
      for (let cz = j0; cz <= j1; cz++) for (let cx = i0; cx <= i1; cx++) {
        const px = cx + 0.5, pz = cz + 0.5;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
        if ((px - ax - dx * t) ** 2 + (pz - az - dz * t) ** 2 < r * r) this.allowed[cz * this.n + cx] = 0;
      }
    }
  }
  /** Forbid the inside of a polygon (even-odd over its rings: outer first, holes after) and `r` metres around it. */
  polygon(rings: ArrayLike<number>[], r = 0): void {
    const xs: number[] = [];
    let z0 = Infinity, z1 = -Infinity;
    for (let i = 1; i < rings[0].length; i += 2) { z0 = Math.min(z0, rings[0][i]); z1 = Math.max(z1, rings[0][i]); }
    for (let cz = Math.max(0, Math.floor(z0 - this.z0)); cz <= Math.min(this.n - 1, Math.floor(z1 - this.z0)); cz++) {
      const pz = this.z0 + cz + 0.5;
      xs.length = 0;
      for (const g of rings) {
        for (let i = 0, m = g.length, j = m - 2; i < m; j = i, i += 2) {
          const az = g[j + 1], bz = g[i + 1];
          if ((az > pz) !== (bz > pz)) xs.push(g[j] + ((pz - az) / (bz - az)) * (g[i] - g[j]));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.ceil(xs[k] - this.x0 - 0.5)), b = Math.min(this.n - 1, Math.floor(xs[k + 1] - this.x0 - 0.5));
        for (let cx = a; cx <= b; cx++) this.allowed[cz * this.n + cx] = 0;
      }
    }
    if (r > 0) for (const g of rings) this.line(g, r, true);
  }
}
