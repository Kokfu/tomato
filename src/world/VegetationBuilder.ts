import * as THREE from 'three';
import { CHUNK_SIZE, QUANT } from './config.ts';
import type { ChunkData } from './types.ts';
import { AREA_KINDS, ROAD_STYLE, ROAD_TYPES } from './types.ts';
import { airportEnabled, onAirfield } from './district/airport.ts';
import type { RoadType } from './types.ts';
import type { BuildContext } from './ChunkManager.ts';
import type { GeoBuf } from './Materials.ts';
import { pointInRing } from './CollisionWorld.ts';
import { inDistrict } from './district/mainBazaar.ts';
import { statueKeepOut } from './district/padungan.ts';
import { pdOnMedian, pdTrees } from './district/padunganStreet.ts';
import { iconsEnabled } from './icons/iconsFlag.ts';
import { crocKeepOut } from './icons/places.ts';

/** No inferred tree on a statue or a sculpture (the Padungan cats; icons Q1, the bronze crocodiles). */
const keepOut = (x: number, z: number): boolean => statueKeepOut(x, z) || (iconsEnabled() && crocKeepOut(x, z));
import { roadsEnabled, roadWidthCm, ROAD_DEEP_TUNNEL, ROAD_ROUNDABOUT } from './roadsFlag.ts';
import { v5Exclusion } from '../v5/geo.ts';
import { canopyEnabled, canopyUnseen, crownRadius, decodeCanopy } from './canopy.ts';
import { treeTone } from './landcover.ts';
import { ROYAL_HEAD, treeKit, treesEnabled } from './trees.ts';
import type { TreeKit } from './trees.ts';
import { halfAttribute, leavesEnabled } from './leaves.ts';
import { rainShapeOf } from './rainShapes.ts';
import { ROYAL_CLEAR, royalPalmSites } from './royalPalms.ts';
import { chunkInPadang, padangRainTrees, pmEnabled } from './district/padang.ts';
import { chunkInEast, peEnabled, peOnMedian, peRainTrees, peTrees } from './district/padunganEast.ts';
import { taPalms } from './district/tunkuAbdulRahman.ts';
import { CITY_DIP, cityTrees, cityTreesFor } from './district/cityTrees.ts';
import { SPRING_FRONT_TREE, springFrontTrees } from './district/springFront.ts';

/** Tree forms (N1-M2). Species are not mapped anywhere: the mix stands in for Kuching's planting (inferred appearance). */
export const TREE = { rain: 0, palm: 1, small: 2, forest: 3, royal: 4 } as const;
/** Street fix round 2 (`trees`): a round-headed tree has the taller of its two crown shapes (most forest trees, some small ones). */
export const tallCrown = (t: TreeSite): boolean => ((t.a * 31.7) % 1) < (t.kind === TREE.forest ? 0.65 : 0.3);
/**
 * One tree: chunk-local metres, form, and two random numbers in [0, 1) for its size and colour. A tree from the canopy
 * height map (R2) also has its measured height `top` and the factor `wide` its crown is widened by where trees were
 * thinned, and `wood` where it stands among others: 0 by a road to 1 well away from one; without `top` the size is
 * invented from `a` and `b`. `dip`: how far its foot is set into the ground, where the paving round it is uneven.
 */
export interface TreeSite { x: number; z: number; kind: number; a: number; b: number; top?: number; wide?: number; wood?: number; dip?: number }

/** R2: the share of a chunk's canopy crowns each preset draws near the camera (a prefix of the evenly ordered list). */
export const CANOPY_SHARE = { low: 0.4, medium: 0.7, high: 1 } as const;
/** R2: the most canopy crowns a distant chunk draws (eight triangles each). */
export const CANOPY_FAR = { low: 60, medium: 90, high: 130 } as const;
/** R2: drawn crown radius as a share of crownRadius(), and the most a thinned crown is widened near and far. */
export const CANOPY_DRAWN = 0.85, CANOPY_WIDE = { near: 1.25, far: 1.6 } as const;
/** R2: a canopy crown with no other crown within this many metres may be a palm. */
export const PALM_ROOM = 6;
/**
 * R2: a round-headed crown with at least `neighbours` others within `reach` crown radii (x the chunk's thinning) stands
 * in a wood. Equal crowns on bare poles read as a timber plantation, so there the trees are drawn uneven: the top up
 * to `spread` above or below the measured height (the mean stays the measured one), thicker trunks, shades apart.
 * Away from the road the crown also reaches
 * further down and varies more in width, from nothing at `kerb` metres to a carriageway's centre line to all of it at
 * `deep` metres: by the road the clear trunk stays, so no crown walls in the street.
 */
export const CANOPY_WOOD = { reach: 2.7, neighbours: 3, kerb: 8, deep: 24, spread: 0.14 } as const;

interface Kit {
  trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry; palmTrunk: THREE.BufferGeometry; fronds: THREE.BufferGeometry;
  rainWood: THREE.BufferGeometry; rainCrown: THREE.BufferGeometry;
}
let kit: Kit | null = null;

/** Bake a vertical shading gradient into vertex colours (cheap ambient occlusion inside the canopy). */
function shade(g: THREE.BufferGeometry, lo: number, hi: number, dark: number): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = THREE.MathUtils.clamp((p.getY(i) - lo) / (hi - lo), 0, 1);
    const v = dark + (1 - dark) * t;
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const g of parts) {
    const base = pos.length / 3;
    const n = g;
    pos.push(...(n.getAttribute('position').array as Float32Array));
    nor.push(...(n.getAttribute('normal').array as Float32Array));
    if (n.index) for (const i of n.index.array as Uint16Array) idx.push(base + i);
    else for (let i = 0; i < n.getAttribute('position').count; i++) idx.push(base + i);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}
/**
 * Canopy normals point away from one centre below the crown instead of away from each facet, so a crown of a few
 * low-poly lobes is lit as one soft dome (no faceting, no dark seams where lobes cross).
 */
