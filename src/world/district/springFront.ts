// Street fix round 4 (`springfix`): The Spring's main entrance on face 5 (tour view 10), pure layout and rules: the model
// builder (landmarks/springFront.ts), the collision world and the tree pass read it. `?springfix=0` is the N3-M2 portal.
// Notes and the honesty table: docs/realism/street-fix/spring/NOTES.md.
//
// WHAT IS REAL (OpenStreetMap): the outline (way 166091377) and so the face the entrance stands on.
// VERIFIED FORM (TheSpringKuching, "The Spring Shopping Mall Kuching.jpg", 2025, CC BY-SA 4.0; it shows the west face):
// a glazed ground floor under a deep white canopy, white panel cladding with joints, trees and planters in the forecourt.
// APPROXIMATE: everything about this east entrance (N3-M2 placed it on the face the tour camera looks at): the bay
// widths, the sliding doors, what stands inside, the paving pattern, the bollards, benches, bin and planters.
import { CHUNK_SIZE } from '../config.ts';
import { getFlags } from '../../flags.ts';
import { placesEnabled } from './places3.ts';
import { SPRING_PORTAL } from './theSpring.ts';

let override: boolean | null = null;
/** Explicit override (tests). Pass null to follow the URL again. */
export function setSpringFix(v: boolean | null): void { override = v; }
/** The entrance is N3-M2's (`places`), so the fix needs it too. */
export function springFixEnabled(): boolean { return (override !== null ? override : getFlags().springfix) && placesEnabled(); }

/**
 * The entrance's frame in world metres: the middle of the portal on the wall line, the unit vector along the face
 * (north-north-west) and the outward normal (east-north-east). It is springFace() of chunk 5_9 (edge 5 of the mapped
 * ring at 0.68 of its length), written out because the forecourt lies in chunk 6_9, whose data does not hold the
 * building (tests/unit/streetfix-spring.test.ts checks the two agree).
 */
export const SPRING_FRONT = { x: 1608.8212, z: 2537.194, ex: -0.4419166, ez: -0.8970561, nx: 0.8970561, nz: -0.4419166 };

/** A point of the forecourt: `a` metres along the face from the portal's middle, `o` metres out from the wall. */
export function frontPoint(a: number, o: number): [number, number] {
  const F = SPRING_FRONT;
  return [F.x + F.ex * a + F.nx * o, F.z + F.ez * a + F.nz * o];
}

/**
 * Glazed bays across the portal (the two in the middle are the doors), the door's head and the transom above the
 * threshold, the depth of the hall drawn behind the glass and its half width (the mall's wall is left open that far
 * either side of the portal's middle), the forecourt's paver, how far the paving reaches from the wall (to the edge of
 * the 4 m drop-off lane, which lies 9.5 to 11.2 m out: chunk 6_9's roads) and its half width. Metres.
 */
export const SPRING_ENTRANCE = { bays: 8, doorTop: 2.55, transom: 2.78, depth: 8.2, hole: 5.9, tile: 0.58, forecourt: 9.2, forecourtHalf: 9.3 };

export type FrontKind = 'bollard' | 'bench' | 'planter' | 'bin' | 'pot';
/** One piece of forecourt furniture: place in the entrance frame, half sizes along and across, height; a bench that
 * stands across the face (its seat toward the doors' path) says which way it faces along the face. */
export interface FrontItem { kind: FrontKind; a: number; o: number; ha: number; ho: number; h: number; faces?: 1 | -1 }
/** The forecourt trees: small ornamental ones, their whole height and how wide the crown is drawn (VegetationBuilder). */
export const SPRING_FRONT_TREE = { top: 4.6, wide: 0.62 };

/** The forecourt's furniture, clear of the path to the doors (|a| < 2.2 stays open but for the bollard line). */
export function springFrontItems(): FrontItem[] {
  const P = SPRING_PORTAL, E = SPRING_ENTRANCE, out: FrontItem[] = [];
  // steel bollards along the forecourt's outer edge, by the drop-off lane, 1.4 m apart (a walker passes, a car does not)
  for (let a = -8.4; a <= 8.41; a += 1.4) out.push({ kind: 'bollard', a, o: E.forecourt - 0.35, ha: 0.1, ho: 0.1, h: 0.9 });
  // round planters with a tree and shrubs at the forecourt's ends, outside the canopy's corners
  for (const s of [-1, 1]) out.push({ kind: 'planter', a: s * 7.95, o: 6.3, ha: 0.95, ho: 0.95, h: 0.5 });
  // a bench beside each planter, standing across the face with its back to the planter and its seat toward the doors' path
  for (const s of [-1, 1]) out.push({ kind: 'bench', a: s * 6.55, o: 6.4, ha: 0.24, ho: 0.85, h: 0.46, faces: s > 0 ? -1 : 1 });
  // by the doors: a litter bin and two potted shrubs against the glazing
  out.push({ kind: 'bin', a: -3.55, o: P.out + 0.55, ha: 0.27, ho: 0.27, h: 0.86 });
  for (const s of [-1, 1]) out.push({ kind: 'pot', a: s * 2.35, o: P.out + 0.5, ha: 0.3, ho: 0.3, h: 0.55 });
  return out;
}

const inChunk = (cx: number, cz: number, x: number, z: number): boolean => x >= cx * CHUNK_SIZE && x < (cx + 1) * CHUNK_SIZE && z >= cz * CHUNK_SIZE && z < (cz + 1) * CHUNK_SIZE;

/** Blocking boxes of the furniture standing in this chunk: [ring in world metres, height]. The doors do not open. */
export function springFrontObstacles(data: { cx: number; cz: number }): { ring: number[]; h: number }[] {
  if (!springFixEnabled()) return [];
  const F = SPRING_FRONT, P = SPRING_PORTAL, out: { ring: number[]; h: number }[] = [];
  // the glazed portal itself (it stands 1.2 m proud of the mapped outline, and its lower panes are open to the eye)
  const glass: FrontItem = { kind: 'pot', a: 0, o: (P.out + 0.1) / 2, ha: P.half, ho: (P.out + 0.1) / 2, h: P.canopyY };
  for (const it of [glass, ...springFrontItems()]) {
    const [x, z] = frontPoint(it.a, it.o);
    if (!inChunk(data.cx, data.cz, x, z)) continue;
    const ring: number[] = [];
    for (const [da, d] of [[-it.ha, -it.ho], [it.ha, -it.ho], [it.ha, it.ho], [-it.ha, it.ho]]) ring.push(x + F.ex * da + F.nx * d, z + F.ez * da + F.nz * d);
    out.push({ ring, h: it.h });
  }
  return out;
}

/** The forecourt trees of this chunk (one in each planter), world metres. */
export function springFrontTrees(cx: number, cz: number): { x: number; z: number; k: number }[] {
  if (!springFixEnabled()) return [];
  return springFrontItems().filter((it) => it.kind === 'planter').map((it, k) => { const [x, z] = frontPoint(it.a, it.o); return { x, z, k }; }).filter((t) => inChunk(cx, cz, t.x, t.z));
}
