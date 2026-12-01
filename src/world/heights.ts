// R1 (docs/realism/r1/NOTES.md): measured building heights from Google Open Buildings 2.5D Temporal (2023).
//
// The chunk files carry `oh`, the height Open Buildings measured over the footprint (tools/generate-world/openbuildings.ts),
// beside the old `h` / `hs`. At load (worker/chunkData.ts, both threads) a footprint whose height was a default
// (`hs` 2) takes the measured one and `hs` becomes 3; the typed generator then rounds it to whole storeys of its
// type (arch/buildingType.ts `massing`). OSM `height` / `building:levels` tags (hs 0 / 1) always win. Left as they
// were: registered landmark sites (`lm`), the buildings a landmark model replaces (DUN, Astana, Fort Margherita, City
// Mosque ...), the old-town rows the streetscape annotated (`a`), the Main Bazaar district, and the buildings the
// hand-built places own (V5 section, Satok's halls, The Spring, Vivacity, Saradise, the airport terminal and tower).
// `?heights=0` keeps the old guess everywhere.
import { getFlags } from '../flags.ts';
import { CHUNK_SIZE, QUANT } from './config.ts';
import type { ChunkData } from './types.ts';
import { inDistrict } from './district/mainBazaar.ts';
import { SPRING_WAY, VIVACITY_ID } from './district/malls.ts';
import { EDGE_IDS, SARADISE_IDS, isEdgePavilion, saradiseBlock } from './district/saradise.ts';
import { TERMINAL_IDS, TOWER } from './district/airportData.ts';
import { PAIFANG_ID } from './district/padungan.ts';
import { SATOK_HALL_IDS } from './district/satok.ts';
import { V5_BUILDING_IDS, CHINA_BUILDING_IDS } from '../v5/geo.ts';
import { DUN_BUILDING } from './landmarks/dun.ts';
import { FORT_MARGHERITA_BUILDING } from './landmarks/fortMargherita.ts';
import { ASTANA_BUILDING } from './landmarks/astana.ts';
import { TUA_PEK_KONG_BUILDING } from './landmarks/tuaPekKong.ts';
import { BORNEO_CULTURES_MUSEUM_BUILDING } from './landmarks/borneoCulturesMuseum.ts';
import { SQUARE_TOWER_BUILDING } from './landmarks/squareTower.ts';
import { OLD_COURTHOUSE_BUILDING } from './landmarks/oldCourthouse.ts';
import { FLOATING_MOSQUE_BUILDING } from './landmarks/floatingMosque.ts';
import { CITY_MOSQUE_BUILDING } from './landmarks/cityMosque.ts';

let override: boolean | null = null;
/** Explicit override (tests, tools). Pass null to follow the URL again. */
export function setHeights(v: boolean | null): void { override = v; }
export function heightsEnabled(): boolean { return override !== null ? override : getFlags().heights; }

/**
 * Buildings a landmark model or a hand-built place draws or sizes itself (every `buildingIds` of
 * landmarks/index.ts, plus the V5 section's blocks): their data height, which collision still reads, stays as it was.
 */
export const HAND_BUILT = new Set<number>([
  ...V5_BUILDING_IDS, ...CHINA_BUILDING_IDS, SPRING_WAY, VIVACITY_ID, ...SARADISE_IDS, ...EDGE_IDS, ...Object.values(TERMINAL_IDS), TOWER.id,
  DUN_BUILDING, FORT_MARGHERITA_BUILDING, ASTANA_BUILDING, TUA_PEK_KONG_BUILDING, BORNEO_CULTURES_MUSEUM_BUILDING, SQUARE_TOWER_BUILDING,
  OLD_COURTHOUSE_BUILDING, FLOATING_MOSQUE_BUILDING, CITY_MOSQUE_BUILDING, PAIFANG_ID, ...SATOK_HALL_IDS,
]);

/** Default heights become the measured ones (idempotent: a patched building has `hs` 3). Nothing with ?heights=0. */
export function patchMeasuredHeights(data: ChunkData): void {
  if (!heightsEnabled()) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  for (const b of data.buildings) {
    if (b.oh === undefined || b.hs !== 2 || b.lm !== undefined || b.a || HAND_BUILT.has(b.id) || saradiseBlock(b.id) || isEdgePavilion(b.id)) continue;
    const r = b.r[0];
    let x = 0, z = 0;
    for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; }
    const n = r.length / 2;
    if (inDistrict(ox + x / n / QUANT, oz + z / n / QUANT)) continue;
    b.h = b.oh;
    b.hs = 3;
  }
}
