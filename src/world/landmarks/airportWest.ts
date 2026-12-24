// West pickup and garden, based on Medelam's 2024 garden photograph. Positions of
// individual plants and waiting cars are approximate. Use the chunk furniture mesh
// so the foreground never extends the terminal's culling bounds or adds a draw call.
import { SphereGeometry } from 'three';
import { getFlags } from '../../flags.ts';
import { CHUNK_SIZE } from '../config.ts';
import type { BuildContext } from '../ChunkManager.ts';
import type { GeoBuf } from '../Materials.ts';
import type { ChunkData } from '../types.ts';
import { airportEnabled, frontXZ, kerbTravellers, WEST_BEDS, WEST_PICKUP_CARS } from '../district/airport.ts';
import { car } from '../district/IndiaStreetMesh.ts';
import { Model, col, type V3 } from './kit.ts';

const blades = [0x67803b, 0x88a84d, 0x516f32, 0xa2aa56].map(col);
const foliage = [0x829547, 0x98a851, 0x708f46, 0x9fa658].map(col);
const stone = col(0xb3b2a9), kerbFace = col(0x838781), mulch = col(0x704b39);
const paving = [0xa4a6a3, 0x9da19f, 0xa7a9a7, 0x9fa29f, 0xa5a5a1].map(col);
const joints = col(0x797d79), steel = col(0xc2c7c8), tyre = col(0x44484a);
// Smooth shared vertices soften the crown at grazing angles, including with GTAO.
let ball: SphereGeometry | undefined, nearBall: SphereGeometry | undefined;
function shrub(buf: GeoBuf, x: number, y: number, z: number, radius: number, height: number, seed: number, near: boolean): void {
  ball ??= new SphereGeometry(1, 12, 5);
  // Spend the extra silhouette vertices only on the last bed by the footpath.
  const shape = near ? (nearBall ??= new SphereGeometry(1, 18, 8)) : ball;
  const pos = shape.getAttribute('position'), start = buf.count;
  const tint = foliage[seed % foliage.length], colour = tint.clone();
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i), v = pos.getY(i), w = pos.getZ(i);
    const noise = Math.sin(u * 6 + seed) * Math.cos(w * 5 + v * 3);
    const scale = 1 + 0.055 * noise;
    const nx = u / radius, ny = Math.max(0.22, v / height + 0.38), nz = w / radius;
    const len = Math.hypot(nx, ny, nz);
    const mottling = near ? 0.12 * Math.sin(21 * u + 8 * w) * Math.cos(17 * w + v) : 0;
    colour.copy(tint).multiplyScalar(0.85 + 0.16 * v + 0.08 * noise + mottling);
    buf.vert(x + radius * u * scale, y + height * v * scale, z + radius * w * scale, nx / len, ny / len, nz / len, colour);
  }
  // The ball's last row of triangles closes its underside, down by the soil: never seen.
  const index = shape.index!, sides = shape.parameters.widthSegments;
  for (let i = 0; i < index.count - 3 * sides; i += 3) buf.tri(start + index.getX(i), start + index.getX(i + 1), start + index.getX(i + 2));
  if (!near) return;
  // Paired leaflets follow the surface of the nearest crowns. Their midribs
  // sit just proud of the core so they stay legible at a grazing angle.
  for (let i = 0; i < 80; i++) {
    const v = (i + 0.5) / 80 * 1.55 - 0.55, ring = Math.sqrt(1 - v * v);
    const angle = i * 2.39996 + seed, ca = Math.cos(angle), sa = Math.sin(angle);
    const u = ca * ring, w = sa * ring;
    const scale = 1.025 + 0.055 * Math.sin(u * 6 + seed) * Math.cos(w * 5 + v * 3);
    const px = x + radius * u * scale, py = y + height * v * scale, pz = z + radius * w * scale;
    const nx = u, ny = Math.max(0.24, v + 0.32), nz = w, norm = Math.hypot(nx, ny, nz);
    colour.copy(tint).multiplyScalar(1.07 + 0.22 * Math.sin(i));
    const vertex = (along: number, across: number) => buf.vert(
      px - sa * along - ca * v * across, py + ring * across, pz + ca * along - sa * v * across,
      nx / norm, ny / norm, nz / norm, colour);
    const a = vertex(-0.045, -0.008), b = vertex(-0.004, 0.022), c = vertex(0.049, 0.016), d = vertex(0.008, -0.014);
    buf.tri(a, b, c); buf.tri(a, c, d);
  }
}
const bark = col(0x766852), contact = col(0x555456);

