// R2 (docs/realism/r2/NOTES.md): trees from measured canopy heights (Meta / WRI High Resolution Canopy Height Maps v2).
//
// tools/generate-world/build-canopy.ts finds the crowns in the height raster offline and stores them in each chunk file
// as `ct`: one 24-bit value per tree in base64 (4 characters a tree): x and z in half metres from the chunk's corner
// (9 bits each) and the measured height in whole metres (6 bits). With `?canopy` on, VegetationBuilder.treeSites()
// plants these instead of the trees it used to invent (wood / park scatter, kerbside rows, lot trees); mapped OSM
// trees stay. `?canopy=0` is the previous build's planting. Pure (no three.js): used by the build tool and the tests.
import { getFlags } from '../flags.ts';

let override: boolean | null = null;
/** Explicit override (tests, tools). Pass null to follow the URL again. */
export function setCanopy(v: boolean | null): void { override = v; }
export function canopyEnabled(): boolean { return override !== null ? override : getFlags().canopy; }

/** One crown: chunk-local metres (to half a metre) and the measured canopy height in whole metres. */
export interface CanopyTree { x: number; z: number; h: number }

/** Crown radius in metres of a tree of height h (metres): a broad crown, about two thirds as wide as the tree is tall. */
export const crownRadius = (h: number): number => Math.max(1.8, Math.min(6, 1 + 0.28 * h));

const ABC ='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const VAL = new Map<string, number>([...ABC].map((c, i) => [c, i]));
/** Largest storable coordinate (half metres) and height (metres). */
export const CANOPY_MAX_XY = 511;
export const CANOPY_MAX_H = 63;

/** Side of a cell of the "old planting stays" bitmap `cm` (metres): 16 x 16 cells a chunk. */
export const CANOPY_CELL = 16;

/** Base64 of the 256-cell bitmap (row-major, cell (i, j) covers x i*16.., z j*16..); '' when no cell is set. */
export function encodeCells(bits: ArrayLike<boolean | number>): string {
  let s = '', any = false;
  for (let k = 0; k < 258; k += 6) {
    let v = 0;
    for (let b = 0; b < 6; b++) { const on = k + b < 256 && !!bits[k + b]; any ||= on; v = v * 2 + (on ? 1 : 0); }
    s += ABC[v];
  }
  return any ? s : '';
}

/** True in a cell where the previous planting stays: nothing observed (cloud in the imagery), or a hand-built place. */
export function canopyUnseen(cm: string | undefined, x: number, z: number): boolean {
  if (!cm) return false;
  const k = Math.max(0, Math.min(15, Math.floor(z / CANOPY_CELL))) * 16 + Math.max(0, Math.min(15, Math.floor(x / CANOPY_CELL)));
  return ((VAL.get(cm[(k / 6) | 0])! >> (5 - (k % 6))) & 1) === 1;
}

export function encodeCanopy(trees: readonly CanopyTree[]): string {
  let s = '';
  for (const t of trees) {
    const x = Math.max(0, Math.min(CANOPY_MAX_XY, Math.round(t.x * 2))), z = Math.max(0, Math.min(CANOPY_MAX_XY, Math.round(t.z * 2)));
    const h = Math.max(0, Math.min(CANOPY_MAX_H, Math.round(t.h)));
    const v = x * 32768 + z * 64 + h; // x:9 | z:9 | h:6
    s += ABC[(v >>> 18) & 63] + ABC[(v >>> 12) & 63] + ABC[(v >>> 6) & 63] + ABC[v & 63];
  }
  return s;
}

export function decodeCanopy(s: string | undefined): CanopyTree[] {
  const out: CanopyTree[] = [];
  if (!s) return out;
  for (let i = 0; i + 3 < s.length; i += 4) {
    const v = VAL.get(s[i])! * 262144 + VAL.get(s[i + 1])! * 4096 + VAL.get(s[i + 2])! * 64 + VAL.get(s[i + 3])!;
    out.push({ x: (v >>> 15) / 2, z: ((v >>> 6) & 511) / 2, h: v & 63 });
  }
  return out;
}
