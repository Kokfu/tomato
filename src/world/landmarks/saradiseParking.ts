// S3b: Saradise's car parks (district/saradise.ts): rows of bays at right angles to the one-way loop roads and the mapped
// parking aisles, each on a darker tarmac with white lines, cars in the taken bays (the generic parked car of Jalan
// Gambier, IndiaStreetMesh.car) and kapcai in threes in some empty ones, and lamp posts along the rows. One merged mesh
// in the shared landmark material per chunk. Collision: district/saradise.ts saradiseObstacles. APPROXIMATE (rule).
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { CHUNK_SIZE } from '../config.ts';
import { Model, col, type V3 } from './kit.ts';
import { car, kapcai } from '../district/IndiaStreetMesh.ts';
import { SBAY, chunkSaradiseBays, nearParkedCar, sBayCar, saradiseEnabled, type SBay } from '../district/saradise.ts';
import type { ChunkData } from '../types.ts';
import type { BuildContext } from '../ChunkManager.ts';

const LINE = col(0xf4f3ee), BAY_TAR = col(0x55575a), POLE = col(0x8a8e92), LAMP = col(0xeeeee6);

export const buildSaradiseParking: LandmarkBuilder = ({ data, ctx }) => {
  if (!saradiseEnabled() || ctx.detail !== 'high') return null;
  const bays = chunkSaradiseBays(data);
  if (!bays.length) return null;
  const m = new Model().world();
  drawBays(m, bays, data, ctx, nearParkedCar);
  return m.mesh(ctx, 'saradise-parking');
};

/**
 * Rows of bays into a chunk-local model (S3c's airport car park uses it too): darker tarmac, white lines, a car in each
 * taken bay, kapcai in threes in one empty bay in four, a lamp post at every eighth bay clear of the cars (`nearCar`).
 * `plain`: the cars have the simpler wheel arches on every preset (the airport's 322 cars in one chunk).
 */
export function drawBays(m: Model, bays: SBay[], data: ChunkData, ctx: BuildContext, nearCar: (x: number, z: number, d: number) => boolean, plain = false): void {
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  const gy = (x: number, z: number) => ctx.height.sample(x, z);
  /** A flat strip on the ground between two world points, `w` wide. */
  const strip = (ax: number, az: number, bx: number, bz: number, w: number, c: typeof LINE, lift = 0.075) => {
    const L = Math.hypot(bx - ax, bz - az), px = (-(bz - az) / L) * w / 2, pz = ((bx - ax) / L) * w / 2;
    const v = (x: number, z: number): V3 => [x - ox, gy(x, z) + lift, z - oz];
    m.poly([v(ax - px, az - pz), v(bx - px, bz - pz), v(bx + px, bz + pz), v(ax + px, az + pz)], c, [0, -1e4, 0]);
  };
  const drawn = new Set<string>();
  let k = 0;
  for (const b of bays) {
    const hw = SBAY.w / 2;
    for (let s = 0; s < 3; s++) {
      const a = -b.d / 2 + (s * b.d) / 3, c = -b.d / 2 + ((s + 1) * b.d) / 3;
      strip(b.x + b.nx * a, b.z + b.nz * a, b.x + b.nx * c, b.z + b.nz * c, SBAY.w, BAY_TAR, 0.05);
    }
    strip(b.x + b.nx * (b.d / 2) - b.ux * hw, b.z + b.nz * (b.d / 2) - b.uz * hw, b.x + b.nx * (b.d / 2) + b.ux * hw, b.z + b.nz * (b.d / 2) + b.uz * hw, 0.16, LINE);
    for (const s of [-1, 1]) {
      const sx = b.x + b.ux * s * hw, sz = b.z + b.uz * s * hw, key = `${Math.round(sx * 4)}:${Math.round(sz * 4)}`;
      if (drawn.has(key)) continue;
      drawn.add(key);
      strip(sx - b.nx * b.d / 2, sz - b.nz * b.d / 2, sx + b.nx * b.d / 2, sz + b.nz * b.d / 2, 0.16, LINE);
    }
    if (b.taken) { const c = sBayCar(b); car(m.buf, { x: c.x, z: c.z, tx: c.tx, tz: c.tz, kind: 'car', h: b.seed, row: plain }, ox, oz, ctx); }
    else if (b.seed % 4 === 1) kapcai(m.buf, { x: b.x, z: b.z, tx: b.ux, tz: b.uz, kind: 'kapcai', h: b.seed }, ox, oz, ctx);
    // a lamp post at the back of every eighth bay of a row, between two bays, clear of every parked car
    const lx = b.x + b.ux * hw + b.nx * (b.d / 2 + 0.25), lz = b.z + b.uz * hw + b.nz * (b.d / 2 + 0.25);
    if (k++ % 8 === 4 && !nearCar(lx, lz, 0.3)) {
      const px = lx - ox, pz = lz - oz, y = gy(lx, lz);
      m.tube([px, y - 0.1, pz], [px, y + 7.5, pz], 0.09, 0.06, 6, POLE);
      m.tube([px, y + 7.4, pz], [px - b.nx * 1.2, y + 7.6, pz - b.nz * 1.2], 0.05, 0.05, 4, POLE);
      m.box(px - b.nx * 1.2 - 0.3, px - b.nx * 1.2 + 0.3, pz - b.nz * 1.2 - 0.3, pz - b.nz * 1.2 + 0.3, y + 7.45, y + 7.62, LAMP);
    }
  }
}
