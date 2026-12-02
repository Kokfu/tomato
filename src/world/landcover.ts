// MAP-REALISM-03 phase 1 (MAP_REALISM_PROGRESS.md, docs/realism/map3/REFERENCE.md): measured land cover for the ground.
//
// tools/generate-world/build-landcover.ts samples, offline and on ONE world-wide node grid (so neighbouring chunks
// share their edge nodes exactly and no seam can appear), a cloud-free Sentinel-2 L2A composite and the Meta / WRI
// canopy height map, and stores in each chunk file `lc`: 33 x 33 nodes, 8 m apart, from the chunk's north-west corner
// (node (i, j) at chunk-local x = 8 i, z = 8 j), row by row, 2 base64 characters a node (12 bits):
//   veg   4 bits  vegetation cover 0..15 (from NDVI)
//   tree  4 bits  share of the ground under tree crowns 5 m or taller, 0..15 (canopy map; NDVI where unobserved)
//   bare  3 bits  bare earth / laterite 0..7 (red soil signature, not under footprints)
//   keep  1 bit   keep the earlier paint: open water (the water mesh draws there), a hand-built place
//                 (canopy-keep.ts zones: Waterfront, Plaza Merdeka, The Spring, Saradise) or no clear observation
// The terrain painter (TerrainBuilder.ts) lays these as two smooth layers over the land-use paint: vegetation (lawn to
// woodland floor by tree share) and bare earth. Everything here is pure (no three.js, no DOM): tools and tests use it.
import { getFlags } from '../flags.ts';

let override: boolean | null = null;
/** Explicit override (tests, tools). Pass null to follow the URL again. */
export function setRealMap(v: boolean | null): void { override = v; }
export function realMapEnabled(): boolean { return override !== null ? override : getFlags().realmap; }

/**
 * Chunk rectangles [cx0, cz0, cx1, cz1] (inclusive) that carry `lc` (tools/generate-world/build-landcover.ts).
 * Phase 1 pilot: x -1..2, z -3..0 (Waterfront, river, DUN, north-bank woods, Kampung Boyan). Expansion after the
 * pilot: the core, x -4..7, z -5..3 (old town, Padungan to the Great Cat, the north-bank kampungs, Petra Jaya's edge).
 */
export const LC_PILOT = [-1, -3, 2, 0] as const;
export const LC_AREA = [-4, -5, 7, 3] as const;

/** Cells a chunk side; nodes a side = LC_N + 1. */
export const LC_N = 32;
export const LC_NODES = LC_N + 1;
/** Node spacing (m). */
export const LC_STEP = 256 / LC_N;

export interface LandCoverNode { veg: number; tree: number; bare: number; water: boolean }

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const VAL = new Map<string, number>([...ABC].map((c, i) => [c, i]));

/** Quantise fractions (0..1) into one node. */
export function quantNode(veg: number, tree: number, bare: number, water: boolean): LandCoverNode {
  const q = (v: number, m: number) => Math.max(0, Math.min(m, Math.round(v * m)));
  return { veg: q(veg, 15), tree: q(tree, 15), bare: q(bare, 7), water };
}

export function encodeLandCover(nodes: readonly LandCoverNode[]): string {
  if (nodes.length !== LC_NODES * LC_NODES) throw new Error(`landcover: ${nodes.length} nodes, expected ${LC_NODES * LC_NODES}`);
  let s = '';
  for (const n of nodes) {
    const v = (n.veg << 8) | (n.tree << 4) | (n.bare << 1) | (n.water ? 1 : 0);
    s += ABC[(v >>> 6) & 63] + ABC[v & 63];
  }
  return s;
}

export function decodeLandCover(s: string | undefined): LandCoverNode[] | null {
  if (!s || s.length !== LC_NODES * LC_NODES * 2) return null;
  const out: LandCoverNode[] = new Array(LC_NODES * LC_NODES);
  for (let k = 0; k < out.length; k++) {
    const v = VAL.get(s[k * 2])! * 64 + VAL.get(s[k * 2 + 1])!;
    out[k] = { veg: v >>> 8, tree: (v >>> 4) & 15, bare: (v >>> 1) & 7, water: (v & 1) === 1 };
  }
  return out;
}

