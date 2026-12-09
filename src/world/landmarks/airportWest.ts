// West pickup and garden, based on Medelam's 2024 garden photograph. Positions of
// individual plants and waiting cars are approximate. Use the chunk furniture mesh
// so the foreground never extends the terminal's culling bounds or adds a draw call.
import { getFlags } from '../../flags.ts';
import { CHUNK_SIZE } from '../config.ts';
import type { BuildContext } from '../ChunkManager.ts';
import type { GeoBuf } from '../Materials.ts';
import type { ChunkData } from '../types.ts';
import { airportEnabled, frontXZ, WEST_PICKUP_CARS } from '../district/airport.ts';
import { car } from '../district/IndiaStreetMesh.ts';
import { Model, col, type V3 } from './kit.ts';

const blades = [0x67803b, 0x88a84d, 0x516f32, 0xa2aa56].map(col);
const crown = [0x466434, 0x637c39, 0x889548].map(col);
const bark = col(0x766852), contact = col(0x555456);

function rosette(m: Model, x: number, y: number, z: number, phase: number): void {
  for (let k = 0; k < 8; k++) {
    const angle = phase + k * 2.4, dx = Math.cos(angle), dz = Math.sin(angle);
    const length = 0.36 + (k % 4) * 0.095, h = 0.31 + (k % 3) * 0.12;
    const p = (r: number, w: number, up: number): V3 => [x + r * dx - w * dz, y + up, z + r * dz + w * dx];
    const base = p(0, 0, 0), ridge = p(length * 0.6, 0, h), tip = p(length, 0, h * 0.69);
    for (const side of [-1, 1]) {
      const edge = p(length * 0.52, side * 0.09, h * 0.82);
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
    const pad: V3[] = [];
    for (let i = 0; i < 10; i++) {
      const u = Math.cos(i * Math.PI / 5) * 2.05, v = Math.sin(i * Math.PI / 5) * 0.89;
      const x = c.x + u * c.tx - v * c.tz, z = c.z + u * c.tz + v * c.tx;
      pad.push([x - ox, ctx.height.sample(x, z) + 0.025, z - oz]);
    }
    m.poly(pad, contact);
    car(buf, { ...c, kind: 'car', h: c.seed }, ox, oz, ctx);
  }
  // Clipped shrubs in the footprint of the old squared hedge, plus shorter
  // strap-leaf plants where the garden tapers towards its west end.
  for (let i = 0; i < 21; i++) {
    const t = 136 + i * 1.95, [x, z] = frontXZ(t, -20.68);
    const y = ctx.height.sample(x, z), scale = 0.88 + (i % 3) * 0.08;
    m.lathe(x - ox, z - oz, [[0.11, y], [0.10, y + 0.57]], 5, bark);
    m.lathe(x - ox, z - oz, [[0.29, y + 0.4], [0.86 * scale, y + 0.61],
      [0.95 * scale, y + 0.93], [0.65, y + 1.19], [0, y + 1.26]], 8, (band) => crown[Math.min(band, 2)], i * 0.43);
  }
  for (let i = 0; i < 34; i++) {
    const t = 148 + i * 1.03, [x, z] = frontXZ(t, -21.28 - 0.46 * Math.sin(i * 1.8));
    rosette(m, x - ox, ctx.height.sample(x, z), z - oz, i * 1.16);
  }
}
