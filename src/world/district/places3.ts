// N3-M2 "the weakest places" switch. Pure (no three.js), safe under node (no `location`) and in a worker.
//
// On by default in a browser; `?places=0` restores night 2's rendering of everything N3-M2 changed (the "before" of
// every comparison): Satok's market and the Medan Niaga Satok halls, The Spring's frontage, the City Mosque forecourt,
// building types that look past the chunk border, and the shopfront threshold lines of the hand-built streets.
// Without a `location` (node unit tests, tools) it is off, so the pinned tables keep their values.
import { getFlags } from '../../flags.ts';
import type { ChunkData } from '../types.ts';

let override: boolean | null = null;

/** Explicit override (tests). Pass null to follow the URL again. */
export function setPlaces(v: boolean | null): void { override = v; }

export function placesEnabled(): boolean { return override !== null ? override : getFlags().places; }

/**
 * At load (ChunkManager, before collision and meshes): machine-detected footprints that stand in a protected
 * landmark's forecourt (`b.cl`, tools/generate-world/build-context.ts) leave the building list; their outlines stay
 * in `data.clr` as keep-clear zones (the City Mosque graves keep off them). Idempotent; nothing happens with `?places=0`.
 */
export function patchPlacesData(data: ChunkData): void {
  if (!placesEnabled() || !data.buildings.some((b) => b.cl !== undefined)) return;
  data.clr = [...(data.clr ?? []), ...data.buildings.filter((b) => b.cl !== undefined).map((b) => b.r[0])];
  data.buildings = data.buildings.filter((b) => b.cl === undefined);
}
