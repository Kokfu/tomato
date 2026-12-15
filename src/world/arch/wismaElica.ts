import * as THREE from 'three';
import type { BuildingData } from '../types.ts';
import type { GeoBuf } from '../Materials.ts';
import { PLAIN_UV } from './CityAtlas.ts';

// Wisma Elica, including voco Kuching. The RH-facing colonnade and grouped
// pale fins are based on the architect's September 2026 photo, not a survey:
// https://www.cosentino.com/en-my/blog/a-facade-built-to-last-the-making-of-voco-kuching-by-ihg/
// Freeze the custom treatment to the measured-height footprint's north edge.
// An older outline, reordered ring or the low raw height gets the standard kit.
export function wismaFront(b: BuildingData, cx: number, cz: number): boolean {
  if (b.id !== 234063601 || b.s || cx !== 2 || cz !== 24 || b.hs !== 3 || b.r.length !== 1) return false;
  const ring = b.r[0];
  return ring.length === 12 && ring[10] === 20502 && ring[11] === 4169 && ring[0] === 4630 && ring[1] === 4544;
}

// Cosmetic faces only. Coordinates along this northern frontage run east
// to west. Stay inside the existing roof line and behind its podium canopy.
export function wismaScreen(walls: GeoBuf, ax: number, az: number, len: number, nx: number, nz: number,
  base: number, podium: number, top: number, fine: boolean): void {
  const dx = nz, dz = -nx;
  const [u, v] = PLAIN_UV;
  const ivory = new THREE.Color(0xf2e6cf), stone = new THREE.Color(0xd8c7ae), side = new THREE.Color(0xa48e74);
  const sill = new THREE.Color(0x98b2ae), teal = new THREE.Color(0x356669), silver = new THREE.Color(0xd0d5cd);
  // Vertical quads with a local normal; order each span so
  // its front is visible from outside even with back-face culling enabled.
  function sheet(a: number, b: number, d0: number, d1: number, y0: number, y1: number, c0: THREE.Color, c1 = c0) {
    const x0 = ax + dx * a + nx * d0, z0 = az + dz * a + nz * d0;
    const x1 = ax + dx * b + nx * d1, z1 = az + dz * b + nz * d1;
    const x = a !== b ? nx : d0 < d1 ? -dx : dx, z = a !== b ? nz : d0 < d1 ? -dz : dz;
    const k = walls.vert(x0, y0, z0, x, 0, z, c0, u, v);
    walls.vert(x1, y0, z1, x, 0, z, c0, u, v);
    walls.vert(x1, y1, z1, x, 0, z, c1, u, v);
    walls.vert(x0, y1, z0, x, 0, z, c1, u, v);
    walls.tri(k, k + 1, k + 2);
    walls.tri(k, k + 2, k + 3);
  }
  function pier(t: number, width: number, depth: number, y0: number, y1: number, c: THREE.Color) {
    const a = t - width / 2, b = t + width / 2;
    sheet(a, b, depth, depth, y0, y1, c, ivory);
    if (fine) {
      sheet(a, a, 0, depth, y0, y1, side);
      sheet(b, b, depth, 0, y0, y1, side);
    }
  }
  const pitch = (top - podium) / 9, ledge = podium + pitch;
  // Sea-green spandrels across the glass, and a pale continuous two-level arcade.
  for (let k = 1; k < 9; k++) {
    const y = podium + k * pitch;
    sheet(0, len, 0.055, 0.055, y, y + 0.67, teal, sill);
  }
  sheet(0, len, 0.07, 0.07, top - 0.08, top + 0.95, sill, silver);
  sheet(0, len, 0.16, 0.16, ledge - 0.87, ledge + 0.28, stone, ivory);
  sheet(0, len, 0.17, 0.17, ledge - 1.12, ledge - 0.87, teal);
  for (let k = 0; k <= 16; k++) pier(0.8 + k * (len - 1.6) / 16, k % 4 ? 0.92 : 1.55, 0.18, base, ledge + 0.28, stone);
  // Five crests, separated by wider stretches of curtain glazing. Keep the
  // profile in Low but omit the shadow returns on the blades and columns.
  for (let group = 0; group < 5; group++) for (let i = 0; i < 8; i++) {
    const t = (group + 0.5) * len / 5 + (i - 3.5) * 3.05;
    const crest = 1 - Math.abs(i - 4) / 4;
    pier(t, 0.38 + 0.24 * crest, 0.22 + 0.16 * crest, ledge + 0.28, top - 2.3 + 3.23 * crest, i % 3 ? stone : ivory);
  }
}