function dome(g: THREE.BufferGeometry, cy: number, flat: number): THREE.BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i), (p.getY(i) - cy) / flat, p.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
/** A limb: an open tapered tube from a to b. */
function limb(a: [number, number, number], b: [number, number, number], ra: number, rb: number, sides: number): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), len = d.length();
  const g = new THREE.CylinderGeometry(rb, ra, len, sides, 1, true).translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP, d.normalize()));
  return g.translate(va.x, va.y, va.z);
}
function shared(): Kit {
  if (kit) return kit;
  const trunk = new THREE.CylinderGeometry(0.14, 0.24, 1, 6, 1, true).translate(0, 0.5, 0);
  // Round-headed tree: a few overlapping low-poly lobes (100 triangles in total; trees are the most numerous objects
  // in view, so the budget per tree is small).
  const lobes: [number, number, number, number][] = [[0, 0, 0, 1], [0.62, -0.12, 0.2, 0.68], [-0.5, -0.08, 0.42, 0.72], [-0.15, -0.1, -0.66, 0.66], [0.1, 0.42, 0.05, 0.6]];
  const crown = shade(dome(merge(lobes.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 0).scale(1, 0.72, 1).rotateY(x * 2.1 + z).translate(x, y, z))), -0.5, 0.8), -0.7, 0.8, 0.5);
  const palmTrunk = new THREE.CylinderGeometry(0.09, 0.16, 1, 5, 1, true).translate(0, 0.5, 0);
  // Coconut-palm crown: arching fronds, each a bent strip that droops toward the tip.
  const fr: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 13; i++) {
    // two tiers: eight long fronds that arch and droop, five shorter ones that stand up in the middle of the crown
    const upper = i >= 8, a = upper ? ((i - 8) / 5) * Math.PI * 2 + 0.4 : (i / 8) * Math.PI * 2 + (i % 2) * 0.2;
    const g = new THREE.PlaneGeometry(0.36, 1, 1, 4).translate(0, 0.5, 0);
    const p = g.getAttribute('position');
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k); // 0 at the stem, 1 at the tip
      const w = p.getX(k) * (1 - t * 0.75);
      if (upper) p.setXYZ(k, w, 0.62 * Math.sin(t * 1.9) - 0.12 * t * t, t * 0.62);
      else p.setXYZ(k, w, 0.28 * Math.sin(t * 2.4) - 0.5 * t * t, t);
    }
    g.computeVertexNormals();
    fr.push(g.rotateY(a));
  }
  const fronds = shade(merge(fr), -0.5, 0.25, 0.62);
  // Rain tree (Samanea saman), Kuching's roadside tree. Unit frame: x and z are scaled by the canopy radius, y by the
  // tree's height. A short thick trunk forks low into spreading limbs that carry a wide, flat umbrella of foliage.
  const forks: [number, number][] = [[0.5, 0.2], [2.5, 0.9], [4.4, 0.35]];
  const rainWood = merge([
    limb([0, 0, 0], [0, 0.4, 0], 0.062, 0.042, 6),
    ...forks.map(([a, t]) => limb([0, 0.34, 0], [Math.cos(a) * 0.5, 0.74 + t * 0.06, Math.sin(a) * 0.5], 0.03, 0.012, 4)),
  ]);
  const umbrella: [number, number, number, number][] = [[0, 0.86, 0, 0.6], [0.6, 0.8, 0.12, 0.52], [0.2, 0.8, 0.62, 0.5], [-0.52, 0.81, 0.36, 0.52], [-0.45, 0.8, -0.45, 0.5], [0.3, 0.8, -0.58, 0.5]];
  const rainCrown = shade(dome(merge(umbrella.map(([x, y, z, r], i) => new THREE.IcosahedronGeometry(r, 1).scale(1, 0.26, 1).rotateY(i * 1.3).translate(x, y, z))), 0.55, 0.3), 0.66, 0.98, 0.42);
  kit = { trunk, crown, palmTrunk, fronds, rainWood, rainCrown };
  return kit;
}
function hash(x: number, z: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** S1: smooth value noise in [0, 1) (bilinear between integer lattice hashes, smoothstep weights). */
function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix + 101, iz + 7), b = hash(ix + 102, iz + 7), c = hash(ix + 101, iz + 8), d = hash(ix + 102, iz + 8);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Spacing in metres of roadside trees by road type (inferred planting; no tree register is mapped). */
const ROADSIDE: Partial<Record<RoadType, number>> = { trunk: 24, primary: 24, secondary: 26, tertiary: 28, residential: 34 };
/** Land uses where no tree is scattered (paved, played on, or already planted by `ptrees`). */
const NO_LOT_TREES = new Set(['parking', 'plaza', 'pitch', 'sand', 'commercial', 'industrial', 'construction', 'wood', 'park']);

/**
 * Where trees stand in a chunk, in chunk-local metres. Deterministic per chunk and preset.
 *  - `trees`: individually mapped OSM trees.
 *  - `ptrees`: positions generated offline inside mapped wood and park polygons.
 *  - N1-M2, inferred: trees along the kerb of the larger roads (rain trees, or palms on some roads) and scattered
 *    trees on open green ground, never on a carriageway, in a building, in water or inside a hand-built street.
 */