/** Land-cover class of a node, for reports and tests (the painter itself blends the continuous values). */
export type LandCoverClass = 'water' | 'woodland' | 'sparse' | 'grass' | 'bare' | 'built';
export function classOf(n: LandCoverNode): LandCoverClass {
  if (n.water) return 'water';
  if (n.tree >= 9 && n.veg >= 8) return 'woodland';
  if (n.bare >= 4 && n.veg < 6) return 'bare';
  if (n.veg >= 10) return n.tree >= 4 ? 'sparse' : 'grass';
  if (n.veg >= 6) return 'sparse';
  return 'built';
}

/**
 * Ground colours (sRGB 0..255) of the land-cover layers. They stay inside the terrain shader's hue rule
 * (Materials.ts `ground`): green = grass photograph, warm = bare earth, grey = paving. Calibrated against the
 * Sentinel-2 composite's class means (docs/realism/map3/NOTES.md), not picked by eye alone.
 */
export const LC_COLOURS = {
  /** Open lawn and pasture. */
  lawn: [92, 128, 64],
  /** Woodland floor and the crown mass seen from above. */
  woodland: [44, 72, 40],
  /** Laterite: bare red earth, building sites. */
  bare: [150, 99, 63],
  /** Unmapped built-up ground (replaces the yellow-green "rough grass" default where the chunk has land cover). */
  // Neutral, not beige (owner review 2026-12-03): a warm grey under the concrete photograph read as sand.
  built: [138, 138, 134],
  /** Ground of OSM residential land use where the chunk has land cover (paved yards and porches, roofs in between). */
  residential: [136, 137, 134],
} as const;

/** Vegetation layer colour of a node (RGBA, alpha 0..1): lawn to woodland by tree share, alpha = vegetation cover. */
export function vegLayer(n: LandCoverNode): [number, number, number, number] {
  if (n.water) return [0, 0, 0, 0];
  const t = Math.min(1, n.tree / 12), L = LC_COLOURS.lawn, W = LC_COLOURS.woodland;
  // NDVI saturates in a wood; the tree share decides how dark. The cover is that of the open ground (the builder
  // unmixes the roofs out of each pixel).
  // A smoothstep from 0.12 to 0.5 cover. Owner review 2026-12-03: the first ramp (0.25 to 0.85) left the kampung yards
  // (most nodes there are 0.35 to 0.5 cover: grass between unmapped houses) mostly built-up paint, which the terrain
  // shader reads as concrete, so they looked like sand lots. Kampung ground is worn grass; the shader's own earth
  // patches wear it. Paving (under 0.15 cover) stays paving.
  const c = Math.min(1, Math.max(0, (n.veg / 15 - 0.12) / 0.38)), a = c * c * (3 - 2 * c);
  return [L[0] + (W[0] - L[0]) * t, L[1] + (W[1] - L[1]) * t, L[2] + (W[2] - L[2]) * t, a];
}

/** Built-up base layer of a node (RGBA): everywhere except where the earlier paint is kept. */
export function builtLayer(n: LandCoverNode): [number, number, number, number] {
  const B = LC_COLOURS.built;
  return [B[0], B[1], B[2], n.water ? 0 : 1];
}

/** Bare-earth layer of a node (RGBA, alpha 0..1). */
export function bareLayer(n: LandCoverNode): [number, number, number, number] {
  if (n.water) return [0, 0, 0, 0];
  const B = LC_COLOURS.bare;
  return [B[0], B[1], B[2], Math.min(0.85, n.bare / 7)];
}

/**
 * Multiplier (linear RGB) on tree crown colours in a chunk with land cover, or null: R2's crowns read pale mint from
 * above; the satellite's wooded nodes are a deep blue-green, darker than the lawn (docs/realism/map3/NOTES.md).
 */
export const LC_TREE_TONE = [0.66, 0.72, 0.8] as const;
export function treeTone(lc: string | undefined): readonly number[] | null {
  return lc && realMapEnabled() ? LC_TREE_TONE : null;
}
