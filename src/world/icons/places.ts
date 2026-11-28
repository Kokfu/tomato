// Where the Kuching icons Q1-Q2 stand (world metres: x = east, z = -north). Pure geometry, no three.js: the mesh
// builders, the collision world, the walkers and the unit tests read the same numbers.
//
// Q1 bronze crocodiles. The only mapped candidate is OSM node 12778741083 (tourism=artwork, artwork_type=sculpture,
// material=metal, no name) at 1.55885 N 110.34717 E = (297.5, -39.1), 18 m from the river. Matching it to the
// crocodiles is an inference (APPROXIMATE): it is the only metal sculpture on the south bank, it stands directly across
// the river from the musical fountain (OSM node 6874457285, (281.3, -273.2), at the State Assembly's bank) as the
// sources describe ("on the waterfront opposite the State Legislative Assembly", Sticky Mango Rice 2023; "near the
// iconic crocodile sculpture", a fountain-watching spot, Borneo Post 26 Nov 2026), and Commons photographs of the
// show (Cerevisae, CC BY-SA 4.0, 2019) were taken from this stretch of the bank. No photograph of the crocodiles with
// a licence for this project was found (Commons: none; Mapillary 2024 sequences along the railing here: not in view).
// The pair is therefore placed on the promenade just behind the railing where the node meets the bank, facing the
// river, 4 m apart. Their size and spacing are APPROXIMATE (the blog gives no dimensions).
//
// Q2 banana fritter cart. OSM node 6169950885 "Banana Fritter - pushcart in front of temple" (1.55843 N 110.34557 E)
// lies at the west corner of the Hiang Thian Siang Ti temple's forecourt, at the street edge: (119.0, 8.0), which is
// (u, v) = (+5.95, -0.84) in the temple anchor's frame (u along the street, v towards the street). Until now the game
// drew a generic cart with an umbrella at the forecourt's east corner (u = -6.6). VERIFIED: the corner (OSM, a single
// mapper in 2018, a few metres of error); APPROXIMATE: the exact spot and the way the cart stands.

/** OSM node 12778741083 (the metal sculpture), world metres. */
export const CROC_NODE = { x: 297.5, z: -39.1 };
/** The river bank edge nearest to the node (OSM river area relation 4422752, segment (298.00, -61.19)-(313.18, -50.00)). */
const BANK = { x: 298.0, z: -61.19, tx: 0.8049, tz: 0.5934 };
/** Unit vector from the bank towards the river (and the fountain beyond). */
export const CROC_FACING = { ux: BANK.tz, uz: -BANK.tx };
/** Chunk that holds the pair. */
export const CROC_KEY = '1_-1';
/** Distance of the pair's centre behind the bank edge, and half the distance between the two. */
export const CROC_BACK = 2.4, CROC_HALF_GAP = 2.0;
/** One crocodile: plinth (along the body, across, height) and the length behind / ahead of the model's origin. */
export const CROC = { plinthA0: -2.25, plinthA1: 1.3, plinthB: 0.62, plinthH: 0.32, tail: 2.1, head: 1.95 };

/** The two crocodiles: model origin (on the ground) and the unit vector they face. */
export function crocodiles(): { x: number; z: number; ux: number; uz: number }[] {
  const along = (CROC_NODE.x - BANK.x) * BANK.tx + (CROC_NODE.z - BANK.z) * BANK.tz;
  const px = BANK.x + BANK.tx * along - CROC_FACING.ux * CROC_BACK, pz = BANK.z + BANK.tz * along - CROC_FACING.uz * CROC_BACK;
  return [-1, 1].map((s) => ({ x: px + BANK.tx * CROC_HALF_GAP * s, z: pz + BANK.tz * CROC_HALF_GAP * s, ux: CROC_FACING.ux, uz: CROC_FACING.uz }));
}

/** A rectangle round (x, z): `a0..a1` along (ux, uz), `-hb..hb` across, as a flat ring [x, z, ...]. */
export function rect(x: number, z: number, ux: number, uz: number, a0: number, a1: number, hb: number): number[] {
  const r: number[] = [];
  for (const [a, b] of [[a0, -hb], [a1, -hb], [a1, hb], [a0, hb]]) r.push(x + ux * a - uz * b, z + uz * a + ux * b);
  return r;
}

/** The crocodiles' plinths block walkers and the player (with `iconsEnabled()`; the caller checks). */
export function crocObstacles(key: string): { ring: number[]; h: number }[] {
  if (key !== CROC_KEY) return [];
  return crocodiles().map((c) => ({ ring: rect(c.x, c.z, c.ux, c.uz, CROC.plinthA0, CROC.plinthA1, CROC.plinthB), h: 1.6 }));
}

/** No inferred tree stands on the crocodiles. */
export function crocKeepOut(x: number, z: number): boolean {
  return crocodiles().some((c) => Math.hypot(x - c.x, z - c.z) < 5);
}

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
