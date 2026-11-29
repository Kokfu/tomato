// N3-M2: The Spring Shopping Mall's frontage (pure geometry: the model builder and the sign pass read it).
// Method: kuching-district (docs/night3/m2/the-spring.md has the references and the honesty table).
//
// WHAT IS REAL (OpenStreetMap): the outline (way 166091377, building=retail, building:levels=4, name "The Spring
// Shopping Mall"), Persiaran Spring round it, and the tenants mapped as points inside it (survey 2020-10-06).
// VERIFIED FORM (TheSpringKuching, "The Spring Shopping Mall Kuching.jpg", 2025, CC BY-SA 4.0): a four-storey box clad
// in white-silver aluminium panels with thin dark ribbon windows, a deep white canopy over a glazed ground floor, the
// name in large letters high on the facade, tenants' names on boards spread over the panels, trees and planters in the
// forecourt.
// APPROXIMATE: which face the photograph shows (it is not said); the entrance on face 5 (the face the tour camera
// looks at, east, on Persiaran Spring) and everything about it; where each board hangs. Names on boards: the mall's
// mapped name, and two tenants mapped within 25 m of face 5 (Toys"R"Us is also on a board in the photograph,
// Watsons is mapped only). No logo is reproduced: plain lettering in the board colours.
import { CHUNK_SIZE, QUANT } from '../config.ts';
import type { ChunkData } from '../types.ts';
import { placesEnabled } from './places3.ts';
import { SPRING_WEST_EDGE, SPRING_WEST_SIGNS, ringEdge, springAllRound } from './malls.ts';

export const SPRING_ID = 166091377;
/** The face the frontage is built on (edge index of the mapped ring) and where along it the entrance stands (0..1). */
export const SPRING_FACE = { edge: 5, at: 0.68 };
/** Entrance portal: half width, projection, height; canopy depth and height; forecourt depth. Metres. */
export const SPRING_PORTAL = { half: 6.5, out: 1.2, top: 10.2, canopyOut: 4.6, canopyY: 4.0, fascia: 1.0, forecourt: 7, forecourtHalf: 9 };
/** Mall storeys (ground floor taller), from the mapped 4 levels and 14.2 m. */
export const SPRING_FLOORS = [0, 4.6, 7.8, 11.0];

export interface Face {
  /** Middle of the entrance (world metres), unit vector along the face, unit outward normal, face length, face start. */
  x: number; z: number; ex: number; ez: number; nx: number; nz: number; len: number; ax: number; az: number;
}

export function springFace(data: ChunkData): Face | null {
  if (!placesEnabled()) return null;
  const b = data.buildings.find((q) => q.id === SPRING_ID);
  if (!b) return null;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, r = b.r[0], n = r.length / 2, e = SPRING_FACE.edge, j = (e + 1) % n;
  const ax = ox + r[e * 2] / QUANT, az = oz + r[e * 2 + 1] / QUANT, bx = ox + r[j * 2] / QUANT, bz = oz + r[j * 2 + 1] / QUANT;
  const len = Math.hypot(bx - ax, bz - az), ex = (bx - ax) / len, ez = (bz - az) / len;
  // outward: the side of the face away from the ring's interior (signed area of the whole ring)
  let a2 = 0;
  for (let i = 0, k = n - 1; i < n; k = i, i++) a2 += r[k * 2] * r[i * 2 + 1] - r[i * 2] * r[k * 2 + 1];
  const s = a2 > 0 ? -1 : 1, nx = -ez * s, nz = ex * s;
  const t = len * SPRING_FACE.at;
  return { x: ax + ex * t, z: az + ez * t, ex, ez, nx, nz, len, ax, az };
}

export interface SignSpec { text: string; style: number; x: number; z: number; up: number; ex: number; ez: number; nx: number; nz: number; maxW: number; h: number }
/** Board styles (src/world/places/Labels.ts SIGN_STYLES). */
export const SPRING_STYLE = 8, BOARD_STYLE = 1;
/**
 * The two mapped tenants with a board on face 5: name as mapped, OSM node, metres along the face from its start, height.
 * The nodes project onto the face at 51 m and 62 m; the boards keep that order, moved clear of the entrance portal.
 */
export const SPRING_TENANTS: { text: string; node: number; t: number; up: number }[] = [
  { text: 'TOYS"R"US', node: 6447214587, t: 56, up: 8.6 },
  { text: 'WATSONS', node: 6447389291, t: 63, up: 8.6 },
];

/** Signs of face 5: the mall's name over the entrance and high at the face's north end, the two tenant boards. */
export function springSigns(data: ChunkData): SignSpec[] {
  const f = springFace(data);
  const b = data.buildings.find((q) => q.id === SPRING_ID);
  if (!f || !b || b.n === undefined) return [];
  const at = (t: number, off: number) => [f.ax + f.ex * t + f.nx * off, f.az + f.ez * t + f.nz * off];
  const dir = { ex: f.ex, ez: f.ez, nx: f.nx, nz: f.nz };
  const name = 'THE Spring'; // the mapped name is "The Spring Shopping Mall"; the facade in the photograph reads "THE Spring"
  // over the entrance: on the canopy's front fascia (in the tour camera's frame), and high on the portal
  const P = SPRING_PORTAL, [cx, cz] = [f.x + f.nx * (P.canopyOut + 0.04), f.z + f.nz * (P.canopyOut + 0.04)];
  const out: SignSpec[] = [
    { text: name, style: SPRING_STYLE, x: cx, z: cz, up: P.canopyY + P.fascia / 2, ...dir, maxW: P.half * 2 - 1, h: 0.8 },
    { text: name, style: SPRING_STYLE, ...xz(at(9, 0.08)), up: springAllRound() ? 16.6 : 12.4, ...dir, maxW: 15, h: 2.6 },
  ];
  for (const t of SPRING_TENANTS) out.push({ text: t.text, style: BOARD_STYLE, ...xz(at(t.t, 0.08)), up: t.up, ...dir, maxW: 6.5, h: 1.15 });
  // S3a: the west face over the premium car park, as the photograph shows it (district/malls.ts)
  if (springAllRound()) {
    const w = ringEdge(data, SPRING_ID, SPRING_WEST_EDGE);
    if (w) for (const s of SPRING_WEST_SIGNS) out.push({ text: s.text, style: s.style, x: w.ax + w.ex * s.t + w.nx * 0.1, z: w.az + w.ez * s.t + w.nz * 0.1, up: s.up, ex: w.ex, ez: w.ez, nx: w.nx, nz: w.nz, maxW: s.maxW, h: s.h });
  }
  return out;
}
const xz = ([x, z]: number[]) => ({ x, z });
