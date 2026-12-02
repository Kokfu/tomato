// MAP-REALISM-03 phase 1 (docs/realism/map3/REFERENCE.md): district roof palettes for the generic typed buildings.
//
// Before, a house or terrace anywhere took a red-orange clay tile and only kampung houses, sheds and warehouses took
// metal, so the city read red from above while Kuching's roofs are mostly grey, white and blue metal, with tile mainly
// on older terraces and the "taman" housing estates. Here every generic roof takes a MATERIAL from a weighted table
// chosen by its district (a few coarse polygons in world metres) and its building type, then a colour of that
// material, both from the building's stable hash (OSM / Overture id): deterministic, the same every load and never
// random per frame. The shares come from licensed photographs (docs/realism/map3/roof-references.md) and were checked
// in aggregate against the Sentinel-2 composite (tools/dev/map3-compare.mts): never one satellite pixel per roof.
//
// Only arch/TypedBuilding.ts uses this, and only with `?realmap` on. Hand-built places, heritage rows, the old-town
// shophouse rows, landmarks, worship and colonial buildings keep their own verified materials.
import type { BuildingType } from './buildingType.ts';

export type RoofMaterial = 'greyMetal' | 'weathered' | 'blueMetal' | 'redMetal' | 'mustardMetal' | 'greenMetal' | 'whiteMetal' | 'clayTile' | 'concreteTile' | 'greyTile' | 'slab';
export type RoofDistrict = 'oldtown' | 'padungan' | 'northbank' | 'suburbs';

/** Colours (sRGB hex, as seen from above in daylight), surface kind (0 tile / plain, 1 corrugated metal) and rust. */
export const ROOF_MATERIALS: Record<RoofMaterial, { colours: number[]; zinc: boolean; rust: [number, number] }> = {
  greyMetal: { colours: [0x8a8c8e, 0x7f8486, 0x9a9ea0, 0x868a88], zinc: true, rust: [0, 0.2] },
  weathered: { colours: [0x6e6660, 0x5e5650, 0x7a6a5c, 0x6a625a], zinc: true, rust: [0.5, 1] },
  // sun-faded blue (owner review 2026-12-03: the first, saturated blues stood out up close): 40 % toward grey
  blueMetal: { colours: [0x758a9f, 0x61758d, 0x54687d, 0x8193a2], zinc: true, rust: [0, 0.1] },
  redMetal: { colours: [0xa85048, 0x9c4a40, 0xa65a50, 0x8e4a42], zinc: true, rust: [0, 0.3] },
  mustardMetal: { colours: [0xa89a5c, 0x9a8e58], zinc: true, rust: [0.1, 0.4] },
  greenMetal: { colours: [0x5d7a68, 0x6a8a70, 0xa8b8a8], zinc: true, rust: [0, 0.2] },
  whiteMetal: { colours: [0xd8d8d4, 0xc4c8cc, 0xdcdedf, 0xb7b5ae], zinc: true, rust: [0, 0.05] },
  clayTile: { colours: [0xa0522d, 0x8d4a35, 0x96563c, 0x6b4a3e], zinc: false, rust: [0, 0] },
  concreteTile: { colours: [0x9a5a4a, 0xa0503f, 0x8a5446, 0x93604f], zinc: false, rust: [0, 0] },
  greyTile: { colours: [0x6f6e6c, 0x4a4e58, 0x5c5f63, 0x4a4d52], zinc: false, rust: [0, 0] },
  slab: { colours: [0x9a9892, 0xa8a49c, 0x8e8f91, 0x7e7c78, 0xb0ada6], zinc: false, rust: [0, 0] },
};

type Weights = Partial<Record<RoofMaterial, number>>;
/** Group of building types that share a palette within a district. */
type Group = 'pitchedHome' | 'kampung' | 'flat' | 'industrial' | 'school';
const groupOf = (t: BuildingType): Group | null =>
  t === 'kampung' ? 'kampung' : t === 'house' || t === 'terrace' ? 'pitchedHome'
    : t === 'shophouse' || t === 'midrise' || t === 'mall' ? 'flat'
      : t === 'warehouse' || t === 'shed' ? 'industrial' : t === 'school' ? 'school' : null;

/**
 * Material shares (percent) by district and group. Sources: research note S1-S12 (docs/realism/map3/roof-references.md):
 * [O] observed in a cited photograph, [A] inferred; see that file for each figure.
 */
