// P1: the corrections applied to a chunk's data as it arrives, in one place, because the data is parsed twice: by
// ChunkManager on the main thread (collision, minimap, traffic) and by the chunk worker (the meshes). A correction added
// to one and not the other would build meshes from different data than the collision; `fingerprint` catches that (the
// worker then refuses to build the chunk, and the main thread builds it, with a console warning).
import { QUANT } from '../config.ts';
import type { ChunkData } from '../types.ts';
import { ROAD_WIDTHS } from '../district/mainBazaar.ts';
import { patchHeroData } from '../district/indiaStreet.ts';
import { patchPlacesData } from '../district/places3.ts';
import { patchMallsData } from '../district/malls.ts';
import { patchSaradiseData } from '../district/saradise.ts';
import { patchAirportData } from '../district/airport.ts';
import { patchMeasuredHeights } from '../heights.ts';
import { patchEweHaiData } from '../district/eweHai.ts';
import { patchPadunganData } from '../district/padunganStreet.ts';
import { patchCatsData } from '../district/padunganCats.ts';
import { patchPadunganEastData } from '../district/padunganEast.ts';

/** Every correction to a downloaded chunk, in order. Add new ones here, not in ChunkManager.fetchChunk. */
export function patchChunkData(data: ChunkData): void {
  // District carriageway widths estimated from photographs (see district/mainBazaar.ts).
  for (const r of data.roads) if (ROAD_WIDTHS[r.id]) r.w = r.rw = Math.round(ROAD_WIDTHS[r.id] * QUANT);
  // R1: default heights become the ones Google Open Buildings measured (world/heights.ts; nothing with ?heights=0).
  // First, so the hand-built places below still set their own heights over it.
  patchMeasuredHeights(data);
  // N1-M5: India Street's rows get their street frontage (district/indiaStreet.ts; nothing happens with ?m5=0).
  patchHeroData(data);
  // N3-M2: machine-detected footprints in a landmark's forecourt are dropped (district/places3.ts; not with ?places=0).
  patchPlacesData(data);
  // S3a: The Spring's storey height and Vivacity's podium (district/malls.ts; not with ?malls=0).
  patchMallsData(data);
  // S3b: Saradise's blocks: 4 storeys and their five-foot ways (district/saradise.ts; not with ?saradise=0).
  patchSaradiseData(data);
  // S3c: the airport's hall loses its kerb strip, the terminal buildings get their drawn heights (district/airport.ts).
  patchAirportData(data);
  // Street fix 3: Ewe Hai Street's carriageway runs midway between its rows, kerb to kerb (district/eweHai.ts; not with ?streetfix=0).
  patchEweHaiData(data);
  // Street fix 4: the three-storey block of Jalan Padungan's north row (district/padunganStreet.ts; not with ?streetfix=0).
  patchPadunganData(data);
  // Street fix 11: the Kapit Hotel's three storeys at the Cat Column (district/padunganCats.ts; not with ?streetfix=0).
  patchCatsData(data);
  // Street fix 12: Jalan Padungan east's footbridge, a level deck with a stair at each end (district/padunganEast.ts; not with ?streetfix=0).
  patchPadunganEastData(data);
}

/** A cheap summary of a patched chunk (counts, ids, widths, heights) that differs when the corrections differ. */
export function fingerprint(data: ChunkData): string {
  let b = 0, r = 0;
  for (const x of data.buildings) b = (b * 31 + x.id + x.h + x.r[0].length) % 1e9;
  for (const x of data.roads) r = (r * 31 + x.id + (x.w ?? 0) + x.p.length) % 1e9;
  return `${data.buildings.length}/${data.roads.length}/${data.areas?.length ?? 0}/${b}/${r}`;
}