export function treeSites(data: ChunkData, ctx: BuildContext, far = false): TreeSite[] {
  const density = ctx.quality.treeDensity, out: TreeSite[] = [];
  // R2: with measured canopy (?canopy), the invented planting (wood and park scatter, kerbside rows, lot trees) is only
  // kept in the cells the source did not observe (`cm`); elsewhere the trees are the canopy's (canopySites below).
  const canopy = canopyEnabled() && data.ct !== undefined, invent = !canopy || data.cm !== undefined;
  const plant = (t: TreeSite): void => { if (!canopy || canopyUnseen(data.cm, t.x, t.z)) out.push(t); };
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  for (let i = 0; i < data.trees.length; i += 2) {
    const x = data.trees[i] / QUANT, z = data.trees[i + 1] / QUANT;
    // Mapped trees inside the test district are drawn as rain trees by district/Dressing.ts.
    if (inDistrict(ox + x, oz + z)) continue;
    const h = hash(data.trees[i] + 91, data.trees[i + 1] + 13);
    out.push({ x, z, kind: h < 0.24 ? TREE.palm : h < 0.6 ? TREE.rain : TREE.small, a: hash(data.trees[i], data.trees[i + 1]), b: hash(data.trees[i + 1] + 17, data.trees[i] - 5) });
  }
  for (let i = 0; invent && i < data.ptrees.length; i += 2) {
    if (density < 1 && hash(data.ptrees[i], data.ptrees[i + 1]) > density) continue;
    const h = hash(data.ptrees[i] + 91, data.ptrees[i + 1] + 13);
    plant({ x: data.ptrees[i] / QUANT, z: data.ptrees[i + 1] / QUANT, kind: h < 0.2 ? TREE.palm : TREE.forest, a: hash(data.ptrees[i], data.ptrees[i + 1]), b: hash(data.ptrees[i + 1] + 17, data.ptrees[i] - 5) });
  }

  // --- inferred planting ---
  const trueRoads = roadsEnabled();
  const roads = data.roads.filter((r) => ROAD_STYLE[ROAD_TYPES[r.t]].group >= 1 && ROAD_TYPES[r.t] !== 'rail' && !(trueRoads && (r.f & ROAD_DEEP_TUNNEL)) && r.p.length >= 4)
    .map((r) => {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < r.p.length; i += 2) { x0 = Math.min(x0, r.p[i]); x1 = Math.max(x1, r.p[i]); z0 = Math.min(z0, r.p[i + 1]); z1 = Math.max(z1, r.p[i + 1]); }
      return { p: r.p, hw: roadWidthCm(r) / QUANT / 2, x0: x0 / QUANT, z0: z0 / QUANT, x1: x1 / QUANT, z1: z1 / QUANT };
    });
  const builds = data.buildings.map((b) => {
    const r = b.r[0];
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
    return { r, closed: [...r, r[0], r[1]], x0: x0 / QUANT, z0: z0 / QUANT, x1: x1 / QUANT, z1: z1 / QUANT };
  });
  const segDist = (p: number[], x: number, z: number): number => {
    let best = Infinity;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i] / QUANT, az = p[i + 1] / QUANT, dx = p[i + 2] / QUANT - ax, dz = p[i + 3] / QUANT - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return best;
  };
  /** True where a trunk may stand: `clear` metres from every carriageway and building, on dry land, outside the hand-built streets. */
  const free = (x: number, z: number, clear: number): boolean => {
    if (x < 1 || z < 1 || x > CHUNK_SIZE - 1 || z > CHUNK_SIZE - 1) return false;
    const wx = ox + x, wz = oz + z;
    if (inDistrict(wx, wz) || (v5Exclusion.active && v5Exclusion.inCorridor(wx, wz)) || keepOut(wx, wz)) return false;
    for (const r of roads) {
      const m = r.hw + clear;
      if (x < r.x0 - m || x > r.x1 + m || z < r.z0 - m || z > r.z1 + m) continue;
      if (segDist(r.p, x, z) < m) return false;
    }
    for (const b of builds) {
      const m = clear + 1;
      if (x < b.x0 - m || x > b.x1 + m || z < b.z0 - m || z > b.z1 + m) continue;
      if (pointInRing(x * QUANT, z * QUANT, b.r) || segDist(b.closed, x, z) < m) return false;
    }
    // buildings of neighbouring chunks that reach across the border, and the river
    return !ctx.collision.insideStructure(wx, wz, ctx.height.sample(wx, wz) + 1) && !ctx.collision.inWater(wx, wz);
  };
  // Along the kerb: every `step` metres on both sides, staggered. One road keeps one species, as a planted avenue does.
  const inPolyLocal = (xCm: number, zCm: number, poly: number[][]): boolean => {
    if (!pointInRing(xCm, zCm, poly[0])) return false;
    for (let k = 1; k < poly.length; k++) if (pointInRing(xCm, zCm, poly[k])) return false;
    return true;
  };
  for (const r of invent ? data.roads : []) {
    const type = ROAD_TYPES[r.t], step = ROADSIDE[type];
    if (!step || r.f & 3 || (trueRoads && (r.f & (ROAD_DEEP_TUNNEL | ROAD_ROUNDABOUT)))) continue;
    const minor = type === 'residential', off = roadWidthCm(r) / QUANT / 2 + (minor ? 2.6 : 3.4), palms = hash(r.id, 7) < 0.28;
    let run = hash(r.id, 3) * step, n = 0;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const ax = r.p[i] / QUANT, az = r.p[i + 1] / QUANT, dx = r.p[i + 2] / QUANT - ax, dz = r.p[i + 3] / QUANT - az, len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      for (; run < len; run += step / 2, n++) {
        const side = n % 2 ? 1 : -1, t = run / len, x = ax + dx * t + (-dz / len) * off * side, z = az + dz * t + (dx / len) * off * side;
        if (trueRoads && data.med?.some((m) => inPolyLocal(x * QUANT, z * QUANT, m))) continue; // medians get their own row below
        const k = hash(Math.round((ox + x) * 4), Math.round((oz + z) * 4));
        if (k > (minor ? 0.5 : 0.92) * Math.min(1, density + 0.25)) continue;
        if (free(x, z, minor ? 1.4 : 1.9)) plant({ x, z, kind: minor ? (k < 0.2 ? TREE.palm : TREE.small) : palms ? TREE.palm : TREE.rain, a: hash(Math.round(x * 9) + 5, Math.round(z * 9)), b: hash(Math.round(z * 7), Math.round(x * 7) + 3) });
      }
      run -= len;
    }
  }
  // N2-M2 (?roads=1): palms and ornamental trees on roundabout central islands (`rbi`) and dual-carriageway medians (`med`).
  if (trueRoads && (data.rbi?.length || data.med?.length)) {
    const ringEdgeDist = (x: number, z: number, ring: number[]): number => {
      let best = Infinity;
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const ax = ring[j] / QUANT, az = ring[j + 1] / QUANT, vx = ring[i] / QUANT - ax, vz = ring[i + 1] / QUANT - az;
        const u = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
        best = Math.min(best, Math.hypot(ax + vx * u - x, az + vz * u - z));
      }
      return best;
    };
    const clearInIsland = (x: number, z: number, poly: number[][], margin: number): boolean => {
      if (x < 1 || z < 1 || x > CHUNK_SIZE - 1 || z > CHUNK_SIZE - 1) return false;
      const wx = ox + x, wz = oz + z;
      if (inDistrict(wx, wz) || keepOut(wx, wz) || (v5Exclusion.active && v5Exclusion.inCorridor(wx, wz))) return false;
      if (!inPolyLocal(x * QUANT, z * QUANT, poly)) return false;
      for (const ring of poly) if (ringEdgeDist(x, z, ring) < margin) return false;
      return !ctx.collision.insideBuilding(wx, wz, ctx.height.sample(wx, wz) + 1, false) && !ctx.collision.inWater(wx, wz);
    };
    // Roundabout islands: always try a central palm/cluster, plus a 13 m grid of palms and shrubs on larger islands.
    for (const poly of data.rbi ?? []) {
      let sx = 0, sz = 0, x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      const r0 = poly[0], nv = r0.length / 2;
      for (let i = 0; i < r0.length; i += 2) {
        const px = r0[i] / QUANT, pz = r0[i + 1] / QUANT;
        sx += px / nv; sz += pz / nv;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz);
      }
      if (clearInIsland(sx, sz, poly, 0.9)) {
        const k = hash(Math.round((ox + sx) * 5), Math.round((oz + sz) * 5));
        // S1: on a small island (the residential rings, about 4 m across) a palm's crown covered the whole island and its
        // kerb; it gets a low shrub instead.
        const edge = x0 < 0.05 || z0 < 0.05 || x1 > CHUNK_SIZE - 0.05 || z1 > CHUNK_SIZE - 0.05; // a piece cut by the chunk border
        const small = !edge && (x1 - x0) * (z1 - z0) < 110;
        out.push({ x: sx, z: sz, kind: small ? TREE.small : TREE.palm, a: small ? k * 0.4 : k, b: small ? 0.1 * hash(Math.round((oz + sz) * 7), Math.round((ox + sx) * 3)) : hash(Math.round((oz + sz) * 7), Math.round((ox + sx) * 3)) });
      }
      const step = 13;
      // S1: a large island planted on an even grid looked machine-made (#16, #19, #35, #46, #59 ...). There the grid
      // is thinned by a smooth 45 m noise into clumps with open lawn between them, and each clump gets a rain tree.
      // (a piece cut by a chunk border counts as large, so one island is never planted two ways on the two sides)
      const large = (x1 - x0) * (z1 - z0) > 2500 || x0 < 0.05 || z0 < 0.05 || x1 > CHUNK_SIZE - 0.05 || z1 > CHUNK_SIZE - 0.05;
      for (let gz = Math.floor((oz + z0) / step); gz <= Math.floor((oz + z1) / step); gz++) {
        for (let gx = Math.floor((ox + x0) / step); gx <= Math.floor((ox + x1) / step); gx++) {
          const k = hash(gx * 7 + 3, gz * 11 + 5);
          if (density < 1 && k > density + 0.15) continue;
          const wx = (gx + 0.2 + 0.6 * hash(gx, gz + 19)) * step, wz = (gz + 0.2 + 0.6 * hash(gx + 23, gz)) * step;
          const clump = large ? smoothNoise(wx / 45, wz / 45) : 1;
          if (clump < 0.48) continue;
          const lx = wx - ox, lz = wz - oz;
          if (Math.hypot(lx - sx, lz - sz) < 5.5 || !clearInIsland(lx, lz, poly, large && clump > 0.72 && k < 0.3 ? 5 : 1.5)) continue;
          const kind = large && clump > 0.72 && k < 0.3 ? TREE.rain : k < 0.68 ? TREE.palm : TREE.small;
          out.push({ x: lx, z: lz, kind, a: hash(gx + 5, gz), b: hash(gx, gz + 9) });
        }
      }
    }
    // Dual-carriageway medians: planted every ~18 m where clear width >= 2.0 m.
    const mStep = 18;
    for (const poly of data.med ?? []) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < poly[0].length; i += 2) {
        const px = poly[0][i] / QUANT, pz = poly[0][i + 1] / QUANT;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz);
      }
      for (let gz = Math.floor((oz + z0) / mStep); gz <= Math.floor((oz + z1) / mStep); gz++) {
        for (let gx = Math.floor((ox + x0) / mStep); gx <= Math.floor((ox + x1) / mStep); gx++) {
          const k = hash(gx * 13 + 7, gz * 17 + 3);
          if (k > 0.78 * Math.min(1, density + 0.2)) continue;
          const wx = (gx + 0.22 + 0.56 * hash(gx + 3, gz + 41)) * mStep, wz = (gz + 0.22 + 0.56 * hash(gx + 53, gz + 7)) * mStep;
          const lx = wx - ox, lz = wz - oz;
          if (!clearInIsland(lx, lz, poly, 0.95)) continue;
          if (pdOnMedian(wx, wz, 1) || peOnMedian(wx, wz)) continue; // street fix 4 and 12: Jalan Padungan's medians have their own planting (below)
          const s = hash(gx + 29, gz + 11);
          out.push({ x: lx, z: lz, kind: s < 0.62 ? TREE.palm : s < 0.88 ? TREE.small : TREE.rain, a: hash(gx + 1, gz), b: hash(gx, gz + 2) });
        }
      }
    }
  }
  // Street fix 4: the rain trees on the median of Jalan Padungan's shophouse street (district/padunganStreet.ts).
  for (const t of pdTrees(data.cx, data.cz)) out.push({ x: t.x - data.cx * CHUNK_SIZE, z: t.z - data.cz * CHUNK_SIZE, kind: TREE.rain, a: hash(Math.round(t.s) + 5, 71), b: hash(Math.round(t.s), 19) });
  // Street fix 12: Jalan Padungan east (district/padunganEast.ts): the rain trees and palm clumps the photographs show
  // where the height map holds no tops, and the median's palms and round-headed trees.
  for (const t of peTrees(data.cx, data.cz)) {
    const k = Math.round(t.s * 10), b = hash(k, 19);
    const wide = t.kind === 'rain' ? (t.r ?? 10) / (crownRadius(t.top) * CANOPY_DRAWN * (0.8 + b * 0.35) * 1.25) : 1;
    out.push({ x: t.x - data.cx * CHUNK_SIZE, z: t.z - data.cz * CHUNK_SIZE, kind: t.kind === 'rain' ? TREE.rain : t.kind === 'palm' ? TREE.palm : TREE.forest, a: hash(k + 5, 71), b, top: t.top, wide });
  }
  // Street fix 13: the coconut palms on the hotel's lawn on Jalan Tunku Abdul Rahman (district/tunkuAbdulRahman.ts).
  for (const t of taPalms(data.cx, data.cz)) out.push({ x: t.x - data.cx * CHUNK_SIZE, z: t.z - data.cz * CHUNK_SIZE, kind: TREE.palm, a: hash(t.k + 5, 71), b: hash(t.k, 19), top: t.top });
  // Street fix round 4: the tree in each round planter of The Spring's forecourt (district/springFront.ts).
  for (const t of springFrontTrees(data.cx, data.cz)) out.push({ x: t.x - data.cx * CHUNK_SIZE, z: t.z - data.cz * CHUNK_SIZE, kind: TREE.small, a: 0.9 - t.k * 0.25, b: 0.35 + t.k * 0.3, top: SPRING_FRONT_TREE.top + t.k * 0.5, wide: SPRING_FRONT_TREE.wide });
  // Scattered on open green ground: one candidate per 30 m cell.
  const paved = data.areas.filter((a) => NO_LOT_TREES.has(AREA_KINDS[a.k]));
  const CELL = 30, cells = Math.ceil(CHUNK_SIZE / CELL);
  for (let j = 0; invent && j < cells; j++) for (let i = 0; i < cells; i++) {
    const gx = data.cx * cells + i, gz = data.cz * cells + j, k = hash(gx * 3 + 1, gz * 5 + 2);
    if (k > 0.5 * density) continue;
    const x = (i + 0.1 + 0.8 * hash(gx, gz + 77)) * CELL, z = (j + 0.1 + 0.8 * hash(gx + 31, gz)) * CELL;
    if (paved.some((a) => pointInRing(x * QUANT, z * QUANT, a.r[0])) || !free(x, z, 2.6)) continue;
    const s = hash(gx + 9, gz + 4);
    plant({ x, z, kind: s < 0.22 ? TREE.rain : s < 0.5 ? TREE.palm : TREE.small, a: hash(gx + 2, gz), b: hash(gx, gz + 2) });
  }
  // Street fix round 2 (`trees`): the rows of royal palms the street photographs show (royalPalms.ts). They stand
  // whatever the canopy map says, and no other tree is drawn within ROYAL_CLEAR metres of one.
  const royal = treesEnabled() ? royalPalmSites(data).filter((p) => !ctx.collision.insideStructure(ox + p.x, oz + p.z, ctx.height.sample(ox + p.x, oz + p.z) + 1) && !ctx.collision.inWater(ox + p.x, oz + p.z)) : [];
  const nearRoyal = (t: TreeSite): boolean => royal.some((p) => (p.x - t.x) ** 2 + (p.z - t.z) ** 2 < ROYAL_CLEAR * ROYAL_CLEAR);
  if (canopy) {
    for (const t of canopySites(data, ctx.quality.name, far)) {
      const wx = ox + t.x, wz = oz + t.z;
      if (!inDistrict(wx, wz) && !(v5Exclusion.active && v5Exclusion.inCorridor(wx, wz)) && !keepOut(wx, wz)) out.push(t);
    }
  }
  // S3c: nothing grows on the airfield (inside the aerodrome outline; district/airport.ts, ?airport=1)
  if (royal.length) {
    const kept = out.filter((t) => !nearRoyal(t));
    out.length = 0; out.push(...kept);
    for (const p of royal) out.push({ x: p.x, z: p.z, kind: TREE.royal, a: hash(p.s * 7 + 3, 41), b: hash(p.s * 5 + 1, 23) });
  }
  // Street fix round 4 (`citytrees`): the old town's rain trees and promenade palms, drawn by Dressing.ts before.
  // (sizes through measure(): a palm without `top` stands 6 + 5.5 a metres with fronds of 2.6 + 1.1 b)
  if (!far && cityTreesFor(ctx.quality.name)) for (const t of cityTrees(data)) {
    const wx = Math.round((ox + t.x) * 10), wz = Math.round((oz + t.z) * 10), b = hash(wz + 17, wx - 5), dip = CITY_DIP, top = t.top + dip;
    if (t.palm) out.push({ x: t.x, z: t.z, kind: TREE.palm, dip, a: (top - 6) / 5.5, b: (t.r - 2.6) / 1.1 + (b - 0.5) * 0.5 });
    else out.push({ x: t.x, z: t.z, kind: TREE.rain, dip, a: hash(wx, wz), b, top, wide: t.r / (crownRadius(top) * CANOPY_DRAWN * (0.8 + b * 0.35) * 1.25) });
  }
  if (airportEnabled()) { const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE; return out.filter((t) => !onAirfield(ox + t.x, oz + t.z)); }
  return out;
}