export const ROOF_TABLE: Record<RoofDistrict, Record<Group, Weights>> = {
  // S1 elevated view over the old-town rows: patched metal over pitched roofs, red and mustard paint, some old tile
  oldtown: {
    pitchedHome: { redMetal: 25, weathered: 20, greyMetal: 15, mustardMetal: 15, blueMetal: 10, clayTile: 10, slab: 5 },
    kampung: { greyMetal: 30, weathered: 30, redMetal: 20, blueMetal: 20 },
    flat: { slab: 75, whiteMetal: 10, greyMetal: 15 },
    industrial: { greyMetal: 35, weathered: 35, redMetal: 15, blueMetal: 15 },
    school: { clayTile: 40, greyTile: 30, blueMetal: 30 },
  },
  // S9 (roofs hidden at street level) and S5 / S6: flat slabs with tanks on the post-war blocks, metal on the pre-war rows
  padungan: {
    pitchedHome: { greyMetal: 30, redMetal: 20, weathered: 15, clayTile: 15, blueMetal: 10, concreteTile: 10 },
    kampung: { greyMetal: 30, weathered: 30, blueMetal: 20, redMetal: 20 },
    flat: { slab: 70, whiteMetal: 15, greyMetal: 15 },
    industrial: { greyMetal: 30, whiteMetal: 30, blueMetal: 30, weathered: 10 },
    school: { blueMetal: 40, clayTile: 30, greyTile: 30 },
  },
  // S2 and S3: the Malay kampungs across the river: zinc, painted blue and red metal, a few white roofs, no tile
  northbank: {
    pitchedHome: { greyMetal: 28, blueMetal: 25, weathered: 18, redMetal: 15, whiteMetal: 9, concreteTile: 5 },
    kampung: { greyMetal: 30, blueMetal: 25, weathered: 20, redMetal: 15, whiteMetal: 10 },
    flat: { slab: 60, whiteMetal: 20, blueMetal: 10, greyMetal: 10 },
    industrial: { blueMetal: 40, greyMetal: 30, whiteMetal: 20, weathered: 10 },
    school: { blueMetal: 45, greenMetal: 20, clayTile: 20, greyTile: 15 },
  },
  // S4 / S4b / S10 / S11: the taman estates' concrete tile (mostly brown-red, some charcoal), slab shop-offices,
  // blue and light metal decks on factories
  suburbs: {
    pitchedHome: { concreteTile: 55, greyTile: 20, clayTile: 5, greyMetal: 10, whiteMetal: 5, blueMetal: 5 },
    kampung: { greyMetal: 30, weathered: 25, blueMetal: 20, redMetal: 15, whiteMetal: 10 },
    flat: { slab: 65, whiteMetal: 15, greyMetal: 10, blueMetal: 5, concreteTile: 5 },
    industrial: { blueMetal: 45, whiteMetal: 35, greyMetal: 10, redMetal: 5, weathered: 5 },
    school: { blueMetal: 35, concreteTile: 30, greyTile: 20, greenMetal: 15 },
  },
};

/** Coarse district outlines (world metres, x east, z south), read off the Sentinel-2 composite and the OSM river. */
export const DISTRICTS: { id: RoofDistrict; ring: number[] }[] = [
  // the old town between the Waterfront and Jalan Gambier / Jalan Tun Haji Openg (Main Bazaar, Carpenter St, India St)
  { id: 'oldtown', ring: [-450, -120, 620, -120, 620, 260, 380, 480, -450, 480] },
  // Padungan: Jalan Padungan and its shophouse grid east of the old town, to the Great Cat and beyond
  { id: 'padungan', ring: [620, -60, 1900, 40, 1900, 650, 620, 600] },
  // the north bank from Kampung Sinar Budi to Kampung Gersik, Boyan, Sourabaya and Panglima Seman, river to Petra Jaya
  { id: 'northbank', ring: [-1050, -650, -500, -330, 0, -190, 700, -90, 1500, 70, 2300, 190, 3100, 270, 3950, 30, 3950, -1100, -1050, -1100] },
];

function inRing(x: number, z: number, r: number[]): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
  }
  return inside;
}
export function roofDistrict(x: number, z: number): RoofDistrict {
  for (const d of DISTRICTS) if (inRing(x, z, d.ring)) return d.id;
  return 'suburbs';
}

export interface RoofChoice { material: RoofMaterial; colour: number; zinc: boolean; rust: number }
/**
 * Roof of a generic building of `type` at world (x, z) with stable hash `h`, or null for types that keep their own
 * (worship, colonial, open roofs). Uses hash bits 23.. so the wall colour, roof form and storey picks (lower bits)
 * stay what they were.
 */
export function pickRoof(type: BuildingType, x: number, z: number, h: number): RoofChoice | null {
  const g = groupOf(type);
  if (!g) return null;
  const w = ROOF_TABLE[roofDistrict(x, z)][g];
  const total = Object.values(w).reduce((s, v) => s + (v ?? 0), 0);
  // a second, independent mix of the hash so the material does not follow the colour picks of the old palette
  let m = Math.imul(h ^ 0x5bd1e995, 0x27d4eb2d) >>> 0;
  m = (m ^ (m >>> 15)) >>> 0;
  let r = (m % 1000) / 1000 * total;
  let material = Object.keys(w)[0] as RoofMaterial;
  for (const [k, v] of Object.entries(w) as [RoofMaterial, number][]) { if (r < v) { material = k; break; } r -= v; }
  const mat = ROOF_MATERIALS[material];
  const colour = mat.colours[(m >>> 10) % mat.colours.length];
  const rust = mat.rust[0] + ((m >>> 16) % 100) / 100 * (mat.rust[1] - mat.rust[0]);
  return { material, colour, zinc: mat.zinc, rust };
}
