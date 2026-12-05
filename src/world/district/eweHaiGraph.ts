// Street fix round 2: Ewe Hai Street in the car graph (public/data/kuching/drive-graph.json).
//
// Place 3 moved the street's carriageway to the line midway between the two rows (EH_LINE, eweHai.ts) with a chunk
// patch at load. The car graph is generated from the same mapped way, so ambient traffic, GPS routes and jobs still
// followed the mapped centre line, about 2 m north of the new one, through the north parking bays. This is the same
// correction for the graph: applied where the graph file is decoded (Router.ts loadRouteGraph), under the same switch
// as the chunk patch, so the road and the cars on it move together and the generated file stays what the generator
// wrote. The junction nodes at both ends are the mapped ones and do not move: only the edge's shape between them.
import { EH_LINE, ehEnabled } from './eweHai.ts';

/** The fields of a routing graph file this needs (ui/Router.ts GraphFile). */
interface GraphLike { scale: number; names: string[]; nodes: number[]; edges: number[]; geom: number[]; profile?: string }

const EH_NAME = 'Jalan Ewe Hai';
/** A junction node counts as an end of EH_LINE within this many metres. */
const END_TOL = 1.5;

/**
 * Move the car graph's Ewe Hai Street onto the redrawn centre line, in place. Nothing for the pedestrian graph, with
 * the street fix off (`?streetfix=0`, `?ehfix=0`, node) or when the edge is not found. `force`: whatever the switch
 * says (tests, tools). Returns the index of the edge it changed, or -1.
 */
export function patchEweHaiGraph(file: GraphLike, force = false): number {
  if (file.profile !== 'drive' || !(force || ehEnabled())) return -1;
  const s = file.scale, name = file.names.indexOf(EH_NAME), n = EH_LINE.length;
  const at = (node: number, [x, z]: [number, number]) => Math.hypot(file.nodes[node * 2] / s - x, file.nodes[node * 2 + 1] / s - z) < END_TOL;
  let g = 0;
  for (let e = 0; e * 6 < file.edges.length; e++) {
    const a = file.edges[e * 6], b = file.edges[e * 6 + 1], k = file.edges[e * 6 + 5];
    const fwd = at(a, EH_LINE[0]) && at(b, EH_LINE[n - 1]), back = at(a, EH_LINE[n - 1]) && at(b, EH_LINE[0]);
    if (file.edges[e * 6 + 4] === name && name >= 0 && (fwd || back)) {
      const inner = EH_LINE.slice(1, -1);
      if (back) inner.reverse();
      const deltas: number[] = [];
      let px = file.nodes[a * 2], pz = file.nodes[a * 2 + 1];
      for (const [x, z] of inner) { const qx = Math.round(x * s), qz = Math.round(z * s); deltas.push(qx - px, qz - pz); px = qx; pz = qz; }
      file.geom.splice(g, k * 2, ...deltas);
      file.edges[e * 6 + 5] = inner.length;
      return e;
    }
    g += k * 2;
  }
  return -1;
}
