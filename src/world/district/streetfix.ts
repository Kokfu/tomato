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
