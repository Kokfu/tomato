// Where the Kuching icons Q1-Q2 stand (world metres: x = east, z = -north). Pure geometry, no three.js: the mesh
// builders, the collision world, the walkers and the unit tests read the same numbers.
//
// Q1 bronze crocodiles, rebuilt (round 3) from the owner's two photographs and a Mapillary sequence (janvanbekkum,
// 14 Jan 2020, CC BY-SA 4.0, looked at only): the crocodiles stand on square concrete plinths at the edge of the
// riverside stepped terrace that runs from the Darul Hana Bridge's south landing along the bank past the Square Tower
// to the small jetty with the white riverside tower. Wide grey steps run straight down into the water; there is no
// railing. VERIFIED: the terrace, its place between the bridge landing and the jetty (both photographs, the Mapillary
// images), one crocodile on a plinth about 44 m along the bank from the bridge end of the straight run (Mapillary
// camera at 1.56031 N 110.34587 E, the crocodile 3-5 m in front of it). APPROXIMATE: the second crocodile (two per the
// blog Sticky Mango Rice 2023; a dark shape on a block by the bridge landing in the same Mapillary image; round 4's
// close-up has the bridge pylon right behind a crocodile, so one stands by the landing), the terrace's exact ends,
// the number and size of the steps (about 0.2 m risers, 0.4 m treads), the plinths' size, and the crocodiles' size.
// Round 4 (the owner's close-up photograph, a stock photo, looked at only): the body is straight and rises from the
// tail on the plinth to the raised head, propped on short front legs at the plinth's river edge, the jaws wide open
// over the water; cast bronze with a blue-green verdigris and fish-scale plates. (So the blog's "propped up on two
// legs, heads pointed upwards, mouths opened impossibly wide" was right about the pose; its jets are still unconfirmed.) Round 1 placed them at OSM node 12778741083, 270 m east: that node is some other
// metal sculpture (or misplaced). The water jets are dropped: the only source is the blog, which does not say the
// author saw them.

/** The bank where the terrace is (OSM river area relation 4422752, vertices in world metres), bridge end first. */
export const TERRACE: readonly [number, number][] = [[100.25, -253.76], [117.49, -240.57], [154.5, -210.77], [172.19, -198.54]];
/** Chunk that holds the terrace and the crocodiles. */
export const CROC_KEY = '0_-1';
/** Steps: riser and tread (metres), and how many treads lie under the water below the last dry one. */
export const STEP = { rise: 0.2, tread: 0.4, wet: 2 };
/** Stations (metres along TERRACE from the bridge end) of the plinths with a crocodile. */
export const CROC_STATIONS = [7, 65.7];
/** Plinth: from `a0` (landward, on the promenade) to `a1` (over the top steps), half width, top above the promenade. */
export const PLINTH = { a0: -0.75, a1: 1.15, hb: 0.5, top: 0.3 };