/**
 * R2: the canopy trees of a chunk (world/canopy.ts), without keep-outs. The offline pass (tools/generate-world/
 * build-canopy.ts) already kept the trunks off roads, buildings, water and the hand-built places. The height is the
 * measured one; the form is not mapped and is chosen here (inferred): rain trees for most tall crowns beside the larger
 * roads, palms only where a crown stands alone (a palm in a clump pokes through its neighbours), darker round crowns for
 * the taller trees. A preset or a distant chunk draws a prefix of the list (which covers the chunk evenly) and widens
 * its crowns a little to keep the cover (more only far away, where the widening cannot be read as one huge tree).
 */
export function canopySites(data: ChunkData, preset: keyof typeof CANOPY_SHARE, far = false): TreeSite[] {
  const all = decodeCanopy(data.ct);
  if (!all.length) return [];
  let n = Math.ceil(all.length * CANOPY_SHARE[preset]);
  if (far) n = Math.min(n, CANOPY_FAR[preset]);
  const wide = Math.min(far ? CANOPY_WIDE.far : CANOPY_WIDE.near, (data.cs ?? 1) ** 0.7 * (all.length / n) ** 0.35);
  const big = data.roads.filter((r) => ROADSIDE[ROAD_TYPES[r.t]] !== undefined && ROAD_TYPES[r.t] !== 'residential' && !(r.f & 3));
  const streets = data.roads.filter((r) => ROAD_STYLE[ROAD_TYPES[r.t]].group >= 1 && ROAD_TYPES[r.t] !== 'rail' && !(r.f & 2));
  /** Metres from a point to the nearest of the roads' centre lines, looking no further than `far`. */
  const roadDistance = (roads: ChunkData['roads'], x: number, z: number, far: number): number => {
    let best = far * far;
    for (const r of roads) {
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const ax = r.p[i] / QUANT, az = r.p[i + 1] / QUANT, dx = r.p[i + 2] / QUANT - ax, dz = r.p[i + 3] / QUANT - az;
        const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, (x - ax - dx * u) ** 2 + (z - az - dz * u) ** 2);
      }
    }
    return Math.sqrt(best);
  };
  const nearBig = (x: number, z: number): boolean => roadDistance(big, x, z, 17) < 16;
  const alone = (i: number): boolean => all.every((o, j) => j === i || (o.x - all[i].x) ** 2 + (o.z - all[i].z) ** 2 >= PALM_ROOM * PALM_ROOM);
  const inWood = (i: number): boolean => {
    // counted over the whole stored list, so a tree is in a wood on every preset or on none
    const reach = (CANOPY_WOOD.reach * crownRadius(all[i].h) * (data.cs ?? 1)) ** 2;
    for (let j = 0, c = 0; j < all.length; j++) if (j !== i && (all[j].x - all[i].x) ** 2 + (all[j].z - all[i].z) ** 2 <= reach && ++c >= CANOPY_WOOD.neighbours) return true;
    return false;
  };
  const out: TreeSite[] = [];
  // Street fix round 2, place 10 (district/padang.ts): round Padang Merdeka the tallest measured tops are very large
  // rain trees, each taking in the tops within its reach; the same trees on every preset and in the far chunk.
  const padang = pmEnabled() && chunkInPadang(data.cx, data.cz) ? padangRainTrees(all, data.cx, data.cz) : null;
  if (padang) for (const t of padang.trees) {
    const wx = Math.round((data.cx * CHUNK_SIZE + t.x) * 2), wz = Math.round((data.cz * CHUNK_SIZE + t.z) * 2), b = hash(wz + 17, wx - 5);
    // measure() draws a measured rain tree crownRadius(top) x CANOPY_DRAWN x wide x (0.8 + 0.35 b) x 1.25 wide: `wide` is set to give r
    out.push({ x: t.x, z: t.z, kind: TREE.rain, a: hash(wx, wz), b, top: t.h, wide: t.r / (crownRadius(t.h) * CANOPY_DRAWN * (0.8 + b * 0.35) * 1.25) });
  }
  // Street fix round 2, place 12 (district/padunganEast.ts): the same rule on the strip north of Jalan Padungan east.
  const east = peEnabled() && chunkInEast(data.cx, data.cz) ? peRainTrees(all, data.cx, data.cz) : null;
  if (east) for (const t of east.trees) {
    const wx = Math.round((data.cx * CHUNK_SIZE + t.x) * 2), wz = Math.round((data.cz * CHUNK_SIZE + t.z) * 2), b = hash(wz + 17, wx - 5);
    out.push({ x: t.x, z: t.z, kind: TREE.rain, a: hash(wx, wz), b, top: t.h, wide: t.r / (crownRadius(t.h) * CANOPY_DRAWN * (0.8 + b * 0.35) * 1.25) });
  }
  for (let i = 0; i < n; i++) {
    if (padang?.taken[i] || east?.taken[i]) continue;
    const { x, z, h } = all[i];
    const wx = Math.round((data.cx * CHUNK_SIZE + x) * 2), wz = Math.round((data.cz * CHUNK_SIZE + z) * 2);
    const s = hash(wx + 31, wz + 57), a = hash(wx, wz), b = hash(wz + 17, wx - 5);
    const kind = h >= 9 && s < 0.6 && nearBig(x, z) ? TREE.rain : h >= 5 && h <= 15 && s > 0.55 && alone(i) ? TREE.palm : h >= 9 ? TREE.forest : TREE.small;
    const round = kind === TREE.small || kind === TREE.forest;
    if (!round || !inWood(i)) { out.push({ x, z, kind, a, b, top: h, wide }); continue; }
    const { kerb, deep } = CANOPY_WOOD;
    out.push({ x, z, kind, a, b, top: h, wide, wood: Math.max(0, Math.min(1, (roadDistance(streets, x, z, deep) - kerb) / (deep - kerb))) });
  }
  return out;
}

