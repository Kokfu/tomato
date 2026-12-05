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
import { treeProto, buildLeafCardCrown, buildShadeDecalGeo, applyCheapCrownStyle } from './treeProto.ts';

/** Tree forms (N1-M2). Species are not mapped anywhere: the mix stands in for Kuching's planting (inferred appearance). */
export const TREE = { rain: 0, palm: 1, small: 2, forest: 3 } as const;
/**
 * One tree: chunk-local metres, form, and two random numbers in [0, 1) for its size and colour. A tree from the canopy
 * height map (R2) also has its measured height `top` and the factor `wide` its crown is widened by where trees were
 * thinned, and `wood` where it stands among others: 0 by a road to 1 well away from one; without `top` the size is
 * invented from `a` and `b`.
 */
export interface TreeSite { x: number; z: number; kind: number; a: number; b: number; top?: number; wide?: number; wood?: number }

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
  cardCrown?: THREE.BufferGeometry; cardRainCrown?: THREE.BufferGeometry; shadeDecal?: THREE.BufferGeometry;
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
  const tp = treeProto();
  const trunk = new THREE.CylinderGeometry(0.14, 0.24, 1, 6, 1, true).translate(0, 0.5, 0);
  // Round-headed tree: a few overlapping low-poly lobes (100 triangles in total; trees are the most numerous objects
  // in view, so the budget per tree is small).
  const lobes: [number, number, number, number][] = tp.cheap
    ? [[0, 0.05, 0, 0.88], [0.58, -0.1, 0.24, 0.62], [-0.52, -0.06, 0.38, 0.66], [-0.14, -0.1, -0.62, 0.62], [0.16, 0.44, 0.06, 0.56], [-0.36, 0.32, -0.26, 0.48], [0.36, 0.24, -0.34, 0.46]]
    : [[0, 0, 0, 1], [0.62, -0.12, 0.2, 0.68], [-0.5, -0.08, 0.42, 0.72], [-0.15, -0.1, -0.66, 0.66], [0.1, 0.42, 0.05, 0.6]];
  const crownBase = dome(merge(lobes.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, tp.cheap ? 1 : 0).scale(1, 0.72, 1).rotateY(x * 2.1 + z).translate(x, y, z))), -0.5, 0.8);
  const crown = tp.cheap ? applyCheapCrownStyle(crownBase, -0.7, 0.85, 0.14) : shade(crownBase, -0.7, 0.8, 0.5);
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
  const umbrella: [number, number, number, number][] = tp.cheap
    ? [[0.04, 0.89, -0.04, 0.48], [0.64, 0.81, 0.14, 0.42], [0.22, 0.82, 0.66, 0.40], [-0.56, 0.82, 0.38, 0.42], [-0.48, 0.80, -0.46, 0.40], [0.34, 0.81, -0.60, 0.38], [-0.14, 0.92, 0.26, 0.34], [0.36, 0.90, -0.18, 0.32]]
    : [[0, 0.86, 0, 0.6], [0.6, 0.8, 0.12, 0.52], [0.2, 0.8, 0.62, 0.5], [-0.52, 0.81, 0.36, 0.52], [-0.45, 0.8, -0.45, 0.5], [0.3, 0.8, -0.58, 0.5]];
  const rainBase = dome(merge(umbrella.map(([x, y, z, r], i) => new THREE.IcosahedronGeometry(r, 1).scale(1, 0.26, 1).rotateY(i * 1.3).translate(x, y, z))), 0.55, 0.3);
  const rainCrown = tp.cheap ? applyCheapCrownStyle(rainBase, 0.66, 0.98, 0.14) : shade(rainBase, 0.66, 0.98, 0.42);
  kit = {
    trunk, crown, palmTrunk, fronds, rainWood, rainCrown,
    cardCrown: tp.cards ? buildLeafCardCrown(false) : undefined,
    cardRainCrown: tp.cards ? buildLeafCardCrown(true) : undefined,
    shadeDecal: tp.decals ? buildShadeDecalGeo() : undefined,
  };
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
          if (pdOnMedian(wx, wz, 1)) continue; // street fix 4: Jalan Padungan's median has its own row of rain trees (below)
          const s = hash(gx + 29, gz + 11);
          out.push({ x: lx, z: lz, kind: s < 0.62 ? TREE.palm : s < 0.88 ? TREE.small : TREE.rain, a: hash(gx + 1, gz), b: hash(gx, gz + 2) });
        }
      }
    }
  }
  // Street fix 4: the rain trees on the median of Jalan Padungan's shophouse street (district/padunganStreet.ts).
  for (const t of pdTrees(data.cx, data.cz)) out.push({ x: t.x - data.cx * CHUNK_SIZE, z: t.z - data.cz * CHUNK_SIZE, kind: TREE.rain, a: hash(Math.round(t.s) + 5, 71), b: hash(Math.round(t.s), 19) });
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
  if (canopy) {
    for (const t of canopySites(data, ctx.quality.name, far)) {
      const wx = ox + t.x, wz = oz + t.z;
      if (!inDistrict(wx, wz) && !(v5Exclusion.active && v5Exclusion.inCorridor(wx, wz)) && !keepOut(wx, wz)) out.push(t);
    }
  }
  // S3c: nothing grows on the airfield (inside the aerodrome outline; district/airport.ts, ?airport=1)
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
  for (let i = 0; i < n; i++) {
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
  const [h, r] = t.kind === TREE.rain ? [10 + t.a * 5, 6 + t.b * 3.5] : t.kind === TREE.palm ? [6 + t.a * 5.5, 2.6 + t.b * 1.1]
    : t.kind === TREE.small ? [2.2 + t.a * 1.4, 1.7 + t.b * 1.1] : [3.2 + t.a * 3.2, 2.8 + t.b * 2.4];
  return { h, r, ry: r * (0.8 + t.a * 0.3), cy: h + r * 0.5, girth: 1 + t.b * 0.8 };
}
/** A third number in [0, 1) of a wood tree, independent of its turn (`a`) and colour (`b`). */
const woodVariation = (t: TreeSite): number => (t.a * 13.7 + t.b * 7.3) % 1;
/** The height of a drawn tree's top above the ground (metres), for reports and tests. */
export function treeTop(t: TreeSite): number {
  const s = measure(t);
  return t.kind === TREE.rain ? s.h : t.kind === TREE.palm ? s.h + 0.45 * s.r : s.cy + 0.85 * s.ry;
}
/** Triangles of one drawn tree of a form near the camera (the far crown is eight). */
export function treeTriangles(kind: number): number {
  const k = shared(), n = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  return kind === TREE.rain ? n(k.rainWood) + n(k.rainCrown) : kind === TREE.palm ? n(k.palmTrunk) + n(k.fronds) : n(k.trunk) + n(k.crown);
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
  if (treeProto().cheap) {
    if (t.kind === TREE.rain) return c.setHSL(0.24 + t.b * 0.08, 0.36 + t.a * 0.20, 0.19 + t.b * 0.11);
    if (t.kind === TREE.palm) return c.setHSL(0.23 + t.b * 0.07, 0.46 + t.a * 0.14, 0.25 + t.a * 0.10);
    if (t.kind === TREE.small) return c.setHSL(0.21 + t.b * 0.13, 0.42 + t.a * 0.22, 0.23 + t.b * 0.13);
    return c.setHSL(0.25 + t.b * 0.10, 0.38 + t.a * 0.22, 0.18 + t.b * 0.12);
  }
  if (t.kind === TREE.rain) return c.setHSL(0.27 + t.b * 0.04, 0.4 + t.a * 0.12, 0.2 + t.b * 0.07);
  if (t.kind === TREE.palm) return c.setHSL(0.25 + t.b * 0.05, 0.5, 0.27 + t.a * 0.08);
  if (t.kind === TREE.small) return c.setHSL(0.24 + t.b * 0.09, 0.48 + t.a * 0.16, 0.26 + t.b * 0.1);
  return c.setHSL(0.28 + t.b * 0.06, 0.45 + t.a * 0.15, 0.2 + t.b * 0.09);
}

