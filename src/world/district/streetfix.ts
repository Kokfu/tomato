// Street fix (2026-12-05) switch: hand-built places redrawn from the street photographs in
// docs/research/street-photos/ (Main Bazaar's lot table first). Pure (no three.js), safe under node and in a worker.
//
// On by default in a browser; `?streetfix=0` restores the previous accepted build of those places (the "before" of every
// comparison). Without a `location` (node unit tests, tools) it is off, so the pinned tables keep their values.
import { getFlags } from '../../flags.ts';

let override: boolean | null = null;

/** Explicit override (tests, tools). Pass null to follow the URL again. */
export function setStreetFix(v: boolean | null): void { override = v; }

export function streetFixEnabled(): boolean { return override !== null ? override : getFlags().streetfix; }

// Street fix 5: the two generator fixes, one flag each (docs/FLAGS.md `shoprows`, `bwkerb`). Off under node, like every flag.
let rows: boolean | null = null, kerbs: boolean | null = null;
/** Explicit overrides (tests, tools). Pass null to follow the URL again. */
export function setShopRows(v: boolean | null): void { rows = v; }
export function setBwKerb(v: boolean | null): void { kerbs = v; }
/** Generic shophouse blocks are drawn lot by lot on their street walls, everywhere (not only in realmap's experiment area). */
export function shopRowsEnabled(): boolean { return rows !== null ? rows : getFlags().shoprows; }
/** The kerbs of trunk, primary and secondary roads are painted in black and white blocks. */
export function bwKerbEnabled(): boolean { return kerbs !== null ? kerbs : getFlags().bwkerb; }

// Street fix round 3: the generator flags, one each (docs/FLAGS.md `signs`, ...). Off under node, like every flag.
export type GenFlag = 'signs' | 'signs2' | 'verges' | 'medians' | 'aprons' | 'kampung' | 'railings';
const genOv: Partial<Record<GenFlag, boolean | null>> = {};
/** Explicit override of one round-3 generator flag (tests, tools). Pass null to follow the URL again. */
export function setGenFlag(name: GenFlag, v: boolean | null): void { genOv[name] = v; }
/** Whether a round-3 generator flag is on (its override, else the page's flags). */
export function genEnabled(name: GenFlag): boolean { const o = genOv[name]; return o !== undefined && o !== null ? o : getFlags()[name]; }

/** Street fix round 4: the signboards' second pass, on top of `signs` and `shoprows`. */
export function signs2Enabled(): boolean { return shopRowsEnabled() && genEnabled('signs') && genEnabled('signs2'); }
/**
 * Parts of `signs2` beyond the shop rows, each judged on its own (docs/realism/street-fix/signs/NOTES.md, "Round 4"):
 * the malls' box is on; the terrace rows' boards are off, the blind judges preferred the bare house fronts every time.
 * `?signs2parts=terrace,mall` is a diagnostic (not a flag): exactly these parts are drawn, whatever SIGNS2_PARTS says.
 */
export type Signs2Part = 'terrace' | 'mall';
const SIGNS2_PARTS: Record<Signs2Part, boolean> = { terrace: false, mall: true };
let partsUrl: string[] | null | undefined;
export function signs2Part(p: Signs2Part): boolean {
  if (partsUrl === undefined) partsUrl = /[?&]signs2parts=([\w,]*)/.exec((globalThis as { location?: { search?: string } }).location?.search ?? '')?.[1].split(',') ?? null;
  return signs2Enabled() && (partsUrl ? partsUrl.includes(p) : SIGNS2_PARTS[p]);
}

// Street fix 7 (India Street): the hexagon-pane canopy, its west end and the gateway, and the High preset's ambient
// occlusion reading away-facing normals as towards the camera (src/v5/pipeline.ts). `?infix=0` is a diagnostic (not a
// flag): it leaves both out and keeps the rest of the street fix, for the before | after shots.
let inOff: boolean | null = null;
export function indiaFixEnabled(): boolean {
  if (inOff === null) inOff = /[?&]infix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !inOff;
}
/** Tests and tools: leave place 7 out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setIndiaFixOff(v: boolean | null): void { inOff = v; }