/**
 * Size of a tree in metres: trunk (or clear stem) height `h`, crown radius `r`, and for a round-headed tree the
 * crown's vertical radius `ry`, its centre's height `cy` and the trunk's thickness factor `girth`.
 */
export function measure(t: TreeSite): { h: number; r: number; ry: number; cy: number; girth: number } {
  if (t.top !== undefined) {
    // R2: the whole tree is the measured height; in a wood it varies a little round it (CANOPY_WOOD)
    const wood = t.wood !== undefined, deep = t.wood ?? 0, v = woodVariation(t), mix = (p: number, q: number) => p + (q - p) * deep;
    // drawn narrower than the radius the crowns were spaced by (neighbours still meet), and uneven from tree to tree
    const top = wood ? Math.max(3, t.top * (1 + CANOPY_WOOD.spread * (2 * v - 1))) : t.top;
    const r = crownRadius(top) * CANOPY_DRAWN * (t.wide ?? 1) * mix(0.8 + t.b * 0.35, 0.75 + ((v * 5.7) % 1) * 0.55);
    if (t.kind === TREE.rain) return { h: top, r: r * 1.25, ry: 0, cy: 0, girth: 1 };
    if (t.kind === TREE.palm) { const f = Math.max(2, Math.min(3.6, 0.3 * top)); return { h: Math.max(2, top - 0.45 * f), r: f, ry: 0, cy: 0, girth: 1 }; }
    // the unit crown reaches 0.85 above its centre and 0.64 below; it fills the upper half to two thirds of the height
    // (a shallow crown on a long bare trunk reads as a plantation of lollipops); in a wood it reaches further down
    const ry = mix(Math.min(r * 1.6, top * (0.34 + t.a * 0.12)), Math.min(r * 2.4, top * (0.5 + t.a * 0.14))), cy = top - 0.85 * ry;
    return { h: Math.max(0.6, cy - 0.4 * ry), r, ry, cy, girth: (0.65 + top * 0.05 + t.b * 0.25) * (wood ? 1.2 : 1) };
  }
  // a royal palm of a row: a clear stem of 9 to 12 m under a head of 3.4 to 4 m fronds (the row is even, as planted)
  if (t.kind === TREE.royal) { const h = 9 + t.a * 3, r = 3.4 + t.b * 0.6; return { h, r, ry: r, cy: h + r * 0.5, girth: 0.84 + t.b * 0.14 }; }
  const [h, r] = t.kind === TREE.rain ? [10 + t.a * 5, 6 + t.b * 3.5] : t.kind === TREE.palm ? [6 + t.a * 5.5, 2.6 + t.b * 1.1]
    : t.kind === TREE.small ? [2.2 + t.a * 1.4, 1.7 + t.b * 1.1] : [3.2 + t.a * 3.2, 2.8 + t.b * 2.4];
  return { h, r, ry: r * (0.8 + t.a * 0.3), cy: h + r * 0.5, girth: 1 + t.b * 0.8 };
}
/** A third number in [0, 1) of a wood tree, independent of its turn (`a`) and colour (`b`). */
const woodVariation = (t: TreeSite): number => (t.a * 13.7 + t.b * 7.3) % 1;
/** The height of a drawn tree's top above the ground (metres), for reports and tests. */
export function treeTop(t: TreeSite): number {
  const s = measure(t);
  return t.kind === TREE.rain ? s.h : t.kind === TREE.palm ? s.h + 0.45 * s.r : t.kind === TREE.royal ? s.h + ROYAL_HEAD * s.r : s.cy + 0.85 * s.ry;
}
/** Triangles of one drawn tree of a form near the camera (the far crown is eight). */
export function treeTriangles(kind: number, tall = false): number {
  const k = kitNow(), n = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  return kind === TREE.rain ? n(k.rainWood) + n(k.rainCrown) : kind === TREE.palm ? n(k.palmTrunk) + n(k.fronds) : kind === TREE.royal ? n(k.royalTrunk) + n(k.royalFronds)
    : n(k.trunk) + n(tall ? k.crownTall : k.crown);
}
function crownColour(t: TreeSite, c: THREE.Color, tone: readonly number[] | null): THREE.Color {
  // R2: neighbouring crowns of a wood differ in shade, or they merge into one repeated shape
  if (t.wood !== undefined) leafColour(t, c).multiplyScalar(0.78 + ((woodVariation(t) * 3.1) % 1) * 0.4);
  else leafColour(t, c);
  // MAP-REALISM-03 (?realmap, chunks with land cover): crowns toned to the deep green the satellite measures
  if (tone) { c.r *= tone[0]; c.g *= tone[1]; c.b *= tone[2]; }
  return c;
}
function leafColour(t: TreeSite, c: THREE.Color): THREE.Color {
  if (treesEnabled()) {
    // Street fix round 2: a wider spread from tree to tree. Each tree leans to one of three greens (olive, a yellower
    // green, a deep bluish green) and varies round it; the average stays near the colours before, which the land
    // cover's tone (crownColour) was fitted to.
    // (the bluish lean is half a step: a full one read as teal crowns; the olive one keeps its saturation, or it reads khaki)
    const v = (t.a * 5.3 + t.b * 9.1) % 1, lean = v < 0.3 ? -0.028 : v < 0.62 ? 0 : 0.018, sat = v < 0.3 ? 0.02 : v < 0.62 ? 0.08 : 0;
    if (t.kind === TREE.rain) return c.setHSL(0.285 + lean + (t.b - 0.5) * 0.04, 0.5 + sat + (t.a - 0.5) * 0.14, 0.19 + t.b * 0.06 - lean * 0.5);
    if (t.kind === TREE.palm) return c.setHSL(0.275 + lean * 0.6 + (t.b - 0.5) * 0.05, 0.5 + sat, 0.28 + t.a * 0.09);
    if (t.kind === TREE.royal) return c.setHSL(0.29 + (t.b - 0.5) * 0.03, 0.5, 0.25 + t.a * 0.05);
    if (t.kind === TREE.small) return c.setHSL(0.285 + lean * 1.2 + (t.b - 0.5) * 0.08, 0.52 + sat + (t.a - 0.5) * 0.2, 0.235 + t.b * 0.09 - lean * 0.3);
    return c.setHSL(0.31 + lean + (t.b - 0.5) * 0.06, 0.5 + sat + (t.a - 0.5) * 0.18, 0.18 + t.b * 0.1 - lean * 0.3);
  }
  if (t.kind === TREE.rain) return c.setHSL(0.27 + t.b * 0.04, 0.4 + t.a * 0.12, 0.2 + t.b * 0.07);
  if (t.kind === TREE.palm) return c.setHSL(0.25 + t.b * 0.05, 0.5, 0.27 + t.a * 0.08);
  if (t.kind === TREE.small) return c.setHSL(0.24 + t.b * 0.09, 0.48 + t.a * 0.16, 0.26 + t.b * 0.1);
  return c.setHSL(0.28 + t.b * 0.06, 0.45 + t.a * 0.15, 0.2 + t.b * 0.09);
}