/** Bark colour of the shared trunk material (src/world/Materials.ts), for trees baked into one mesh. */
const BARK = new THREE.Color(0x9a8468);

/**
 * Low preset: every tree of the chunk baked into ONE mesh (the plain vertex-colour furniture material), so trees cost
 * a phone one draw call per chunk instead of up to six. Same shapes and colours, without the leaf-noise shading.
 */
function bakeTrees(parts: { geo: THREE.BufferGeometry; matrix: THREE.Matrix4; colour: THREE.Color }[], ctx: BuildContext, mat: THREE.Material = ctx.mats.furniture, keepUv = false): THREE.Mesh {
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.geo.getAttribute('position').count; ni += p.geo.index!.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  const uv = keepUv ? new Float32Array(nv * 2) : null;
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let o = 0, io = 0;
  for (const { geo, matrix, colour } of parts) {
    const gp = geo.getAttribute('position'), gn = geo.getAttribute('normal'), gc = geo.getAttribute('color'), gu = keepUv ? geo.getAttribute('uv') : null, gi = geo.index!.array;
    nm.getNormalMatrix(matrix);
    for (let i = 0; i < gp.count; i++) {
      v.fromBufferAttribute(gp, i).applyMatrix4(matrix).toArray(pos, (o + i) * 3);
      v.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize().toArray(nor, (o + i) * 3);
      const kx = gc ? gc.getX(i) : 1, ky = gc ? gc.getY(i) : 1, kz = gc ? gc.getZ(i) : 1;
      col[(o + i) * 3] = colour.r * kx; col[(o + i) * 3 + 1] = colour.g * ky; col[(o + i) * 3 + 2] = colour.b * kz;
      if (uv && gu) { uv[(o + i) * 2] = gu.getX(i); uv[(o + i) * 2 + 1] = gu.getY(i); }
    }
    for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + o;
    o += gp.count; io += gi.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(nv > 65535 ? idx : new Uint16Array(idx), 1));
  g.computeBoundingSphere();
  return new THREE.Mesh(g, mat);
}

