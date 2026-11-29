// S3a: The Spring's two mapped surface car parks (district/malls.ts): white bay lines on a grid fitted to the mapped
// aisles, cars in the taken bays (the generic parked car of Jalan Gambier, IndiaStreetMesh.car), the lift gates with
// their booths, and the louvred vents with white railings along the premium car park's road edge (the photograph).
// One merged mesh in the shared landmark material per chunk. Collision: district/malls.ts mallObstacles.
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { CHUNK_SIZE } from '../config.ts';
import { Model, col, type V3 } from './kit.ts';
import { car, kapcai } from '../district/IndiaStreetMesh.ts';
import { BAY, BOOTH as BOOTH_SIZE, SPRING_VENTS, bayCar, chunkBays, gateFrames, springAllRound, springVents } from '../district/malls.ts';

const LINE = col(0xf4f3ee), BAY_TAR = col(0x56585a), BOOTH = col(0xe9e6dc), BOOTH_ROOF = col(0x3f6f8f), GLASS = col(0x3a4c56), ARM_R = col(0xc8262a), ARM_W = col(0xf2f0ea);
const POST = col(0x5d6064), VENT = col(0x3b3734), LOUVRE = col(0x26231f), RAIL = col(0xf1f1ec);

export const buildMallCarParks: LandmarkBuilder = ({ data, ctx }) => {
  if (!springAllRound() || ctx.detail !== 'high') return null;
  const m = new Model().world();
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, here = (x: number, z: number) => x >= ox && x < ox + CHUNK_SIZE && z >= oz && z < oz + CHUNK_SIZE;
  const gy = (x: number, z: number) => ctx.height.sample(x, z);
  /** A flat strip on the ground between two world points, `w` wide. */
  const strip = (ax: number, az: number, bx: number, bz: number, w: number, c: typeof LINE, lift = 0.075) => {
    const L = Math.hypot(bx - ax, bz - az), px = (-(bz - az) / L) * w / 2, pz = ((bx - ax) / L) * w / 2;
    const v = (x: number, z: number): V3 => [x - ox, gy(x, z) + lift, z - oz];
    m.poly([v(ax - px, az - pz), v(bx - px, bz - pz), v(bx + px, bz + pz), v(ax + px, az + pz)], c, [0, -1e4, 0]);
  };
  // bay lines (each shared side drawn once) and the cars
  const bays = chunkBays(data), drawn = new Set<string>();
  for (const b of bays) {
    // S3a fix: the bays read from the walk: a darker tarmac under each bay (in three strips, following the ground), the
    // dividers 0.16 m wide and a line along the back of the row (the pale paving of the generator hid 0.12 m lines)
    for (let k = 0; k < 3; k++) {
      const a = -b.d / 2 + (k * b.d) / 3, c = -b.d / 2 + ((k + 1) * b.d) / 3;
      strip(b.x + b.nx * a, b.z + b.nz * a, b.x + b.nx * c, b.z + b.nz * c, BAY.w, BAY_TAR, 0.05);
    }
    strip(b.x + b.nx * (b.d / 2) - b.ux * 1.25, b.z + b.nz * (b.d / 2) - b.uz * 1.25, b.x + b.nx * (b.d / 2) + b.ux * 1.25, b.z + b.nz * (b.d / 2) + b.uz * 1.25, 0.16, LINE);
    for (const s of [-1, 1]) {
      const sx = b.x + b.ux * s * 1.25, sz = b.z + b.uz * s * 1.25, key = `${Math.round(sx * 4)}:${Math.round(sz * 4)}`;
      if (drawn.has(key)) continue;
      drawn.add(key);
      strip(sx - b.nx * b.d / 2, sz - b.nz * b.d / 2, sx + b.nx * b.d / 2, sz + b.nz * b.d / 2, 0.16, LINE);
    }
    if (b.taken) { const c = bayCar(b); car(m.buf, { x: c.x, z: c.z, tx: c.tx, tz: c.tz, kind: 'car', h: b.seed }, ox, oz, ctx); }
    // (some empty bays hold three kapcai: motorbikes use any bay)
    else if (b.seed % 4 === 1) kapcai(m.buf, { x: b.x, z: b.z, tx: b.ux, tz: b.uz, kind: 'kapcai', h: b.seed }, ox, oz, ctx);
  }
  // lift gates: a striped arm across the way, its post, and a booth on the driver's (right) side where there is one
  for (const gt of gateFrames(data)) {
    const { dx, dz, hw } = gt;
    const rx = -dz, rz = dx, y = gy(gt.x, gt.z); // right of the direction of travel (left-hand traffic: the driver sits right)
    const px = gt.x + rx * (hw + 0.5) - ox, pz = gt.z + rz * (hw + 0.5) - oz;
    m.box(px - 0.18, px + 0.18, pz - 0.18, pz + 0.18, y - 0.1, y + 1.05, POST);
    for (let k = 0; k < 6; k++) {
      const s0 = hw + 0.5 - (k * (hw * 2 + 0.6)) / 6, s1 = hw + 0.5 - ((k + 1) * (hw * 2 + 0.6)) / 6;
      const a: V3 = [gt.x + rx * s0 - ox, y + 0.95, gt.z + rz * s0 - oz], b: V3 = [gt.x + rx * s1 - ox, y + 0.95, gt.z + rz * s1 - oz];
      m.poly([a, b, [b[0], b[1] + 0.09, b[2]], [a[0], a[1] + 0.09, a[2]]], k % 2 ? ARM_W : ARM_R, [a[0] - dx, a[1], a[2] - dz]);
    }
    if (gt.booth) {
      const bx = gt.bx - ox, bz = gt.bz - oz, h = BOOTH_SIZE.half;
      m.box(bx - h + 0.01, bx + h - 0.01, bz - h + 0.01, bz + h - 0.01, y - 0.1, y + 1.0, BOOTH);
      m.box(bx - h, bx + h, bz - h, bz + h, y + 1.0, y + BOOTH_SIZE.h - 0.25, GLASS, null);
      m.box(bx - h - 0.29, bx + h + 0.29, bz - h - 0.29, bz + h + 0.29, y + BOOTH_SIZE.h - 0.25, y + BOOTH_SIZE.h, BOOTH_ROOF);
    }
  }
  // the premium car park's road edge: dark louvred vents every 13.5 m and white railings between them
  const vents = springVents();
  for (let i = 0; i < vents.length; i++) {
    const v = vents[i];
    if (!here(v.x, v.z)) continue;
    const y = gy(v.x, v.z), hw = SPRING_VENTS.w / 2, hd = SPRING_VENTS.d / 2;
    const at = (a: number, b: number): [number, number] => [v.x + v.ux * a + v.nx * b - ox, v.z + v.uz * a + v.nz * b - oz];
    const corners = [at(-hw, -hd), at(hw, -hd), at(hw, hd), at(-hw, hd)];
    const ring = corners.flat();
    m.walls(ring, y - 0.2, y + SPRING_VENTS.h, VENT);
    m.cap(ring, [], y + SPRING_VENTS.h, VENT);
    // louvre slats on the two long faces
    for (const sb of [-hd - 0.02, hd + 0.02]) for (let k = 0; k < 5; k++) {
      const yy = y + 0.45 + k * 0.26, p = (a: number): V3 => { const [x, z] = at(a, sb); return [x, yy, z]; };
      m.poly([p(-hw + 0.25), p(hw - 0.25), [p(hw - 0.25)[0], yy + 0.12, p(hw - 0.25)[2]], [p(-hw + 0.25)[0], yy + 0.12, p(-hw + 0.25)[2]]], LOUVRE, [v.x - ox, yy, v.z - oz]);
    }
    // railing to the next vent: posts every 1.5 m, two rails
    const n = vents[i + 1];
    if (!n) continue;
    const L = Math.hypot(n.x - v.x, n.z - v.z) - SPRING_VENTS.w;
    for (let s = hw + 0.3; s <= hw + L - 0.3; s += 1.5) { const [x, z] = at(s, 0), yy = gy(x + ox, z + oz); m.box(x - 0.04, x + 0.04, z - 0.04, z + 0.04, yy - 0.1, yy + 1.1, RAIL); }
    for (const h of [0.55, 1.08]) {
      const [x0, z0] = at(hw, 0), [x1, z1] = at(hw + L, 0), y0 = gy(x0 + ox, z0 + oz) + h, y1 = gy(x1 + ox, z1 + oz) + h;
      m.tube([x0, y0, z0], [x1, y1, z1], 0.035, 0.035, 4, RAIL);
    }
  }
  return m.mesh(ctx, 'mall-car-parks');
};