/** Bark colour of the shared trunk material (src/world/Materials.ts), for trees baked into one mesh. */
const BARK = new THREE.Color(0x9a8468);
/** The royal palm's pale grey stem (baked trees). */
const ROYAL_BARK = new THREE.Color(0xb6b3ab);
/** The tree shapes in use: the `trees` kit (trees.ts), or the kit before it with its one crown and its one palm. */
function kitNow(): Kit & { crownTall: THREE.BufferGeometry; royalTrunk: THREE.BufferGeometry; royalFronds: THREE.BufferGeometry; rainShape?: TreeKit['rainShape'] } {
  if (treesEnabled()) return treeKit();
  const k = shared();
  return { ...k, crownTall: k.crown, royalTrunk: k.palmTrunk, royalFronds: k.fronds };
}

/**
 * Low preset: every tree of the chunk baked into ONE mesh (the plain vertex-colour furniture material), so trees cost
 * a phone one draw call per chunk instead of up to six. Same shapes and colours, without the leaf-noise shading.
 */
/** (exported for tests/unit/leaves.test.ts) */
export function bakeTrees(parts: { geo: THREE.BufferGeometry; matrix: THREE.Matrix4; colour: THREE.Color }[], ctx: BuildContext): THREE.Mesh {
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.geo.getAttribute('position').count; ni += p.geo.index!.count; }
  // Leaf cards (leaves.ts): every vertex carries its place in the leaf atlas and the offset to its pivot (the wood and
  // the palms keep still: offset 0). The cards add about a fifth more vertices; to keep the bytes a chunk uploads as
  // they were (36 a vertex), a bake with cards stores normals in 4 bytes, colours, uv and pivot offsets in half floats
  // (route E on the phone hitched as the bigger tree meshes streamed in). Without cards the bake is as before.
  const leaves = leavesEnabled(), idx = new Uint32Array(ni), pos = new Float32Array(nv * 3);
  const nor = leaves ? null : new Float32Array(nv * 3), col = leaves ? null : new Float32Array(nv * 3);
  const nor8 = leaves ? new Int8Array(nv * 4) : null, col16 = leaves ? new Uint16Array(nv * 4) : null;
  const uvs = leaves ? new Uint16Array(nv * 2) : null, piv = leaves ? new Uint16Array(nv * 4) : null;
  const half = THREE.DataUtils.toHalfFloat, ONE = half(1), snorm = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 127);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), lin = new THREE.Matrix3();
  let o = 0, io = 0;
  for (const { geo, matrix, colour } of parts) {
    const gp = geo.getAttribute('position'), gn = geo.getAttribute('normal'), gc = geo.getAttribute('color'), gi = geo.index!.array;
    const gu = geo.getAttribute('uv'), gl = geo.getAttribute('leaf');
    nm.getNormalMatrix(matrix); lin.setFromMatrix4(matrix);
    for (let i = 0; i < gp.count; i++) {
      const j = o + i;
      v.fromBufferAttribute(gp, i).applyMatrix4(matrix).toArray(pos, j * 3);
      // (street fix round 2: all three channels of the shape's own shading; only the first was read, so a tinted
      // gradient came out grey. The kit before `trees` stores equal channels, so it draws as it did.)
      const kr = gc ? gc.getX(i) : 1, kg = gc ? gc.getY(i) : 1, kb = gc ? gc.getZ(i) : 1;
      v.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize();
      if (!leaves) {
        v.toArray(nor!, j * 3);
        col![j * 3] = colour.r * kr; col![j * 3 + 1] = colour.g * kg; col![j * 3 + 2] = colour.b * kb;
        continue;
      }
      nor8![j * 4] = snorm(v.x); nor8![j * 4 + 1] = snorm(v.y); nor8![j * 4 + 2] = snorm(v.z);
      col16![j * 4] = half(colour.r * kr); col16![j * 4 + 1] = half(colour.g * kg); col16![j * 4 + 2] = half(colour.b * kb); col16![j * 4 + 3] = ONE;
      if (gl) {
        // (the offset is a vector: scaled and turned with the tree, not moved)
        v.set(gl.getX(i), gl.getY(i), gl.getZ(i)).applyMatrix3(lin);
        piv![j * 4] = half(v.x); piv![j * 4 + 1] = half(v.y); piv![j * 4 + 2] = half(v.z); piv![j * 4 + 3] = half(gl.getW(i));
        uvs![j * 2] = half(gu.getX(i)); uvs![j * 2 + 1] = half(gu.getY(i));
      }
    }
    for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + o;
    o += gp.count; io += gi.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (!leaves) {
    g.setAttribute('normal', new THREE.BufferAttribute(nor!, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col!, 3));
  } else {
    // (four components, so every attribute stays 4-byte aligned: the normal's fourth is unused by the shader's vec3,
    // the colour's is an alpha of 1, read as vertex alpha by the material)
    g.setAttribute('normal', new THREE.BufferAttribute(nor8!, 4, true));
    g.setAttribute('color', halfAttribute(col16!, 4));
    g.setAttribute('uv', halfAttribute(uvs!, 2));
    g.setAttribute('leaf', halfAttribute(piv!, 4));
  }
  g.setIndex(new THREE.BufferAttribute(nv > 65535 ? idx : new Uint16Array(idx), 1));
  g.computeBoundingSphere();
  // (with leaf cards the baked trees have a material of their own, the furniture's plus the cards: no new draw call)
  return new THREE.Mesh(g, leaves ? ctx.mats.treeBake : ctx.mats.furniture);
}

