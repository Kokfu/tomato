// Shared constants for the runtime and the preprocessing tools.

/** Chunk edge length in metres. */
export const CHUNK_SIZE = 256;
/** Terrain height-grid spacing in metres (CHUNK_SIZE / CELL must be an integer). */
export const CELL = 16;
/** Chunk coordinates are quantised to this many units per metre in chunk files. */
export const QUANT = 100;
/** River / sea surface elevation in the local vertical frame (metres). */
export const WATER_LEVEL = 0;
/** Ground elevation at the river bank (metres above WATER_LEVEL). */
export const BANK_LEVEL = 1.8;

/** Geographic extent of the prepared data set (WGS84 degrees). */
// S2 (2026-11-28) grew the map south to the airport and a little north (Bulatan Suleiman whole); it was 1.535-1.580 N.
// S1 (2026-11-30, owner: "Grow both") added one chunk row north (1.584 -> 1.5863) and one column west (110.315 -> 110.3145) for
// roundabouts 40, 41 and 53: 1,242 -> 1,316 chunks; the caches were grown by strips (tools/extract-map-data/grow-strips.ts).
export const DATA_BBOX = { south: 1.476, west: 110.3145, north: 1.5863, east: 110.38 };

/** Default spawn: Kuching Waterfront promenade (validated against walkable data at build time). */
export const SPAWN_GEO = { lat: 1.5602, lon: 110.3462 };

export const DATA_ROOT = 'data/kuching';

export function chunkKey(cx: number, cz: number): string {
  return `${cx}_${cz}`;
}