function rosette(m: Model, x: number, y: number, z: number, phase: number, blade = 8): void {
  for (let k = 0; k < blade; k++) {
    const angle = phase + k * 2.4, dx = Math.cos(angle), dz = Math.sin(angle);
    const length = 0.22 + (k % 4) * 0.048, h = 0.17 + (k % 3) * 0.052;
    const p = (r: number, w: number, up: number): V3 => [x + r * dx - w * dz, y + up, z + r * dz + w * dx];
    const base = p(0, 0, 0), ridge = p(length * 0.6, 0, h), tip = p(length, 0, h * 0.69);
    for (const side of [-1, 1]) {
      const edge = p(length * 0.52, side * 0.047, h * 0.82);
      m.poly([base, ridge, edge], blades[(k + side + 1) % 4]);
      m.poly([edge, ridge, tip], blades[(k + side + 1) % 4]);
    }
  }
}

export function drawWestKerb(buf: GeoBuf, data: ChunkData, ctx: BuildContext): void {
  if (data.cx !== -2 || data.cz !== 30 || !airportEnabled() || !getFlags().airportfix) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  const m = new Model(buf);
  for (const c of WEST_PICKUP_CARS) {
    if (!getFlags().carfix) {
      const pad: V3[] = [];
      for (let i = 0; i < 10; i++) {
        const u = Math.cos(i * Math.PI / 5) * 2.05, v = Math.sin(i * Math.PI / 5) * 0.89;
        const x = c.x + u * c.tx - v * c.tz, z = c.z + u * c.tz + v * c.tx;
        pad.push([x - ox, ctx.height.sample(x, z) + 0.025, z - oz]);
      }
      m.poly(pad, contact);
    }
    car(buf, { ...c, kind: 'car', h: c.seed }, ox, oz, ctx);
  }
  const point = (t: number, s: number, h: number): V3 => {
    const [x, z] = frontXZ(t, s);
    return [x - ox, ctx.height.sample(x, z) + h, z - oz];
  };
  const strip = (a: number, b: number, s0: number, s1: number, h: number, colour: typeof stone) =>
    m.poly([point(a, s0, h), point(b, s0, h), point(b, s1, h), point(a, s1, h)], colour);

  // Staggered courses sit outside the road's kerb and drain. Their mortar also
  // provides a sharp boundary against the mown terrain on both quality tiers.
  for (let t = 135; t < 196; t += 2) strip(t, Math.min(196, t + 2), -22.98, -21.41, 0.055, joints);
  for (let row = 0; row < 3; row++) {
    const s = -22.98 + row * 0.47;
    for (let t = 135 - (row % 2) * 0.385; t < 196; t += 0.77) {
      const a = Math.max(135, t) + 0.009, b = Math.min(196, t + 0.77) - 0.009;
      if (a < b) strip(a, b, s + 0.008, s + 0.462, 0.071, paving[(Math.round(t * 13) + row) % paving.length]);
    }
  }
  for (let t = 135; t < 196; t += 1.28) {
    const end = Math.min(t + 1.26, 196);
    strip(t, end, -21.57, -21.41, 0.095, stone);
    m.poly([point(t, -21.41, 0.095), point(end, -21.41, 0.095), point(end, -21.41, 0.01), point(t, -21.41, 0.01)], kerbFace, point(t, -21.53, 0.04));
  }
  for (const [bed, [a, b]] of WEST_BEDS.entries()) {
    // Bevel the ends of each raised bed. Soil and the kerb share the same
    // footprint profile, with the kerb ring wrapping its sloping sides.
    const rim = (inset: number) => {
      const lo = a + inset, hi = b - inset, back = -21.14 + inset, front = -19.72 - inset, tip = 0.33;
      return [[lo + tip, back], [hi - tip, back], [hi, back + tip], [hi, front - tip],
        [hi - tip, front], [lo + tip, front], [lo, front - tip], [lo, back + tip]];
    };
    const outer = rim(0), inner = rim(0.12), centre = point((a + b) / 2, -20.43, 0.08);
    m.poly(inner.map(([t, s]) => point(t, s, 0.14)), mulch);
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length;
      const at = (ring: number[][], k: number, h: number) => point(ring[k][0], ring[k][1], h);
      m.poly([at(outer, i, 0.015), at(outer, j, 0.015), at(outer, j, 0.19), at(outer, i, 0.19)], kerbFace, centre);
      m.poly([at(outer, i, 0.19), at(outer, j, 0.19), at(inner, j, 0.19), at(inner, i, 0.19)], stone);
      m.poly([at(inner, i, 0.14), at(inner, j, 0.14), at(inner, j, 0.19), at(inner, i, 0.19)], kerbFace);
    }
    for (let t = a + 1, i = 0; t < b - 0.65; t += 1.56, i++) {
      const [x, y, z] = point(t, -20.42, 0.58);
      const tall = bed < 3 && i === 2;
      if (tall) m.tube([x, y - 0.42, z], [x + 0.05, y + 1.0, z], 0.09, 0.055, 6, bark);
      shrub(buf, x, y + (tall ? 1.34 : 0.05 * Math.sin(i)), z, tall ? 0.82 : 0.66, tall ? 0.82 : 0.42, bed * 7 + i, bed === WEST_BEDS.length - 1);
      const [lx, ly, lz] = point(t + 0.5, -20.91, 0.15);
      rosette(m, lx, ly, lz, i * 1.8 + bed, bed === WEST_BEDS.length - 1 ? 8 : 7);
    }
  }

  // Life draws the S3c queue with its standing walker. Its three west poses
  // also have a static low-detail representation in the furniture batch.
  if (!getFlags().life) kerbTravellers().slice(0, 3).forEach((p, i) => {
    const y = ctx.height.sample(p.x, p.z);
    m.frame({ cx: p.x - ox, cz: p.z - oz, ux: Math.cos(p.heading), uz: -Math.sin(p.heading) });
    const shirt = col([0x3b8297, 0xcf8556, 0xd3c8af][i]), skin = col([0xbb8867, 0xc19677, 0xb38365][i]);
    for (const side of [-1, 1]) {
      m.tube([side * 0.105, y + 0.84, 0], [side * 0.12, y + 0.09, side * 0.04], 0.10, 0.065, 6, tyre);
      m.box(side * 0.12 - 0.067, side * 0.12 + 0.067, side * 0.04 - 0.08, side * 0.04 + 0.15, y + 0.02, y + 0.12, tyre);
      m.tube([side * 0.19, y + 1.32, 0], [side * 0.24, y + 1.02, 0.04], 0.075, 0.055, 6, shirt);
      m.tube([side * 0.24, y + 1.02, 0.04], [side * 0.23, y + 0.82, 0.10], 0.05, 0.04, 5, skin);
    }
    m.lathe(0, 0, [[0.16, y + 0.78], [0.19, y + 1.17], [0.21, y + 1.33], [0.095, y + 1.41]], 8, shirt);
    m.lathe(0, 0, [[0.055, y + 1.39], [0.113, y + 1.49], [0.12, y + 1.58], [0.09, y + 1.67], [0, y + 1.69]], 8, k => k < 2 ? skin : tyre);
  });
  m.world();
  // Trolley at the gap between two pickup cars. Four wheels, a low bag shelf
  // and an open tubular back read as a trolley from the fixed portrait view.
  const [cx, y, cz] = point(158.95, 1.50, 0);
  m.frame({ cx, cz, ux: WEST_PICKUP_CARS[0].tx, uz: WEST_PICKUP_CARS[0].tz });
  for (const side of [-1, 1]) {
    for (const end of [-0.32, 0.32]) m.tube([end, y + 0.105, side * 0.23], [end, y + 0.105, side * 0.29], 0.10, 0.10, 8, tyre, true);
    m.tube([-0.38, y + 0.23, side * 0.25], [-0.47, y + 0.98, side * 0.25], 0.03, 0.03, 6, steel);
  }
  m.tube([-0.47, y + 0.98, -0.25], [-0.47, y + 0.98, 0.25], 0.035, 0.035, 6, steel);
  m.tube([-0.44, y + 0.62, -0.25], [-0.44, y + 0.62, 0.25], 0.022, 0.022, 5, steel);
  m.box(-0.42, 0.42, -0.27, 0.27, y + 0.19, y + 0.25, steel);
  m.box(-0.3, 0.19, -0.21, 0.21, y + 0.25, y + 0.55, col(0xa65c38));
}