/** Trees of a nearby (high-detail) chunk: at most six instanced meshes whatever the number of trees (one baked mesh on Low). */
export function buildVegetation(data: ChunkData, ctx: BuildContext): THREE.Object3D[] {
  const sites = treeSites(data, ctx), tone = treeTone(data.lc);
  // hand-built places and unobserved cells (`cm`) keep their planting's colours too
  const toneAt = (t: TreeSite) => (tone && !canopyUnseen(data.cm, t.x, t.z) ? tone : null);
  if (!sites.length) return [];
  if (ctx.quality.name === 'low') {
    const k = kitNow(), parts: { geo: THREE.BufferGeometry; matrix: THREE.Matrix4; colour: THREE.Color }[] = [];
    const q = new THREE.Quaternion(), ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
    const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: THREE.Color) =>
      parts.push({ geo, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)), colour });
    for (const t of sites) {
      const { h, r, ry, cy, girth } = measure(t), y = ctx.height.sample(ox + t.x, oz + t.z) - (t.dip ?? 0), leaf = crownColour(t, new THREE.Color(), toneAt(t));
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.a * 6.283);
      if (t.kind === TREE.rain) {
        // (round 4 `rainvary`: one of the bent shapes)
        const own = k.rainShape?.(rainShapeOf(t.a));
        add(own?.wood ?? k.rainWood, t.x, y, t.z, r, h, r, BARK.clone().multiplyScalar(0.55));
        add(own?.crown ?? k.rainCrown, t.x, y, t.z, r, h, r, leaf);
      } else if (t.kind === TREE.palm) {
        add(k.palmTrunk, t.x, y, t.z, 1, h, 1, BARK);
        add(k.fronds, t.x, y + h, t.z, r, r, r, leaf);
      } else if (t.kind === TREE.royal) {
        add(k.royalTrunk, t.x, y, t.z, girth, h, girth, ROYAL_BARK);
        add(k.royalFronds, t.x, y + h, t.z, r, r, r, leaf);
      } else {
        add(k.trunk, t.x, y, t.z, girth, h, girth, BARK.clone().multiplyScalar(0.8));
        add(tallCrown(t) ? k.crownTall : k.crown, t.x, y + cy, t.z, r, ry, r, leaf);
      }
    }
    return [bakeTrees(parts, ctx)];
  }
  const k = kitNow(), count = [0, 0, 0, 0, 0], two = k.crownTall !== k.crown;
  let tall = 0;
  for (const t of sites) { count[t.kind]++; if (two && (t.kind === TREE.small || t.kind === TREE.forest) && tallCrown(t)) tall++; }
  const mk = (g: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
    const m = new THREE.InstancedMesh(g, mat, n);
    m.userData.sharedGeometry = true;
    return m;
  };
  const round = count[TREE.small] + count[TREE.forest];
  // (street fix round 2: the round-headed tree has two crown shapes, so one more instanced mesh where both grow)
  const trunks = mk(k.trunk, ctx.mats.trunk, round), crowns = mk(k.crown, ctx.mats.crown, round - tall), tcrowns = mk(k.crownTall, ctx.mats.crown, tall);
  const ytrunks = mk(k.royalTrunk, ctx.mats.trunk, count[TREE.royal]), yfronds = mk(k.royalFronds, ctx.mats.frond, count[TREE.royal]);
  const ptrunks = mk(k.palmTrunk, ctx.mats.trunk, count[TREE.palm]), fronds = mk(k.fronds, ctx.mats.frond, count[TREE.palm]);
  const rwood = mk(k.rainWood, ctx.mats.trunk, count[TREE.rain]), rcrowns = mk(k.rainCrown, ctx.mats.crown, count[TREE.rain]);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  let it = 0, ip = 0, ir = 0, ic = 0, itc = 0, iy = 0;
  for (const t of sites) {
    const { h, r, ry, cy, girth } = measure(t), y = ctx.height.sample(ox + t.x, oz + t.z) - (t.dip ?? 0);
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.a * 6.283);
    if (t.kind === TREE.rain) {
      m.compose(p.set(t.x, y, t.z), q, s.set(r, h, r));
      rwood.setMatrixAt(ir, m);
      rwood.setColorAt(ir, c.setRGB(0.5 + t.b * 0.14, 0.47 + t.b * 0.14, 0.46 + t.b * 0.14)); // dark, furrowed bark
      rcrowns.setMatrixAt(ir, m);
      rcrowns.setColorAt(ir, crownColour(t, c, toneAt(t)));
      ir++;
    } else if (t.kind === TREE.palm) {
      m.compose(p.set(t.x, y, t.z), q, s.set(1, h, 1));
      ptrunks.setMatrixAt(ip, m);
      ptrunks.setColorAt(ip, c.setRGB(0.95 + t.b * 0.1, 0.93 + t.b * 0.1, 0.9 + t.b * 0.1)); // pale grey stem
      m.compose(p.set(t.x, y + h, t.z), q, s.set(r, r, r));
      fronds.setMatrixAt(ip, m);
      fronds.setColorAt(ip, crownColour(t, c, toneAt(t)));
      ip++;
    } else if (t.kind === TREE.royal) {
      m.compose(p.set(t.x, y, t.z), q, s.set(girth, h, girth));
      ytrunks.setMatrixAt(iy, m);
      const pale = 1 + t.b * 0.08;
      ytrunks.setColorAt(iy, c.setRGB(1.45 * pale, 1.95 * pale, 2.95 * pale)); // pale grey: the shared bark colour (linear 0.32, 0.23, 0.14) taken out again
      m.compose(p.set(t.x, y + h, t.z), q, s.set(r, r, r));
      yfronds.setMatrixAt(iy, m);
      yfronds.setColorAt(iy, crownColour(t, c, toneAt(t)));
      iy++;
    } else {
      m.compose(p.set(t.x, y, t.z), q, s.set(girth, h, girth));
      trunks.setMatrixAt(it, m);
      trunks.setColorAt(it, c.setRGB(0.72 + t.a * 0.16, 0.64 + t.a * 0.16, 0.56 + t.a * 0.16));
      m.compose(p.set(t.x, y + cy, t.z), q, s.set(r, ry, r));
      const tallOne = two && tallCrown(t), cm = tallOne ? tcrowns : crowns, ci = tallOne ? itc++ : ic++;
      cm.setMatrixAt(ci, m);
      cm.setColorAt(ci, crownColour(t, c, toneAt(t)));
      it++;
    }
  }
  const out: THREE.Object3D[] = [];
  for (const mesh of [trunks, crowns, tcrowns, ptrunks, fronds, rwood, rcrowns, ytrunks, yfronds]) {
    if (!mesh.count) { mesh.dispose(); continue; }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = mesh === crowns || mesh === tcrowns || mesh === fronds || mesh === rcrowns || mesh === yfronds;
    // leaf cards cast leafy shadows (built in the worker: serialize.ts gives the rebuilt mesh the same material)
    const depth = (mesh.material as THREE.Material).userData.k3LeafDepth as THREE.Material | undefined;
    if (depth) mesh.customDepthMaterial = depth;
    mesh.receiveShadow = mesh === rwood;
    mesh.computeBoundingSphere();
    out.push(mesh);
  }
  return out;
}