const segs = TERRACE.slice(1).map((b, i) => {
  const a = TERRACE[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
  return { a, l, tx, tz, nx: tz, nz: -tx }; // (nx, nz): towards the river (north side of a west-to-east bank)
});
export const TERRACE_LENGTH = segs.reduce((s, g) => s + g.l, 0);

/** Point and river-ward unit normal at station `s` along the terrace. */
export function terraceAt(s: number): { x: number; z: number; ux: number; uz: number } {
  let d = Math.max(0, Math.min(TERRACE_LENGTH, s));
  for (const g of segs) {
    if (d <= g.l || g === segs[segs.length - 1]) return { x: g.a[0] + g.tx * d, z: g.a[1] + g.tz * d, ux: g.nx, uz: g.nz };
    d -= g.l;
  }
  throw new Error('unreachable');
}

/** Distance from the terrace's bank line (and the station there), or null beyond its ends. */
export function terraceStation(x: number, z: number): { s: number; d: number } | null {
  let best: { s: number; d: number } | null = null, s0 = 0;
  for (const g of segs) {
    const t = (x - g.a[0]) * g.tx + (z - g.a[1]) * g.tz;
    if (t >= -0.01 && t <= g.l + 0.01) {
      const d = Math.abs((x - g.a[0]) * g.nx + (z - g.a[1]) * g.nz);
      if (!best || d < best.d) best = { s: s0 + Math.max(0, Math.min(g.l, t)), d };
    }
    s0 += g.l;
  }
  return best;
}

/** True on the terrace's bank line (where the promenade railing is left out). */
export function onTerrace(x: number, z: number): boolean {
  const t = terraceStation(x, z);
  return !!t && t.d < 1.5;
}

/** Promenade height at the terrace: the terrain at its bank vertices, averaged (the steps are level along it). */
export function terraceTop(sample: (x: number, z: number) => number): number {
  return TERRACE.reduce((s, [x, z]) => s + sample(x, z), 0) / TERRACE.length;
}

/** Height of tread k (0 = the first step below the promenade at height `top`). */
export const treadHeight = (top: number, k: number): number => top - (k + 1) * STEP.rise;

/**
 * The treads, river-ward of the bank line: one quad per segment and tread (mitred at the bends), with its height.
 * `top` is the promenade height at the bank. Treads under water have `dry` false (drawn, not walked on).
 */
export function terraceTreads(top: number, waterLevel: number): { ring: number[]; h: number; k: number; dry: boolean }[] {
  const n = Math.max(1, Math.floor((top - waterLevel - 0.05) / STEP.rise)) + STEP.wet;
  // mitred river-ward offsets at each vertex
  const mit = TERRACE.map((_, i) => {
    const g0 = segs[Math.max(0, i - 1)], g1 = segs[Math.min(segs.length - 1, i)];
    let mx = g0.nx + g1.nx, mz = g0.nz + g1.nz;
    const l = Math.hypot(mx, mz);
    mx /= l; mz /= l;
    const k = 1 / (mx * g1.nx + mz * g1.nz);
    return [mx * k, mz * k];
  });
  const out: { ring: number[]; h: number; k: number; dry: boolean }[] = [];
  for (let k = 0; k < n; k++) {
    const d0 = k * STEP.tread, d1 = (k + 1) * STEP.tread, h = treadHeight(top, k);
    for (let i = 0; i < segs.length; i++) {
      const [ax, az] = TERRACE[i], [bx, bz] = TERRACE[i + 1], [ma, mb] = mit[i], [na, nb] = mit[i + 1];
      out.push({ ring: [ax + ma * d0, az + mb * d0, bx + na * d0, bz + nb * d0, bx + na * d1, bz + nb * d1, ax + ma * d1, az + mb * d1], h, k, dry: h > waterLevel + 0.05 });
    }
  }
  return out;
}

/** The plinths with their crocodiles: origin on the bank line, unit vector towards the river. */
export function crocodiles(): { x: number; z: number; ux: number; uz: number }[] {
  return CROC_STATIONS.map((s) => terraceAt(s));
}

/** A rectangle round (x, z): `a0..a1` along (ux, uz), `-hb..hb` across, as a flat ring [x, z, ...]. */
export function rect(x: number, z: number, ux: number, uz: number, a0: number, a1: number, hb: number): number[] {
  const r: number[] = [];
  for (const [a, b] of [[a0, -hb], [a1, -hb], [a1, hb], [a0, hb]]) r.push(x + ux * a - uz * b, z + uz * a + ux * b);
  return r;
}

/** The plinths block walkers and the player (with `iconsEnabled()`; the caller checks). */
export function crocObstacles(key: string): { ring: number[]; h: number }[] {
  if (key !== CROC_KEY) return [];
  return crocodiles().map((c) => ({ ring: rect(c.x, c.z, c.ux, c.uz, PLINTH.a0, PLINTH.a1, PLINTH.hb), h: PLINTH.top + 1.0 }));
}

/** No inferred tree stands on the plinths or the steps. */
export function crocKeepOut(x: number, z: number): boolean {
  if (crocodiles().some((c) => Math.hypot(x - c.x, z - c.z) < 4)) return true;
  const t = terraceStation(x, z);
  return !!t && t.d < 4;
}

// Q2 banana fritter cart. OSM node 6169950885 "Banana Fritter - pushcart in front of temple" (1.55843 N 110.34557 E)
// lies at the west corner of the Hiang Thian Siang Ti temple's forecourt, at the street edge: (119.0, 8.0), which is
// (u, v) = (+5.95, -0.84) in the temple anchor's frame (u along the street, v towards the street). Until now the game
// drew a generic cart with an umbrella at the forecourt's east corner (u = -6.6). VERIFIED: the corner (OSM, a single
// mapper in 2018, a few metres of error); APPROXIMATE: the exact spot and the way the cart stands.

/** The cart in the frame of the temple's site anchor: along the street (u), towards the street (v), turn. */
export const FRITTER = { u: 5.6, v: 0.45, ry: 0 };
/** Opening hours (about 1 pm to 3 pm, DayakDaily 2024) and the rain at which it shuts ("closes early in heavy rain"). */
export const FRITTER_OPEN = { from: 13, to: 15, heavyRain: 0.5 };

/** True while the cart trades. */
export function fritterOpen(hour: number, rain: number): boolean {
  return hour >= FRITTER_OPEN.from && hour < FRITTER_OPEN.to && rain < FRITTER_OPEN.heavyRain;
}

export interface SiteAnchor { x: number; z: number; yaw: number }
/** Set by the street section (src/v5/V5Scene.ts) while it draws the cart: the temple anchor the cart is placed from. */
export const fritterState: { anchor: SiteAnchor | null } = { anchor: null };
/** Temple frame: a point (u, v) in world metres. */
export function templePoint(a: SiteAnchor, u: number, v: number): { x: number; z: number } {
  const nx = Math.sin(a.yaw), nz = Math.cos(a.yaw), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
  return { x: a.x + rx * u + nx * v, z: a.z + rz * u + nz * v };
}

/**
 * Who stands at the open cart: the vendor behind it (forecourt side) and a short queue along the street edge, all
 * facing the cart. Standing figures of the ambient walkers (no name: the operator is a private person).
 */
export function fritterPeople(a: SiteAnchor): { x: number; z: number; heading: number }[] {
  const cart = templePoint(a, FRITTER.u, FRITTER.v);
  const spots: [number, number][] = [[FRITTER.u + 0.1, FRITTER.v - 0.95], [FRITTER.u - 0.2, FRITTER.v + 1.05], [FRITTER.u - 1.0, FRITTER.v + 1.25], [FRITTER.u - 1.85, FRITTER.v + 1.3]];
  return spots.map(([u, v]) => {
    const p = templePoint(a, u, v);
    return { x: p.x, z: p.z, heading: Math.atan2(cart.x - p.x, cart.z - p.z) };
  });
}
