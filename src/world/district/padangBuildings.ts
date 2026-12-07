// Street fix round 3, priority 2b: the buildings round Padang Merdeka (docs/realism/street-fix/padang-buildings/NOTES.md).
// Pure data (no three.js): the façade mesh (PadangBuildingsMesh.ts), the building builder (which leaves these footprints
// to it in near chunks) and the unit tests read it.
//
// WHAT IS REAL: every footprint, its position, outline and the walkable arcade strip of the colonial row (OpenStreetMap
// ways and the chunk data, unchanged); the names Plaza Merdeka, Pejabat Pos Besar Kuching, Yayasan Sarawak Building and
// Klinik Kesihatan Jalan Masjid are the mapped ones (no name or logo is drawn).
// VERIFIED FORM (docs/research/street-photos/02-old-town-core.md sections 10 and 11, Mapillary, CC BY-SA 4.0):
//  - oldtown-padang-merdeka-02 (raito, 2019): Plaza Merdeka is a five-storey mall: two lower storeys in dark tan with
//    shop windows and arched openings, cream upper storeys with tall arched windows of green glass, bays standing forward
//    under shallow gables with dark eaves, a big round arch in the middle bay.
//  - oldtown-padang-merdeka-03 (raito, 2019): the General Post Office is a long white two-storey block: round-arched
//    openings below, rectangular windows above, a cornice and parapet.
//  - oldtown-khoo-barrack-05 (ronny_mile, 2018): a white tower of about ten storeys with dark window ribbons over a white
//    two-storey podium stands on Jalan Barrack's west side.
//  - oldtown-khoo-barrack-06, -07 (ronny_mile, remonet, 2018): a long two-storey 1960s block in dark yellow-brown with
//    deep eaves over each storey and a band of timber lattice under the top eave, green window frames.
//  - oldtown-khoo-barrack-03 (raito, 2019): the row south of it is white colonial, round columns, round-arched windows
//    with mouldings, timber doors.
// APPROXIMATE: which footprint each photograph shows (from the camera positions and headings); every height, storey,
// window size and spacing, the colours (read off the photographs), the tower's inset from the podium (12 m), the
// number and spacing of the mall's gabled bays, the lattice (a band of slats), and every wall no photograph shows.
// NOT DRAWN: signs, logos and lettering of any kind, the mall's glass canopy (the N1-M5 portal stands in its place),
// the Post Office's portico, rooftop plant.
import { streetFixEnabled } from './streetfix.ts';

export type PbLook = 'mall' | 'tower' | 'clinic' | 'colonial' | 'gpo';

/** Mapped footprint -> the look it is drawn with. */
export const PB_LOOKS: ReadonlyMap<number, PbLook> = new Map<number, PbLook>([
  [232212851, 'mall'], // Plaza Merdeka
  [233621860, 'gpo'], // Pejabat Pos Besar Kuching
  [1296797905, 'tower'], // Yayasan Sarawak Building
  [234201398, 'clinic'], // Klinik Kesihatan Jalan Masjid
  [1297581978, 'colonial'], [1297581979, 'colonial'], [1297581980, 'colonial'], [1297581981, 'colonial'],
  [1297581982, 'colonial'], [1297581996, 'colonial'], [1297581997, 'colonial'],
]);
/** The chunks that hold them (`cx_cz`). */
export const PB_CHUNKS: ReadonlySet<string> = new Set(['-1_-1', '-1_0', '0_0']);

/** Heights and sizes (metres), all Approximate. */
export const PB = {
  mall: { base: 8.6, top: 24, parapet: 25, bay: 9, bayOut: 0.8, gable: 3.4, baySpacing: 30, pitch: 4 },
  tower: { podium: 9, podiumTop: 9.8, inset: 12, floor: 3.4, floors: 9, crown: 2 },
  clinic: { storey: 3.7, top: 7.4, eave1: 1.2, eave2: 1.6, lattice: 1.15 },
  colonial: { arcade: 4.2, top: 8.2, col: 3.6 },
  gpo: { ground: 5.2, top: 9.8, parapet: 10.8, bay: 4.2 },
} as const;

let off: boolean | null = null;
/**
 * Part of the street fix. `?pbfix=0` is a diagnostic (not a flag): it leaves this place out and keeps the rest of the
 * street fix, for the before | after shots.
 */
export function pbEnabled(): boolean {
  if (off === null) off = /[?&]pbfix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !off;
}
/** Tests and tools: leave this place out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setPadangBuildingsOff(v: boolean | null): void { off = v; }

/** True for a footprint whose walls the street fix draws itself in near chunks (the generic building is not drawn). */
export function pbReplaces(id: number): boolean { return PB_LOOKS.has(id) && pbEnabled(); }
/** True for a chunk with one of these footprints, when the place is on. */
export function pbChunk(data: { cx: number; cz: number }): boolean { return PB_CHUNKS.has(`${data.cx}_${data.cz}`) && pbEnabled(); }