/**
 * Trees of a distant (low-detail) chunk: one eight-triangle crown each, added to the chunk's plain wall geometry so
 * the far city keeps its tree cover without a single extra draw call.
 */
export function addFarTrees(data: ChunkData, ctx: BuildContext, buf: GeoBuf): void {
  const tone = treeTone(data.lc), toneAt = (t: TreeSite) => (tone && !canopyUnseen(data.cm, t.x, t.z) ? tone : null);
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, top = new THREE.Color(), low = new THREE.Color();
  for (const t of treeSites(data, ctx, true)) {
    const { h, r, ry, cy: mid } = measure(t), y = ctx.height.sample(ox + t.x, oz + t.z);
    const palm = t.kind === TREE.palm || t.kind === TREE.royal, rain = t.kind === TREE.rain, real = t.top !== undefined;
    const w = palm ? r * 0.75 : rain ? r * 1.05 : r, cy = palm ? y + h : rain ? y + h * 0.82 : real ? y + mid - 0.1 * ry : y + h + r * 0.4;
    const up = palm ? r * 0.3 : rain ? h * 0.14 : real ? ry * 0.95 : r * 0.75, down = rain ? h * 0.1 : up * 0.8;
    crownColour(t, top, toneAt(t)); low.copy(top).multiplyScalar(0.55);
    const a0 = t.a * 6.283, n = buf.count;
    buf.vert(t.x, cy + up, t.z, 0, 1, 0, top);
    buf.vert(t.x, cy - down, t.z, 0, -1, 0, low);
    for (let i = 0; i < 4; i++) { const a = a0 + i * 1.5708, cx = Math.cos(a), cz = Math.sin(a); buf.vert(t.x + cx * w, cy, t.z + cz * w, cx * 0.6, 0.8, cz * 0.6, low.clone().lerp(top, 0.6)); }
    for (let i = 0; i < 4; i++) { const a = n + 2 + i, b = n + 2 + ((i + 1) % 4); buf.tri(n, b, a); buf.tri(n + 1, a, b); }
  }
}
