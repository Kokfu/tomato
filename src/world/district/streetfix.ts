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