/** Trees of a nearby (high-detail) chunk: at most six instanced meshes whatever the number of trees (one baked mesh on Low). */
export function buildVegetation(data: ChunkData, ctx: BuildContext): THREE.Object3D[] {
  const sites = treeSites(data, ctx), tone = treeTone(data.lc);
  // hand-built places and unobserved cells (`cm`) keep their planting's colours too
  const toneAt = (t: TreeSite) => (tone && !canopyUnseen(data.cm, t.x, t.z) ? tone : null);
  if (!sites.length) return [];
  const tp = treeProto();
  if (ctx.quality.name === 'low') {
    const k = shared(), parts: { geo: THREE.BufferGeometry; matrix: THREE.Matrix4; colour: THREE.Color }[] = [];
    const cardParts: { geo: THREE.BufferGeometry; matrix: THREE.Matrix4; colour: THREE.Color }[] = [];
    const decalParts: { geo: THREE.BufferGeometry; matrix: THREE.Matrix4; colour: THREE.Color }[] = [];
    const q = new THREE.Quaternion(), qId = new THREE.Quaternion(), ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
    const white = new THREE.Color(1, 1, 1);
    const add = (dst: typeof parts, geo: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: THREE.Color, rot = q) =>
      dst.push({ geo, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), rot, new THREE.Vector3(sx, sy, sz)), colour });
    for (const t of sites) {
      const { h, r, ry, cy, girth } = measure(t), y = ctx.height.sample(ox + t.x, oz + t.z), leaf = crownColour(t, new THREE.Color(), toneAt(t));
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.a * 6.283);
      if (t.kind === TREE.rain) {
        add(parts, k.rainWood, t.x, y, t.z, r, h, r, BARK.clone().multiplyScalar(0.55));
        if (tp.cardsAll && k.cardRainCrown) add(cardParts, k.cardRainCrown, t.x, y, t.z, r, h, r, leaf);
        else add(parts, k.rainCrown, t.x, y, t.z, r, h, r, leaf);
      } else if (t.kind === TREE.palm) {
        add(parts, k.palmTrunk, t.x, y, t.z, 1, h, 1, BARK);
        add(parts, k.fronds, t.x, y + h, t.z, r, r, r, leaf);
      } else {
        add(parts, k.trunk, t.x, y, t.z, girth, h, girth, BARK.clone().multiplyScalar(0.8));
        if (tp.cardsAll && k.cardCrown) add(cardParts, k.cardCrown, t.x, y + cy, t.z, r, ry, r, leaf);
        else add(parts, k.crown, t.x, y + cy, t.z, r, ry, r, leaf);
      }
      if (tp.decals && k.shadeDecal) {
        const sr = t.kind === TREE.palm ? r * 0.75 : t.kind === TREE.rain ? r * 1.05 : r * 0.95;
        add(decalParts, k.shadeDecal, t.x, y + 0.06, t.z, sr, 1, sr, white, qId);
      }
    }
    const outLow: THREE.Object3D[] = [bakeTrees(parts, ctx)];
    if (cardParts.length) outLow.push(bakeTrees(cardParts, ctx, ctx.mats.treeCards, true));
    if (decalParts.length) { const dm = bakeTrees(decalParts, ctx, ctx.mats.treeDecals, true); dm.renderOrder = 5; outLow.push(dm); }
    return outLow;
  }
  const k = shared(), count = [0, 0, 0, 0];
  for (const t of sites) count[t.kind]++;
  const mk = (g: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
    const m = new THREE.InstancedMesh(g, mat, n);
    m.userData.sharedGeometry = true;
    return m;
  };
  const round = count[TREE.small] + count[TREE.forest];
  const useCards = tp.cards && !!k.cardCrown && !!k.cardRainCrown;
  const trunks = mk(k.trunk, ctx.mats.trunk, round), crowns = mk(useCards ? k.cardCrown! : k.crown, useCards ? ctx.mats.treeCards : ctx.mats.crown, round);
  const ptrunks = mk(k.palmTrunk, ctx.mats.trunk, count[TREE.palm]), fronds = mk(k.fronds, ctx.mats.frond, count[TREE.palm]);
  const rwood = mk(k.rainWood, ctx.mats.trunk, count[TREE.rain]), rcrowns = mk(useCards ? k.cardRainCrown! : k.rainCrown, useCards ? ctx.mats.treeCards : ctx.mats.crown, count[TREE.rain]);
  const decals = tp.decals && k.shadeDecal ? mk(k.shadeDecal, ctx.mats.treeDecals, sites.length) : null;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qId = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  let it = 0, ip = 0, ir = 0, id = 0;
  for (const t of sites) {
    const { h, r, ry, cy, girth } = measure(t), y = ctx.height.sample(ox + t.x, oz + t.z);
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.a * 6.283);
    if (decals) {
      const sr = t.kind === TREE.palm ? r * 0.75 : t.kind === TREE.rain ? r * 1.05 : r * 0.95;
      m.compose(p.set(t.x, y + 0.06, t.z), qId, s.set(sr, 1, sr));
      decals.setMatrixAt(id++, m);
    }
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
    } else {
      m.compose(p.set(t.x, y, t.z), q, s.set(girth, h, girth));
      trunks.setMatrixAt(it, m);
      trunks.setColorAt(it, c.setRGB(0.72 + t.a * 0.16, 0.64 + t.a * 0.16, 0.56 + t.a * 0.16));
      m.compose(p.set(t.x, y + cy, t.z), q, s.set(r, ry, r));
      crowns.setMatrixAt(it, m);
      crowns.setColorAt(it, crownColour(t, c, toneAt(t)));
      it++;
    }
  }
  const out: THREE.Object3D[] = [];
  for (const mesh of [trunks, crowns, ptrunks, fronds, rwood, rcrowns]) {
    if (!mesh.count) { mesh.dispose(); continue; }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = mesh === crowns || mesh === fronds || mesh === rcrowns;
    mesh.receiveShadow = mesh === rwood;
    mesh.computeBoundingSphere();
    out.push(mesh);
  }
  if (decals) {
    decals.instanceMatrix.needsUpdate = true;
    decals.renderOrder = 5;
    decals.computeBoundingSphere();
    out.push(decals);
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
    const palm = t.kind === TREE.palm, rain = t.kind === TREE.rain, real = t.top !== undefined;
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

/** PROTOTYPE (?treeproto=impostors): 2 crossed alpha-tested quads (4 tris/tree) in a separate chunk mesh. */
export function buildFarTreeImpostors(data: ChunkData, ctx: BuildContext): THREE.Mesh | null {
  const sites = treeSites(data, ctx, true);
  if (!sites.length) return null;
  const tone = treeTone(data.lc), toneAt = (t: TreeSite) => (tone && !canopyUnseen(data.cm, t.x, t.z) ? tone : null);
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, col = new THREE.Color();
  const pos: number[] = [], nor: number[] = [], clr: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const t of sites) {
    const s = measure(t), y = ctx.height.sample(ox + t.x, oz + t.z);
    const topH = treeTop(t), w = (t.kind === TREE.rain ? s.r * 1.1 : s.r) * 1.1;
    crownColour(t, col, toneAt(t));
    // Boost colour slightly because impostor texture carries internal dark/light shading
    const cr = Math.min(1, col.r * 1.45), cg = Math.min(1, col.g * 1.45), cb = Math.min(1, col.b * 1.45);
    const a0 = t.a * Math.PI;
    for (let p = 0; p < 2; p++) {
      const a = a0 + p * (Math.PI / 2), dx = Math.cos(a) * w, dz = Math.sin(a) * w;
      const base = pos.length / 3;
      const y0 = y, y1 = y + topH;
      pos.push(t.x - dx, y0, t.z - dz, t.x + dx, y0, t.z + dz, t.x + dx, y1, t.z + dz, t.x - dx, y1, t.z - dz);
      // Upward-biased normals so crossed quads never render black at High
      nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      clr.push(cr * 0.72, cg * 0.76, cb * 0.80, cr * 0.72, cg * 0.76, cb * 0.80, cr, cg, cb, cr, cg, cb);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(clr, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return new THREE.Mesh(g, ctx.mats.treeImpostors);
}
